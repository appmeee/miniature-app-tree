/**
 * Recovery key management hook
 *
 * SECURITY: All encryption/decryption happens CLIENT-SIDE using Web Crypto API.
 * The passphrase NEVER leaves the browser. Server is just encrypted blob storage.
 */

import { useCallback, useState } from 'react';

// Crypto constants
const ALGORITHM = 'AES-GCM';
const KEY_LENGTH = 256;
const IV_LENGTH = 12;
const SALT_LENGTH = 32;
const DEFAULT_ITERATIONS = 100000; // PBKDF2 iterations (higher = more secure but slower)

export interface UseRecoveryKeyReturn {
  hasServerBackup: boolean;
  checkServerRecoveryKey: () => Promise<{ exists: boolean; matrixUserId?: string }>;
  saveRecoveryKeyToServer: (recoveryKey: string, passphrase: string, matrixUserId: string) => Promise<boolean>;
  retrieveRecoveryKeyFromServer: (passphrase: string) => Promise<string | null>;
}

/**
 * Derive encryption key from passphrase using PBKDF2
 * This happens entirely in the browser - passphrase never sent to server
 */
async function deriveKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveBits', 'deriveKey']
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt.buffer as ArrayBuffer,
      iterations: DEFAULT_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: ALGORITHM, length: KEY_LENGTH },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt recovery key with passphrase (client-side)
 * Returns base64-encoded encrypted data + salt
 */
async function encryptRecoveryKey(
  recoveryKey: string,
  passphrase: string
): Promise<{ encryptedData: string; salt: string }> {
  const encoder = new TextEncoder();
  const salt = crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const key = await deriveKey(passphrase, salt);

  const encrypted = await crypto.subtle.encrypt(
    { name: ALGORITHM, iv },
    key,
    encoder.encode(recoveryKey)
  );

  // Combine IV + encrypted data
  const combined = new Uint8Array(iv.length + encrypted.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(encrypted), iv.length);

  return {
    encryptedData: btoa(String.fromCharCode(...combined)),
    salt: btoa(String.fromCharCode(...salt)),
  };
}

/**
 * Decrypt recovery key with passphrase (client-side)
 */
async function decryptRecoveryKey(
  encryptedData: string,
  passphrase: string,
  saltBase64: string
): Promise<string> {
  const decoder = new TextDecoder();
  const combined = Uint8Array.from(atob(encryptedData), c => c.charCodeAt(0));
  const salt = Uint8Array.from(atob(saltBase64), c => c.charCodeAt(0));

  const iv = combined.slice(0, IV_LENGTH);
  const encrypted = combined.slice(IV_LENGTH);

  const key = await deriveKey(passphrase, salt);

  const decrypted = await crypto.subtle.decrypt(
    { name: ALGORITHM, iv },
    key,
    encrypted
  );

  return decoder.decode(decrypted);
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

  /**
   * Save recovery key to server (encrypted client-side)
   * Passphrase is used for encryption but NEVER sent to server
   */
  const saveRecoveryKeyToServer = useCallback(async (
    recoveryKey: string,
    passphrase: string,
    matrixUserId: string
  ): Promise<boolean> => {
    console.log('[Matrix Crypto] saveRecoveryKeyToServer: Starting...');
    try {
      // Encrypt client-side - passphrase never leaves browser
      console.log('[Matrix Crypto] saveRecoveryKeyToServer: Encrypting recovery key...');
      const { encryptedData, salt } = await encryptRecoveryKey(recoveryKey, passphrase);
      console.log('[Matrix Crypto] saveRecoveryKeyToServer: Encryption complete, sending to server...');

      // Send only encrypted blob to server with timeout
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout

      try {
        const response = await fetch('/api/user/recovery-key', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            encryptedData,
            salt,
            iterations: DEFAULT_ITERATIONS,
            matrixUserId,
          }),
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        console.log('[Matrix Crypto] saveRecoveryKeyToServer: Server responded with status:', response.status);

        if (!response.ok) {
          console.warn('[Matrix] Failed to save recovery key to server:', await response.text());
          return false;
        }

        setHasServerBackup(true);
        console.log('[Matrix Crypto] Recovery key saved to server (encrypted client-side, server cannot decrypt)');
        return true;
      } catch (fetchErr) {
        clearTimeout(timeoutId);
        if (fetchErr instanceof Error && fetchErr.name === 'AbortError') {
          console.error('[Matrix Crypto] saveRecoveryKeyToServer: Request timed out after 30s');
        } else {
          console.error('[Matrix Crypto] saveRecoveryKeyToServer: Fetch error:', fetchErr);
        }
        return false;
      }
    } catch (err) {
      console.warn('[Matrix] Error saving recovery key to server:', err);
      return false;
    }
  }, []);

  /**
   * Retrieve and decrypt recovery key from server
   * Decryption happens client-side - passphrase never sent to server
   */
  const retrieveRecoveryKeyFromServer = useCallback(async (
    passphrase: string
  ): Promise<string | null> => {
    try {
      // Fetch encrypted blob from server
      const response = await fetch('/api/user/recovery-key?includeEncrypted=true');
      if (!response.ok) {
        return null;
      }

      const data = await response.json();
      if (!data.exists || !data.encryptedData) {
        return null;
      }

      // Decrypt client-side - passphrase never leaves browser
      try {
        const recoveryKey = await decryptRecoveryKey(
          data.encryptedData.encrypted,
          passphrase,
          data.encryptedData.salt
        );
        console.log('[Matrix Crypto] Recovery key decrypted client-side (passphrase never sent to server)');
        return recoveryKey;
      } catch (decryptErr) {
        console.warn('[Matrix] Decryption failed - invalid passphrase');
        throw new Error('Invalid passphrase');
      }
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
