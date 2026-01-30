/**
 * Matrix secret storage setup hook
 *
 * Handles:
 * - Secret storage detection and auto-bootstrap
 * - Key backup checking and restoration
 * - Cross-signing key loading from secret storage
 * - Security setup phase management
 */

import { useCallback } from 'react';
import { verifyAndSignDevice, waitForSelfSigningKeyCache } from '../helpers/crypto-helpers';
import { getCachedRecoveryKey } from '../utils/storage';
import { deduplicatedRequest } from '../utils/request-dedup';
import { createDebugLogger } from '@/lib/debug';
import type { MatrixClient, SecuritySetupPhase } from '../types';

const log = createDebugLogger('MatrixSecretStorage');

export interface SecretStorageCheckResult {
  phase: SecuritySetupPhase;
  hasExistingBackup: boolean;
}

export interface SecretStorageRefs {
  pendingRecoveryKeyRef: React.MutableRefObject<{ privateKey: Uint8Array; encodedPrivateKey?: string } | null>;
}

export interface UseSecretStorageSetupOptions {
  checkServerRecoveryKey: () => Promise<{ exists: boolean; matrixUserId?: string }>;
}

export interface UseSecretStorageSetupReturn {
  checkAndSetupSecretStorage: (
    client: MatrixClient,
    matrixUserId: string,
    password: string | undefined,
    refs: SecretStorageRefs
  ) => Promise<SecretStorageCheckResult>;
}

