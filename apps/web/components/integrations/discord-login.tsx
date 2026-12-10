"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  CuteLoaderIcon,
  CuteAlertIcon,
  CuteRefreshIcon,
  CuteSmartphoneIcon,
  CuteMonitorIcon,
  CuteDownloadIcon,
  CuteExternalLinkIcon,
} from "@/components/icons/cute-icons";
import { QRCodeSVG } from "qrcode.react";
import { useMatrixBridges } from "@/components/providers/matrix/providers/matrix-bridges-provider";
import { useMatrixCore } from "@/components/providers/matrix/core-provider";
import { EncryptedMedia } from "@/components/conversation/encrypted-media";

interface DiscordLoginProps {
  onSuccess: () => void;
  onError: (error: string) => void;
  /** Skip guild selection after login */
  skipGuildSelection?: boolean;
  /** Show only guild management UI (for already connected users) */
  manageOnly?: boolean;
}

interface EncryptedImageData {
  type: "encrypted_image";
  mxcUrl: string;
  encryptionInfo: {
    key: {
      kty: string;
      key_ops: string[];
      alg: string;
      k: string;
      ext: boolean;
    };
    iv: string;
    hashes: { sha256: string };
  };
  mimeType: string;
}

interface QRLoginState {
  qrUrl: string | null;
  encryptedQr: EncryptedImageData | null;
  status:
    | "idle"
    | "loading"
    | "showing_qr"
    | "waiting"
    | "success"
    | "guild_selection"
    | "error"
    | "browser_login"
    | "connecting";
  error: string | null;
}

interface DiscordGuild {
  id: string;
  name: string;
  bridged: boolean;
  loading?: boolean;
}

interface GuildLimitState {
  limit: number; // -1 = unlimited
  planName: string;
  loaded: boolean;
}

// Check if we're running in Electron
const isElectron =
  typeof window !== "undefined" && window.electronAPI?.isElectron?.();

