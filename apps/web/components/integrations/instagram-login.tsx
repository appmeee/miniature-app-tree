"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  CuteLoaderIcon,
  CuteAlertIcon,
  CuteDownloadIcon,
  CuteExternalLinkIcon,
} from "@/components/icons/cute-icons";
import { InstagramIcon } from "@/components/icons/channel-icons";
import { useMatrixBridges } from "@/components/providers/matrix/providers/matrix-bridges-provider";
import { useMatrixCore } from "@/components/providers/matrix/core-provider";

interface InstagramLoginProps {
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
  sessionid?: string;
  csrftoken?: string;
  mid?: string;
  ig_did?: string;
  ds_user_id?: string;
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
// The bridge expects a JSON object after starting the `login instagram` flow
function buildCookieJson(creds: {
  sessionid?: string;
  csrftoken?: string;
  mid?: string;
  ig_did?: string;
  ds_user_id?: string;
}): string {
  const cookieObj: Record<string, string> = {};
  if (creds.sessionid) cookieObj.sessionid = creds.sessionid;
  if (creds.csrftoken) cookieObj.csrftoken = creds.csrftoken;
  if (creds.mid) cookieObj.mid = creds.mid;
  if (creds.ig_did) cookieObj.ig_did = creds.ig_did;
  if (creds.ds_user_id) cookieObj.ds_user_id = creds.ds_user_id;
  return JSON.stringify(cookieObj);
}

export function InstagramLogin({ onSuccess, onError }: InstagramLoginProps) {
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
    sessionid: string;
    csrftoken: string;
    mid: string;
    ig_did: string;
    ds_user_id: string;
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
      !window.electronAPI?.instagram
    )
      return;

    const cleanups: Array<() => void> = [];

