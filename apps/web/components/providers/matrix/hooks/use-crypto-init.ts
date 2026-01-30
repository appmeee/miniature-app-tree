/**
 * Matrix crypto initialization hook
 *
 * Handles:
 * - Cross-signing bootstrap
 * - Device isolation mode
 * - Device verification
 * - Bridge bot trust
 */

import { useCallback } from 'react';
import { BRIDGE_BOTS } from '@/lib/matrix/client';
import { verifyAndSignDevice, trustBridgeBotDevices } from '../helpers/crypto-helpers';
import type { MatrixClient } from '../types';

export interface CryptoInitOptions {
  matrixUserId: string;
  password?: string;
  pendingRecoveryKeyRef: React.MutableRefObject<{ privateKey: Uint8Array; encodedPrivateKey?: string } | null>;
}

export interface CryptoInitResult {
  isCryptoEnabled: boolean;
  cryptoVersion: string | null;
}

export interface UseCryptoInitReturn {
  initializeCrypto: (
    client: MatrixClient,
    options: CryptoInitOptions
  ) => Promise<CryptoInitResult>;
  trustBridgeBots: (client: MatrixClient) => Promise<void>;
}

export function useCryptoInit(): UseCryptoInitReturn {
  /**
   * Create UIA (User-Interactive Authentication) handler for cross-signing
   */
  const createUiaHandler = useCallback((
    matrixUserId: string,
    password?: string
  ) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return async (makeRequest: any) => {
      try {
        await makeRequest(null);
      } catch (err: unknown) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const uiaErr = err as any;
        if (uiaErr?.data?.flows && password) {
          console.log('[Matrix Crypto] UIA required, authenticating with password...');
          const session = uiaErr?.data?.session;
          await makeRequest({
            type: 'm.login.password',
            identifier: {
              type: 'm.id.user',
              user: matrixUserId,
            },
            password,
            session,
          });
          console.log('[Matrix Crypto] UIA completed successfully');
          return;
        }
        throw err;
      }
    };
  }, []);

  /**
   * Set device isolation mode to AllDevices
   */
  const setDeviceIsolationMode = useCallback(async (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    crypto: any
  ) => {
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const cryptoApi = await import('matrix-js-sdk').then((m: any) => m.cryptoApi || m);
      if (cryptoApi?.AllDevicesIsolationMode) {
        crypto.setDeviceIsolationMode(new cryptoApi.AllDevicesIsolationMode(false));
        console.log('[Matrix Crypto] Device isolation mode set to AllDevices');
      }
    } catch (isolationErr) {
      console.warn('[Matrix Crypto] Failed to set device isolation mode:', isolationErr);
    }
  }, []);

  /**
   * Bootstrap cross-signing for first-time setup
   */
  const bootstrapCrossSigning = useCallback(async (
    client: MatrixClient,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    crypto: any,
    options: CryptoInitOptions
  ): Promise<boolean> => {
    const { matrixUserId, password } = options;

    try {
      const crossSigningStatus = await crypto.getCrossSigningStatus();
      console.log('[Matrix Crypto] Cross-signing status:', crossSigningStatus);

      // Check if public keys already exist on server
      const publicKeysExist = crossSigningStatus.publicKeysOnDevice;
      const havePrivateKeys = crossSigningStatus.privateKeysInSecretStorage ||
                              crossSigningStatus.privateKeysCachedLocally;

      // CRITICAL FIX: Also verify by checking if master key ID exists on server
      // The SDK can incorrectly report privateKeysInSecretStorage: true when server is empty
      let masterKeyActuallyExists = false;
      try {
        const masterKeyId = await crypto.getCrossSigningKeyId('master');
        masterKeyActuallyExists = !!masterKeyId;
        console.log('[Matrix Crypto] Master key exists on server:', masterKeyActuallyExists, masterKeyId || '(none)');
      } catch (keyCheckErr) {
        console.log('[Matrix Crypto] Master key check failed (likely no keys):', (keyCheckErr as Error)?.message);
        masterKeyActuallyExists = false;
      }

      // Handle contradictory state: SDK says private keys exist but no public keys on server
      // This can happen when server data was deleted but SDK cache is stale
      if (havePrivateKeys && !publicKeysExist && !masterKeyActuallyExists) {
        console.log('[Matrix Crypto] CONTRADICTORY STATE DETECTED:');
        console.log('[Matrix Crypto]   - SDK reports privateKeysInSecretStorage:', crossSigningStatus.privateKeysInSecretStorage);
        console.log('[Matrix Crypto]   - But no public keys on device AND no master key on server');
        console.log('[Matrix Crypto] Treating as fresh setup - will wait for security dialog');
        return false;
      }

      if (publicKeysExist && !havePrivateKeys) {
        // Keys exist on server but we don't have private keys
        // User needs to enter recovery key - DON'T try to create new keys
        console.log('[Matrix Crypto] Cross-signing keys exist on server but we lack private keys');
        console.log('[Matrix Crypto] User must enter recovery key to restore - skipping bootstrap');
        return false;
      }

      const needsBootstrap = !havePrivateKeys && !publicKeysExist && !masterKeyActuallyExists;

      if (needsBootstrap) {
        console.log('[Matrix Crypto] No cross-signing keys exist anywhere - first time setup');
        console.log('[Matrix Crypto] Will wait for user to set up encryption via security dialog');
        // Don't auto-bootstrap here - let the security dialog handle it
        // This ensures the user gets a recovery key they can save
        return false;
      }

      // Only bootstrap if we actually have keys on the server to load
      if (havePrivateKeys && masterKeyActuallyExists) {
        console.log('[Matrix Crypto] Have private keys AND master key on server, bootstrapping to load them...');
        await crypto.bootstrapCrossSigning({
          setupNewCrossSigning: false, // NEVER create new keys here - only load existing
          authUploadDeviceSigningKeys: createUiaHandler(matrixUserId, password),
        });
        console.log('[Matrix Crypto] Cross-signing keys loaded successfully');

        // Verify device is cross-signed after initial bootstrap
        const deviceVerified = await verifyAndSignDevice(client, crypto);
        if (deviceVerified) {
          console.log('[Matrix Crypto] Device is cross-signed after initial bootstrap ✓');
        } else {
          console.warn('[Matrix Crypto] Device could not be cross-signed after bootstrap');
        }
        return true;
      }

      // SDK says private keys exist but server has no master key - stale cache, skip
      if (havePrivateKeys && !masterKeyActuallyExists) {
        console.log('[Matrix Crypto] SDK reports private keys but server has no master key - treating as fresh setup');
        return false;
      }

      console.log('[Matrix Crypto] Cross-signing already set up or no action needed, skipping bootstrap');
      return false;
    } catch (crossSignErr: unknown) {
      const err = crossSignErr as { message?: string; httpStatus?: number; data?: { flows?: unknown[] } };
      const errMsg = err?.message || String(crossSignErr);
      const httpStatus = err?.httpStatus;

      if (errMsg.includes('404') || errMsg.includes('not found')) {
        console.log('[Matrix Crypto] Cross-signing not available on homeserver (this is OK)');
      } else if (errMsg.includes('already') || errMsg.includes('exist')) {
        console.log('[Matrix Crypto] Cross-signing keys already set up by another device');
      } else if (httpStatus === 401 || errMsg.includes('401') || errMsg.includes('Unauthorized')) {
        console.log('[Matrix Crypto] Cross-signing upload requires re-authentication (UIA) - skipping');
      } else if (err?.data?.flows) {
        console.log('[Matrix Crypto] Cross-signing requires interactive auth - skipping for now');
      } else {
        console.warn('[Matrix Crypto] Cross-signing bootstrap skipped:', errMsg);
      }
      return false;
    }
  }, [createUiaHandler]);

  /**
   * Initialize all crypto subsystems
   */
  const initializeCrypto = useCallback(async (
    client: MatrixClient,
    options: CryptoInitOptions
  ): Promise<CryptoInitResult> => {
    const crypto = client.getCrypto();

    if (!crypto) {
      console.warn('[Matrix Crypto] Crypto initialization returned no crypto instance');
      return { isCryptoEnabled: false, cryptoVersion: null };
    }

    const version = await crypto.getVersion();
    console.log('[Matrix Crypto] Crypto version:', version);

    // Set device isolation mode
    await setDeviceIsolationMode(crypto);

    // Bootstrap cross-signing
    await bootstrapCrossSigning(client, crypto, options);

    return {
      isCryptoEnabled: true,
      cryptoVersion: version || 'Rust Crypto',
    };
  }, [setDeviceIsolationMode, bootstrapCrossSigning]);

  /**
   * Trust all bridge bot devices for encryption key sharing
   */
  const trustBridgeBots = useCallback(async (client: MatrixClient) => {
    const crypto = client.getCrypto();
    if (!crypto) {
      console.warn('[Matrix Crypto] Cannot trust bridge bots - no crypto instance');
      return;
    }

    try {
      const bridgeBotUserIds = Object.values(BRIDGE_BOTS);
      await trustBridgeBotDevices(client, crypto, bridgeBotUserIds);
      console.log('[Matrix Crypto] Bridge bot devices trusted successfully');
    } catch (bridgeTrustErr) {
      console.warn('[Matrix Crypto] Failed to trust bridge bot devices:', bridgeTrustErr);
      // Non-fatal - continue with client setup
    }
  }, []);

  return {
    initializeCrypto,
    trustBridgeBots,
  };
}
