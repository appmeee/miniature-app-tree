"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  CuteLoaderIcon,
  CuteAlertIcon,
  CuteDownloadIcon,
  CuteExternalLinkIcon,
} from "@/components/icons/cute-icons";
import { LinkedInIcon } from "@/components/icons/channel-icons";
import { useMatrixBridges } from "@/components/providers/matrix/providers/matrix-bridges-provider";
import { useMatrixCore } from "@/components/providers/matrix/core-provider";

interface LinkedInLoginProps {
  onSuccess: () => void;
  onError: (error: string) => void;
}

interface LoginState {
  status: "idle" | "connecting" | "success" | "error";
  error: string | null;
}

// Check if running in Electron
function isElectron(): boolean {
  return (
    typeof window !== "undefined" && window.electronAPI?.isElectron?.() === true
  );
}

// SECURITY: Retrieve credentials via MessageChannel (private point-to-point communication)
// Returns full headers required by mautrix-linkedin bridge
function retrieveCredentialsSecurely(nonce: string): Promise<{
  cookie_header?: string;
  x_li_track?: string;
  x_li_page_instance?: string;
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

    // Send request to content script via postMessage with MessageChannel port
    window.postMessage({ type: "APPMEEE_RETRIEVE_CREDENTIALS", nonce }, "*", [
      channel.port2,
    ]);
  });
}

