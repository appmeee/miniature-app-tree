"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  CuteLoaderIcon,
  CuteAlertIcon,
  CuteDownloadIcon,
  CuteExternalLinkIcon,
} from "@/components/icons/cute-icons";
import { FacebookMessengerIcon } from "@/components/icons/channel-icons";
import { useMatrixBridges } from "@/components/providers/matrix/providers/matrix-bridges-provider";
import { useMatrixCore } from "@/components/providers/matrix/core-provider";

interface MessengerLoginProps {
  onSuccess: () => void;
  onError: (error: string) => void;
}

interface LoginState {
  status: "idle" | "connecting" | "success" | "error";
  error: string | null;
}

function isElectron(): boolean {
  return (
    typeof window !== "undefined" && window.electronAPI?.isElectron?.() === true
  );
}

// Retrieve credentials via MessageChannel (private point-to-point communication)
function retrieveCredentialsSecurely(nonce: string): Promise<{
  c_user?: string;
  xs?: string;
  datr?: string;
  sb?: string;
  error?: string;
}> {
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

    window.postMessage({ type: "APPMEEE_RETRIEVE_CREDENTIALS", nonce }, "*", [
      channel.port2,
    ]);
  });
}

// Build JSON cookie object for mautrix-meta flow-based login
// The bridge expects a JSON object after starting the `login facebook` flow
function buildCookieJson(creds: {
  c_user?: string;
  xs?: string;
  datr?: string;
  sb?: string;
}): string {
  const cookieObj: Record<string, string> = {};
  if (creds.c_user) cookieObj.c_user = creds.c_user;
  if (creds.xs) cookieObj.xs = creds.xs;
  if (creds.datr) cookieObj.datr = creds.datr;
  if (creds.sb) cookieObj.sb = creds.sb;
  return JSON.stringify(cookieObj);
}

