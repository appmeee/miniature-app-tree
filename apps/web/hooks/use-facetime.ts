"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { HOOK_ERROR_CODES } from "./error-codes";

interface FaceTimePermissions {
  camera: boolean;
  microphone: boolean;
  automation: boolean;
}

export interface FaceTimeCallInfo {
  caller: string;
  callId: string;
  isVideo: boolean;
  link?: string;
  timestamp: number;
}

export interface FaceTimeCallEvent {
  type: "incoming" | "accepted" | "declined" | "ended" | "missed";
  call: FaceTimeCallInfo;
}

export function useFaceTime() {
  const [isAvailable, setIsAvailable] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [permissions, setPermissions] = useState<FaceTimePermissions | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [incomingCall, setIncomingCall] = useState<FaceTimeCallInfo | null>(
    null,
  );
  const [isMonitoring, setIsMonitoring] = useState(false);
  const unsubscribeRef = useRef<(() => void) | null>(null);

  // Check if running in Electron with FaceTime support
  useEffect(() => {
    const checkAvailability = async () => {
      const api = window.electronAPI?.facetime;
      if (!api) {
        setIsAvailable(false);
        return;
      }

      try {
        const available = await api.isAvailable();
        setIsAvailable(available);

        if (available) {
          const perms = await api.checkPermissions();
          setPermissions(perms);
        }
      } catch (err) {
        console.error("[FaceTime] Failed to check availability:", err);
        setIsAvailable(false);
      }
    };

    checkAvailability();
  }, []);

  // Create a FaceTime link
  const createLink = useCallback(async (): Promise<string | null> => {
    const api = window.electronAPI?.facetime;
    if (!api) {
      setError(HOOK_ERROR_CODES.FACETIME.NOT_AVAILABLE);
      return null;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await api.createLink();
      if (result.success && result.link) {
        return result.link;
      } else {
        setError(result.error || HOOK_ERROR_CODES.FACETIME.CREATE_LINK_FAILED);
        return null;
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN;
      setError(message);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Start a FaceTime call with a recipient
  const startCall = useCallback(
    async (recipient: string, video = true): Promise<boolean> => {
      const api = window.electronAPI?.facetime;
      if (!api) {
        setError(HOOK_ERROR_CODES.FACETIME.NOT_AVAILABLE);
        return false;
      }

      setIsLoading(true);
      setError(null);

      try {
        const result = await api.startCall(recipient, video);
        if (!result.success) {
          setError(result.error || HOOK_ERROR_CODES.FACETIME.START_CALL_FAILED);
          return false;
        }
        return true;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN;
        setError(message);
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  // Request automation permission
  const requestPermission = useCallback(async (): Promise<boolean> => {
    const api = window.electronAPI?.facetime;
    if (!api) return false;

    try {
      const granted = await api.requestPermission();
      if (granted) {
        const perms = await api.checkPermissions();
        setPermissions(perms);
      }
      return granted;
    } catch (err) {
      console.error("[FaceTime] Failed to request permission:", err);
      return false;
    }
  }, []);

  // Get permission instructions
  const getPermissionInstructions = useCallback(async (): Promise<string[]> => {
    const api = window.electronAPI?.facetime;
    if (!api) return [];

    try {
      return await api.getPermissionInstructions();
    } catch {
      return [];
    }
  }, []);

  // Start monitoring for incoming FaceTime calls
  const startCallMonitoring = useCallback(async (): Promise<boolean> => {
    const api = window.electronAPI?.facetime;
    if (!api || isMonitoring) return false;

    try {
      // Subscribe to call events
      unsubscribeRef.current = api.onCallEvent((event: FaceTimeCallEvent) => {
        console.log("[FaceTime] Call event:", event);

        switch (event.type) {
          case "incoming":
            setIncomingCall(event.call);
            break;
          case "accepted":
          case "declined":
          case "ended":
          case "missed":
            setIncomingCall(null);
            break;
        }
      });

      await api.startCallMonitoring();
      setIsMonitoring(true);
      console.log("[FaceTime] Call monitoring started");
      return true;
    } catch (err) {
      console.error("[FaceTime] Failed to start monitoring:", err);
      return false;
    }
  }, [isMonitoring]);

  // Stop monitoring for incoming calls
  const stopCallMonitoring = useCallback(async (): Promise<void> => {
    const api = window.electronAPI?.facetime;
    if (!api) return;

    try {
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }
      await api.stopCallMonitoring();
      setIsMonitoring(false);
      setIncomingCall(null);
      console.log("[FaceTime] Call monitoring stopped");
    } catch (err) {
      console.error("[FaceTime] Failed to stop monitoring:", err);
    }
  }, []);

  // Accept an incoming call
  const acceptCall = useCallback(async (callId: string): Promise<boolean> => {
    const api = window.electronAPI?.facetime;
    if (!api) {
      setError(HOOK_ERROR_CODES.FACETIME.NOT_AVAILABLE);
      return false;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await api.acceptCall(callId);
      if (!result.success) {
        setError(result.error || HOOK_ERROR_CODES.FACETIME.ACCEPT_CALL_FAILED);
        return false;
      }
      setIncomingCall(null);
      return true;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN;
      setError(message);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Decline an incoming call
  const declineCall = useCallback(async (callId: string): Promise<boolean> => {
    const api = window.electronAPI?.facetime;
    if (!api) {
      setError(HOOK_ERROR_CODES.FACETIME.NOT_AVAILABLE);
      return false;
    }

    setIsLoading(true);
    setError(null);

    try {
      const result = await api.declineCall(callId);
      if (!result.success) {
        setError(result.error || HOOK_ERROR_CODES.FACETIME.DECLINE_CALL_FAILED);
        return false;
      }
      setIncomingCall(null);
      return true;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN;
      setError(message);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
      }
    };
  }, []);

  return {
    isAvailable,
    isLoading,
    permissions,
    error,
    incomingCall,
    isMonitoring,
    createLink,
    startCall,
    requestPermission,
    getPermissionInstructions,
    startCallMonitoring,
    stopCallMonitoring,
    acceptCall,
    declineCall,
    clearError: () => setError(null),
  };
}
