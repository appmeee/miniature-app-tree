"use client";

import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  CuteLoaderIcon,
  CuteCheckCircleIcon,
  CuteAlertIcon,
} from "@/components/icons/cute-icons";
import { useMatrixBridges } from "@/components/providers/matrix/providers/matrix-bridges-provider";

interface MessengerLoginProps {
  onSuccess: () => void;
  onError: (error: string) => void;
}

export function MessengerLogin({ onSuccess, onError }: MessengerLoginProps) {
  const { sendBridgeCommand } = useMatrixBridges();
  const [cookies, setCookies] = useState("");
  const [status, setStatus] = useState<
    "idle" | "connecting" | "success" | "error"
  >("idle");
  const [statusMessage, setStatusMessage] = useState("");

  const handleLogin = useCallback(async () => {
    if (!cookies.trim()) {
      onError("Please paste your Facebook cookies");
      return;
    }

    setStatus("connecting");
    setStatusMessage("Sending cookies to bridge...");

    try {
      const response = await sendBridgeCommand(
        "messenger",
        `login-cookie ${cookies.trim()}`,
      );

      if (
        response.toLowerCase().includes("error") ||
        response.toLowerCase().includes("failed")
      ) {
        setStatus("error");
        setStatusMessage(response);
        onError(response);
      } else {
        setStatus("success");
        setStatusMessage("Connected to Messenger!");
        onSuccess();
      }
    } catch (err) {
      setStatus("error");
      const message =
        err instanceof Error ? err.message : "Login failed";
      setStatusMessage(message);
      onError(message);
    }
  }, [cookies, sendBridgeCommand, onSuccess, onError]);

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
        <p className="font-medium mb-1">Cookie-based authentication</p>
        <p>
          Facebook Messenger requires browser cookies for authentication.
          Extract cookies from a logged-in Facebook session using a browser
          extension like &quot;Get cookies.txt&quot;.
        </p>
      </div>

      <Textarea
        placeholder="Paste your Facebook cookies here..."
        value={cookies}
        onChange={(e) => setCookies(e.target.value)}
        rows={4}
        className="font-mono text-xs"
        disabled={status === "connecting" || status === "success"}
      />

      {statusMessage && (
        <div
          className={`flex items-center gap-2 text-sm ${
            status === "error"
              ? "text-red-500"
              : status === "success"
                ? "text-green-500"
                : "text-muted-foreground"
          }`}
        >
          {status === "connecting" && (
            <CuteLoaderIcon className="h-4 w-4 animate-spin" />
          )}
          {status === "success" && (
            <CuteCheckCircleIcon className="h-4 w-4" />
          )}
          {status === "error" && <CuteAlertIcon className="h-4 w-4" />}
          {statusMessage}
        </div>
      )}

      <Button
        className="w-full h-12 text-base"
        onClick={handleLogin}
        disabled={
          !cookies.trim() ||
          status === "connecting" ||
          status === "success"
        }
      >
        {status === "connecting" ? (
          <>
            <CuteLoaderIcon className="mr-2 h-5 w-5 animate-spin" />
            Connecting...
          </>
        ) : status === "success" ? (
          <>
            <CuteCheckCircleIcon className="mr-2 h-5 w-5" />
            Connected!
          </>
        ) : (
          "Connect Messenger"
        )}
      </Button>
    </div>
  );
}