export function MessengerLogin({ onSuccess, onError }: MessengerLoginProps) {
  const { sendBridgeCommand, setBridgeConnected } = useMatrixBridges();
  const { isConnected: matrixConnected } = useMatrixCore();

  const [state, setState] = useState<LoginState>({
    status: "idle",
    error: null,
  });
  const [extensionInstalled, setExtensionInstalled] = useState<boolean | null>(
    null,
  );
  const [pendingCredentials, setPendingCredentials] = useState<{
    c_user: string;
    xs: string;
    datr: string;
    sb: string;
  } | null>(null);
  const [inElectron, setInElectron] = useState<boolean | null>(null);

  const sendBridgeCommandRef = useRef(sendBridgeCommand);
  const setBridgeConnectedRef = useRef(setBridgeConnected);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  sendBridgeCommandRef.current = sendBridgeCommand;
  setBridgeConnectedRef.current = setBridgeConnected;
  onSuccessRef.current = onSuccess;
  onErrorRef.current = onError;

  useEffect(() => {
    setInElectron(isElectron());
  }, []);

  // Set up Electron event listeners
  useEffect(() => {
    if (
      !inElectron ||
      typeof window === "undefined" ||
      !window.electronAPI?.messenger
    )
      return;

    const cleanups: Array<() => void> = [];

    const successCleanup = window.electronAPI.messenger.onLoginSuccess(
      (data) => {
        console.log("[MessengerLogin] Electron login success");
        if (data.c_user && data.xs) {
          setPendingCredentials({
            c_user: data.c_user,
            xs: data.xs,
            datr: data.datr || "",
            sb: data.sb || "",
          });
        } else {
          console.error(
            "[MessengerLogin] Invalid credentials - missing c_user or xs",
          );
          setState({
            status: "error",
            error: "Invalid credentials received from login",
          });
          onErrorRef.current("Invalid credentials received from login");
        }
      },
    );
    if (successCleanup) cleanups.push(successCleanup);

    const errorCleanup = window.electronAPI.messenger.onLoginError((data) => {
      console.log("[MessengerLogin] Electron login error:", data.error);
      setState({ status: "error", error: data.error });
      onErrorRef.current(data.error);
    });
    if (errorCleanup) cleanups.push(errorCleanup);

    const cancelCleanup = window.electronAPI.messenger.onLoginCancelled(() => {
      console.log("[MessengerLogin] Electron login cancelled");
      setState({ status: "idle", error: null });
    });
    if (cancelCleanup) cleanups.push(cancelCleanup);

    return () => {
      cleanups.forEach((cleanup) => cleanup());
    };
  }, [inElectron]);

  // Check if extension is installed (browser mode only)
  useEffect(() => {
    if (inElectron === true) {
      setExtensionInstalled(false);
      return;
    }
    if (inElectron === null) return;

    let detected = false;

    const handleExtensionResponse = (event: MessageEvent) => {
      if (event.data?.type === "APPMEEE_EXTENSION_PONG" && !detected) {
        detected = true;
        console.log("[MessengerLogin] Extension detected via postMessage");
        setExtensionInstalled(true);
        window.removeEventListener("message", handleExtensionResponse);
      }
    };

    window.addEventListener("message", handleExtensionResponse);
    window.postMessage({ type: "APPMEEE_EXTENSION_PING" }, "*");

    const timeout = setTimeout(() => {
      window.removeEventListener("message", handleExtensionResponse);
      if (!detected) {
        console.log("[MessengerLogin] No extension detected");
        setExtensionInstalled(false);
      }
    }, 500);

    return () => {
      window.removeEventListener("message", handleExtensionResponse);
      clearTimeout(timeout);
    };
  }, [inElectron]);

  // Listen for credential-ready signal from extension
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleCredentialsReady = async (event: MessageEvent) => {
      if (event.data?.type !== "APPMEEE_CREDENTIALS_READY") return;
      if (event.data.platform !== "messenger") return;

      console.log("[MessengerLogin] Credentials ready signal received");

      const nonce = event.data.nonce;
      if (!nonce) {
        console.error("[MessengerLogin] No nonce in credential-ready event");
        return;
      }

      try {
        const response = await retrieveCredentialsSecurely(nonce);
        if (response.c_user && response.xs) {
          console.log("[MessengerLogin] Credentials retrieved successfully");
          setPendingCredentials({
            c_user: response.c_user,
            xs: response.xs,
            datr: response.datr || "",
            sb: response.sb || "",
          });
        } else {
          console.error(
            "[MessengerLogin] Invalid credentials - missing c_user or xs",
          );
        }
      } catch (err) {
        console.error(
          "[MessengerLogin] Secure credential retrieval failed:",
          err,
        );
      }
    };

    window.addEventListener("message", handleCredentialsReady);
    return () => window.removeEventListener("message", handleCredentialsReady);
  }, []);

  // Check for #connect=messenger on page load (redirect flow)
  useEffect(() => {
    if (typeof window === "undefined") return;

    const hash = window.location.hash.slice(1);
    if (!hash) return;

    const hashParams = new URLSearchParams(hash);
    if (hashParams.get("connect") !== "messenger") return;

    const nonce = hashParams.get("nonce");
    window.history.replaceState(
      {},
      "",
      window.location.pathname + window.location.search,
    );

    if (!nonce) {
      console.error(
        "[MessengerLogin] No nonce provided for credential retrieval",
      );
      return;
    }

    const doRetrieve = async () => {
      await new Promise((resolve) => setTimeout(resolve, 100));

      try {
        const response = await retrieveCredentialsSecurely(nonce);
        if (response.c_user && response.xs) {
          setPendingCredentials({
            c_user: response.c_user,
            xs: response.xs,
            datr: response.datr || "",
            sb: response.sb || "",
          });
        } else {
          console.error(
            "[MessengerLogin] Invalid credentials - missing c_user or xs",
          );
        }
      } catch (err) {
        console.error(
          "[MessengerLogin] Secure credential retrieval failed:",
          err,
        );
      }
    };

    doRetrieve();
  }, []);

  // Process pending credentials when Matrix is ready
  useEffect(() => {
    if (!pendingCredentials || !matrixConnected) return;

    console.log(
      "[MessengerLogin] Processing credentials, Matrix is connected",
    );
    setState((s) => ({ ...s, status: "connecting" }));
    const credentials = pendingCredentials;
    setPendingCredentials(null);

    (async () => {
      try {
        if (!credentials.c_user || !credentials.xs) {
          const errorMsg = "Missing required Messenger cookies (c_user, xs)";
          setState({ status: "error", error: errorMsg });
          onErrorRef.current(errorMsg);
          return;
        }

        const cookieJson = buildCookieJson(credentials);

        console.log("[MessengerLogin] Starting flow-based login:", {
          hasCUser: !!credentials.c_user,
          hasXs: !!credentials.xs,
          hasDatr: !!credentials.datr,
          hasSb: !!credentials.sb,
        });

        // Step 1: Start the Facebook cookie login flow
        const step1 = await sendBridgeCommandRef.current(
          "messenger",
          "login facebook",
        );
        console.log("[MessengerLogin] Step 1 (login facebook) response:", step1);

        // Step 2: Send cookies as JSON object
        const bridgeResponse = await sendBridgeCommandRef.current(
          "messenger",
          cookieJson,
        );

        console.log("[MessengerLogin] Step 2 (cookies JSON) response:", bridgeResponse);

        if (bridgeResponse && !bridgeResponse.toLowerCase().includes("error")) {
          const usernameMatch = bridgeResponse.match(
            /logged in as\s+([^\s]+)/i,
          );
          setBridgeConnectedRef.current(
            "messenger",
            true,
            usernameMatch?.[1],
          );
          setState({ status: "success", error: null });
          onSuccessRef.current();
        } else {
          const errorMsg = bridgeResponse || "Bridge login failed";
          setState({ status: "error", error: errorMsg });
          onErrorRef.current(errorMsg);
        }
      } catch (err) {
        // Send cancel to exit any interactive state the bridge may be in
        try {
          await sendBridgeCommandRef.current("messenger", "cancel");
        } catch {
          // Ignore cancel errors
        }
        const message =
          err instanceof Error ? err.message : "Failed to connect";
        setState({ status: "error", error: message });
        onErrorRef.current(message);
      }
    })();
  }, [pendingCredentials, matrixConnected]);

  // Start Electron browser login
  const startElectronLogin = useCallback(async () => {
    if (!window.electronAPI?.messenger) return;

    setState({ status: "connecting", error: null });
    try {
      const result = await window.electronAPI.messenger.startBrowserLogin();
      if (result.success && result.c_user && result.xs) {
        setPendingCredentials({
          c_user: result.c_user,
          xs: result.xs,
          datr: result.datr || "",
          sb: result.sb || "",
        });
      } else if (!result.success && result.error) {
        setState({ status: "error", error: result.error });
        onErrorRef.current(result.error);
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to start login";
      setState({ status: "error", error: message });
      onErrorRef.current(message);
    }
  }, []);

  // Open Facebook for extension flow
  const openFacebook = useCallback(() => {
    window.open("https://www.facebook.com/messages/", "_blank");
  }, []);

  // Manual login via bridge command
  const initiateManualLogin = useCallback(async () => {
    setState({ status: "connecting", error: null });

    try {
      await sendBridgeCommandRef.current("messenger", "login");
      setState({ status: "idle", error: null });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to start login";
      setState({ status: "error", error: message });
      onErrorRef.current(message);
    }
  }, []);

  // Loading state - waiting for Matrix connection
  if (pendingCredentials && !matrixConnected) {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <CuteLoaderIcon className="h-8 w-8 animate-spin text-blue-600" />
        <p className="text-sm text-muted-foreground">
          Waiting for Matrix connection...
        </p>
      </div>
    );
  }

  if (state.status === "connecting") {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <CuteLoaderIcon className="h-8 w-8 animate-spin text-blue-600" />
        <p className="text-sm text-muted-foreground">
          Connecting to Messenger...
        </p>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 text-red-700 text-sm">
          <CuteAlertIcon className="h-4 w-4 flex-shrink-0" />
          <span>{state.error}</span>
        </div>
        <Button
          onClick={inElectron ? startElectronLogin : openFacebook}
          className="w-full bg-blue-600 hover:bg-blue-700"
        >
          Try Again
        </Button>
      </div>
    );
  }

  if (state.status === "success") {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
          <svg
            className="h-8 w-8 text-green-600"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M5 13l4 4L19 7"
            />
          </svg>
        </div>
        <p className="font-medium text-green-700">Connected successfully!</p>
      </div>
    );
  }

  // Still detecting environment
  if (inElectron === null) {
    return (
      <div className="flex justify-center py-4">
        <CuteLoaderIcon className="h-6 w-6 animate-spin text-blue-600" />
      </div>
    );
  }

  // Electron desktop flow
  if (inElectron) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground text-center">
          Connect your Facebook Messenger account to sync messages.
        </p>

        <Button
          onClick={startElectronLogin}
          className="w-full bg-blue-600 hover:bg-blue-700"
          size="lg"
        >
          <FacebookMessengerIcon className="mr-2 h-5 w-5" />
          Log in with Messenger
        </Button>

        <div className="p-3 rounded-lg bg-blue-50 text-blue-800 text-sm">
          <p className="font-medium">How it works:</p>
          <ol className="list-decimal list-inside mt-1 space-y-1 text-blue-700 text-xs">
            <li>Click the button above to open the Facebook login window</li>
            <li>Log in to your Facebook account</li>
            <li>Once logged in, the window will close automatically</li>
            <li>Your Messenger conversations will begin syncing</li>
          </ol>
        </div>

        <div className="text-center">
          <button
            onClick={initiateManualLogin}
            className="text-xs text-muted-foreground hover:text-foreground underline"
          >
            Connect manually via chat
          </button>
        </div>
      </div>
    );
  }

  // Browser extension flow
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground text-center">
        Connect your Facebook Messenger account to sync messages.
      </p>

      {extensionInstalled === false && (
        <div className="p-4 rounded-lg border-2 border-dashed border-blue-300 bg-blue-50/50 space-y-3">
          <div className="flex items-center gap-2 text-blue-800">
            <CuteDownloadIcon className="h-5 w-5" />
            <span className="font-medium">Browser Extension Required</span>
          </div>
          <p className="text-xs text-blue-700">
            The AppMeee Connector extension is required to connect Messenger.
          </p>
          <div className="text-xs text-blue-700 space-y-1">
            <p className="font-medium">To install:</p>
            <ol className="list-decimal list-inside space-y-0.5">
              <li>
                Open{" "}
                <code className="bg-blue-100 px-1 rounded">
                  chrome://extensions
                </code>
              </li>
              <li>Enable &quot;Developer mode&quot; (top right)</li>
              <li>Click &quot;Load unpacked&quot;</li>
              <li>
                Select the{" "}
                <code className="bg-blue-100 px-1 rounded">
                  apps/browser-extension
                </code>{" "}
                folder
              </li>
            </ol>
          </div>
          <Button
            variant="outline"
            onClick={initiateManualLogin}
            className="w-full"
          >
            <FacebookMessengerIcon className="mr-2 h-4 w-4" />
            Connect Manually via Chat
          </Button>
        </div>
      )}

      {extensionInstalled && (
        <>
          <Button
            onClick={openFacebook}
            className="w-full bg-blue-600 hover:bg-blue-700"
            size="lg"
          >
            <CuteExternalLinkIcon className="mr-2 h-5 w-5" />
            Open Facebook Messenger
          </Button>
          <div className="p-3 rounded-lg bg-blue-50 text-blue-800 text-sm">
            <p className="font-medium">How it works:</p>
            <ol className="list-decimal list-inside mt-1 space-y-1 text-blue-700 text-xs">
              <li>Click the button above to open Facebook</li>
              <li>Log in to your account (if needed)</li>
              <li>Click the blue &quot;Send to AppMeee&quot; button</li>
              <li>Your credentials will be sent here automatically</li>
            </ol>
          </div>
        </>
      )}

      {extensionInstalled === null && (
        <div className="flex justify-center py-4">
          <CuteLoaderIcon className="h-6 w-6 animate-spin text-blue-600" />
        </div>
      )}

      <div className="text-center">
        <button
          onClick={initiateManualLogin}
          className="text-xs text-muted-foreground hover:text-foreground underline"
        >
          Connect manually via chat
        </button>
      </div>
    </div>
  );
}