// SECURITY: Retrieve credentials via MessageChannel (private point-to-point communication)
// This is CSP-compliant and XSS-resistant - response only goes to the caller
function retrieveCredentialsSecurely(
  nonce: string,
): Promise<{ token?: string; error?: string }> {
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

export function DiscordLogin({
  onSuccess,
  onError,
  skipGuildSelection = false,
  manageOnly = false,
}: DiscordLoginProps) {
  const { sendBridgeCommand, setBridgeConnected } = useMatrixBridges();
  const { isConnected: matrixConnected, client } = useMatrixCore();

  const handleLoginSuccess = useCallback(async () => {
    // Fetch guild status from API (which queries Matrix bridge + DB preferences)
    try {
      console.log("[Discord Login] Fetching guild status from API...");
      const response = await fetch("/api/integrations/discord/guilds");

      if (response.ok) {
        const data = await response.json();
        console.log("[Discord Login] Guilds from API:", data);

        if (data.guilds && Array.isArray(data.guilds)) {
          // Map API response to component state
          // Use syncEnabled from DB as the "bridged" state for the UI
          const mappedGuilds = data.guilds.map(
            (g: {
              id: string;
              name: string;
              syncEnabled?: boolean;
              bridged?: boolean;
            }) => ({
              id: g.id,
              name: g.name,
              bridged: g.syncEnabled ?? g.bridged ?? false,
            }),
          );
          console.log(`[Discord Login] Found ${mappedGuilds.length} guilds`);
          setGuilds(mappedGuilds);
        }
      } else {
        // Fallback to encrypted bridge command if API fails
        console.warn(
          "[Discord Login] API fetch failed, falling back to bridge command...",
        );
        const guildsResponse = await sendBridgeCommand(
          "discord",
          "guilds status",
        );
        console.log("[Discord Login] Guilds status response:", guildsResponse);

        const guilds: { id: string; name: string; bridged: boolean }[] = [];
        const lines = guildsResponse.split("\n");
        for (const line of lines) {
          const match = line.match(/^\*\s+(.+?)\s+\(`(\d+)`\)\s+-\s+(.+)$/);
          if (match) {
            const bridgingStatus = match[3].toLowerCase();
            guilds.push({
              name: match[1].trim(),
              id: match[2],
              bridged: !bridgingStatus.includes("never"),
            });
          }
        }
        console.log(
          `[Discord Login] Found ${guilds.length} guilds from bridge`,
        );
        setGuilds(guilds);
      }
    } catch (err) {
      // Don't block login success on guild fetch failure
      console.warn("[Discord Login] Guild fetch failed (non-blocking):", err);
    }

    if (skipGuildSelection) {
      onSuccess();
    } else {
      setState((s) => ({ ...s, status: "guild_selection" }));
    }
  }, [skipGuildSelection, onSuccess, sendBridgeCommand]);
  const [state, setState] = useState<QRLoginState>({
    qrUrl: null,
    encryptedQr: null,
    status: manageOnly ? "guild_selection" : "idle",
    error: null,
  });
  const [guilds, setGuilds] = useState<DiscordGuild[]>([]);
  const [guildLimit, setGuildLimit] = useState<GuildLimitState>({
    limit: 3, // Default to free tier limit
    planName: "Free",
    loaded: false,
  });
  // Default to extension for web users - QR is only a backup if extension not installed
  const [loginMethod, setLoginMethod] = useState<
    "browser" | "qr" | "extension"
  >(isElectron ? "browser" : "extension");
  const [extensionInstalled, setExtensionInstalled] = useState<boolean | null>(
    null,
  );
  const [pendingCredentials, setPendingCredentials] = useState<{
    token: string;
  } | null>(null);

  // Compute current bridged count
  const bridgedCount = guilds.filter((g) => g.bridged).length;
  const isAtLimit = guildLimit.limit !== -1 && bridgedCount >= guildLimit.limit;
  const isUnlimited = guildLimit.limit === -1;

  // Toggle guild sync - updates DB AND bridges in Matrix when enabling
  const handleToggleGuild = useCallback(
    async (guildId: string, shouldBridge: boolean) => {
      const guild = guilds.find((g) => g.id === guildId);
      if (!guild) return;

      // Set loading state for this guild
      setGuilds((prev) =>
        prev.map((g) => (g.id === guildId ? { ...g, loading: true } : g)),
      );

      try {
        console.log(
          `[Discord Login] ${shouldBridge ? "Enabling" : "Disabling"} sync for guild ${guildId}...`,
        );

        // Call API which enforces plan limits server-side and updates DB
        const response = await fetch("/api/integrations/discord/guilds", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            guildId,
            syncEnabled: shouldBridge,
            name: guild.name,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          // Handle plan limit reached
          if (response.status === 403 && data.limit) {
            console.log(
              `[Discord Login] Plan limit reached: ${data.current}/${data.limit}`,
            );
            setGuildLimit({
              limit: data.limit,
              planName: data.planName || guildLimit.planName,
              loaded: true,
            });
          }
          throw new Error(data.error || "Failed to update guild");
        }

        console.log(`[Discord Login] Guild sync updated successfully:`, data);

        // If enabling, also bridge the guild in Matrix to create rooms
        if (shouldBridge && matrixConnected) {
          try {
            console.log(
              `[Discord Login] Bridging guild ${guildId} in Matrix...`,
            );
            const bridgeResponse = await sendBridgeCommand(
              "discord",
              `guilds bridge ${guildId} --entire`,
            );
            console.log(`[Discord Login] Bridge response:`, bridgeResponse);
          } catch (bridgeErr) {
            console.warn(
              `[Discord Login] Bridge command failed (non-blocking):`,
              bridgeErr,
            );
            // Don't fail the whole operation - DB is updated, bridge may already exist
          }
        }

        // Update guild state on success
        setGuilds((prev) =>
          prev.map((g) =>
            g.id === guildId
              ? { ...g, bridged: shouldBridge, loading: false }
              : g,
          ),
        );
      } catch (err) {
        console.error(
          `[Discord Login] Failed to ${shouldBridge ? "enable" : "disable"} sync for guild:`,
          err,
        );
        // Clear loading state on error
        setGuilds((prev) =>
          prev.map((g) => (g.id === guildId ? { ...g, loading: false } : g)),
        );
      }
    },
    [guilds, guildLimit.planName, matrixConnected, sendBridgeCommand],
  );

  // Check if extension is installed via postMessage (doesn't require EXTENSION_ID)
  useEffect(() => {
    if (isElectron) {
      setExtensionInstalled(false);
      return;
    }

    let detected = false;

    // Try postMessage detection first (works without knowing extension ID)
    const handleExtensionResponse = (event: MessageEvent) => {
      if (event.data?.type === "APPMEEE_EXTENSION_PONG" && !detected) {
        detected = true;
        console.log("[DiscordLogin] Extension detected via postMessage");
        setExtensionInstalled(true);
        setLoginMethod("extension");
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
        console.log("[DiscordLogin] No extension detected");
        setExtensionInstalled(false);
      }
    }, 500);

    return () => {
      window.removeEventListener("message", handleExtensionResponse);
      clearTimeout(timeout);
    };
  }, []); // Empty deps - only run once on mount

  // SECURITY: Listen for credential-ready signal via postMessage (crosses content script isolation)
  // Then retrieve via secure MessageChannel to content script's isolated world
  useEffect(() => {
    if (typeof window === "undefined" || isElectron) return;

    const handleCredentialsReady = async (event: MessageEvent) => {
      if (event.data?.type !== "APPMEEE_CREDENTIALS_READY") return;
      if (event.data.platform !== "discord") return;

      console.log(
        "[DiscordLogin] Credentials ready signal received via postMessage",
      );

      // SECURITY: Get nonce from event (sent by content script, not URL)
      const nonce = event.data.nonce;
      if (!nonce) {
        console.error("[DiscordLogin] No nonce in credential-ready event");
        return;
      }

      // SECURITY: Retrieve via MessageChannel (private point-to-point, not broadcast)
      try {
        const response = await retrieveCredentialsSecurely(nonce);
        if (response.token) {
          console.log("[DiscordLogin] Credentials retrieved successfully");
          setPendingCredentials({ token: response.token });
        }
      } catch (err) {
        console.error(
          "[DiscordLogin] Secure credential retrieval failed:",
          err,
        );
      }
    };

    window.addEventListener("message", handleCredentialsReady);
    return () => window.removeEventListener("message", handleCredentialsReady);
  }, []);

  // SECURITY: Check for #connect=discord on page load (redirect flow)
  // Fragment is read and cleared immediately before any XSS can execute
  useEffect(() => {
    if (typeof window === "undefined" || isElectron) return;

    // SECURITY: Read from fragment (#), not query params (?)
    // Fragments are not sent to server and can be cleared instantly
    const hash = window.location.hash.slice(1);
    if (!hash) return;

    const hashParams = new URLSearchParams(hash);
    if (hashParams.get("connect") !== "discord") return;

    const nonce = hashParams.get("nonce");

    // SECURITY: Clear fragment IMMEDIATELY before any other code runs
    window.history.replaceState(
      {},
      "",
      window.location.pathname + window.location.search,
    );

    if (!nonce) {
      console.error(
        "[DiscordLogin] No nonce provided for credential retrieval",
      );
      return;
    }

    // SECURITY: Retrieve via secure MessageChannel (not broadcast)
    const doRetrieve = async () => {
      // Wait for content script to be ready
      await new Promise((resolve) => setTimeout(resolve, 100));

      try {
        const response = await retrieveCredentialsSecurely(nonce);
        if (response.token) {
          setPendingCredentials({ token: response.token });
        }
      } catch (err) {
        console.error(
          "[DiscordLogin] Secure credential retrieval failed:",
          err,
        );
      }
    };

    doRetrieve();
  }, []);

  // Store callback refs to avoid triggering effect on every render
  const sendBridgeCommandRef = useRef(sendBridgeCommand);
  const setBridgeConnectedRef = useRef(setBridgeConnected);
  const handleLoginSuccessRef = useRef(handleLoginSuccess);
  const onErrorRef = useRef(onError);
  sendBridgeCommandRef.current = sendBridgeCommand;
  setBridgeConnectedRef.current = setBridgeConnected;
  handleLoginSuccessRef.current = handleLoginSuccess;
  onErrorRef.current = onError;

  // Process pending credentials when Matrix is ready
  useEffect(() => {
    if (!pendingCredentials || !matrixConnected) return;

    console.log("[DiscordLogin] Processing credentials, Matrix is connected");
    setState((s) => ({ ...s, status: "connecting" }));
    const credentials = pendingCredentials;
    setPendingCredentials(null);

    (async () => {
      try {
        const bridgeResponse = await sendBridgeCommandRef.current(
          "discord",
          `login-token user ${credentials.token}`,
        );

        if (bridgeResponse && !bridgeResponse.toLowerCase().includes("error")) {
          const usernameMatch = bridgeResponse.match(
            /logged in as\s+([^\s]+)/i,
          );
          setBridgeConnectedRef.current("discord", true, usernameMatch?.[1]);
          handleLoginSuccessRef.current();
        } else {
          setState({
            qrUrl: null,
            encryptedQr: null,
            status: "error",
            error: bridgeResponse || "Bridge login failed",
          });
          onErrorRef.current(bridgeResponse || "Bridge login failed");
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Failed to connect";
        setState({ qrUrl: null, encryptedQr: null, status: "error", error: message });
        onErrorRef.current(message);
      }
    })();
  }, [pendingCredentials, matrixConnected]);

  // Open Discord for extension flow
  const openDiscord = useCallback(() => {
    window.open("https://discord.com/channels/@me", "_blank");
  }, []);

  // Browser-based login (Electron only)
  const initiateBrowserLogin = useCallback(async () => {
    if (!window.electronAPI?.discord) {
      setState({
        qrUrl: null,
        encryptedQr: null,
        status: "error",
        error: "Browser login requires the desktop app",
      });
      return;
    }

    setState({ qrUrl: null, encryptedQr: null, status: "browser_login", error: null });

    try {
      const result = await window.electronAPI.discord.startBrowserLogin();

      if (result.success && result.token) {
        // Send the token to the Discord bridge via Matrix
        console.log(
          "[Discord Login] Token captured, sending to bridge via Matrix...",
        );

        try {
          // login-token requires type: user, bot, or oauth
          // For browser login with user token, use "user"
          const bridgeResponse = await sendBridgeCommand(
            "discord",
            `login-token user ${result.token}`,
          );
          console.log("[Discord Login] Bridge response:", bridgeResponse);

          if (
            bridgeResponse &&
            !bridgeResponse.toLowerCase().includes("error")
          ) {
            // Extract username from bridge response (e.g., "Logged in as username#1234")
            const usernameMatch = bridgeResponse.match(
              /logged in as\s+([^\s]+)/i,
            );
            const username = usernameMatch?.[1];
            // Set bridge status to connected so sidebar shows connected
            setBridgeConnected("discord", true, username);
            handleLoginSuccess();
          } else {
            setState({
              qrUrl: null,
              encryptedQr: null,
              status: "error",
              error: bridgeResponse || "Bridge login failed",
            });
            onError(bridgeResponse || "Bridge login failed");
          }
        } catch (bridgeErr) {
          const bridgeMessage =
            bridgeErr instanceof Error
              ? bridgeErr.message
              : "Failed to send token to bridge";
          console.error("[Discord Login] Bridge error:", bridgeErr);
          setState({ qrUrl: null, encryptedQr: null, status: "error", error: bridgeMessage });
          onError(bridgeMessage);
        }
      } else if (result.success) {
        // Token capture succeeded but no token returned (shouldn't happen)
        setState({
          qrUrl: null,
          encryptedQr: null,
          status: "error",
          error: "No token received from login",
        });
        onError("No token received from login");
      } else {
        setState({
          qrUrl: null,
          encryptedQr: null,
          status: "error",
          error: result.error || "Login failed",
        });
        onError(result.error || "Login failed");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Login failed";
      setState({ qrUrl: null, encryptedQr: null, status: "error", error: message });
      onError(message);
    }
  }, [onSuccess, onError, sendBridgeCommand, setBridgeConnected]);

  // QR code login - uses encrypted Matrix commands (required by bridge)
  const initiateQRLogin = useCallback(async () => {
    console.log("[Discord QR] initiateQRLogin called", {
      matrixConnected,
      loginMethod,
      extensionInstalled,
      currentStatus: state.status,
    });

    // Check Matrix connection first
    if (!matrixConnected) {
      const errorMsg =
        "Matrix connection required for QR login. Go to Settings → Integrations → Matrix to connect first.";
      setState({
        qrUrl: null,
        encryptedQr: null,
        status: "error",
        error: errorMsg,
      });
      onError(errorMsg);
      return;
    }

    setState({ qrUrl: null, encryptedQr: null, status: "loading", error: null });

    try {
      // Use client-side encrypted command (bridge requires encryption)
      console.log(
        "[Discord QR] Sending login-qr command via encrypted Matrix...",
      );
      const response = await sendBridgeCommand("discord", "login-qr");
      console.log("[Discord QR] Bridge response:", response);

      // The bridge sends an m.image with the QR URL in the body field
      // Response formats:
      // 1. Plain URL: "https://discord.com/ra/..." or "https://discordapp.com/ra/..."
      // 2. Instructions + URL: "Open Discord... https://discord.com/ra/..."
      // 3. Encrypted image JSON: {"type":"encrypted_image","mxcUrl":"mxc://..."}

      let qrUrl: string | null = null;
      let encryptedQr: EncryptedImageData | null = null;

      // Check if it's encrypted image data (bridge sends QR as encrypted m.image in E2EE rooms)
      if (response.startsWith("{") && response.includes('"type":"encrypted_image"')) {
        try {
          const parsed = JSON.parse(response) as EncryptedImageData;
          if (parsed.type === "encrypted_image" && parsed.mxcUrl && parsed.encryptionInfo) {
            console.log("[Discord QR] Found encrypted QR image:", parsed.mxcUrl);
            encryptedQr = parsed;
          }
        } catch (e) {
          console.warn("[Discord QR] Failed to parse encrypted image JSON:", e);
        }
      }

      // Extract Discord remote auth URL from response (may be in body alongside or instead of image)
      const raMatch = response.match(
        /https:\/\/discord(?:app)?\.com\/ra\/[A-Za-z0-9_-]+/,
      );
      if (raMatch) {
        qrUrl = raMatch[0];
        console.log("[Discord QR] Extracted QR URL:", qrUrl);
      }

      if (encryptedQr || qrUrl) {
        console.log(
          "[Discord QR] Setting state to showing_qr",
          qrUrl ? `with URL: ${qrUrl}` : "with encrypted image",
        );
        setState({
          qrUrl,
          encryptedQr,
          status: "showing_qr",
          error: null,
        });
      } else {
        console.log("[Discord QR] No QR URL found in response:", response);
        // Check for error messages from bridge
        const responseLower = response.toLowerCase();
        if (responseLower.includes("already logged in")) {
          setState({
            qrUrl: null,
            encryptedQr: null,
            status: "error",
            error:
              "Already logged in to Discord. Use disconnect to log out first.",
          });
        } else if (
          responseLower.includes("error") ||
          responseLower.includes("failed")
        ) {
          setState({
            qrUrl: null,
            encryptedQr: null,
            status: "error",
            error: response,
          });
        } else {
          setState({
            qrUrl: null,
            encryptedQr: null,
            status: "error",
            error: "No QR code received from bridge. Try again.",
          });
        }
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to get QR code";
      console.error("[Discord QR] Error:", err);
      setState({ qrUrl: null, encryptedQr: null, status: "error", error: message });
      onError(message);
    }
  }, [matrixConnected, sendBridgeCommand, onError]);

  // Poll for login completion when showing QR (using encrypted Matrix commands)
  useEffect(() => {
    if (state.status !== "showing_qr") return;
    if (!matrixConnected) return;

    const pollInterval = setInterval(async () => {
      try {
        // Use ping command to check login status
        const response = await sendBridgeCommand("discord", "ping");
        const responseLower = response.toLowerCase();

        // Check for logged in status
        if (
          responseLower.includes("logged in as") ||
          responseLower.includes("connected as")
        ) {
          clearInterval(pollInterval);
          // Extract username from response
          const usernameMatch = response.match(/logged in as\s+([^\s]+)/i);
          setBridgeConnected("discord", true, usernameMatch?.[1]);
          handleLoginSuccess();
        }
      } catch {
        // Ignore polling errors - user might still be scanning
      }
    }, 3000); // Poll every 3 seconds

    // QR codes typically expire after 2 minutes
    const timeout = setTimeout(() => {
      clearInterval(pollInterval);
      setState((s) => {
        if (s.status === "showing_qr") {
          return {
            ...s,
            status: "error",
            error: "QR code expired. Please try again.",
          };
        }
        return s;
      });
    }, 120000);

    return () => {
      clearInterval(pollInterval);
      clearTimeout(timeout);
    };
  }, [
    state.status,
    matrixConnected,
    sendBridgeCommand,
    setBridgeConnected,
    handleLoginSuccess,
  ]);

  // Auto-start QR login only when extension is confirmed not installed
  // Extension detection takes 500ms, so wait for that to complete first
  useEffect(() => {
    if (loginMethod === "browser" && isElectron) {
      // Don't auto-start browser login - let user click the button
    } else if (loginMethod === "qr" && state.status === "idle") {
      // Auto-start QR whenever user switches to QR mode and we're idle
      // This works whether extension is installed or not - respects user choice
      initiateQRLogin();
    }
  }, [loginMethod, state.status, initiateQRLogin]);

  // Fetch subscription info to get guild limit when entering guild selection
  useEffect(() => {
    if (state.status !== "guild_selection" || guildLimit.loaded) return;

    const fetchSubscription = async () => {
      try {
        const response = await fetch("/api/billing/subscription");
        if (response.ok) {
          const data = await response.json();
          setGuildLimit({
            limit: data.discordGuildsAllowed ?? 3,
            planName: data.plan?.name ?? "Free",
            loaded: true,
          });
        }
      } catch (err) {
        console.warn("[Discord Login] Failed to fetch subscription info:", err);
        // Keep default limit on error
        setGuildLimit((prev) => ({ ...prev, loaded: true }));
      }
    };

    fetchSubscription();
  }, [state.status, guildLimit.loaded]);

  // Track loading and error state for manageOnly mode
  const [manageOnlyLoading, setManageOnlyLoading] = useState(manageOnly);
  const [manageOnlyError, setManageOnlyError] = useState<string | null>(null);
  const fetchingGuildsRef = useRef(false); // Prevent multiple simultaneous fetches

  // Helper to parse guilds from bridge response (same as handleLoginSuccess)
  const parseGuildsFromBridge = useCallback((response: string) => {
    const guilds: { id: string; name: string; bridged: boolean }[] = [];
    const lines = response.split("\n");
    for (const line of lines) {
      // Format: "* Guild Name (`123456789`) - bridging status"
      const match = line.match(/^\*\s+(.+?)\s+\(`(\d+)`\)\s+-\s+(.+)$/);
      if (match) {
        const bridgingStatus = match[3].toLowerCase();
        guilds.push({
          name: match[1].trim(),
          id: match[2],
          bridged: !bridgingStatus.includes("never"),
        });
      }
    }
    return guilds;
  }, []);

  // Wait for Discord login to be ready (ping until we get "logged in as")
  const waitForLogin = useCallback(
    async (maxAttempts = 5): Promise<boolean> => {
      for (let i = 0; i < maxAttempts; i++) {
        try {
          console.log(
            `[Discord Login] Checking login status (attempt ${i + 1}/${maxAttempts})...`,
          );
          const pingResponse = await sendBridgeCommand("discord", "ping");
          console.log("[Discord Login] Ping response:", pingResponse);

          const responseLower = pingResponse.toLowerCase();
          if (
            responseLower.includes("logged in as") ||
            responseLower.includes("connected as")
          ) {
            console.log("[Discord Login] Login confirmed!");
            return true;
          }

          if (responseLower.includes("not logged in")) {
            console.log("[Discord Login] Not logged in yet, waiting 2s...");
            await new Promise((resolve) => setTimeout(resolve, 2000));
            continue;
          }

          // Unknown response, assume logged in
          return true;
        } catch (err) {
          console.warn("[Discord Login] Ping failed:", err);
          await new Promise((resolve) => setTimeout(resolve, 2000));
        }
      }
      return false;
    },
    [sendBridgeCommand],
  );

  // Fetch guilds on mount when in manageOnly mode
  // Uses encrypted bridge command (same as handleLoginSuccess) because the API sends unencrypted
  // messages which the bridge can't read in encrypted rooms
  const fetchGuildsForManage = useCallback(async () => {
    // Prevent multiple simultaneous fetches
    if (fetchingGuildsRef.current) {
      console.log("[Discord Login] Already fetching guilds, skipping...");
      return;
    }
    fetchingGuildsRef.current = true;

    setManageOnlyLoading(true);
    setManageOnlyError(null);
    try {
      // First, wait for Discord login to be ready
      const isLoggedIn = await waitForLogin();
      if (!isLoggedIn) {
        throw new Error("Discord login timed out. Please try again.");
      }

      console.log(
        "[Discord Login] ManageOnly mode - fetching guilds via encrypted bridge command...",
      );

      // Use encrypted bridge command directly (same as handleLoginSuccess fallback)
      // The API endpoint sends unencrypted messages which fail in encrypted rooms
      const guildsResponse = await sendBridgeCommand(
        "discord",
        "guilds status",
      );
      console.log("[Discord Login] Bridge response:", guildsResponse);

      const bridgeGuilds = parseGuildsFromBridge(guildsResponse);
      console.log(
        `[Discord Login] Parsed ${bridgeGuilds.length} guilds from bridge`,
      );

      if (bridgeGuilds.length > 0) {
        // Now fetch stored preferences from DB via API
        let storedPrefs: Record<string, boolean> = {};
        try {
          const prefsResponse = await fetch("/api/integrations/discord/guilds");
          if (prefsResponse.ok) {
            const prefsData = await prefsResponse.json();
            if (prefsData.guilds && Array.isArray(prefsData.guilds)) {
              for (const g of prefsData.guilds) {
                storedPrefs[g.id] = g.syncEnabled ?? false;
              }
            }
          }
        } catch (e) {
          console.warn(
            "[Discord Login] Failed to fetch stored preferences:",
            e,
          );
        }

        const mappedGuilds = bridgeGuilds.map((g) => ({
          id: g.id,
          name: g.name,
          // Use stored preference if available, otherwise default to bridge status
          bridged: storedPrefs[g.id] ?? g.bridged,
        }));

        setGuilds(mappedGuilds);
        setManageOnlyError(null);
      } else {
        setManageOnlyError(
          "No servers found. Make sure Discord is connected and you have joined servers.",
        );
      }
    } catch (err) {
      console.warn("[Discord Login] Failed to fetch guilds:", err);
      setManageOnlyError(
        err instanceof Error
          ? err.message
          : "Failed to fetch servers. Check Matrix connection.",
      );
    } finally {
      setManageOnlyLoading(false);
      fetchingGuildsRef.current = false;
    }
  }, [sendBridgeCommand, parseGuildsFromBridge, waitForLogin]);

  useEffect(() => {
    // Wait for Matrix connection before fetching guilds
    if (!manageOnly || guilds.length > 0 || !matrixConnected) return;
    fetchGuildsForManage();
  }, [manageOnly, guilds.length, fetchGuildsForManage, matrixConnected]);

  // Loading state - waiting for Matrix connection
  if (pendingCredentials && !matrixConnected) {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <CuteLoaderIcon className="h-8 w-8 animate-spin text-indigo-600" />
        <p className="text-sm text-muted-foreground">
          Waiting for Matrix connection...
        </p>
      </div>
    );
  }

  if (state.status === "connecting") {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <CuteLoaderIcon className="h-8 w-8 animate-spin text-indigo-600" />
        <p className="text-sm text-muted-foreground">
          Connecting to Discord...
        </p>
      </div>
    );
  }

  if (state.status === "loading") {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <CuteLoaderIcon className="h-8 w-8 animate-spin text-indigo-600" />
        <p className="text-sm text-muted-foreground">Generating QR code...</p>
      </div>
    );
  }

  if (state.status === "browser_login") {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-4">
        <CuteLoaderIcon className="h-8 w-8 animate-spin text-indigo-600" />
        <p className="text-sm text-muted-foreground">
          Waiting for Discord login...
        </p>
        <p className="text-xs text-muted-foreground">
          A browser window has opened. Please log in to Discord.
        </p>
        <Button
          variant="outline"
          size="sm"
          onClick={() => window.electronAPI?.discord?.cancelLogin()}
        >
          Cancel
        </Button>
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
        {isElectron ? (
          <div className="flex gap-2">
            <Button
              onClick={initiateBrowserLogin}
              className="flex-1 bg-indigo-600 hover:bg-indigo-700"
            >
              <CuteMonitorIcon className="mr-2 h-4 w-4" />
              Browser Login
            </Button>
            <Button
              variant="outline"
              onClick={() => setLoginMethod("qr")}
              className="flex-1"
            >
              <CuteSmartphoneIcon className="mr-2 h-4 w-4" />
              QR Code
            </Button>
          </div>
        ) : (
          <Button
            onClick={initiateQRLogin}
            className="w-full bg-indigo-600 hover:bg-indigo-700"
          >
            <CuteRefreshIcon className="mr-2 h-4 w-4" />
            Try Again
          </Button>
        )}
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

  // Guild selection UI - shown after successful login
  if (state.status === "guild_selection") {
    return (
      <div className="space-y-4">
        {/* Success header */}
        <div className="flex flex-col items-center space-y-2">
          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center ring-2 ring-primary/20">
            <svg
              className="h-6 w-6 text-primary"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
          <p className="font-semibold text-primary">Discord Connected!</p>
        </div>

        {guilds.length > 0 ? (
          <div className="space-y-3">
            {/* Server count and limit indicator */}
            <div className="flex items-center justify-between px-1">
              <p className="text-sm font-medium text-foreground/80">
                Select servers to sync
              </p>
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-full transition-colors ${
                  isAtLimit
                    ? "bg-destructive/10 text-destructive"
                    : "bg-primary/10 text-primary"
                }`}
              >
                {isUnlimited
                  ? `${bridgedCount} synced`
                  : `${bridgedCount}/${guildLimit.limit}`}
              </span>
            </div>

            {/* At limit warning */}
            {isAtLimit && (
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-destructive/5 border border-destructive/20">
                <CuteAlertIcon className="h-4 w-4 text-destructive flex-shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed">
                  <p className="font-semibold text-destructive">
                    Server limit reached
                  </p>
                  <p className="text-muted-foreground mt-0.5">
                    Disable a server to add another, or{" "}
                    <a
                      href="/settings/billing"
                      className="underline font-semibold text-primary hover:text-primary/80 transition-colors"
                    >
                      upgrade your plan
                    </a>
                  </p>
                </div>
              </div>
            )}

            {/* Guild list with refined styling */}
            <div className="max-h-56 overflow-y-auto space-y-1.5 p-2 rounded-xl bg-muted/50 border border-border/50">
              {guilds.map((guild) => {
                // Disable toggle ON if at limit and not already bridged
                const cannotBridge = isAtLimit && !guild.bridged;

                return (
                  <button
                    key={guild.id}
                    onClick={() =>
                      !cannotBridge &&
                      handleToggleGuild(guild.id, !guild.bridged)
                    }
                    disabled={guild.loading || cannotBridge}
                    aria-label={`${guild.bridged ? "Disable" : "Enable"} sync for ${guild.name}`}
                    className={`
                      w-full flex items-center gap-3 p-3 rounded-lg border text-sm transition-all duration-200
                      ${
                        cannotBridge
                          ? "bg-muted/80 border-border/50 opacity-60 cursor-not-allowed"
                          : "bg-background hover:bg-muted/80 hover:border-border active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed"
                      }
                    `}
                  >
                    {/* Toggle switch - uses primary color when active (matches Switch component) */}
                    <div
                      role="switch"
                      aria-checked={guild.bridged}
                      className={`
                        relative w-9 h-5 rounded-full transition-all duration-200 flex-shrink-0 border-2 border-transparent
                        ${guild.bridged ? "bg-primary" : "bg-input"}
                        ${guild.loading || cannotBridge ? "opacity-50" : ""}
                      `}
                    >
                      <div
                        className={`
                        pointer-events-none block h-4 w-4 rounded-full bg-background shadow-lg transition-transform duration-200 flex items-center justify-center
                        ${guild.bridged ? "translate-x-4" : "translate-x-0"}
                      `}
                      >
                        {guild.loading && (
                          <CuteLoaderIcon className="w-3 h-3 animate-spin text-muted-foreground" />
                        )}
                      </div>
                    </div>

                    {/* Guild name */}
                    <span className="flex-1 text-left truncate font-medium text-foreground">
                      {guild.name}
                    </span>

                    {/* Status badge */}
                    <span
                      className={`
                      text-[11px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0 transition-colors
                      ${
                        guild.bridged
                          ? "bg-primary/10 text-primary"
                          : cannotBridge
                            ? "bg-destructive/10 text-destructive"
                            : "bg-muted text-muted-foreground"
                      }
                    `}
                    >
                      {guild.loading
                        ? guild.bridged
                          ? "Removing..."
                          : "Syncing..."
                        : guild.bridged
                          ? "Synced"
                          : cannotBridge
                            ? "Limit"
                            : "Off"}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground text-center">
              Toggle servers to control which messages sync to your inbox
            </p>
          </div>
        ) : manageOnlyLoading ? (
          <div className="flex flex-col items-center justify-center py-6 space-y-3">
            <CuteLoaderIcon className="h-6 w-6 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Loading servers...</p>
          </div>
        ) : manageOnlyError ? (
          <div className="space-y-3">
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-amber-50 border border-amber-200">
              <CuteAlertIcon className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="text-xs leading-relaxed">
                <p className="font-semibold text-amber-800">
                  Could not load servers
                </p>
                <p className="text-amber-700 mt-0.5">{manageOnlyError}</p>
              </div>
            </div>
            <Button
              variant="outline"
              className="w-full"
              onClick={fetchGuildsForManage}
            >
              <CuteRefreshIcon className="mr-2 h-4 w-4" />
              Retry
            </Button>
          </div>
        ) : (
          <div className="text-center py-4 space-y-3">
            <p className="text-sm text-muted-foreground">
              No Discord servers found
            </p>
            <p className="text-xs text-muted-foreground/70">
              Join a server on Discord to see it here
            </p>
            <Button variant="outline" size="sm" onClick={fetchGuildsForManage}>
              <CuteRefreshIcon className="mr-2 h-4 w-4" />
              Refresh
            </Button>
          </div>
        )}

        {/* Continue button - triggers sync in background and closes immediately */}
        <Button
          onClick={() => {
            // Trigger sync in background (don't await - it can take several minutes with many channels)
            const enabledGuilds = guilds.filter((g) => g.bridged);
            if (enabledGuilds.length > 0) {
              console.log(
                "[Discord Login] Triggering background sync for enabled guilds...",
              );
              // Fire-and-forget: sync happens in background, messages come through Matrix anyway
              fetch("/api/integrations/discord/sync", { method: "POST" })
                .then((res) =>
                  res.ok ? res.json() : Promise.reject(res.statusText),
                )
                .then((data) =>
                  console.log(
                    "[Discord Login] Background sync completed:",
                    data,
                  ),
                )
                .catch((err) =>
                  console.warn("[Discord Login] Background sync error:", err),
                );
            }
            // Dispatch event to refresh Discord sidebar immediately
            window.dispatchEvent(new CustomEvent("discord-guilds-updated"));
            onSuccess();
          }}
          className="w-full"
          disabled={guilds.some((g) => g.loading)}
        >
          {guilds.some((g) => g.loading) ? "Updating..." : "Continue"}
        </Button>
      </div>
    );
  }

  // Electron: Show browser login option as primary
  if (isElectron && (state.status === "idle" || loginMethod === "browser")) {
    return (
      <div className="space-y-4">
        <div className="text-center space-y-2">
          <p className="text-sm text-muted-foreground">
            Log in to Discord using your browser. This is the most reliable
            method.
          </p>
        </div>

        <Button
          onClick={initiateBrowserLogin}
          className="w-full bg-indigo-600 hover:bg-indigo-700"
          size="lg"
        >
          <CuteMonitorIcon className="mr-2 h-5 w-5" />
          Log in with Browser
        </Button>

        <div className="flex items-start gap-3 p-3 rounded-lg bg-blue-50 text-blue-800 text-sm">
          <CuteMonitorIcon className="h-5 w-5 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium">How it works:</p>
            <ol className="list-decimal list-inside mt-1 space-y-1 text-blue-700 text-xs">
              <li>Click the button above to open Discord</li>
              <li>Log in with your Discord account</li>
              <li>AppMeee will securely capture your session</li>
            </ol>
          </div>
        </div>

        <div className="text-center">
          <button
            onClick={() => setLoginMethod("qr")}
            className="text-xs text-muted-foreground hover:text-foreground underline"
          >
            Use QR code instead
          </button>
        </div>
      </div>
    );
  }

  // Web: Extension-based flow (primary for web users)
  // Only show extension flow if loginMethod is 'extension' - respect user's choice to use QR
  console.log("[Discord Login] Render decision:", {
    isElectron,
    loginMethod,
    extensionInstalled,
    status: state.status,
    qrUrl: state.qrUrl?.substring(0, 50),
  });

  if (!isElectron && loginMethod === "extension") {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground text-center">
          Connect your Discord account to sync messages.
        </p>

        {extensionInstalled === false && (
          <div className="p-4 rounded-lg border-2 border-dashed border-indigo-300 bg-indigo-50/50 space-y-3">
            <div className="flex items-center gap-2 text-indigo-800">
              <CuteDownloadIcon className="h-5 w-5" />
              <span className="font-medium">Browser Extension Required</span>
            </div>
            <p className="text-xs text-indigo-700">
              The AppMeee Connector extension is required to connect Discord and
              Slack.
            </p>
            <div className="text-xs text-indigo-700 space-y-1">
              <p className="font-medium">To install:</p>
              <ol className="list-decimal list-inside space-y-0.5">
                <li>
                  Open{" "}
                  <code className="bg-indigo-100 px-1 rounded">
                    chrome://extensions
                  </code>
                </li>
                <li>Enable &quot;Developer mode&quot; (top right)</li>
                <li>Click &quot;Load unpacked&quot;</li>
                <li>
                  Select the{" "}
                  <code className="bg-indigo-100 px-1 rounded">
                    apps/browser-extension
                  </code>{" "}
                  folder
                </li>
              </ol>
            </div>
            <Button
              variant="outline"
              onClick={() => {
                setLoginMethod("qr");
              }}
              className="w-full"
            >
              <CuteSmartphoneIcon className="mr-2 h-4 w-4" />
              Use QR Code Instead
            </Button>
          </div>
        )}

        {extensionInstalled && (
          <>
            <Button
              onClick={openDiscord}
              className="w-full bg-indigo-600 hover:bg-indigo-700"
              size="lg"
            >
              <CuteExternalLinkIcon className="mr-2 h-5 w-5" />
              Open Discord
            </Button>
            <div className="p-3 rounded-lg bg-indigo-50 text-indigo-800 text-sm">
              <p className="font-medium">How it works:</p>
              <ol className="list-decimal list-inside mt-1 space-y-1 text-indigo-700 text-xs">
                <li>Click the button above to open Discord</li>
                <li>Log in to your account (if needed)</li>
                <li>Click the purple &quot;Send to AppMeee&quot; button</li>
                <li>Your credentials will be sent here automatically</li>
              </ol>
            </div>
          </>
        )}

        {extensionInstalled === null && (
          <div className="flex justify-center py-4">
            <CuteLoaderIcon className="h-6 w-6 animate-spin text-indigo-600" />
          </div>
        )}

        <div className="text-center">
          <button
            onClick={() => setLoginMethod("qr")}
            className="text-xs text-muted-foreground hover:text-foreground underline"
          >
            Use QR code instead
          </button>
        </div>
      </div>
    );
  }

  // QR code login view
  console.log("[Discord Login] Rendering QR view:", {
    qrUrl: state.qrUrl,
    status: state.status,
  });

  return (
    <div className="space-y-4">
      <div className="text-center space-y-2">
        <p className="text-sm text-muted-foreground">
          Scan this QR code with the Discord mobile app to connect your account.
        </p>
      </div>

      {(state.qrUrl || state.encryptedQr) && (
        <div className="flex justify-center py-4">
          <div className="p-4 bg-white rounded-xl shadow-sm border">
            {state.encryptedQr && !state.qrUrl ? (
              <EncryptedMedia
                mxcUrl={state.encryptedQr.mxcUrl}
                encryptionInfo={state.encryptedQr.encryptionInfo}
                mimeType={state.encryptedQr.mimeType}
                alt="Discord QR Code"
                matrixClient={client}
                className="w-[200px] h-[200px] rounded"
              />
            ) : state.qrUrl ? (
              <QRCodeSVG
                value={state.qrUrl}
                size={200}
                level="M"
                includeMargin={false}
              />
            ) : null}
          </div>
        </div>
      )}

      <div className="flex items-start gap-3 p-3 rounded-lg bg-blue-50 text-blue-800 text-sm">
        <CuteSmartphoneIcon className="h-5 w-5 flex-shrink-0 mt-0.5" />
        <div>
          <p className="font-medium">How to scan:</p>
          <ol className="list-decimal list-inside mt-1 space-y-1 text-blue-700 text-xs">
            <li>Open Discord on your phone</li>
            <li>Tap your profile picture (bottom right)</li>
            <li>Tap the QR code icon (top right)</li>
            <li>Scan this code</li>
          </ol>
        </div>
      </div>

      <div className="flex items-start gap-3 p-3 rounded-lg bg-amber-50 text-amber-800 text-sm">
        <CuteAlertIcon className="h-5 w-5 flex-shrink-0 mt-0.5" />
        <div>
          <p className="font-medium">CAPTCHA may be required</p>
          <p className="text-amber-700 text-xs mt-1">
            QR login may trigger a CAPTCHA which isn&apos;t supported. If this
            happens, use the browser extension instead or disable your VPN.
          </p>
        </div>
      </div>

      <Button variant="outline" onClick={initiateQRLogin} className="w-full">
        <CuteRefreshIcon className="mr-2 h-4 w-4" />
        Generate New Code
      </Button>

      {isElectron && (
        <div className="text-center">
          <button
            onClick={() => setLoginMethod("browser")}
            className="text-xs text-muted-foreground hover:text-foreground underline"
          >
            Use browser login instead
          </button>
        </div>
      )}
    </div>
  );
}
