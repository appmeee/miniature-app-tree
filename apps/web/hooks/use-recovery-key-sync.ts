"use client";

import { useState, useCallback } from "react";
import { HOOK_ERROR_CODES } from "./error-codes";

interface RecoveryKeyStatus {
  exists: boolean;
  matrixUserId: string | null;
  createdAt: string | null;
}

interface UseRecoveryKeySyncReturn {
  // Status
  isLoading: boolean;
  error: string | null;
  serverKeyExists: boolean;

  // Actions
  checkServerKey: () => Promise<RecoveryKeyStatus | null>;
  saveKeyToServer: (
    recoveryKey: string,
    passphrase: string,
    matrixUserId: string,
  ) => Promise<boolean>;
  retrieveKeyFromServer: (passphrase: string) => Promise<string | null>;
  deleteServerKey: () => Promise<boolean>;
}

/**
 * Hook for syncing Matrix recovery keys with the server.
 * Enables cross-platform access by storing encrypted recovery keys in the database.
 */
export function useRecoveryKeySync(): UseRecoveryKeySyncReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serverKeyExists, setServerKeyExists] = useState(false);

  // Check if a recovery key exists on the server
  const checkServerKey =
    useCallback(async (): Promise<RecoveryKeyStatus | null> => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/user/recovery-key");

        if (!response.ok) {
          if (response.status === 401) {
            // Not logged in - silently return null
            return null;
          }
          throw new Error(HOOK_ERROR_CODES.RECOVERY_KEY.CHECK_FAILED);
        }

        const data = await response.json();
        setServerKeyExists(data.exists);

        return {
          exists: data.exists,
          matrixUserId: data.matrixUserId,
          createdAt: data.createdAt,
        };
      } catch (err) {
        const message =
          err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN;
        setError(message);
        console.error("[RecoveryKeySync] Check failed:", message);
        return null;
      } finally {
        setIsLoading(false);
      }
    }, []);

  // Save encrypted recovery key to server
  const saveKeyToServer = useCallback(
    async (
      recoveryKey: string,
      passphrase: string,
      matrixUserId: string,
    ): Promise<boolean> => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/user/recovery-key", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            recoveryKey,
            passphrase,
            matrixUserId,
          }),
        });

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(
            data.error || HOOK_ERROR_CODES.RECOVERY_KEY.SAVE_FAILED,
          );
        }

        setServerKeyExists(true);
        console.log("[RecoveryKeySync] Recovery key saved to server");
        return true;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN;
        setError(message);
        console.error("[RecoveryKeySync] Save failed:", message);
        return false;
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  // Retrieve and decrypt recovery key from server
  const retrieveKeyFromServer = useCallback(
    async (passphrase: string): Promise<string | null> => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch("/api/user/recovery-key", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ passphrase }),
        });

        if (!response.ok) {
          if (response.status === 401) {
            throw new Error(HOOK_ERROR_CODES.RECOVERY_KEY.INVALID_PASSPHRASE);
          }
          if (response.status === 404) {
            throw new Error(HOOK_ERROR_CODES.RECOVERY_KEY.NOT_FOUND);
          }
          const data = await response.json().catch(() => ({}));
          throw new Error(
            data.error || HOOK_ERROR_CODES.RECOVERY_KEY.RETRIEVE_FAILED,
          );
        }

        const data = await response.json();
        console.log("[RecoveryKeySync] Recovery key retrieved from server");
        return data.recoveryKey;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN;
        setError(message);
        console.error("[RecoveryKeySync] Retrieve failed:", message);
        return null;
      } finally {
        setIsLoading(false);
      }
    },
    [],
  );

  // Delete recovery key from server
  const deleteServerKey = useCallback(async (): Promise<boolean> => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/user/recovery-key", {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error(HOOK_ERROR_CODES.RECOVERY_KEY.DELETE_FAILED);
      }

      setServerKeyExists(false);
      console.log("[RecoveryKeySync] Recovery key deleted from server");
      return true;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN;
      setError(message);
      console.error("[RecoveryKeySync] Delete failed:", message);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    isLoading,
    error,
    serverKeyExists,
    checkServerKey,
    saveKeyToServer,
    retrieveKeyFromServer,
    deleteServerKey,
  };
}
