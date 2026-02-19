"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  CuteLoaderIcon,
  CuteAlertIcon,
  CuteRefreshIcon,
} from "@/components/icons/cute-icons";
import { QRCodeSVG } from "qrcode.react";
import { useMatrixBridges } from "@/components/providers/matrix/providers/matrix-bridges-provider";
import { useMatrixCore } from "@/components/providers/matrix";
import { cn } from "@/lib/utils";
import { EncryptedMedia } from "@/components/conversation/encrypted-media";
import { createDebugLogger } from "@/lib/debug";

const log = createDebugLogger("WhatsApp");

// Convert mxc:// URL to HTTPS URL using Matrix media endpoint
function mxcToHttps(mxcUrl: string, homeserverUrl: string): string {
  if (!mxcUrl.startsWith("mxc://")) return mxcUrl;

  // mxc://server/mediaId -> https://homeserver/_matrix/media/v3/download/server/mediaId
  const parts = mxcUrl.replace("mxc://", "").split("/");
  const server = parts[0];
  const mediaId = parts.slice(1).join("/");

  // Remove trailing slash from homeserver URL
  const baseUrl = homeserverUrl.replace(/\/$/, "");
  return `${baseUrl}/_matrix/media/v3/download/${server}/${mediaId}`;
}

// Type for encrypted image data returned by bridge command handler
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
    hashes: {
      sha256: string;
    };
  };
  mimeType: string;
}

interface WhatsAppLoginProps {
  onSuccess: () => void;
  onError: (error: string) => void;
}

type LoginStatus =
  | "idle"
  | "requesting"
  | "showing_qr"
  | "waiting"
  | "success"
  | "error";
type DeviceType = "iphone" | "android";

// QR data can be raw text data, a plain image URL, or an encrypted image with decryption info
type QRData =
  | { type: "data"; value: string }
  | { type: "image"; value: string }
  | { type: "encrypted_image"; encryptedImageData: EncryptedImageData };

interface LoginState {
  status: LoginStatus;
  qrData: QRData | null;
  error: string | null;
}

