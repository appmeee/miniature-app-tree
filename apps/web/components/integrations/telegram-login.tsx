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
import { EncryptedMedia } from "@/components/conversation/encrypted-media";
import { createDebugLogger } from "@/lib/debug";

const log = createDebugLogger("Telegram");

interface EncryptedImageData {
  type: "encrypted_image";
  mxcUrl: string;
  encryptionInfo: {
    key: { kty: string; key_ops: string[]; alg: string; k: string; ext: boolean };
    iv: string;
    hashes: { sha256: string };
  };
  mimeType: string;
}

function mxcToHttps(mxcUrl: string, homeserverUrl: string): string {
  if (!mxcUrl.startsWith("mxc://")) return mxcUrl;
  const parts = mxcUrl.replace("mxc://", "").split("/");
  const server = parts[0];
  const mediaId = parts.slice(1).join("/");
  const baseUrl = homeserverUrl.replace(/\/$/, "");
  return `${baseUrl}/_matrix/media/v3/download/${server}/${mediaId}`;
}

interface TelegramLoginProps {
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

type QRData =
  | { type: "data"; value: string }
  | { type: "image"; value: string }
  | { type: "encrypted_image"; encryptedImageData: EncryptedImageData };

interface LoginState {
  status: LoginStatus;
  qrData: QRData | null;
  error: string | null;
}

export function TelegramLogin({ onSuccess, onError }: TelegramLoginProps) {
  const { sendBridgeCommand, setBridgeConnected, bridgeStatuses } =
    useMatrixBridges();
  const { client } = useMatrixCore();
  const [state, setState] = useState<LoginState>({
    status: "idle",
    qrData: null,
    error: null,
  });
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const initializedRef = useRef(false);
  const successHandledRef = useRef(false);

  const homeserverUrl = client?.getHomeserverUrl?.() || "https://appmeee.local";

  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  // Listen for bot messages indicating success
  useEffect(() => {
    if (!client || state.status === "success" || state.status === "idle") return;
    if (successHandledRef.current) return;

    const handleTimelineEvent = (event: {
      getSender?: () => string;
      getContent?: () => { body?: string };
    }) => {
      if (successHandledRef.current) return;
      const sender = event.getSender?.() || "";
      const body = event.getContent?.()?.body || "";
      if (!sender.toLowerCase().includes("telegrambot")) return;

      const lowerBody = body.toLowerCase();
      if (
        lowerBody.includes("successfully logged in") ||
        lowerBody.includes("logged in as")
      ) {
        log.log("Detected login success from bot message");
        successHandledRef.current = true;
        const nameMatch = body.match(/logged in as\s+(.+)/i);
        setBridgeConnected("telegram", true, nameMatch?.[1]?.trim());
        setState({ status: "success", qrData: null, error: null });
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        if (timeoutRef.current) clearTimeout(timeoutRef.current);
        onSuccess();
      }
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (client as any).on?.("Room.timeline", handleTimelineEvent);
    return () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (client as any).removeListener?.("Room.timeline", handleTimelineEvent);
    };
  }, [client, state.status, setBridgeConnected, onSuccess]);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    const status = bridgeStatuses["telegram"];
    if (status?.connected) {
      setState({ status: "success", qrData: null, error: null });
      onSuccess();
      return;
    }
    initiateLogin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const extractQRData = (response: string): QRData | null => {
    // Encrypted image from bridge
    if (response.startsWith("{") && response.includes('"type":"encrypted_image"')) {
      try {
        const parsed = JSON.parse(response) as EncryptedImageData;
        if (parsed.type === "encrypted_image" && parsed.mxcUrl && parsed.encryptionInfo) {
          return { type: "encrypted_image", encryptedImageData: parsed };
        }
      } catch {
        // fall through
      }
    }

    if (response.startsWith("mxc_image:")) {
      return { type: "image", value: response.replace("mxc_image:", "") };
    }

    // Telegram QR: tg://login?token=...
    const tgMatch = response.match(/tg:\/\/[^\s"]+/);
    if (tgMatch) return { type: "data", value: tgMatch[0] };

    // URL fallback
    const urlMatch = response.match(/https?:\/\/[^\s"<>]+/);
    if (urlMatch) return { type: "image", value: urlMatch[0] };

    // Base64-like QR data
    const base64Match = response.match(/[A-Za-z0-9+/=]{50,}/);
    if (base64Match) return { type: "data", value: base64Match[0] };

    if (response.length > 50 && !response.includes(" ")) {
      return { type: "data", value: response };
    }

    return null;
  };

  const checkLoginSuccess = useCallback(
    (response: string): boolean => {
      const lower = response.toLowerCase();
      if (
        lower.includes("successfully logged in") ||
        lower.includes("logged in as")
      ) {
        const nameMatch = response.match(/logged in as\s+(.+)/i);
        setBridgeConnected("telegram", true, nameMatch?.[1]?.trim());
        setState({ status: "success", qrData: null, error: null });
        onSuccess();
        return true;
      }
      return false;
    },
    [setBridgeConnected, onSuccess],
  );

  const checkForPortalRooms = useCallback((): boolean => {
    if (!client) return false;
    try {
      const rooms = client.getRooms();
      for (const room of rooms) {
        const members = room.getJoinedMembers();
        for (const member of members) {
          if (/@telegram_/.test(member.userId as string)) return true;
        }
      }
    } catch {
      // ignore
    }
    return false;
  }, [client]);

  const startPolling = useCallback(() => {
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    if (timeoutRef.current) clearTimeout(timeoutRef.current);

    let pollCount = 0;
    const maxPolls = 60;
    let lastPingPoll = 0;

    const checkStatus = async () => {
      pollCount++;
      if (pollCount > maxPolls) {
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        setState((s) => ({ ...s, status: "error", error: "Login timed out. Please try again." }));
        return;
      }

      const status = bridgeStatuses["telegram"];
      if (status?.connected) {
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        setState({ status: "success", qrData: null, error: null });
        onSuccess();
        return;
      }

      if (checkForPortalRooms()) {
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        setBridgeConnected("telegram", true);
        setState({ status: "success", qrData: null, error: null });
        onSuccess();
        return;
      }

      if (pollCount - lastPingPoll >= 5) {
        lastPingPoll = pollCount;
        try {
          const response = await sendBridgeCommand("telegram", "ping");
          if (response && checkLoginSuccess(response)) {
            if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
            return;
          }
        } catch {
          // ignore
        }
      }
    };

    pollIntervalRef.current = setInterval(checkStatus, 3000);
    timeoutRef.current = setTimeout(() => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      setState((s) => {
        if (s.status === "showing_qr" || s.status === "waiting") {
          return { ...s, status: "error", error: "QR code expired. Please try again." };
        }
        return s;
      });
    }, 180000);
  }, [bridgeStatuses, onSuccess, sendBridgeCommand, checkLoginSuccess, checkForPortalRooms, setBridgeConnected]);

  const initiateLogin = useCallback(async () => {
    setState({ status: "requesting", qrData: null, error: null });
    try {
      const response = await sendBridgeCommand("telegram", "login qr");
      if (!response) {
        setState({ status: "error", qrData: null, error: "No response from bridge" });
        onError("No response from bridge");
        return;
      }

      if (checkLoginSuccess(response)) return;

      if (response.toLowerCase().includes("already logged in") || response.toLowerCase().includes("already connected")) {
        setState({ status: "success", qrData: null, error: null });
        setBridgeConnected("telegram", true);
        onSuccess();
        return;
      }

      const qrData = extractQRData(response);
      if (qrData) {
        setState({ status: "showing_qr", qrData, error: null });
        startPolling();
      } else {
        setState({ status: "showing_qr", qrData: { type: "data", value: response.trim() }, error: null });
        startPolling();
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to connect to bridge";
      setState({ status: "error", qrData: null, error: message });
      onError(message);
    }
  }, [sendBridgeCommand, startPolling, onSuccess, onError, setBridgeConnected, checkLoginSuccess]);

  const instructions = [
    "Open Telegram on your phone",
    "Go to Settings → Devices",
    'Tap "Link Desktop Device"',
    "Scan the QR code below",
  ];

  if (state.status === "requesting") {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-3">
        <CuteLoaderIcon className="h-6 w-6 animate-spin text-sky-500" />
        <p className="text-sm text-muted-foreground">Connecting to Telegram...</p>
      </div>
    );
  }

  if (state.status === "success") {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-3">
        <div className="w-12 h-12 rounded-full bg-sky-100 dark:bg-sky-900/30 flex items-center justify-center">
          <svg className="h-6 w-6 text-sky-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <p className="font-medium text-sky-700 dark:text-sky-400">Connected successfully!</p>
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
        <Button onClick={initiateLogin} className="w-full bg-sky-500 hover:bg-sky-600">
          <CuteRefreshIcon className="mr-2 h-4 w-4" />
          Try Again
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="space-y-1">
        {instructions.map((instruction, index) => (
          <div key={index} className="flex items-start gap-2">
            <div className="flex-shrink-0 w-5 h-5 rounded-full border border-border flex items-center justify-center text-xs text-muted-foreground">
              {index + 1}
            </div>
            <p className="text-sm leading-5">{instruction}</p>
          </div>
        ))}
      </div>

      {state.qrData ? (
        <div className="flex justify-center py-1">
          <div className="p-2 bg-white rounded-lg shadow-sm">
            {state.qrData.type === "encrypted_image" ? (
              <EncryptedMedia
                mxcUrl={state.qrData.encryptedImageData.mxcUrl}
                encryptionInfo={state.qrData.encryptedImageData.encryptionInfo}
                mimeType={state.qrData.encryptedImageData.mimeType}
                alt="Telegram QR Code"
                matrixClient={client}
                className="w-[140px] h-[140px] rounded"
              />
            ) : state.qrData.type === "image" ? (
              <img
                src={mxcToHttps(state.qrData.value, homeserverUrl)}
                alt="Telegram QR Code"
                width={140}
                height={140}
                className="rounded"
              />
            ) : (
              <QRCodeSVG value={state.qrData.value} size={140} level="M" marginSize={0} />
            )}
          </div>
        </div>
      ) : (
        <div className="flex justify-center py-4">
          <CuteLoaderIcon className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}

      <div className="flex justify-center">
        <Button variant="ghost" size="sm" onClick={initiateLogin} className="text-muted-foreground text-xs h-7">
          <CuteRefreshIcon className="mr-1.5 h-3 w-3" />
          Refresh QR Code
        </Button>
      </div>

      <p className="text-xs text-muted-foreground text-center border-t border-border pt-2">
        Keep Telegram open on your phone during initial sync.
      </p>
    </div>
  );
}
