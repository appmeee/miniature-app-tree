"use client";

import { useState, useCallback, useEffect } from "react";
import type {
  OpenClawConnectionStatus,
  TestConnectionResponse,
  VerifyChallengeResponse,
} from "@/types/openclaw";
import { HOOK_ERROR_CODES } from "./error-codes";

interface UseOpenClawReturn {
  status: OpenClawConnectionStatus | null;
  isLoading: boolean;
  error: string | null;

  connect: (
    gatewayUrl: string,
    webhookToken: string,
  ) => Promise<void>;
  disconnect: () => Promise<void>;
  verify: () => Promise<VerifyChallengeResponse>;
  testConnection: () => Promise<TestConnectionResponse>;
  refreshStatus: () => Promise<void>;
}

export function useOpenClaw(): UseOpenClawReturn {
  const [status, setStatus] = useState<OpenClawConnectionStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await fetch("/api/integrations/openclaw/status");
      if (!response.ok) {
        throw new Error(HOOK_ERROR_CODES.OPENCLAW.FETCH_STATUS_FAILED);
      }

      const data = await response.json();
      setStatus(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const connect = useCallback(
    async (gatewayUrl: string, webhookToken: string) => {
      try {
        setError(null);
        const response = await fetch("/api/integrations/openclaw/connect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            gatewayUrl,
            webhookToken,
            riskAcknowledged: true,
          }),
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(
            data.error || HOOK_ERROR_CODES.OPENCLAW.CONNECT_FAILED,
          );
        }

        await fetchStatus();
      } catch (err) {
        setError(err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN);
        throw err;
      }
    },
    [fetchStatus],
  );

  const disconnect = useCallback(async () => {
    try {
      setError(null);
      const response = await fetch("/api/integrations/openclaw/disconnect", {
        method: "POST",
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(
          data.error || HOOK_ERROR_CODES.OPENCLAW.DISCONNECT_FAILED,
        );
      }

      await fetchStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN);
      throw err;
    }
  }, [fetchStatus]);

  const verify = useCallback(async (): Promise<VerifyChallengeResponse> => {
    try {
      setError(null);
      const response = await fetch("/api/integrations/openclaw/verify", {
        method: "POST",
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || HOOK_ERROR_CODES.OPENCLAW.TEST_FAILED);
      }

      const result: VerifyChallengeResponse = await response.json();
      await fetchStatus();
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN);
      throw err;
    }
  }, [fetchStatus]);

  const testConnection = useCallback(async (): Promise<TestConnectionResponse> => {
    try {
      setError(null);
      const response = await fetch("/api/integrations/openclaw/test", {
        method: "POST",
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || HOOK_ERROR_CODES.OPENCLAW.TEST_FAILED);
      }

      const result: TestConnectionResponse = await response.json();
      await fetchStatus();
      return result;
    } catch (err) {
      setError(err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN);
      throw err;
    }
  }, [fetchStatus]);

  return {
    status,
    isLoading,
    error,
    connect,
    disconnect,
    verify,
    testConnection,
    refreshStatus: fetchStatus,
  };
}