export function LinkedInLogin({ onSuccess, onError }: LinkedInLoginProps) {
  const { sendBridgeCommand, setBridgeConnected } = useMatrixBridges();
  const { isConnected: matrixConnected } = useMatrixCore();

  const [state, setState] = useState<LoginState>({
    status: "idle",
    error: null,
  });
  const [extensionInstalled, setExtensionInstalled] = useState<boolean | null>(
    null,
  );
  // LinkedIn credentials with full headers required by mautrix-linkedin bridge
  const [pendingCredentials, setPendingCredentials] = useState<{
    cookie_header: string;
    x_li_track: string;
    x_li_page_instance: string;
  } | null>(null);
  const [inElectron, setInElectron] = useState<boolean | null>(null);

  // Store callback refs to avoid triggering effect on every render
  const sendBridgeCommandRef = useRef(sendBridgeCommand);
  const setBridgeConnectedRef = useRef(setBridgeConnected);
  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  sendBridgeCommandRef.current = sendBridgeCommand;
  setBridgeConnectedRef.current = setBridgeConnected;
  onSuccessRef.current = onSuccess;
  onErrorRef.current = onError;

  // Check if running in Electron
  useEffect(() => {
    setInElectron(isElectron());
  }, []);

  // Set up Electron event listeners for LinkedIn login
  useEffect(() => {
    if (
      !inElectron ||
      typeof window === "undefined" ||
      !window.electronAPI?.linkedin
    )
      return;

    const cleanups: Array<() => void> = [];

    // Handle successful login
    const successCleanup = window.electronAPI.linkedin.onLoginSuccess(
      (data) => {
        console.log("[LinkedInLogin] Electron login success");
        // Validate credentials - need cookie_header at minimum
        if (data.cookie_header) {
          setPendingCredentials({
            cookie_header: data.cookie_header,
            x_li_track: data.x_li_track || "",
            x_li_page_instance: data.x_li_page_instance || "",
          });
        } else {
          console.error(
            "[LinkedInLogin] Invalid credentials - missing cookie_header",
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

    // Handle login error
    const errorCleanup = window.electronAPI.linkedin.onLoginError((data) => {
      console.log("[LinkedInLogin] Electron login error:", data.error);
      setState({ status: "error", error: data.error });
      onErrorRef.current(data.error);
    });
    if (errorCleanup) cleanups.push(errorCleanup);

    // Handle login cancelled
    const cancelCleanup = window.electronAPI.linkedin.onLoginCancelled(() => {
      console.log("[LinkedInLogin] Electron login cancelled");
      setState({ status: "idle", error: null });
    });
    if (cancelCleanup) cleanups.push(cancelCleanup);

    return () => {
      cleanups.forEach((cleanup) => cleanup());
    };
  }, [inElectron]);

  // Check if extension is installed via postMessage (only in browser mode)
  useEffect(() => {
    // Skip extension check in Electron mode
    if (inElectron === true) {
      setExtensionInstalled(false);
      return;
    }
    if (inElectron === null) return; // Still detecting environment

    let detected = false;

    const handleExtensionResponse = (event: MessageEvent) => {
      if (event.data?.type === "APPMEEE_EXTENSION_PONG" && !detected) {
        detected = true;
        console.log("[LinkedInLogin] Extension detected via postMessage");
        setExtensionInstalled(true);
        window.removeEventListener("message", handleExtensionResponse);
      }
    };

    window.addEventListener("message", handleExtensionResponse);
    window.postMessage({ type: "APPMEEE_EXTENSION_PING" }, "*");

    const timeout = setTimeout(() => {
      window.removeEventListener("message", handleExtensionResponse);
      if (!detected) {
        console.log("[LinkedInLogin] No extension detected");
        setExtensionInstalled(false);
      }
    }, 500);

    return () => {
      window.removeEventListener("message", handleExtensionResponse);
      clearTimeout(timeout);
    };
  }, [inElectron]);

  // Listen for credential-ready signal via postMessage
  useEffect(() => {
    if (typeof window === "undefined") return;

    const handleCredentialsReady = async (event: MessageEvent) => {
      if (event.data?.type !== "APPMEEE_CREDENTIALS_READY") return;
      if (event.data.platform !== "linkedin") return;

      console.log("[LinkedInLogin] Credentials ready signal received");

      const nonce = event.data.nonce;
      if (!nonce) {
        console.error("[LinkedInLogin] No nonce in credential-ready event");
        return;
      }

      try {
        const response = await retrieveCredentialsSecurely(nonce);
        if (response.cookie_header) {
          console.log("[LinkedInLogin] Credentials retrieved successfully");
          setPendingCredentials({
            cookie_header: response.cookie_header,
            x_li_track: response.x_li_track || "",
            x_li_page_instance: response.x_li_page_instance || "",
          });
        } else {
          console.error(
            "[LinkedInLogin] Invalid credentials - missing cookie_header",
          );
        }
      } catch (err) {
        console.error(
          "[LinkedInLogin] Secure credential retrieval failed:",
          err,
        );
      }
    };

    window.addEventListener("message", handleCredentialsReady);
    return () => window.removeEventListener("message", handleCredentialsReady);
  }, []);

  // Check for #connect=linkedin on page load (redirect flow)
  useEffect(() => {
    if (typeof window === "undefined") return;

    const hash = window.location.hash.slice(1);
    if (!hash) return;

    const hashParams = new URLSearchParams(hash);
    if (hashParams.get("connect") !== "linkedin") return;

    const nonce = hashParams.get("nonce");
    window.history.replaceState(
      {},
      "",
      window.location.pathname + window.location.search,
    );

    if (!nonce) {
      console.error(
        "[LinkedInLogin] No nonce provided for credential retrieval",
      );
      return;
    }

    const doRetrieve = async () => {
      await new Promise((resolve) => setTimeout(resolve, 100));

      try {
        const response = await retrieveCredentialsSecurely(nonce);
        if (response.cookie_header) {
          setPendingCredentials({
            cookie_header: response.cookie_header,
            x_li_track: response.x_li_track || "",
            x_li_page_instance: response.x_li_page_instance || "",
          });
        } else {
          console.error(
            "[LinkedInLogin] Invalid credentials - missing cookie_header",
          );
        }
      } catch (err) {
        console.error(
          "[LinkedInLogin] Secure credential retrieval failed:",
          err,
        );
      }
    };

    doRetrieve();
  }, []);

  // Process pending credentials when Matrix is ready
  useEffect(() => {
    if (!pendingCredentials || !matrixConnected) return;

    console.log("[LinkedInLogin] Processing credentials, Matrix is connected");
    setState((s) => ({ ...s, status: "connecting" }));
    const credentials = pendingCredentials;
    setPendingCredentials(null);

    (async () => {
      try {
        if (!credentials.cookie_header) {
          const errorMsg = "Missing required LinkedIn cookie header";
          setState({ status: "error", error: errorMsg });
          onErrorRef.current(errorMsg);
          return;
        }

        // Validate cookie_header contains JSESSIONID before sending
        if (!credentials.cookie_header.includes("JSESSIONID")) {
          const errorMsg =
            "LinkedIn cookie is missing JSESSIONID. Please log in to LinkedIn again and retry.";
          setState({ status: "error", error: errorMsg });
          onErrorRef.current(errorMsg);
          return;
        }

        // Build JSON with FULL qualified field IDs as keys
        // mautrix-linkedin SubmitCookies expects map[string]string keyed by full field IDs
        // Only include fields that have values - empty fields fail validation
        const fields: Record<string, string> = {
          "fi.mau.linkedin.login.cookie_header": credentials.cookie_header,
        };
        if (credentials.x_li_track) {
          fields["fi.mau.linkedin.login.x_li_track"] = credentials.x_li_track;
        }
        if (credentials.x_li_page_instance) {
          fields["fi.mau.linkedin.login.x_li_page_instance"] =
            credentials.x_li_page_instance;
        }
        const cookieJson = JSON.stringify(fields);

        console.log("[LinkedInLogin] Starting flow-based login:", {
          cookieHeaderLength: credentials.cookie_header.length,
          hasJSESSIONID: credentials.cookie_header.includes("JSESSIONID"),
          hasLiAt: credentials.cookie_header.includes("li_at"),
          hasXLiTrack: !!credentials.x_li_track,
          hasXLiPageInstance: !!credentials.x_li_page_instance,
        });

        // Step 1: Start the cookies login flow
        const step1 = await sendBridgeCommandRef.current(
          "linkedin",
          "login cookies",
        );
        console.log("[LinkedInLogin] Step 1 (login cookies) response:", step1);

        // Wait for bridge to fully enter the login flow
        await new Promise((resolve) => setTimeout(resolve, 1500));

        // Step 2: Send all three fields as JSON with full qualified field IDs
        const bridgeResponse = await sendBridgeCommandRef.current(
          "linkedin",
          cookieJson,
        );
        console.log("[LinkedInLogin] Step 2 (credentials) response:", bridgeResponse);

        if (bridgeResponse && !bridgeResponse.toLowerCase().includes("error")) {
          const usernameMatch = bridgeResponse.match(
            /logged in as\s+([^\s]+)/i,
          );
          setBridgeConnectedRef.current("linkedin", true, usernameMatch?.[1]);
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
          await sendBridgeCommandRef.current("linkedin", "cancel");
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
    if (!window.electronAPI?.linkedin) return;

    setState({ status: "connecting", error: null });
    try {
      const result = await window.electronAPI.linkedin.startBrowserLogin();
      if (result.success && result.cookie_header) {
        // Credentials returned directly - new format with headers
        setPendingCredentials({
          cookie_header: result.cookie_header,
          x_li_track: result.x_li_track || "",
          x_li_page_instance: result.x_li_page_instance || "",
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

  // Open LinkedIn for extension flow
  const openLinkedIn = useCallback(() => {
    window.open("https://www.linkedin.com/messaging/", "_blank");
  }, []);

  // Manual login via bridge command
  const initiateManualLogin = useCallback(async () => {
    setState({ status: "connecting", error: null });

    try {
      // This sends the 'login cookies' command which prompts the user in Matrix
      await sendBridgeCommandRef.current("linkedin", "login cookies");

      // The bridge will respond with instructions - user needs to provide cookies manually
      setState({ status: "idle", error: null });
      // Don't call onSuccess here - user needs to complete the manual flow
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
          Connecting to LinkedIn...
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
          onClick={openLinkedIn}
          className="w-full bg-blue-700 hover:bg-blue-800"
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
          Connect your LinkedIn account to sync messages.
        </p>

        <Button
          onClick={startElectronLogin}
          className="w-full bg-blue-700 hover:bg-blue-800"
          size="lg"
        >
          <LinkedInIcon className="mr-2 h-5 w-5" />
          Log in with LinkedIn
        </Button>

        <div className="p-3 rounded-lg bg-blue-50 text-blue-800 text-sm">
          <p className="font-medium">How it works:</p>
          <ol className="list-decimal list-inside mt-1 space-y-1 text-blue-700 text-xs">
            <li>Click the button above to open the LinkedIn login window</li>
            <li>Log in to your LinkedIn account</li>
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
        Connect your LinkedIn account to sync messages.
      </p>

      {extensionInstalled === false && (
        <div className="p-4 rounded-lg border-2 border-dashed border-blue-300 bg-blue-50/50 space-y-3">
          <div className="flex items-center gap-2 text-blue-800">
            <CuteDownloadIcon className="h-5 w-5" />
            <span className="font-medium">Browser Extension Required</span>
          </div>
          <p className="text-xs text-blue-700">
            The AppMeee Connector extension is required to connect LinkedIn.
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
            <LinkedInIcon className="mr-2 h-4 w-4" />
            Connect Manually via Chat
          </Button>
        </div>
      )}

      {extensionInstalled && (
        <>
          <Button
            onClick={openLinkedIn}
            className="w-full bg-blue-700 hover:bg-blue-800"
            size="lg"
          >
            <CuteExternalLinkIcon className="mr-2 h-5 w-5" />
            Open LinkedIn
          </Button>
          <div className="p-3 rounded-lg bg-blue-50 text-blue-800 text-sm">
            <p className="font-medium">How it works:</p>
            <ol className="list-decimal list-inside mt-1 space-y-1 text-blue-700 text-xs">
              <li>Click the button above to open LinkedIn</li>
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
