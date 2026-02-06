"use client";

import { useState, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  CuteLoaderIcon,
  CuteCheckCircleIcon,
  CuteAlertIcon,
  CuteRefreshIcon,
} from "@/components/icons/cute-icons";
import { useMatrixBridges } from "@/components/providers/matrix/providers/matrix-bridges-provider";
import { useMatrixCore } from "@/components/providers/matrix/core-provider";
import { MATRIX_CONFIG } from "@/lib/matrix/client";

interface IMessageLoginProps {
  onSuccess: () => void;
  onError: (error: string) => void;
}

type LoginStatus =
  | "checking"
  | "not_electron"
  | "missing_binary"
  | "no_matrix"
  | "permissions"
  | "starting"
  | "connected"
  | "error";

interface LoginState {
  status: LoginStatus;
  error: string | null;
  hasFullDiskAccess: boolean;
}

export function IMessageLogin({ onSuccess, onError }: IMessageLoginProps) {
  const { setBridgeConnected } = useMatrixBridges();
  const { isConnected: matrixConnected } = useMatrixCore();
  const [state, setState] = useState<LoginState>({
    status: "checking",
    error: null,
    hasFullDiskAccess: false,
  });

  // Get electron API
  const getElectronAPI = useCallback(() => {
    return (
      window as unknown as {
        electronAPI?: {
          mautrixImessage?: {
            isAvailable: () => Promise<{
              available: boolean;
              hasBinary: boolean;
              hasFullDiskAccess: boolean;
              reason?: string;
            }>;
            initialize: (config: {
              homeserverUrl: string;
              userId: string;
              accessToken: string;
            }) => Promise<void>;
            getStatus: () => Promise<{
              running: boolean;
              connected: boolean;
              error?: string;
            }>;
            onConnected: (cb: () => void) => () => void;
            onError: (cb: (data: { error: string }) => void) => () => void;
          };
        };
      }
    ).electronAPI;
  }, []);

  // Check availability on mount
  useEffect(() => {
    checkAvailability();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Check if iMessage bridge is available
  const checkAvailability = useCallback(async () => {
    setState((s) => ({ ...s, status: "checking" }));

    const electronAPI = getElectronAPI();

    if (!electronAPI?.mautrixImessage) {
      setState({
        status: "not_electron",
        error: null,
        hasFullDiskAccess: false,
      });
      return;
    }

    try {
      const availability = await electronAPI.mautrixImessage.isAvailable();

      if (!availability.hasBinary) {
        setState({
          status: "missing_binary",
          error: "iMessage bridge not found. Please reinstall the app.",
          hasFullDiskAccess: false,
        });
        return;
      }

      // Check if already connected
      const bridgeStatus = await electronAPI.mautrixImessage.getStatus();
      if (bridgeStatus.connected) {
        setState({ status: "connected", error: null, hasFullDiskAccess: true });
        setBridgeConnected("imessage", true);
        onSuccess();
        return;
      }

      setState({
        status: "permissions",
        error: null,
        hasFullDiskAccess: availability.hasFullDiskAccess,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to check availability";
      setState({ status: "error", error: message, hasFullDiskAccess: false });
      onError(message);
    }
  }, [getElectronAPI, setBridgeConnected, onSuccess, onError]);

  // Get Matrix credentials from API
  const getMatrixCredentials = useCallback(async () => {
    try {
      const response = await fetch("/api/matrix/account", {
        method: "GET",
        credentials: "include",
      });

      if (!response.ok) {
        throw new Error("Failed to get Matrix credentials");
      }

      const data = await response.json();
      return {
        homeserverUrl: data.homeserver || MATRIX_CONFIG.homeserverUrl,
        userId: data.userId,
        accessToken: data.accessToken,
      };
    } catch (err) {
      console.error("[iMessage] Failed to get Matrix credentials:", err);
      return null;
    }
  }, []);

  // Start the iMessage bridge
  const handleAllow = useCallback(async () => {
    const electronAPI = getElectronAPI();
    if (!electronAPI?.mautrixImessage || !state.hasFullDiskAccess) return;

    setState((s) => ({ ...s, status: "starting" }));

    try {
      // Get Matrix credentials
      const matrixCredentials = await getMatrixCredentials();

      if (!matrixCredentials) {
        setState({
          status: "no_matrix",
          error: "Please connect to Matrix first.",
          hasFullDiskAccess: state.hasFullDiskAccess,
        });
        onError("Matrix credentials not available");
        return;
      }

      // Set up listeners before initializing
      const unsubConnected = electronAPI.mautrixImessage.onConnected(() => {
        setState((s) => ({ ...s, status: "connected" }));
        setBridgeConnected("imessage", true);
        onSuccess();
      });

      const unsubError = electronAPI.mautrixImessage.onError((data) => {
        setState((s) => ({ ...s, status: "error", error: data.error }));
        onError(data.error);
      });

      await electronAPI.mautrixImessage.initialize(matrixCredentials);

      // After initialize, check status in case we're already connected
      // (the callback might not fire if already connected before listener was set up)
      const statusAfterInit = await electronAPI.mautrixImessage.getStatus();
      if (statusAfterInit.connected) {
        unsubConnected?.();
        unsubError?.();
        setState((s) => ({ ...s, status: "connected" }));
        setBridgeConnected("imessage", true);
        onSuccess();
        return;
      }

      // If not connected yet, poll status a few times to catch quick connections
      let attempts = 0;
      const maxAttempts = 10;
      const pollStatus = async () => {
        if (attempts >= maxAttempts) return;
        if (!electronAPI.mautrixImessage) return;
        attempts++;

        const status = await electronAPI.mautrixImessage.getStatus();
        if (status.connected) {
          unsubConnected?.();
          unsubError?.();
          setState((s) => ({ ...s, status: "connected" }));
          setBridgeConnected("imessage", true);
          onSuccess();
        } else if (status.error) {
          unsubConnected?.();
          unsubError?.();
          setState((s) => ({
            ...s,
            status: "error",
            error: status.error || null,
          }));
          onError(status.error);
        } else {
          setTimeout(pollStatus, 1000);
        }
      };
      setTimeout(pollStatus, 1000);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to start bridge";
      setState((s) => ({ ...s, status: "error", error: message }));
      onError(message);
    }
  }, [
    getElectronAPI,
    state.hasFullDiskAccess,
    getMatrixCredentials,
    setBridgeConnected,
    onSuccess,
    onError,
  ]);

  // Loading state
  if (state.status === "checking") {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-3">
        <CuteLoaderIcon className="h-6 w-6 animate-spin text-green-600" />
        <p className="text-sm text-muted-foreground">Checking permissions...</p>
      </div>
    );
  }

  // Not in Electron
  if (state.status === "not_electron") {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 text-sm">
          <CuteAlertIcon className="h-4 w-4 flex-shrink-0" />
          <span>iMessage requires the AppMeee desktop app on macOS.</span>
        </div>
        <Button variant="outline" className="w-full" asChild>
          <a href="/download">Download Desktop App</a>
        </Button>
      </div>
    );
  }

  // Missing binary
  if (state.status === "missing_binary") {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 text-sm">
          <CuteAlertIcon className="h-4 w-4 flex-shrink-0" />
          <span>{state.error}</span>
        </div>
        <Button
          onClick={checkAvailability}
          variant="outline"
          className="w-full"
        >
          <CuteRefreshIcon className="mr-2 h-4 w-4" />
          Try Again
        </Button>
      </div>
    );
  }

  // No Matrix connection
  if (state.status === "no_matrix") {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 p-3 rounded-lg bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 text-sm">
          <CuteAlertIcon className="h-4 w-4 flex-shrink-0" />
          <span>
            Matrix connection required. Please wait for Matrix to connect.
          </span>
        </div>
        <Button
          onClick={handleAllow}
          className="w-full bg-green-600 hover:bg-green-700"
        >
          <CuteRefreshIcon className="mr-2 h-4 w-4" />
          Try Again
        </Button>
      </div>
    );
  }

  // Connected
  if (state.status === "connected") {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-3">
        <div className="w-12 h-12 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
          <CuteCheckCircleIcon className="h-6 w-6 text-green-600" />
        </div>
        <p className="font-medium text-green-700 dark:text-green-400">
          Connected successfully!
        </p>
      </div>
    );
  }

  // Starting
  if (state.status === "starting") {
    return (
      <div className="flex flex-col items-center justify-center py-8 space-y-3">
        <CuteLoaderIcon className="h-6 w-6 animate-spin text-green-600" />
        <p className="text-sm text-muted-foreground">
          Starting iMessage bridge...
        </p>
      </div>
    );
  }

  // Error
  if (state.status === "error") {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-2 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 text-sm">
          <CuteAlertIcon className="h-4 w-4 flex-shrink-0" />
          <span className="line-clamp-2">{state.error}</span>
        </div>
        <Button
          onClick={checkAvailability}
          className="w-full bg-green-600 hover:bg-green-700"
        >
          <CuteRefreshIcon className="mr-2 h-4 w-4" />
          Try Again
        </Button>
      </div>
    );
  }

  // Permissions screen (main view)
  return (
    <div className="space-y-3">
      {/* Permission status */}
      <div className="space-y-2">
        <div className="flex items-center gap-3 p-2 rounded-lg border border-border">
          <div
            className={`w-2 h-2 rounded-full ${state.hasFullDiskAccess ? "bg-green-500" : "bg-amber-500"}`}
          />
          <span className="text-sm flex-1">Full Disk Access</span>
          {state.hasFullDiskAccess ? (
            <CuteCheckCircleIcon className="h-4 w-4 text-green-500" />
          ) : (
            <span className="text-xs text-muted-foreground">Required</span>
          )}
        </div>
        <div className="flex items-center gap-3 p-2 rounded-lg border border-border">
          <div
            className={`w-2 h-2 rounded-full ${matrixConnected ? "bg-green-500" : "bg-amber-500"}`}
          />
          <span className="text-sm flex-1">Matrix Connection</span>
          {matrixConnected ? (
            <CuteCheckCircleIcon className="h-4 w-4 text-green-500" />
          ) : (
            <CuteLoaderIcon className="h-4 w-4 animate-spin text-muted-foreground" />
          )}
        </div>
      </div>

      {/* FDA instructions if not granted */}
      {!state.hasFullDiskAccess && (
        <div className="text-xs text-muted-foreground space-y-1 p-2 rounded-lg bg-muted/50">
          <p className="font-medium">To grant access:</p>
          <ol className="list-decimal list-inside space-y-0.5">
            <li>System Settings → Privacy & Security</li>
            <li>Click "Full Disk Access"</li>
            <li>Enable AppMeee Desktop</li>
          </ol>
          <Button
            variant="ghost"
            size="sm"
            onClick={checkAvailability}
            className="mt-2 h-7 text-xs"
          >
            <CuteRefreshIcon className="mr-1.5 h-3 w-3" />
            Check Again
          </Button>
        </div>
      )}

      {/* Allow button */}
      <Button
        onClick={handleAllow}
        disabled={!state.hasFullDiskAccess || !matrixConnected}
        className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50"
      >
        {!state.hasFullDiskAccess
          ? "Grant Access First"
          : !matrixConnected
            ? "Waiting for Matrix..."
            : "Allow"}
      </Button>

      {/* Note */}
      <p className="text-xs text-muted-foreground text-center border-t border-border pt-3">
        Messages are synced from your local Mac only.
      </p>
    </div>
  );
}
