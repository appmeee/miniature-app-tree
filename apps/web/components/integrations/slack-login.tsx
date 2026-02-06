"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  CuteLoaderIcon,
  CuteAlertIcon,
  CuteCheckCircleIcon,
  CuteMonitorIcon,
  CuteDownloadIcon,
  CuteExternalLinkIcon,
} from "@/components/icons/cute-icons";
import { useMatrixBridges } from "@/components/providers/matrix/providers/matrix-bridges-provider";
import { useMatrixCore } from "@/components/providers/matrix/core-provider";

interface SlackLoginProps {
  onSuccess: () => void;
  onError: (error: string) => void;
}

type LoginStatus =
  | "idle"
  | "checking_extension"
  | "connecting"
  | "browser_login"
  | "success"
  | "error";

// Check if we're running in Electron
const isElectron =
  typeof window !== "undefined" && window.electronAPI?.isElectron?.();

// SECURITY: Retrieve credentials via MessageChannel (private point-to-point communication)
// This is CSP-compliant and XSS-resistant - response only goes to the caller
function retrieveCredentialsSecurely(
  nonce: string,
): Promise<{ token?: string; cookie?: string; error?: string }> {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const timeout = setTimeout(() => {
      reject(new Error("Credential retrieval timeout"));
    }, 5000);

    channel.port1.onmessage = (event) => {
      clearTimeout(timeout);
      if (event.data.success) {
        resolve(event.data);
      } else {
        reject(new Error(event.data.error || "Failed to retrieve credentials"));
      }
    };

    // Send request to content script via postMessage with MessageChannel port
    window.postMessage({ type: "APPMEEE_RETRIEVE_CREDENTIALS", nonce }, "*", [
      channel.port2,
    ]);
  });
}