export function useSecretStorageSetup(options: UseSecretStorageSetupOptions): UseSecretStorageSetupReturn {
  const { checkServerRecoveryKey } = options;

  /**
   * Auto-bootstrap with cached recovery key
   */
  const autoBootstrapWithCachedKey = useCallback(async (
    client: MatrixClient,
    matrixUserId: string,
    cachedRecoveryKey: string,
    password: string | undefined,
    refs: SecretStorageRefs
  ): Promise<boolean> => {
    const crypto = client.getCrypto();
    if (!crypto) return false;

    log.log(' Found cached recovery key, auto-bootstrapping...');

    try {
      const { decodeRecoveryKey } = await import('matrix-js-sdk/lib/crypto-api/recovery-key');
      const decodedKey = decodeRecoveryKey(cachedRecoveryKey);
      refs.pendingRecoveryKeyRef.current = { privateKey: decodedKey, encodedPrivateKey: cachedRecoveryKey };

      await crypto.bootstrapSecretStorage({
        createSecretStorageKey: async () => ({ privateKey: decodedKey }),
      });
      log.log(' Secret storage bootstrap complete');

      // Load session backup key from secret storage (essential for decrypting backup)
      try {
        await crypto.loadSessionBackupPrivateKeyFromSecretStorage();
        log.log(' Session backup key loaded from secret storage');

        const backupInfo = await deduplicatedRequest(
          'checkKeyBackupAndEnable',
          () => crypto.checkKeyBackupAndEnable()
        ) as { trustInfo?: unknown } | null;
        log.log(' Backup trust after loading:', backupInfo?.trustInfo);
      } catch (backupKeyErr) {
        log.log(' Backup key load attempt:', (backupKeyErr as Error)?.message);
      }

      // Check if ANY backup exists on server (even if we can't decrypt it)
      // Only create a new one if none exists at all - avoid duplicate backups
      try {
        const existingBackup = await deduplicatedRequest(
          'getKeyBackupInfo',
          () => crypto.getKeyBackupInfo()
        ) as { version?: string } | null;
        if (!existingBackup) {
          log.log(' No key backup exists on server, creating one...');
          await crypto.resetKeyBackup();
          log.log(' Key backup created successfully');
        } else {
          log.log(` Key backup already exists (version: ${existingBackup.version})`);
        }
      } catch (backupCheckErr) {
        log.warn(' Failed to check/create key backup:', backupCheckErr);
      }

      // Bootstrap cross-signing to load private keys from secret storage
      // CRITICAL for device signing and bridge trust
      // IMPORTANT: We should NEVER create new cross-signing keys here - only load existing ones
      try {
        const csStatus = await crypto.getCrossSigningStatus();

        // Log the status for debugging
        log.log(' Cross-signing status:', {
          publicKeysOnDevice: csStatus.publicKeysOnDevice,
          privateKeysInSecretStorage: csStatus.privateKeysInSecretStorage,
          privateKeysCachedLocally: csStatus.privateKeysCachedLocally,
        });

        // FIXED: Never create new keys during auto-bootstrap
        // If keys exist on server but not locally, we need to RESTORE them, not replace them
        // The user already entered their recovery key, so bootstrapCrossSigning will load the private keys
        if (csStatus.publicKeysOnDevice && !csStatus.privateKeysInSecretStorage) {
          log.log(' Cross-signing keys exist on server but private keys not in secret storage');
          log.log(' Will attempt to load them (NOT create new ones)');
        }

        // Always use setupNewCrossSigning: false during restore/auto-bootstrap
        // New keys should ONLY be created through createSecretStorageWithPassphrase/createSecretStorageWithGeneratedKey
        await crypto.bootstrapCrossSigning({
          setupNewCrossSigning: false, // NEVER create new keys during restore
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          authUploadDeviceSigningKeys: async (makeRequest: any) => {
            try {
              await makeRequest(null);
            } catch (err: unknown) {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const uiaErr = err as any;
              if (uiaErr?.data?.flows && password) {
                log.log(' UIA required for cross-signing, authenticating...');
                await makeRequest({
                  type: 'm.login.password',
                  identifier: { type: 'm.id.user', user: matrixUserId },
                  password,
                  session: uiaErr?.data?.session,
                });
              }
              // If no password or no UIA flows, keys are already uploaded
            }
          },
        });
        log.log(' Cross-signing bootstrap call completed');

        // CRITICAL FIX: Poll for self-signing key to be cached
        // The SDK's OlmMachine cache updates asynchronously after bootstrap returns
        // Without this wait, verifyAndSignDevice will fail because the key isn't ready
        const keysCached = await waitForSelfSigningKeyCache(crypto, 6000); // 6 seconds max with exponential backoff

        if (!keysCached) {
          log.error(' CRITICAL: Self-signing key NOT cached after bootstrapCrossSigning!');
          log.error(' Device cannot be signed - secret storage may not have been unlocked properly');
          // Return false to indicate auto-bootstrap didn't fully succeed
          return false;
        }

        log.log(' Cross-signing keys loaded and cached successfully ✓');

        // Sign this device with the loaded cross-signing keys
        const deviceVerified = await verifyAndSignDevice(client, crypto);
        if (deviceVerified) {
          log.log(' Device cross-signed successfully after auto-bootstrap ✓');
        } else {
          log.warn(' Device could not be cross-signed after auto-bootstrap');
          // IMPORTANT: Return false so the caller knows device signing failed
          // This will trigger the security setup UI to give user options
          return false;
        }
      } catch (crossSignErr) {
        const errMsg = (crossSignErr as Error)?.message || '';
        log.error(' Failed to load cross-signing from secret storage:', errMsg);

        // If cross-signing import fails, the keys in secret storage are likely corrupted
        // or incompatible. Clear the cached recovery key so user can re-setup.
        if (errMsg.includes('importCrossSigningKeys') || errMsg.includes('failed to import')) {
          log.warn(' Cross-signing keys corrupted - clearing cached recovery key');
          const storageKey = `appmeee_recovery_key_${matrixUserId}`;
          localStorage.removeItem(storageKey);
          refs.pendingRecoveryKeyRef.current = null;

          // Also clear cross-signing cache
          const { clearCrossSigningCache } = await import('../utils/storage');
          clearCrossSigningCache(matrixUserId);
        }

        // Return false so caller can show security setup options
        return false;
      }

      log.log(' Secret storage and cross-signing bootstrap complete ✓');
      return true;
    } catch (autoBootstrapErr: unknown) {
      const errMsg = (autoBootstrapErr as Error)?.message || '';
      log.warn(' Auto-bootstrap with cached key failed:', errMsg);

      // Only remove cached key if it's definitely invalid
      const isInvalidKey = errMsg.toLowerCase().includes('invalid') ||
                           errMsg.toLowerCase().includes('wrong key') ||
                           errMsg.toLowerCase().includes('bad mac') ||
                           errMsg.toLowerCase().includes('decryption failed');

      const storageKey = `appmeee_recovery_key_${matrixUserId}`;
      if (isInvalidKey) {
        log.warn(' Cached key is invalid, removing from storage');
        localStorage.removeItem(storageKey);
      } else {
        log.log(' Keeping cached key - error may be transient');
      }
      refs.pendingRecoveryKeyRef.current = null;
      return false;
    }
  }, []);

  /**
   * Check key backup status and determine setup phase
   */
  const checkKeyBackupStatus = useCallback(async (
    client: MatrixClient,
    hasSecretStorage: boolean,
    cachedRecoveryKey: string | null
  ): Promise<SecretStorageCheckResult> => {
    const crypto = client.getCrypto();
    if (!crypto) {
      return { phase: 'idle', hasExistingBackup: false };
    }

    const currentKeyBackup = await deduplicatedRequest(
      'checkKeyBackupAndEnable',
      () => crypto.checkKeyBackupAndEnable()
    ) as { backupInfo?: { version?: string } } | null;
    const activeVersion = await crypto.getActiveSessionBackupVersion();

    log.log(' Key backup exists:', currentKeyBackup?.backupInfo?.version || 'none');
    log.log(' Active backup version we trust:', activeVersion);

    // Check for server backup if no local backup (cross-platform sync)
    let serverBackupExists = false;
    if (!cachedRecoveryKey) {
      const serverStatus = await checkServerRecoveryKey();
      serverBackupExists = serverStatus.exists;
      if (serverBackupExists) {
        log.log(' Server backup found - user can restore with passphrase');
      }
    }

    if (!hasSecretStorage && !currentKeyBackup && !serverBackupExists) {
      log.log(' No security setup found, prompting user...');
      return { phase: 'choose_method', hasExistingBackup: false };
    }

    if ((hasSecretStorage || currentKeyBackup || serverBackupExists) && !activeVersion && !cachedRecoveryKey) {
      log.log(' Existing backup found but no cached key - showing options...');
      return { phase: 'choose_method', hasExistingBackup: true };
    }

    if (activeVersion) {
      log.log(' Key backup is trusted and active');
      try {
        await crypto.loadSessionBackupPrivateKeyFromSecretStorage();
        const backupInfo = await deduplicatedRequest(
          'getKeyBackupInfo',
          () => crypto.getKeyBackupInfo()
        ) as { version?: string } | null;
        if (backupInfo) {
          log.log(' Restoring keys from backup...');
          await crypto.restoreKeyBackup();
          log.log(' Key restore complete');
        }
        return { phase: 'idle', hasExistingBackup: true };
      } catch (restoreErr) {
        log.warn(' Failed to restore from backup:', restoreErr);
        return { phase: 'idle', hasExistingBackup: true };
      }
    }

    log.log(' Security setup state unclear, staying idle');
    return { phase: 'idle', hasExistingBackup: false };
  }, [checkServerRecoveryKey]);

  /**
   * Main function to check and setup secret storage
   */
  const checkAndSetupSecretStorage = useCallback(async (
    client: MatrixClient,
    matrixUserId: string,
    password: string | undefined,
    refs: SecretStorageRefs
  ): Promise<SecretStorageCheckResult> => {
    const crypto = client.getCrypto();
    if (!crypto) {
      return { phase: 'idle', hasExistingBackup: false };
    }

    try {
      log.log(' Checking secret storage and key backup status...');

      const hasSecretStorage = await client.secretStorage.hasKey();
      // CRITICAL FIX: Use getCachedRecoveryKey() which decrypts the stored key
      // Previously was using localStorage.getItem() which returned the encrypted value
      // The SDK's decodeRecoveryKey() expects plain format like "EsRT..." not "encrypted:..."
      const cachedRecoveryKey = await getCachedRecoveryKey(matrixUserId);

      log.log(' Secret storage exists:', hasSecretStorage);
      log.log(' Cached recovery key exists:', !!cachedRecoveryKey);

      // Auto-bootstrap if we have cached recovery key
      if (hasSecretStorage && cachedRecoveryKey) {
        const success = await autoBootstrapWithCachedKey(
          client,
          matrixUserId,
          cachedRecoveryKey,
          password,
          refs
        );
        if (success) {
          return checkKeyBackupStatus(client, hasSecretStorage, cachedRecoveryKey);
        }
      }

      return checkKeyBackupStatus(client, hasSecretStorage, cachedRecoveryKey);
    } catch (secretStorageErr: unknown) {
      const errMsg = (secretStorageErr as Error)?.message || '';
      log.warn(' Secret storage check failed:', errMsg);

      // Handle error - check for cached key or server backup
      const cachedKey = await getCachedRecoveryKey(matrixUserId);
      if (cachedKey) {
        log.log(' Error during storage check but cached key exists - prompting for verification');
        return { phase: 'enter_recovery', hasExistingBackup: true };
      }

      // Check for server backup (cross-platform sync)
      const serverStatus = await checkServerRecoveryKey();
      if (serverStatus.exists) {
        log.log(' No local key but server backup exists - user can restore with passphrase');
        return { phase: 'choose_method', hasExistingBackup: true };
      }

      log.log(' No cached key and storage check failed - prompting fresh setup');
      return { phase: 'choose_method', hasExistingBackup: false };
    }
  }, [autoBootstrapWithCachedKey, checkKeyBackupStatus, checkServerRecoveryKey]);

  return {
    checkAndSetupSecretStorage,
  };
}
