/**
 * Matrix secret storage setup hook
 *
 * Handles:
 * - Secret storage detection and auto-bootstrap
 * - Key backup checking and restoration
 * - Cross-signing key loading from secret storage
 * - Security setup phase management
 */

import { useCallback } from "react";
import {
  verifyAndSignDevice,
  waitForSelfSigningKeyCache,
} from "../helpers/crypto-helpers";
import { getCachedRecoveryKey } from "../utils/storage";
import { deduplicatedRequest } from "../utils/request-dedup";
import type { MatrixClient, SecuritySetupPhase } from "../types";

export interface SecretStorageCheckResult {
  phase: SecuritySetupPhase;
  hasExistingBackup: boolean;
}

export interface SecretStorageRefs {
  pendingRecoveryKeyRef: React.MutableRefObject<{
    privateKey: Uint8Array;
    encodedPrivateKey?: string;
  } | null>;
}

export interface UseSecretStorageSetupOptions {
  checkServerRecoveryKey: () => Promise<{
    exists: boolean;
    matrixUserId?: string;
  }>;
}

export interface UseSecretStorageSetupReturn {
  checkAndSetupSecretStorage: (
    client: MatrixClient,
    matrixUserId: string,
    password: string | undefined,
    refs: SecretStorageRefs,
  ) => Promise<SecretStorageCheckResult>;
}