export function SlackLogin({ onSuccess, onError }: SlackLoginProps) {
  const { sendBridgeCommand, setBridgeConnected } = useMatrixBridges();
  const { isConnected: matrixConnected } = useMatrixCore();
  const [status, setStatus] = useState<LoginStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [extensionInstalled, setExtensionInstalled] = useState<boolean | null>(
    null,
  );
  const [connectedWorkspace, setConnectedWorkspace] = useState<string | null>(
    null,
  );

  // Check if extension is installed via postMessage (works without knowing extension ID)
  useEffect(() => {
    if (isElectron) {
      setExtensionInstalled(false);
      return;
    }

    let detected = false;

    const handleExtensionResponse = (event: MessageEvent) => {
      if (event.data?.type === "APPMEEE_EXTENSION_PONG" && !detected) {
        detected = true;
        console.log("[SlackLogin] Extension detected via postMessage");
        setExtensionInstalled(true);
        window.removeEventListener("message", handleExtensionResponse);
      }
    };

    window.addEventListener("message", handleExtensionResponse);

    // Send ping to detect extension
    window.postMessage({ type: "APPMEEE_EXTENSION_PING" }, "*");

    // If no response after 500ms, assume no extension
    const timeout = setTimeout(() => {
      window.removeEventListener("message", handleExtensionResponse);
      if (!detected) {
        console.log("[SlackLogin] No extension detected");
        setExtensionInstalled(false);
      }
    }, 500);

    return () => {
      window.removeEventListener("message", handleExtensionResponse);
      clearTimeout(timeout);
    };
  }, []);

  // Pending credentials received from extension (via custom event)
  const [pendingCredentials, setPendingCredentials] = useState<{
    token: string;
    cookie: string;
  } | null>(null);

  // SECURITY: Listen for credential-ready signal via postMessage (nonce included, no credentials)
  // Then retrieve via secure MessageChannel to content script's isolated world
  useEffect(() => {
    if (typeof window === "undefined" || isElectron) return;

    const handleCredentialsReady = async (event: MessageEvent) => {
      // Only handle messages from same window
      if (event.source !== window) return;

      // Check for the correct message type from extension
      if (event.data?.type !== "APPMEEE_CREDENTIALS_READY") return;

      console.log(
        "[SlackLogin] Credentials ready signal received:",
        event.data.platform,
      );
      if (event.data.platform !== "slack") return;

      // SECURITY: Get nonce from event (sent by content script, not URL)
      const nonce = event.data.nonce;
      if (!nonce) {
        console.error("[SlackLogin] No nonce in credential-ready event");
        return;
      }

      // SECURITY: Retrieve via MessageChannel (private point-to-point, not broadcast)
      try {
        const response = await retrieveCredentialsSecurely(nonce);
        if (response.token && response.cookie) {
          setPendingCredentials({
            token: response.token,
            cookie: response.cookie,
          });
        }
      } catch (err) {
        console.error("[SlackLogin] Secure credential retrieval failed:", err);
      }
    };

    window.addEventListener("message", handleCredentialsReady);
    return () => window.removeEventListener("message", handleCredentialsReady);
  }, []);

  // SECURITY: Check for #connect=slack on page load (redirect flow)
  // Fragment is read and cleared immediately before any XSS can execute
  useEffect(() => {
    if (typeof window === "undefined" || isElectron) return;

    // SECURITY: Read from fragment (#), not query params (?)
    // Fragments are not sent to server and can be cleared instantly
    const hash = window.location.hash.slice(1);
    if (!hash) return;

    const hashParams = new URLSearchParams(hash);
    if (hashParams.get("connect") !== "slack") return;

    const nonce = hashParams.get("nonce");

    // SECURITY: Clear fragment IMMEDIATELY before any other code runs
    window.history.replaceState(
      {},
      "",
      window.location.pathname + window.location.search,
    );

    if (!nonce) {
      console.error("[SlackLogin] No nonce provided for credential retrieval");
      return;
    }

    // SECURITY: Retrieve via secure MessageChannel (not broadcast)
    const doRetrieve = async () => {
      // Wait for content script to be ready
      await new Promise((resolve) => setTimeout(resolve, 100));

      try {
        const response = await retrieveCredentialsSecurely(nonce);
        if (response.token && response.cookie) {
          setPendingCredentials({
            token: response.token,
            cookie: response.cookie,
          });
        }
      } catch (err) {
        console.error("[SlackLogin] Secure credential retrieval failed:", err);
      }
    };

    doRetrieve();
  }, []);

  // Store callback refs to avoid triggering effect on every render
  // (Same pattern as Discord login)
  const sendBridgeCommandRef = useRef(sendBridgeCommand);
  const setBridgeConnectedRef = useRef(setBridgeConnected);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  sendBridgeCommandRef.current = sendBridgeCommand;
  setBridgeConnectedRef.current = setBridgeConnected;
  onSuccessRef.current = onSuccess;
  onErrorRef.current = onError;

  // Process pending credentials when Matrix is ready
  useEffect(() => {
    console.log("[SlackLogin] Checking credentials processing:", {
      hasPendingCredentials: !!pendingCredentials,
      matrixConnected,
    });

    if (!pendingCredentials || !matrixConnected) return;

    console.log("[SlackLogin] Processing credentials, Matrix is connected");
    // Process the credentials
    setStatus("connecting");
    const credentials = pendingCredentials;
    setPendingCredentials(null);

    (async () => {
      try {
        const bridgeResponse = await sendBridgeCommandRef.current(
          "slack",
          `login token ${credentials.token} ${credentials.cookie}`,
        );

        console.log("[SlackLogin] Bridge response:", bridgeResponse);

        if (bridgeResponse && !bridgeResponse.toLowerCase().includes("error")) {
          // Extract workspace name from response
          // mautrix-slack format: "Successfully logged into <team> as <user>"
          const workspaceMatch = bridgeResponse.match(
            /logged (?:into|in to) (.+?)(?: as |$)/i,
          );
          const workspaceName = workspaceMatch?.[1]?.trim() || undefined;
          console.log(
            "[SlackLogin] Extracted workspace name:",
            workspaceName,
            "from match:",
            workspaceMatch,
          );
          setConnectedWorkspace(workspaceName ?? null);
          setStatus("success");
          setBridgeConnectedRef.current("slack", true, workspaceName);
          onSuccessRef.current();
        } else {
          setStatus("error");
          setError(bridgeResponse || "Bridge login failed");
          onErrorRef.current(bridgeResponse || "Bridge login failed");
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to connect";
        setStatus("error");
        setError(message);
        onErrorRef.current(message);
      }
    })();
  }, [pendingCredentials, matrixConnected]);

  // Browser-based login (Electron only)
  const initiateBrowserLogin = useCallback(async () => {
    if (!window.electronAPI?.slack) {
      setStatus("error");
      setError("Browser login requires the desktop app");
      return;
    }

    setStatus("browser_login");

    try {
      const result = await window.electronAPI.slack.startBrowserLogin();

      if (result.success && result.token && result.cookie) {
        setStatus("connecting");
        const bridgeResponse = await sendBridgeCommand(
          "slack",
          `login token ${result.token} ${result.cookie}`,
        );

        console.log(
          "[SlackLogin] Browser login bridge response:",
          bridgeResponse,
        );

        if (bridgeResponse && !bridgeResponse.toLowerCase().includes("error")) {
          // Extract workspace name from response
          // mautrix-slack format: "Successfully logged into <team> as <user>"
          const workspaceMatch = bridgeResponse.match(
            /logged (?:into|in to) (.+?)(?: as |$)/i,
          );
          const workspaceName = workspaceMatch?.[1]?.trim() || undefined;
          console.log(
            "[SlackLogin] Extracted workspace name:",
            workspaceName,
            "from match:",
            workspaceMatch,
          );
          setConnectedWorkspace(workspaceName ?? null);
          setStatus("success");
          setBridgeConnected("slack", true, workspaceName);
          onSuccess();
        } else {
          setStatus("error");
          setError(bridgeResponse || "Bridge login failed");
          onError(bridgeResponse || "Bridge login failed");
        }
      } else {
        setStatus("error");
        setError(result.error || "Could not capture Slack credentials");
        onError(result.error || "Login failed");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Login failed";
      setStatus("error");
      setError(message);
      onError(message);
    }
  }, [sendBridgeCommand, setBridgeConnected, onSuccess, onError]);

  // Open Slack (extension will handle the rest)
  const openSlack = useCallback(() => {
    window.open("https://app.slack.com/client", "_blank");
  }, []);

  // Loading state - waiting for Matrix or connecting
  if (pendingCredentials && !matrixConnected) {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <CuteLoaderIcon className="h-8 w-8 animate-spin text-purple-600" />
        <p className="text-sm text-muted-foreground">
          Waiting for Matrix connection...
        </p>
      </div>
    );
  }

  if (status === "checking_extension" || status === "connecting") {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <CuteLoaderIcon className="h-8 w-8 animate-spin text-purple-600" />
        <p className="text-sm text-muted-foreground">
          {status === "checking_extension"
            ? "Checking extension..."
            : "Connecting to Slack..."}
        </p>
      </div>
    );
  }

  if (status === "browser_login") {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <CuteLoaderIcon className="h-8 w-8 animate-spin text-purple-600" />
        <p className="text-sm text-muted-foreground">
          Waiting for Slack login...
        </p>
        <p className="text-xs text-muted-foreground">
          A browser window has opened. Please log in to Slack.
        </p>
        <Button variant="outline" size="sm" onClick={() => setStatus("idle")}>
          Cancel
        </Button>
      </div>
    );
  }

  if (status === "success") {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
          <CuteCheckCircleIcon className="h-8 w-8 text-green-600" />
        </div>
        <p className="font-medium text-green-700">
          {connectedWorkspace
            ? `Connected to ${connectedWorkspace}!`
            : "Connected successfully!"}
        </p>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 text-red-700 text-sm">
          <CuteAlertIcon className="h-4 w-4 flex-shrink-0" />
          <span>{error}</span>
        </div>
        <Button
          onClick={() => {
            setStatus("idle");
            setError(null);
          }}
          className="w-full bg-purple-600 hover:bg-purple-700"
        >
          Try Again
        </Button>
      </div>
    );
  }

  // Electron: Browser login
  if (isElectron) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground text-center">
          Log in to Slack using your browser.
        </p>
        <Button
          onClick={initiateBrowserLogin}
          className="w-full bg-purple-600 hover:bg-purple-700"
          size="lg"
        >
          <CuteMonitorIcon className="mr-2 h-5 w-5" />
          Log in with Browser
        </Button>
      </div>
    );
  }

  // Web: Extension-based flow
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground text-center">
        Connect your Slack workspace to sync messages.
      </p>

      {extensionInstalled === false && (
        <div className="p-4 rounded-lg border-2 border-dashed border-purple-300 bg-purple-50/50 space-y-3">
          <div className="flex items-center gap-2 text-purple-800">
            <CuteDownloadIcon className="h-5 w-5" />
            <span className="font-medium">Browser Extension Required</span>
          </div>
          <p className="text-xs text-purple-700">
            The AppMeee Connector extension is required to connect Slack and
            Discord.
          </p>
          <div className="text-xs text-purple-700 space-y-1">
            <p className="font-medium">To install:</p>
            <ol className="list-decimal list-inside space-y-0.5">
              <li>
                Open{" "}
                <code className="bg-purple-100 px-1 rounded">
                  chrome://extensions
                </code>
              </li>
              <li>Enable &quot;Developer mode&quot; (top right)</li>
              <li>Click &quot;Load unpacked&quot;</li>
              <li>
                Select the{" "}
                <code className="bg-purple-100 px-1 rounded">
                  apps/browser-extension
                </code>{" "}
                folder
              </li>
            </ol>
          </div>
        </div>
      )}

      {extensionInstalled && (
        <>
          <Button
            onClick={openSlack}
            className="w-full bg-purple-600 hover:bg-purple-700"
            size="lg"
          >
            <CuteExternalLinkIcon className="mr-2 h-5 w-5" />
            Open Slack
          </Button>
          <div className="p-3 rounded-lg bg-purple-50 text-purple-800 text-sm">
            <p className="font-medium">How it works:</p>
            <ol className="list-decimal list-inside mt-1 space-y-1 text-purple-700 text-xs">
              <li>Click the button above to open Slack</li>
              <li>Log in to your workspace (if needed)</li>
              <li>Click the purple &quot;Send to AppMeee&quot; button</li>
              <li>You&apos;ll be redirected back here automatically</li>
            </ol>
          </div>
        </>
      )}

      {extensionInstalled === null && (
        <div className="flex justify-center py-4">
          <CuteLoaderIcon className="h-6 w-6 animate-spin text-purple-600" />
        </div>
      )}
    </div>
  );
}