export function WhatsAppLogin({ onSuccess, onError }: WhatsAppLoginProps) {
  const { sendBridgeCommand, setBridgeConnected, bridgeStatuses } =
    useMatrixBridges();
  const { client } = useMatrixCore();
  const [state, setState] = useState<LoginState>({
    status: "idle",
    qrData: null,
    error: null,
  });
  const [deviceType, setDeviceType] = useState<DeviceType>("iphone");
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Get homeserver URL for converting mxc:// URLs
  const homeserverUrl = client?.getHomeserverUrl?.() || "https://appmeee.local";

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  // Track if we've initialized
  const initializedRef = useRef(false);
  // Track if success was already handled (prevent duplicate triggers)
  const successHandledRef = useRef(false);

  // Listen for incoming Matrix messages from WhatsApp bot during login
  // This catches async "Successfully logged in" and "State update...CONNECTED" messages
  // Must handle E2EE: getContent() returns ciphertext, getClearContent() returns decrypted text
  useEffect(() => {
    if (!client || state.status === "success" || state.status === "idle")
      return;
    if (successHandledRef.current) return;

    const checkForSuccess = (event: {
      getSender?: () => string;
      getContent?: () => { body?: string };
      getClearContent?: () => { body?: string };
      isEncrypted?: () => boolean;
    }) => {
      if (successHandledRef.current) return;

      const sender = event.getSender?.() || "";
      if (!sender.toLowerCase().includes("whatsappbot")) return;

      // For E2EE messages, use getClearContent() to get decrypted body
      const body = event.isEncrypted?.()
        ? (event.getClearContent?.()?.body || "")
        : (event.getContent?.()?.body || "");

      if (!body) return;

      const lowerBody = body.toLowerCase();

      if (
        lowerBody.includes("successfully logged in") ||
        lowerBody.includes("logged in as") ||
        (lowerBody.includes("state update") && lowerBody.includes("connected"))
      ) {
        log.log("Detected login success from bot message");
        successHandledRef.current = true;

        const phoneMatch = body.match(/\+\d[\d\s-]+/);
        setBridgeConnected(
          "whatsapp",
          true,
          phoneMatch?.[0]?.replace(/[\s-]/g, ""),
        );
        setState({ status: "success", qrData: null, error: null });

        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        if (timeoutRef.current) clearTimeout(timeoutRef.current);

        onSuccess();
      }
    };

    // Listen for new timeline events (may still be encrypted)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (client as any).on?.("Room.timeline", checkForSuccess);
    // Also listen for decryption completions (fires after encrypted events are decrypted)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (client as any).on?.("Event.decrypted", checkForSuccess);

    return () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (client as any).removeListener?.("Room.timeline", checkForSuccess);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (client as any).removeListener?.("Event.decrypted", checkForSuccess);
    };
  }, [client, state.status, setBridgeConnected, onSuccess]);

  // Check if already connected on mount - only start login if not connected
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    const whatsappStatus = bridgeStatuses["whatsapp"];
    if (whatsappStatus?.connected) {
      log.log(" Already connected, skipping login flow");
      setState({ status: "success", qrData: null, error: null });
      onSuccess();
      return;
    }
    // Not connected - start login flow
    initiateLogin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Extract QR code data from bridge response
  const extractQRData = (response: string): QRData | null => {
    // Check if response is encrypted image JSON from the bridge command handler
    // Format: {"type":"encrypted_image","mxcUrl":"mxc://...","encryptionInfo":{...},"mimeType":"..."}
    if (
      response.startsWith("{") &&
      response.includes('"type":"encrypted_image"')
    ) {
      try {
        const parsed = JSON.parse(response) as EncryptedImageData;
        if (
          parsed.type === "encrypted_image" &&
          parsed.mxcUrl &&
          parsed.encryptionInfo
        ) {
          log.log(" Found encrypted QR image:", parsed.mxcUrl);
          return { type: "encrypted_image", encryptedImageData: parsed };
        }
      } catch (e) {
        log.warn(" Failed to parse encrypted image JSON:", e);
      }
    }

    // Check if response is an mxc image URL from the bridge
    if (response.startsWith("mxc_image:")) {
      const mxcUrl = response.replace("mxc_image:", "");
      log.log(" Found QR image URL:", mxcUrl);
      return { type: "image", value: mxcUrl };
    }

    // mautrix-whatsapp QR format: "2@BASE64,BASE64,BASE64,BASE64"
    // Example: "2@voSdVyE/cnwouFGo4ScZBD..."
    const whatsappQRMatch = response.match(/2@[A-Za-z0-9+/=,]+/);
    if (whatsappQRMatch) {
      log.log(
        " Found WhatsApp QR data:",
        whatsappQRMatch[0].substring(0, 50) + "...",
      );
      return { type: "data", value: whatsappQRMatch[0] };
    }

    // Fallback: long base64-like string (could be QR data)
    const base64Match = response.match(/[A-Za-z0-9+/=]{100,}/);
    if (base64Match) {
      return { type: "data", value: base64Match[0] };
    }

    // Check for URL (some bridges return image URLs)
    const urlMatch = response.match(/https?:\/\/[^\s"<>]+/);
    if (urlMatch) {
      return { type: "image", value: urlMatch[0] };
    }

    // If response looks like raw data (long string without spaces)
    if (response.length > 50 && !response.includes(" ")) {
      return { type: "data", value: response };
    }

    return null;
  };

  // Check bridge response for success indicators
  const checkLoginSuccess = useCallback(
    (response: string): boolean => {
      const lowerResponse = response.toLowerCase();
      // mautrix-whatsapp success indicators
      if (
        lowerResponse.includes("successfully logged in") ||
        lowerResponse.includes("logged in as") ||
        lowerResponse.includes("connected to whatsapp") ||
        (lowerResponse.includes("state update") &&
          lowerResponse.includes("connected")) ||
        (lowerResponse.includes("logged in") && lowerResponse.includes("+"))
      ) {
        // Extract phone number from response
        const phoneMatch = response.match(/\+\d[\d\s-]+/);
        log.log("Login successful");
        setBridgeConnected(
          "whatsapp",
          true,
          phoneMatch?.[0]?.replace(/[\s-]/g, ""),
        );
        setState({ status: "success", qrData: null, error: null });
        onSuccess();
        return true;
      }
      return false;
    },
    [setBridgeConnected, onSuccess],
  );

  // Detect login success by checking for WhatsApp portal rooms
  const checkForPortalRooms = useCallback((): {
    found: boolean;
    phoneNumber?: string;
  } => {
    if (!client) return { found: false };

    try {
      const rooms = client.getRooms();
      // Look for portal rooms with WhatsApp ghost users (format: @whatsapp_+1234567890:server)
      for (const room of rooms) {
        const members = room.getJoinedMembers();
        for (const member of members) {
          const userId = member.userId as string;
          // Match WhatsApp ghost user pattern
          const whatsappMatch = userId.match(/@whatsapp_(\+?\d+):/);
          if (whatsappMatch) {
            log.log(" Found portal room with WhatsApp user:", userId);
            return { found: true, phoneNumber: whatsappMatch[1] };
          }
        }
      }
    } catch (err) {
      log.warn(" Error checking portal rooms:", err);
    }
    return { found: false };
  }, [client]);

  // Track initial room count to detect new rooms
  const initialRoomCountRef = useRef<number | null>(null);

  // Poll for login completion using multiple detection methods
  const startPolling = useCallback(() => {
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);

    // Track initial state for comparison
    initialRoomCountRef.current = client?.getRooms().length ?? 0;

    let pollCount = 0;
    const maxPolls = 60; // 60 polls * 3s = 3 minutes
    let lastPingPoll = 0; // Track when we last sent ping

    const checkStatus = async () => {
      pollCount++;

      if (pollCount > maxPolls) {
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        setState((s) => ({
          ...s,
          status: "error",
          error: "Login timed out. Please try again.",
        }));
        return;
      }

      // Method 1: Check local bridge status (instant, no network)
      const status = bridgeStatuses["whatsapp"];
      if (status?.connected) {
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        setState({ status: "success", qrData: null, error: null });
        onSuccess();
        return;
      }

      // Method 2: Check for new portal rooms (instant, no network)
      // WhatsApp bridge creates portal rooms after successful login
      const portalCheck = checkForPortalRooms();
      if (portalCheck.found) {
        log.log("Detected login via portal room");
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        setBridgeConnected("whatsapp", true, portalCheck.phoneNumber);
        setState({ status: "success", qrData: null, error: null });
        onSuccess();
        return;
      }

      // Method 3: Check if room count increased significantly (instant, no network)
      const currentRoomCount = client?.getRooms().length ?? 0;
      if (
        initialRoomCountRef.current !== null &&
        currentRoomCount > initialRoomCountRef.current + 2
      ) {
        log.log("Room count increased, checking for portals");
        // Rooms increased, likely portal creation - recheck for portal rooms
        const secondCheck = checkForPortalRooms();
        if (secondCheck.found) {
          log.log("Confirmed login via room increase + portal detection");
          if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
          setBridgeConnected("whatsapp", true, secondCheck.phoneNumber);
          setState({ status: "success", qrData: null, error: null });
          onSuccess();
          return;
        }
      }

      // Method 4: Send ping command as fallback - only every 15 seconds (5 polls)
      // Local methods above should catch most logins, ping is just a backup
      if (pollCount - lastPingPoll >= 5) {
        lastPingPoll = pollCount;
        try {
          const response = await sendBridgeCommand("whatsapp", "ping");
          log.log(" Ping response:", response?.substring(0, 100));

          if (response && checkLoginSuccess(response)) {
            if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
            return;
          }
        } catch (err) {
          // Ignore polling errors - bridge might still be processing
          log.log(" Ping check failed (continuing):", err);
        }
      }
    };

    // Poll every 3 seconds (but ping only every 15s)
    pollIntervalRef.current = setInterval(checkStatus, 3000);

    timeoutRef.current = setTimeout(() => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      setState((s) => {
        if (s.status === "showing_qr" || s.status === "waiting") {
          return {
            ...s,
            status: "error",
            error: "QR code expired. Please try again.",
          };
        }
        return s;
      });
    }, 180000);
  }, [
    bridgeStatuses,
    onSuccess,
    sendBridgeCommand,
    checkLoginSuccess,
    checkForPortalRooms,
    client,
    setBridgeConnected,
  ]);

  // Initiate QR login
  const initiateLogin = useCallback(async () => {
    setState({ status: "requesting", qrData: null, error: null });

    try {
      log.log(" Sending login qr command to bridge...");
      const response = await sendBridgeCommand("whatsapp", "login qr");
      log.log(" Bridge response:", response);

      if (!response) {
        setState({
          status: "error",
          qrData: null,
          error: "No response from bridge",
        });
        onError("No response from bridge");
        return;
      }

      // Check if already logged in or just became logged in
      if (checkLoginSuccess(response)) {
        return; // checkLoginSuccess handles state updates
      }

      // Check for "already logged in" variations
      if (
        response.toLowerCase().includes("already logged in") ||
        response.toLowerCase().includes("already connected")
      ) {
        setState({ status: "success", qrData: null, error: null });
        const usernameMatch = response.match(/logged in (?:as |to )?([^\s]+)/i);
        setBridgeConnected("whatsapp", true, usernameMatch?.[1]);
        onSuccess();
        return;
      }

      const qrData = extractQRData(response);

      if (qrData) {
        setState({ status: "showing_qr", qrData, error: null });
        startPolling();
      } else if (response.toLowerCase().includes("error")) {
        setState({ status: "error", qrData: null, error: response });
        onError(response);
      } else {
        // Response doesn't contain recognizable QR data or error
        // Don't blindly encode it as QR - it's likely instruction text from the bridge.
        // The actual QR code should arrive as an encrypted image event.
        log.warn("Unrecognized bridge response (not QR data):", response.substring(0, 200));
        setState({
          status: "error",
          qrData: null,
          error: "No QR code received from bridge. Please try again.",
        });
        onError("No QR code received");
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to connect to bridge";
      log.error(" Error:", err);
      setState({ status: "error", qrData: null, error: message });
      onError(message);
    }
  }, [
    sendBridgeCommand,
    startPolling,
    onSuccess,
    onError,
    setBridgeConnected,
    checkLoginSuccess,
  ]);

  // Instructions based on device type
  const instructions =
    deviceType === "iphone"
      ? [
          "Open WhatsApp on your phone",
          'Tap "Settings" in the bottom right',
          'Tap "Linked Devices" → "Link device"',
          {
            text: "Scan the QR code below",
            subtext: "Grant WhatsApp camera access if prompted",
          },
        ]
      : [
          "Open WhatsApp on your phone",
          "Tap the three dots (⋮) in the top right",
          'Tap "Linked Devices" → "Link device"',
          {
            text: "Scan the QR code below",
            subtext: "Grant WhatsApp camera access if prompted",
          },
        ];

  // Render based on status
  if (state.status === "requesting") {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-3">
        <CuteLoaderIcon className="h-6 w-6 animate-spin text-green-600" />
        <p className="text-sm text-muted-foreground">
          Connecting to WhatsApp...
        </p>
      </div>
    );
  }

  if (state.status === "success") {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-3">
        <div className="w-12 h-12 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
          <svg
            className="h-6 w-6 text-green-600"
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
        <p className="font-medium text-green-700 dark:text-green-400">
          Connected successfully!
        </p>
      </div>
    );
  }

  if (state.status === "error") {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 text-sm">
          <CuteAlertIcon className="h-4 w-4 flex-shrink-0" />
          <span className="line-clamp-2">{state.error}</span>
        </div>

        <Button
          onClick={initiateLogin}
          className="w-full bg-green-600 hover:bg-green-700"
        >
          <CuteRefreshIcon className="mr-2 h-4 w-4" />
          Try Again
        </Button>
      </div>
    );
  }

  // Main QR code view (idle or showing_qr)
  return (
    <div className="space-y-2">
      {/* Device type toggle */}
      <div className="flex rounded-lg border border-border overflow-hidden">
        <button
          type="button"
          onClick={() => setDeviceType("iphone")}
          className={cn(
            "flex-1 py-1.5 text-sm font-medium transition-colors",
            deviceType === "iphone"
              ? "bg-green-600 text-white"
              : "bg-transparent text-muted-foreground hover:bg-muted",
          )}
        >
          iPhone
        </button>
        <button
          type="button"
          onClick={() => setDeviceType("android")}
          className={cn(
            "flex-1 py-1.5 text-sm font-medium transition-colors",
            deviceType === "android"
              ? "bg-green-600 text-white"
              : "bg-transparent text-muted-foreground hover:bg-muted",
          )}
        >
          Android
        </button>
      </div>

      {/* Instructions - compact */}
      <div className="space-y-1">
        {instructions.map((instruction, index) => (
          <div key={index} className="flex items-start gap-2">
            <div className="flex-shrink-0 w-5 h-5 rounded-full border border-border flex items-center justify-center text-xs text-muted-foreground">
              {index + 1}
            </div>
            <div>
              {typeof instruction === "string" ? (
                <p className="text-sm leading-5">{instruction}</p>
              ) : (
                <>
                  <p className="text-sm leading-5">{instruction.text}</p>
                  <p className="text-xs text-muted-foreground leading-4">
                    {instruction.subtext}
                  </p>
                </>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* QR Code - smaller */}
      {state.qrData ? (
        <div className="flex justify-center py-1">
          <div className="p-2 bg-white rounded-lg shadow-sm">
            {state.qrData.type === "encrypted_image" ? (
              // Display encrypted image using the EncryptedMedia component
              <EncryptedMedia
                mxcUrl={state.qrData.encryptedImageData.mxcUrl}
                encryptionInfo={state.qrData.encryptedImageData.encryptionInfo}
                mimeType={state.qrData.encryptedImageData.mimeType}
                alt="WhatsApp QR Code"
                matrixClient={client}
                className="w-[140px] h-[140px] rounded"
              />
            ) : state.qrData.type === "image" ? (
              // Display image from Matrix media server
              <img
                src={mxcToHttps(state.qrData.value, homeserverUrl)}
                alt="WhatsApp QR Code"
                width={140}
                height={140}
                className="rounded"
                onError={(e) => {
                  log.error(
                    " Failed to load QR image:",
                    state.qrData?.type === "image" ? state.qrData.value : "N/A",
                  );
                  // Try falling back to QRCodeSVG if image fails
                  (e.target as HTMLImageElement).style.display = "none";
                }}
              />
            ) : (
              // Generate QR code from data string
              <QRCodeSVG
                value={state.qrData.value}
                size={140}
                level="M"
                marginSize={0}
              />
            )}
          </div>
        </div>
      ) : (
        <div className="flex justify-center py-4">
          <CuteLoaderIcon className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}

      {/* Refresh button */}
      <div className="flex justify-center">
        <Button
          variant="ghost"
          size="sm"
          onClick={initiateLogin}
          className="text-muted-foreground text-xs h-7"
        >
          <CuteRefreshIcon className="mr-1.5 h-3 w-3" />
          Refresh QR Code
        </Button>
      </div>

      {/* Syncing note */}
      <p className="text-xs text-muted-foreground text-center border-t border-border pt-2">
        Keep WhatsApp open on your phone during initial sync.
      </p>
    </div>
  );
}