export function useSecretStorageSetup(
  options: UseSecretStorageSetupOptions,
): UseSecretStorageSetupReturn {
  const { checkServerRecoveryKey } = options;

  /**
   * Auto-bootstrap with cached recovery key
   */
  const autoBootstrapWithCachedKey = useCallback(
    async (
      client: MatrixClient,
      matrixUserId: string,
      cachedRecoveryKey: string,
      password: string | undefined,
      refs: SecretStorageRefs,
    ): Promise<boolean> => {
      const crypto = client.getCrypto();
      if (!crypto) return false;

      console.log(
        "[Matrix Crypto] Found cached recovery key, auto-bootstrapping...",
      );
      console.time("[Matrix PERF] autoBootstrap total");

      try {
        // Skip bootstrap if device is already cross-signed
        const deviceId = client.getDeviceId();
        const userId = client.getSafeUserId();
        if (deviceId) {
          console.time("[Matrix PERF] autoBootstrap: earlySignedCheck");
          await crypto.getUserDeviceInfo([userId], true); // Force refresh from server
          const verificationStatus = await crypto.getDeviceVerificationStatus(
            userId,
            deviceId,
          );
          console.timeEnd("[Matrix PERF] autoBootstrap: earlySignedCheck");

          if (verificationStatus?.crossSigningVerified) {
            console.log(
              "[Matrix Crypto] Device already cross-signed, skipping full bootstrap ✓",
            );
            console.timeEnd("[Matrix PERF] autoBootstrap total");

            // Still need to set up the pending key ref for secret storage access
            const { decodeRecoveryKey } =
              await import("matrix-js-sdk/lib/crypto-api/recovery-key");
            const decodedKey = decodeRecoveryKey(cachedRecoveryKey);
            refs.pendingRecoveryKeyRef.current = {
              privateKey: decodedKey,
              encodedPrivateKey: cachedRecoveryKey,
            };

            return true;
          }
          console.log(
            "[Matrix Crypto] Device not yet cross-signed, proceeding with full bootstrap...",
          );
        }

        const { decodeRecoveryKey } =
          await import("matrix-js-sdk/lib/crypto-api/recovery-key");
        const decodedKey = decodeRecoveryKey(cachedRecoveryKey);
        refs.pendingRecoveryKeyRef.current = {
          privateKey: decodedKey,
          encodedPrivateKey: cachedRecoveryKey,
        };

        console.time("[Matrix PERF] autoBootstrap: bootstrapSecretStorage");
        await crypto.bootstrapSecretStorage({
          createSecretStorageKey: async () => ({ privateKey: decodedKey }),
        });
        console.timeEnd("[Matrix PERF] autoBootstrap: bootstrapSecretStorage");
        console.log("[Matrix Crypto] Secret storage bootstrap complete");

        // Load session backup key from secret storage (essential for decrypting backup)
        try {
          console.time(
            "[Matrix PERF] autoBootstrap: loadSessionBackupPrivateKey",
          );
          await crypto.loadSessionBackupPrivateKeyFromSecretStorage();
          console.timeEnd(
            "[Matrix PERF] autoBootstrap: loadSessionBackupPrivateKey",
          );
          console.log(
            "[Matrix Crypto] Session backup key loaded from secret storage",
          );

          console.time("[Matrix PERF] autoBootstrap: checkKeyBackupAndEnable");
          const backupInfo = (await deduplicatedRequest(
            "checkKeyBackupAndEnable",
            () => crypto.checkKeyBackupAndEnable(),
          )) as { trustInfo?: unknown } | null;
          console.timeEnd(
            "[Matrix PERF] autoBootstrap: checkKeyBackupAndEnable",
          );
          console.log(
            "[Matrix Crypto] Backup trust after loading:",
            backupInfo?.trustInfo,
          );
        } catch (backupKeyErr) {
          console.log(
            "[Matrix Crypto] Backup key load attempt:",
            (backupKeyErr as Error)?.message,
          );
        }

        // Check if ANY backup exists on server (even if we can't decrypt it)
        // Only create a new one if none exists at all - avoid duplicate backups
        try {
          console.time("[Matrix PERF] autoBootstrap: getKeyBackupInfo");
          const existingBackup = (await deduplicatedRequest(
            "getKeyBackupInfo",
            () => crypto.getKeyBackupInfo(),
          )) as { version?: string } | null;
          console.timeEnd("[Matrix PERF] autoBootstrap: getKeyBackupInfo");
          if (!existingBackup) {
            console.log(
              "[Matrix Crypto] No key backup exists on server, creating one...",
            );
            console.time("[Matrix PERF] autoBootstrap: resetKeyBackup");
            await crypto.resetKeyBackup();
            console.timeEnd("[Matrix PERF] autoBootstrap: resetKeyBackup");
            console.log("[Matrix Crypto] Key backup created successfully");
          } else {
            console.log(
              "[Matrix Crypto] Key backup already exists (version:",
              existingBackup.version,
              ")",
            );
          }
        } catch (backupCheckErr) {
          console.warn(
            "[Matrix Crypto] Failed to check/create key backup:",
            backupCheckErr,
          );
        }

        // Bootstrap cross-signing to load private keys from secret storage
        // CRITICAL for device signing and bridge trust
        // Only load existing keys, never create new ones here
        try {
          console.time("[Matrix PERF] autoBootstrap: getCrossSigningStatus");
          const csStatus = await crypto.getCrossSigningStatus();
          console.timeEnd("[Matrix PERF] autoBootstrap: getCrossSigningStatus");

          // Log the status for debugging
          console.log("[Matrix Crypto] Cross-signing status:", {
            publicKeysOnDevice: csStatus.publicKeysOnDevice,
            privateKeysInSecretStorage: csStatus.privateKeysInSecretStorage,
            privateKeysCachedLocally: csStatus.privateKeysCachedLocally,
          });

          // Restore keys from server, don't replace them
          if (
            csStatus.publicKeysOnDevice &&
            !csStatus.privateKeysInSecretStorage
          ) {
            console.log(
              "[Matrix Crypto] Cross-signing keys exist on server but private keys not in secret storage",
            );
            console.log(
              "[Matrix Crypto] Will attempt to load them (NOT create new ones)",
            );
          }

          // Always use setupNewCrossSigning: false during restore/auto-bootstrap
          // New keys should ONLY be created through createSecretStorageWithPassphrase/createSecretStorageWithGeneratedKey
          console.time("[Matrix PERF] autoBootstrap: bootstrapCrossSigning");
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
                  console.log(
                    "[Matrix Crypto] UIA required for cross-signing, authenticating...",
                  );
                  await makeRequest({
                    type: "m.login.password",
                    identifier: { type: "m.id.user", user: matrixUserId },
                    password,
                    session: uiaErr?.data?.session,
                  });
                }
                // If no password or no UIA flows, keys are already uploaded
              }
            },
          });
          console.timeEnd("[Matrix PERF] autoBootstrap: bootstrapCrossSigning");
          console.log("[Matrix Crypto] Cross-signing bootstrap call completed");

          // Poll for self-signing key - OlmMachine cache updates asynchronously
          console.time(
            "[Matrix PERF] autoBootstrap: waitForSelfSigningKeyCache",
          );
          const keysCached = await waitForSelfSigningKeyCache(crypto, 30, 200); // 6 seconds max
          console.timeEnd(
            "[Matrix PERF] autoBootstrap: waitForSelfSigningKeyCache",
          );

          if (!keysCached) {
            console.error(
              "[Matrix Crypto] CRITICAL: Self-signing key NOT cached after bootstrapCrossSigning!",
            );
            console.error(
              "[Matrix Crypto] Device cannot be signed - secret storage may not have been unlocked properly",
            );
            // Return false to indicate auto-bootstrap didn't fully succeed
            return false;
          }

          console.log(
            "[Matrix Crypto] Cross-signing keys loaded and cached successfully ✓",
          );

          // Sign this device with the loaded cross-signing keys
          console.time("[Matrix PERF] autoBootstrap: verifyAndSignDevice");
          const deviceVerified = await verifyAndSignDevice(client, crypto);
          console.timeEnd("[Matrix PERF] autoBootstrap: verifyAndSignDevice");
          if (deviceVerified) {
            console.log(
              "[Matrix Crypto] Device cross-signed successfully after auto-bootstrap ✓",
            );
          } else {
            console.warn(
              "[Matrix Crypto] Device could not be cross-signed after auto-bootstrap",
            );
            // Return false to trigger security setup UI
            return false;
          }
        } catch (crossSignErr) {
          console.error(
            "[Matrix Crypto] Failed to load cross-signing from secret storage:",
            (crossSignErr as Error)?.message,
          );
          // Return false so caller can show security setup options
          return false;
        }

        console.log(
          "[Matrix Crypto] Secret storage and cross-signing bootstrap complete ✓",
        );
        console.timeEnd("[Matrix PERF] autoBootstrap total");
        return true;
      } catch (autoBootstrapErr: unknown) {
        console.timeEnd("[Matrix PERF] autoBootstrap total");
        const errMsg = (autoBootstrapErr as Error)?.message || "";
        console.warn(
          "[Matrix Crypto] Auto-bootstrap with cached key failed:",
          errMsg,
        );

        // Only remove cached key if it's definitely invalid
        const isInvalidKey =
          errMsg.toLowerCase().includes("invalid") ||
          errMsg.toLowerCase().includes("wrong key") ||
          errMsg.toLowerCase().includes("bad mac") ||
          errMsg.toLowerCase().includes("decryption failed");

        const storageKey = `appmeee_recovery_key_${matrixUserId}`;
        if (isInvalidKey) {
          console.warn(
            "[Matrix Crypto] Cached key is invalid, removing from storage",
          );
          localStorage.removeItem(storageKey);
        } else {
          console.log(
            "[Matrix Crypto] Keeping cached key - error may be transient",
          );
        }
        refs.pendingRecoveryKeyRef.current = null;
        return false;
      }
    },
    [],
  );

  /**
   * Check key backup status and determine setup phase
   */
  const checkKeyBackupStatus = useCallback(
    async (
      client: MatrixClient,
      hasSecretStorage: boolean,
      cachedRecoveryKey: string | null,
    ): Promise<SecretStorageCheckResult> => {
      const crypto = client.getCrypto();
      if (!crypto) {
        return { phase: "idle", hasExistingBackup: false };
      }

      const currentKeyBackup = (await deduplicatedRequest(
        "checkKeyBackupAndEnable",
        () => crypto.checkKeyBackupAndEnable(),
      )) as { backupInfo?: { version?: string } } | null;
      const activeVersion = await crypto.getActiveSessionBackupVersion();

      console.log(
        "[Matrix Crypto] Key backup exists:",
        currentKeyBackup?.backupInfo?.version || "none",
      );
      console.log(
        "[Matrix Crypto] Active backup version we trust:",
        activeVersion,
      );

      // Check for server backup if no local backup (cross-platform sync)
      let serverBackupExists = false;
      if (!cachedRecoveryKey) {
        const serverStatus = await checkServerRecoveryKey();
        serverBackupExists = serverStatus.exists;
        if (serverBackupExists) {
          console.log(
            "[Matrix Crypto] Server backup found - user can restore with passphrase",
          );
        }
      }

      if (!hasSecretStorage && !currentKeyBackup && !serverBackupExists) {
        console.log(
          "[Matrix Crypto] No security setup found, prompting user...",
        );
        return { phase: "choose_method", hasExistingBackup: false };
      }

      if (
        (hasSecretStorage || currentKeyBackup || serverBackupExists) &&
        !activeVersion &&
        !cachedRecoveryKey
      ) {
        console.log(
          "[Matrix Crypto] Existing backup found but no cached key - showing options...",
        );
        return { phase: "choose_method", hasExistingBackup: true };
      }

      if (activeVersion) {
        console.log("[Matrix Crypto] Key backup is trusted and active");
        try {
          await crypto.loadSessionBackupPrivateKeyFromSecretStorage();
          // Defer full key restore to background - SDK fetches keys lazily as needed
          console.log(
            "[Matrix Crypto] Key backup loaded - keys will restore lazily on demand",
          );

          // Schedule background restore after UI is ready (non-blocking)
          setTimeout(async () => {
            try {
              const backupInfo = (await crypto.getKeyBackupInfo()) as {
                version?: string;
              } | null;
              if (backupInfo) {
                console.time("[Matrix PERF] Background key restore");
                console.log(
                  "[Matrix Crypto] Starting background key restore...",
                );
                await crypto.restoreKeyBackup();
                console.timeEnd("[Matrix PERF] Background key restore");
                console.log(
                  "[Matrix Crypto] Background key restore complete ✓",
                );
              }
            } catch (bgErr) {
              console.warn(
                "[Matrix Crypto] Background key restore failed:",
                bgErr,
              );
            }
          }, 3000); // Start after 3 seconds to let UI settle

          return { phase: "idle", hasExistingBackup: true };
        } catch (restoreErr) {
          console.warn(
            "[Matrix Crypto] Failed to load backup key:",
            restoreErr,
          );
          return { phase: "idle", hasExistingBackup: true };
        }
      }

      console.log("[Matrix Crypto] Security setup state unclear, staying idle");
      return { phase: "idle", hasExistingBackup: false };
    },
    [checkServerRecoveryKey],
  );

  /**
   * Main function to check and setup secret storage
   */
  const checkAndSetupSecretStorage = useCallback(
    async (
      client: MatrixClient,
      matrixUserId: string,
      password: string | undefined,
      refs: SecretStorageRefs,
    ): Promise<SecretStorageCheckResult> => {
      const crypto = client.getCrypto();
      if (!crypto) {
        return { phase: "idle", hasExistingBackup: false };
      }

      try {
        console.log(
          "[Matrix Crypto] Checking secret storage and key backup status...",
        );

        let hasSecretStorage = await client.secretStorage.hasKey();

        // Before sync, the local account data cache is empty so hasKey() returns
        // false even when secret storage exists on the server. Check directly via
        // the Matrix REST API as a fallback.
        if (!hasSecretStorage) {
          try {
            const baseUrl = client.getHomeserverUrl();
            const accessToken = client.getAccessToken();
            if (baseUrl && accessToken) {
              const resp = await fetch(
                `${baseUrl}/_matrix/client/v3/user/${encodeURIComponent(matrixUserId)}/account_data/m.secret_storage.default_key`,
                { headers: { Authorization: `Bearer ${accessToken}` } },
              );
              if (resp.ok) {
                hasSecretStorage = true;
                console.log(
                  "[Matrix Crypto] Secret storage found via direct API check (pre-sync)",
                );
              }
            }
          } catch {
            // Non-fatal — proceed with hasSecretStorage = false
          }
        }

        // getCachedRecoveryKey() decrypts the stored key
        const cachedRecoveryKey = await getCachedRecoveryKey(matrixUserId);

        console.log("[Matrix Crypto] Secret storage exists:", hasSecretStorage);
        console.log(
          "[Matrix Crypto] Cached recovery key exists:",
          !!cachedRecoveryKey,
        );

        // Auto-bootstrap if we have cached recovery key
        if (hasSecretStorage && cachedRecoveryKey) {
          const success = await autoBootstrapWithCachedKey(
            client,
            matrixUserId,
            cachedRecoveryKey,
            password,
            refs,
          );
          if (success) {
            return checkKeyBackupStatus(
              client,
              hasSecretStorage,
              cachedRecoveryKey,
            );
          }
        }

        return checkKeyBackupStatus(
          client,
          hasSecretStorage,
          cachedRecoveryKey,
        );
      } catch (secretStorageErr: unknown) {
        const errMsg = (secretStorageErr as Error)?.message || "";
        console.warn("[Matrix Crypto] Secret storage check failed:", errMsg);

        // Handle error - check for cached key or server backup
        const cachedKey = await getCachedRecoveryKey(matrixUserId);
        if (cachedKey) {
          console.log(
            "[Matrix Crypto] Error during storage check but cached key exists - prompting for verification",
          );
          return { phase: "enter_recovery", hasExistingBackup: true };
        }

        // Check for server backup (cross-platform sync)
        const serverStatus = await checkServerRecoveryKey();
        if (serverStatus.exists) {
          console.log(
            "[Matrix Crypto] No local key but server backup exists - user can restore with passphrase",
          );
          return { phase: "choose_method", hasExistingBackup: true };
        }

        console.log(
          "[Matrix Crypto] No cached key and storage check failed - prompting fresh setup",
        );
        return { phase: "choose_method", hasExistingBackup: false };
      }
    },
    [autoBootstrapWithCachedKey, checkKeyBackupStatus, checkServerRecoveryKey],
  );

  return {
    checkAndSetupSecretStorage,
  };
}