    const successCleanup = window.electronAPI.instagram.onLoginSuccess(
      (data) => {
        console.log("[InstagramLogin] Electron login success");
        if (data.sessionid) {
          setPendingCredentials({
            sessionid: data.sessionid,
            csrftoken: data.csrftoken || "",
            mid: data.mid || "",
            ig_did: data.ig_did || "",
            ds_user_id: data.ds_user_id || "",
          });
        } else {
          console.error(
            "[InstagramLogin] Invalid credentials - missing sessionid",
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

    const errorCleanup = window.electronAPI.instagram.onLoginError((data) => {
      console.log("[InstagramLogin] Electron login error:", data.error);
      setState({ status: "error", error: data.error });
      onErrorRef.current(data.error);
    });
    if (errorCleanup) cleanups.push(errorCleanup);

    const cancelCleanup = window.electronAPI.instagram.onLoginCancelled(() => {
      console.log("[InstagramLogin] Electron login cancelled");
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
        console.log("[InstagramLogin] Extension detected via postMessage");
        setExtensionInstalled(true);
        window.removeEventListener("message", handleExtensionResponse);
      }
    };

    window.addEventListener("message", handleExtensionResponse);
    window.postMessage({ type: "APPMEEE_EXTENSION_PING" }, "*");

    const timeout = setTimeout(() => {
      window.removeEventListener("message", handleExtensionResponse);
      if (!detected) {
        console.log("[InstagramLogin] No extension detected");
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
      if (event.data.platform !== "instagram") return;

      console.log("[InstagramLogin] Credentials ready signal received");

      const nonce = event.data.nonce;
      if (!nonce) {
        console.error("[InstagramLogin] No nonce in credential-ready event");
        return;
      }

      try {
        const response = await retrieveCredentialsSecurely(nonce);
        if (response.sessionid) {
          console.log("[InstagramLogin] Credentials retrieved successfully");
          setPendingCredentials({
            sessionid: response.sessionid,
            csrftoken: response.csrftoken || "",
            mid: response.mid || "",
            ig_did: response.ig_did || "",
            ds_user_id: response.ds_user_id || "",
          });
        } else {
          console.error(
            "[InstagramLogin] Invalid credentials - missing sessionid",
          );
        }
      } catch (err) {
        console.error(
          "[InstagramLogin] Secure credential retrieval failed:",
          err,
        );
      }
    };

    window.addEventListener("message", handleCredentialsReady);
    return () => window.removeEventListener("message", handleCredentialsReady);
  }, []);

  // Check for #connect=instagram on page load (redirect flow)
  useEffect(() => {
    if (typeof window === "undefined") return;

    const hash = window.location.hash.slice(1);
    if (!hash) return;

    const hashParams = new URLSearchParams(hash);
    if (hashParams.get("connect") !== "instagram") return;

    const nonce = hashParams.get("nonce");
    window.history.replaceState(
      {},
      "",
      window.location.pathname + window.location.search,
    );

    if (!nonce) {
      console.error(
        "[InstagramLogin] No nonce provided for credential retrieval",
      );
      return;
    }

    const doRetrieve = async () => {
      await new Promise((resolve) => setTimeout(resolve, 100));

      try {
        const response = await retrieveCredentialsSecurely(nonce);
        if (response.sessionid) {
          setPendingCredentials({
            sessionid: response.sessionid,
            csrftoken: response.csrftoken || "",
            mid: response.mid || "",
            ig_did: response.ig_did || "",
            ds_user_id: response.ds_user_id || "",
          });
        } else {
          console.error(
            "[InstagramLogin] Invalid credentials - missing sessionid",
          );
        }
      } catch (err) {
        console.error(
          "[InstagramLogin] Secure credential retrieval failed:",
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
      "[InstagramLogin] Processing credentials, Matrix is connected",
    );
    setState((s) => ({ ...s, status: "connecting" }));
    const credentials = pendingCredentials;
    setPendingCredentials(null);

    (async () => {
      try {
        if (!credentials.sessionid) {
          const errorMsg = "Missing required Instagram cookies (sessionid)";
          setState({ status: "error", error: errorMsg });
          onErrorRef.current(errorMsg);
          return;
        }

        const cookieJson = buildCookieJson(credentials);

        console.log("[InstagramLogin] Starting flow-based login:", {
          hasSessionId: !!credentials.sessionid,
          hasCsrfToken: !!credentials.csrftoken,
          hasMid: !!credentials.mid,
          hasIgDid: !!credentials.ig_did,
          hasDsUserId: !!credentials.ds_user_id,
        });

        // Step 1: Start the Instagram cookie login flow
        const step1 = await sendBridgeCommandRef.current(
          "instagram",
          "login instagram",
        );
        console.log("[InstagramLogin] Step 1 (login instagram) response:", step1);

        // Step 2: Send cookies as JSON object
        const bridgeResponse = await sendBridgeCommandRef.current(
          "instagram",
          cookieJson,
        );

        console.log("[InstagramLogin] Step 2 (cookies JSON) response:", bridgeResponse);

        if (bridgeResponse && !bridgeResponse.toLowerCase().includes("error")) {
          const usernameMatch = bridgeResponse.match(
            /logged in as\s+([^\s]+)/i,
          );
          setBridgeConnectedRef.current(
            "instagram",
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
          await sendBridgeCommandRef.current("instagram", "cancel");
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
    if (!window.electronAPI?.instagram) return;

    setState({ status: "connecting", error: null });
    try {
      const result = await window.electronAPI.instagram.startBrowserLogin();
      if (result.success && result.sessionid) {
        setPendingCredentials({
          sessionid: result.sessionid,
          csrftoken: result.csrftoken || "",
          mid: result.mid || "",
          ig_did: result.ig_did || "",
          ds_user_id: result.ds_user_id || "",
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

  // Open Instagram for extension flow
  const openInstagram = useCallback(() => {
    window.open("https://www.instagram.com/", "_blank");
  }, []);

  // Manual login via bridge command
  const initiateManualLogin = useCallback(async () => {
    setState({ status: "connecting", error: null });

    try {
      await sendBridgeCommandRef.current("instagram", "login");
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
        <CuteLoaderIcon className="h-8 w-8 animate-spin text-pink-600" />
        <p className="text-sm text-muted-foreground">
          Waiting for Matrix connection...
        </p>
      </div>
    );
  }

  if (state.status === "connecting") {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <CuteLoaderIcon className="h-8 w-8 animate-spin text-pink-600" />
        <p className="text-sm text-muted-foreground">
          Connecting to Instagram...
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
          onClick={inElectron ? startElectronLogin : openInstagram}
          className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700"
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
        <CuteLoaderIcon className="h-6 w-6 animate-spin text-pink-600" />
      </div>
    );
  }

  // Electron desktop flow
  if (inElectron) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground text-center">
          Connect your Instagram account to sync messages.
        </p>

        <Button
          onClick={startElectronLogin}
          className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700"
          size="lg"
        >
          <InstagramIcon className="mr-2 h-5 w-5" />
          Log in with Instagram
        </Button>

        <div className="p-3 rounded-lg bg-pink-50 text-pink-800 text-sm">
          <p className="font-medium">How it works:</p>
          <ol className="list-decimal list-inside mt-1 space-y-1 text-pink-700 text-xs">
            <li>Click the button above to open the Instagram login window</li>
            <li>Log in to your Instagram account</li>
            <li>Once logged in, the window will close automatically</li>
            <li>Your messages will begin syncing</li>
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
        Connect your Instagram account to sync messages.
      </p>

      {extensionInstalled === false && (
        <div className="p-4 rounded-lg border-2 border-dashed border-pink-300 bg-pink-50/50 space-y-3">
          <div className="flex items-center gap-2 text-pink-800">
            <CuteDownloadIcon className="h-5 w-5" />
            <span className="font-medium">Browser Extension Required</span>
          </div>
          <p className="text-xs text-pink-700">
            The AppMeee Connector extension is required to connect Instagram.
          </p>
          <div className="text-xs text-pink-700 space-y-1">
            <p className="font-medium">To install:</p>
            <ol className="list-decimal list-inside space-y-0.5">
              <li>
                Open{" "}
                <code className="bg-pink-100 px-1 rounded">
                  chrome://extensions
                </code>
              </li>
              <li>Enable &quot;Developer mode&quot; (top right)</li>
              <li>Click &quot;Load unpacked&quot;</li>
              <li>
                Select the{" "}
                <code className="bg-pink-100 px-1 rounded">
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
            <InstagramIcon className="mr-2 h-4 w-4" />
            Connect Manually via Chat
          </Button>
        </div>
      )}

      {extensionInstalled && (
        <>
          <Button
            onClick={openInstagram}
            className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700"
            size="lg"
          >
            <CuteExternalLinkIcon className="mr-2 h-5 w-5" />
            Open Instagram
          </Button>
          <div className="p-3 rounded-lg bg-pink-50 text-pink-800 text-sm">
            <p className="font-medium">How it works:</p>
            <ol className="list-decimal list-inside mt-1 space-y-1 text-pink-700 text-xs">
              <li>Click the button above to open Instagram</li>
              <li>Log in to your account (if needed)</li>
              <li>Click the &quot;Send to AppMeee&quot; button</li>
              <li>Your credentials will be sent here automatically</li>
            </ol>
          </div>
        </>
      )}

      {extensionInstalled === null && (
        <div className="flex justify-center py-4">
          <CuteLoaderIcon className="h-6 w-6 animate-spin text-pink-600" />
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
