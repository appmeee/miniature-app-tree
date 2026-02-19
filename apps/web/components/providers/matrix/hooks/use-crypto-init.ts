/**
 * Matrix crypto initialization hook
 *
 * Handles:
 * - Cross-signing bootstrap
 * - Device isolation mode
 * - Device verification
 * - Bridge bot trust
 */

import { useCallback } from "react";
import { BRIDGE_BOTS } from "@/lib/matrix/client";
import {
  verifyAndSignDevice,
  crossSignAllUserDevices,
  trustBridgeBotDevices,
} from "../helpers/crypto-helpers";
import type { MatrixClient } from "../types";

export interface CryptoInitOptions {
  matrixUserId: string;
  password?: string;
  pendingRecoveryKeyRef: React.MutableRefObject<{
    privateKey: Uint8Array;
    encodedPrivateKey?: string;
  } | null>;
}

export interface CryptoInitResult {
  isCryptoEnabled: boolean;
  cryptoVersion: string | null;
}

export interface UseCryptoInitReturn {
  initializeCrypto: (
    client: MatrixClient,
    options: CryptoInitOptions,
  ) => Promise<CryptoInitResult>;
  trustBridgeBots: (client: MatrixClient) => Promise<void>;
}

export function useCryptoInit(): UseCryptoInitReturn {
  /**
   * Create UIA (User-Interactive Authentication) handler for cross-signing
   */
  const createUiaHandler = useCallback(
    (matrixUserId: string, password?: string) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return async (makeRequest: any) => {
        try {
          await makeRequest(null);
        } catch (err: unknown) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const uiaErr = err as any;
          if (uiaErr?.data?.flows && password) {
            console.log(
              "[Matrix Crypto] UIA required, authenticating with password...",
            );
            const session = uiaErr?.data?.session;
            await makeRequest({
              type: "m.login.password",
              identifier: {
                type: "m.id.user",
                user: matrixUserId,
              },
              password,
              session,
            });
            console.log("[Matrix Crypto] UIA completed successfully");
            return;
          }
          throw err;
        }
      };
    },
    [],
  );

  /**
   * Set device isolation mode to AllDevices
   */
  const setDeviceIsolationMode = useCallback(
    async (
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      crypto: any,
    ) => {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const cryptoApi = await import("matrix-js-sdk").then(
          (m: any) => m.cryptoApi || m,
        );
        if (cryptoApi?.AllDevicesIsolationMode) {
          crypto.setDeviceIsolationMode(
            new cryptoApi.AllDevicesIsolationMode(false),
          );
          console.log(
            "[Matrix Crypto] Device isolation mode set to AllDevices",
          );
        }
      } catch (isolationErr) {
        console.warn(
          "[Matrix Crypto] Failed to set device isolation mode:",
          isolationErr,
        );
      }
    },
    [],
  );

  /**
   * Bootstrap cross-signing for first-time setup
   */
  const bootstrapCrossSigning = useCallback(
    async (
      client: MatrixClient,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      crypto: any,
      options: CryptoInitOptions,
    ): Promise<boolean> => {
      const { matrixUserId, password } = options;

      try {
        const crossSigningStatus = await crypto.getCrossSigningStatus();
        console.log(
          "[Matrix Crypto] Cross-signing status:",
          crossSigningStatus,
        );

        // Check if cross-signing keys exist on the server
        // Keys exist if either public keys are on device OR private keys are in secret storage
        const publicKeysExist =
          crossSigningStatus.publicKeysOnDevice ||
          crossSigningStatus.privateKeysInSecretStorage;
        const havePrivateKeysCached =
          crossSigningStatus.privateKeysCachedLocally?.masterKey ||
          crossSigningStatus.privateKeysCachedLocally?.selfSigningKey;

        // If keys are already cached, we're good
        if (havePrivateKeysCached) {
          console.log(
            "[Matrix Crypto] Private keys already cached, verifying device...",
          );
          const deviceVerified = await verifyAndSignDevice(client, crypto);
          if (deviceVerified) {
            console.log("[Matrix Crypto] Device is cross-signed ✓");
            // Cross-sign all other user devices so bridges share keys with them too
            await crossSignAllUserDevices(client, crypto);
          }
          return true;
        }

        // No keys exist anywhere - first time setup, let user set up via dialog
        if (!publicKeysExist) {
          console.log(
            "[Matrix Crypto] No cross-signing keys exist on server - first time setup",
          );
          console.log(
            "[Matrix Crypto] Will wait for user to set up encryption via security dialog",
          );
          return false;
        }

        // Public keys exist but private keys not cached
        // TRY to load from secret storage - this often works without user intervention
        console.log(
          "[Matrix Crypto] Public keys exist, attempting to load private keys from secret storage...",
        );

        try {
          await crypto.bootstrapCrossSigning({
            setupNewCrossSigning: false, // NEVER create new keys - only load existing
            authUploadDeviceSigningKeys: createUiaHandler(
              matrixUserId,
              password,
            ),
          });

          // Check if keys are now cached
          const statusAfter = await crypto.getCrossSigningStatus();
          const keysLoaded =
            statusAfter.privateKeysCachedLocally?.masterKey ||
            statusAfter.privateKeysCachedLocally?.selfSigningKey;

          if (keysLoaded) {
            console.log(
              "[Matrix Crypto] Cross-signing keys loaded from secret storage ✓",
            );

            // Verify device is cross-signed after bootstrap
            const deviceVerified = await verifyAndSignDevice(client, crypto);
            if (deviceVerified) {
              console.log(
                "[Matrix Crypto] Device is cross-signed after bootstrap ✓",
              );
              // Cross-sign all other user devices so bridges share keys with them too
              await crossSignAllUserDevices(client, crypto);
            } else {
              console.warn(
                "[Matrix Crypto] Device could not be cross-signed after bootstrap",
              );
            }
            return true;
          } else {
            console.log(
              "[Matrix Crypto] Bootstrap completed but keys not cached - may need recovery key",
            );
            return false;
          }
        } catch (loadErr) {
          console.log(
            "[Matrix Crypto] Could not auto-load keys from secret storage:",
            loadErr,
          );
          console.log("[Matrix Crypto] User may need to enter recovery key");
          return false;
        }
      } catch (crossSignErr: unknown) {
        const err = crossSignErr as {
          message?: string;
          httpStatus?: number;
          data?: { flows?: unknown[] };
        };
        const errMsg = err?.message || String(crossSignErr);
        const httpStatus = err?.httpStatus;

        if (errMsg.includes("404") || errMsg.includes("not found")) {
          console.log(
            "[Matrix Crypto] Cross-signing not available on homeserver (this is OK)",
          );
        } else if (errMsg.includes("already") || errMsg.includes("exist")) {
          console.log(
            "[Matrix Crypto] Cross-signing keys already set up by another device",
          );
        } else if (
          httpStatus === 401 ||
          errMsg.includes("401") ||
          errMsg.includes("Unauthorized")
        ) {
          console.log(
            "[Matrix Crypto] Cross-signing upload requires re-authentication (UIA) - skipping",
          );
        } else if (err?.data?.flows) {
          console.log(
            "[Matrix Crypto] Cross-signing requires interactive auth - skipping for now",
          );
        } else {
          console.warn(
            "[Matrix Crypto] Cross-signing bootstrap skipped:",
            errMsg,
          );
        }
        return false;
      }
    },
    [createUiaHandler],
  );

  /**
   * Initialize all crypto subsystems
   */
  const initializeCrypto = useCallback(
    async (
      client: MatrixClient,
      options: CryptoInitOptions,
    ): Promise<CryptoInitResult> => {
      const crypto = client.getCrypto();

      if (!crypto) {
        console.warn(
          "[Matrix Crypto] Crypto initialization returned no crypto instance",
        );
        return { isCryptoEnabled: false, cryptoVersion: null };
      }

      const version = await crypto.getVersion();
      console.log("[Matrix Crypto] Crypto version:", version);

      // Set device isolation mode
      await setDeviceIsolationMode(crypto);

      // Bootstrap cross-signing
      await bootstrapCrossSigning(client, crypto, options);

      return {
        isCryptoEnabled: true,
        cryptoVersion: version || "Rust Crypto",
      };
    },
    [setDeviceIsolationMode, bootstrapCrossSigning],
  );

  /**
   * Trust all bridge bot devices for encryption key sharing
   */
  const trustBridgeBots = useCallback(async (client: MatrixClient) => {
    const crypto = client.getCrypto();
    if (!crypto) {
      console.warn(
        "[Matrix Crypto] Cannot trust bridge bots - no crypto instance",
      );
      return;
    }

    try {
      const bridgeBotUserIds = Object.values(BRIDGE_BOTS);
      await trustBridgeBotDevices(client, crypto, bridgeBotUserIds);
      console.log("[Matrix Crypto] Bridge bot devices trusted successfully");
    } catch (bridgeTrustErr) {
      console.warn(
        "[Matrix Crypto] Failed to trust bridge bot devices:",
        bridgeTrustErr,
      );
      // Non-fatal - continue with client setup
    }
  }, []);

  return {
    initializeCrypto,
    trustBridgeBots,
  };
}
