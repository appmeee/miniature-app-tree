/**
 * Recovery key management hook
 * Handles server-side storage and retrieval of recovery keys
 */

import { useCallback, useState } from 'react';

export interface UseRecoveryKeyReturn {
  hasServerBackup: boolean;
  checkServerRecoveryKey: () => Promise<{ exists: boolean; matrixUserId?: string }>;
  saveRecoveryKeyToServer: (recoveryKey: string, passphrase: string, matrixUserId: string) => Promise<boolean>;
  retrieveRecoveryKeyFromServer: (passphrase: string) => Promise<string | null>;
}

export function useRecoveryKey(): UseRecoveryKeyReturn {
  const [hasServerBackup, setHasServerBackup] = useState(false);

  const checkServerRecoveryKey = useCallback(async (): Promise<{ exists: boolean; matrixUserId?: string }> => {
    try {
      const response = await fetch('/api/user/recovery-key');
      if (!response.ok) {
        return { exists: false };
      }
      const data = await response.json();
      setHasServerBackup(data.exists);
      return { exists: data.exists, matrixUserId: data.matrixUserId };
    } catch (err) {
      console.warn('[Matrix] Failed to check server recovery key:', err);
      return { exists: false };
    }
  }, []);

  const saveRecoveryKeyToServer = useCallback(async (
    recoveryKey: string,
    passphrase: string,
    matrixUserId: string
  ): Promise<boolean> => {
    try {
      const response = await fetch('/api/user/recovery-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recoveryKey, passphrase, matrixUserId }),
      });
      if (!response.ok) {
        console.warn('[Matrix] Failed to save recovery key to server:', await response.text());
        return false;
      }
      setHasServerBackup(true);
      console.log('[Matrix Crypto] Recovery key saved to server for cross-platform access');
      return true;
    } catch (err) {
      console.warn('[Matrix] Error saving recovery key to server:', err);
      return false;
    }
  }, []);

  const retrieveRecoveryKeyFromServer = useCallback(async (
    passphrase: string
  ): Promise<string | null> => {
    try {
      const response = await fetch('/api/user/recovery-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passphrase }),
      });
      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Invalid passphrase');
        }
        return null;
      }
      const data = await response.json();
      console.log('[Matrix Crypto] Recovery key retrieved from server');
      return data.recoveryKey;
    } catch (err) {
      console.warn('[Matrix] Error retrieving recovery key from server:', err);
      throw err;
    }
  }, []);

  return {
    hasServerBackup,
    checkServerRecoveryKey,
    saveRecoveryKeyToServer,
    retrieveRecoveryKeyFromServer,
  };
}
