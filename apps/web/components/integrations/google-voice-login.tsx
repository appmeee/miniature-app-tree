"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import {
  CuteLoaderIcon,
  CuteAlertIcon,
  CuteRefreshIcon,
  CuteExternalLinkIcon,
} from "@/components/icons/cute-icons";
import { useMatrixBridges } from "@/components/providers/matrix/providers/matrix-bridges-provider";
import { useMatrixCore } from "@/components/providers/matrix";
import { createDebugLogger } from "@/lib/debug";

const log = createDebugLogger("GoogleVoice");

interface GoogleVoiceLoginProps {
  onSuccess: () => void;
  onError: (error: string) => void;
}

type LoginStatus =
  | "idle"
  | "requesting"
  | "showing_url"
  | "waiting"
  | "success"
  | "error";

interface LoginState {
  status: LoginStatus;
  loginUrl: string | null;
  error: string | null;
}

export function GoogleVoiceLogin({ onSuccess, onError }: GoogleVoiceLoginProps) {
  const { sendBridgeCommand, setBridgeConnected, bridgeStatuses } =
    useMatrixBridges();
  const { client } = useMatrixCore();
  const [state, setState] = useState<LoginState>({
    status: "idle",
    loginUrl: null,
    error: null,
  });
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const initializedRef = useRef(false);
  const successHandledRef = useRef(false);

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
      if (!sender.toLowerCase().includes("gvoicebot")) return;

      const lowerBody = body.toLowerCase();
      if (
        lowerBody.includes("successfully logged in") ||
        lowerBody.includes("logged in as")
      ) {
        log.log("Detected login success from bot message");
        successHandledRef.current = true;
        const nameMatch = body.match(/logged in as\s+(.+)/i);
        setBridgeConnected("googlevoice", true, nameMatch?.[1]?.trim());
        setState({ status: "success", loginUrl: null, error: null });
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

    const status = bridgeStatuses["googlevoice"];
    if (status?.connected) {
      setState({ status: "success", loginUrl: null, error: null });
      onSuccess();
      return;
    }
    initiateLogin();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const checkLoginSuccess = useCallback(
    (response: string): boolean => {
      const lower = response.toLowerCase();
      if (
        lower.includes("successfully logged in") ||
        lower.includes("logged in as")
      ) {
        const nameMatch = response.match(/logged in as\s+(.+)/i);
        setBridgeConnected("googlevoice", true, nameMatch?.[1]?.trim());
        setState({ status: "success", loginUrl: null, error: null });
        onSuccess();
        return true;
      }
      return false;
    },
    [setBridgeConnected, onSuccess],
  );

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

      const status = bridgeStatuses["googlevoice"];
      if (status?.connected) {
        if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
        setState({ status: "success", loginUrl: null, error: null });
        onSuccess();
        return;
      }

      if (pollCount - lastPingPoll >= 5) {
        lastPingPoll = pollCount;
        try {
          const response = await sendBridgeCommand("googlevoice", "ping");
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
        if (s.status === "showing_url" || s.status === "waiting") {
          return { ...s, status: "error", error: "Login timed out. Please try again." };
        }
        return s;
      });
    }, 300000); // 5 min timeout for OAuth
  }, [bridgeStatuses, onSuccess, sendBridgeCommand, checkLoginSuccess]);

  const initiateLogin = useCallback(async () => {
    setState({ status: "requesting", loginUrl: null, error: null });
    try {
      const response = await sendBridgeCommand("googlevoice", "login");
      if (!response) {
        setState({ status: "error", loginUrl: null, error: "No response from bridge" });
        onError("No response from bridge");
        return;
      }

      if (checkLoginSuccess(response)) return;

      if (response.toLowerCase().includes("already logged in") || response.toLowerCase().includes("already connected")) {
        setState({ status: "success", loginUrl: null, error: null });
        setBridgeConnected("googlevoice", true);
        onSuccess();
        return;
      }

      // Extract Google OAuth URL from response
      const urlMatch = response.match(/https?:\/\/[^\s"<>]+/);
      if (urlMatch) {
        setState({ status: "showing_url", loginUrl: urlMatch[0], error: null });
        startPolling();
      } else {
        setState({ status: "error", loginUrl: null, error: "Could not extract login URL from bridge response" });
        onError("Could not extract login URL");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to connect to bridge";
      setState({ status: "error", loginUrl: null, error: message });
      onError(message);
    }
  }, [sendBridgeCommand, startPolling, onSuccess, onError, setBridgeConnected, checkLoginSuccess]);

  if (state.status === "requesting") {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-3">
        <CuteLoaderIcon className="h-6 w-6 animate-spin text-green-600" />
        <p className="text-sm text-muted-foreground">Connecting to Google Voice...</p>
      </div>
    );
  }

  if (state.status === "success") {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-3">
        <div className="w-12 h-12 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
          <svg className="h-6 w-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <p className="font-medium text-green-700 dark:text-green-400">Connected successfully!</p>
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
        <Button onClick={initiateLogin} className="w-full bg-green-600 hover:bg-green-700">
          <CuteRefreshIcon className="mr-2 h-4 w-4" />
          Try Again
        </Button>
      </div>
    );
  }

  // OAuth URL view
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-start gap-2">
          <div className="flex-shrink-0 w-5 h-5 rounded-full border border-border flex items-center justify-center text-xs text-muted-foreground">
            1
          </div>
          <p className="text-sm leading-5">Click the button below to open Google sign-in</p>
        </div>
        <div className="flex items-start gap-2">
          <div className="flex-shrink-0 w-5 h-5 rounded-full border border-border flex items-center justify-center text-xs text-muted-foreground">
            2
          </div>
          <p className="text-sm leading-5">Log in with your Google account</p>
        </div>
        <div className="flex items-start gap-2">
          <div className="flex-shrink-0 w-5 h-5 rounded-full border border-border flex items-center justify-center text-xs text-muted-foreground">
            3
          </div>
          <p className="text-sm leading-5">Return here after completing sign-in</p>
        </div>
      </div>

      {state.loginUrl ? (
        <Button
          className="w-full bg-green-600 hover:bg-green-700"
          onClick={() => window.open(state.loginUrl!, "_blank")}
        >
          <CuteExternalLinkIcon className="mr-2 h-4 w-4" />
          Sign in with Google
        </Button>
      ) : (
        <div className="flex justify-center py-4">
          <CuteLoaderIcon className="h-5 w-5 animate-spin text-muted-foreground" />
        </div>
      )}

      <div className="flex justify-center">
        <Button variant="ghost" size="sm" onClick={initiateLogin} className="text-muted-foreground text-xs h-7">
          <CuteRefreshIcon className="mr-1.5 h-3 w-3" />
          Start Over
        </Button>
      </div>

      <p className="text-xs text-muted-foreground text-center border-t border-border pt-2">
        Your Google Voice calls and texts will sync after sign-in.
      </p>
    </div>
  );
}
