/**
 * Matrix client creation and IndexedDB store management
 *
 * Handles:
 * - Dynamic SDK loading
 * - IndexedDB store creation (sync + crypto)
 * - Matrix client instantiation
 * - Basic credential fetching
 */

import { useCallback, useRef } from 'react';
import { MATRIX_CONFIG } from '@/lib/matrix/client';
import { SYNC_STORE_NAME, CRYPTO_STORE_NAME, generateStoragePassword } from '../constants';
import type { MatrixClient } from '../types';

export interface MatrixClientOptions {
  accessToken: string;
  matrixUserId: string;
  deviceId: string;
  pendingRecoveryKeyRef: React.MutableRefObject<{ privateKey: Uint8Array; encodedPrivateKey?: string } | null>;
}

export interface UseMatrixClientReturn {
  loadSdk: () => Promise<typeof import('matrix-js-sdk')>;
  createMatrixClient: (options: MatrixClientOptions) => Promise<{
    client: MatrixClient;
    indexedDBStore: InstanceType<typeof import('matrix-js-sdk').IndexedDBStore>;
  }>;
  fetchMatrixCredentials: (forceNew?: boolean) => Promise<{
    accessToken: string;
    userId: string;
    deviceId: string;
    homeserver: string;
    password?: string;
    provisioned: boolean;
  }>;
  requestNewDevice: () => Promise<{
    accessToken: string;
    userId: string;
    deviceId: string;
    password?: string;
  }>;
}

export function useMatrixClient(): UseMatrixClientReturn {
  const sdkRef = useRef<typeof import('matrix-js-sdk') | null>(null);

  /**
   * Dynamically load the Matrix SDK (code-splitting)
   */
  const loadSdk = useCallback(async () => {
    if (sdkRef.current) return sdkRef.current;
    const sdk = await import('matrix-js-sdk');
    sdkRef.current = sdk;
    return sdk;
  }, []);

  /**
   * Fetch Matrix credentials from our API
   */
  const fetchMatrixCredentials = useCallback(async (forceNew = false) => {
    console.log('[Matrix] Fetching Matrix credentials...', { forceNew });

    const url = forceNew ? '/api/matrix/account?forceNewDevice=true' : '/api/matrix/account';
    const response = await fetch(url, {
      method: forceNew ? 'POST' : 'GET',
      credentials: 'include',
    });

    const contentType = response.headers.get('content-type');
    if (!contentType?.includes('application/json')) {
      const text = await response.text();
      console.error('[Matrix] API returned non-JSON response:', {
        status: response.status,
        contentType,
        bodyPreview: text.substring(0, 200),
      });
      throw new Error(`API returned ${contentType || 'unknown'} instead of JSON (status: ${response.status})`);
    }

    const data = await response.json();

    if (!response.ok) {
      console.error('[Matrix] API error:', data);
      if (data.error === 'MATRIX_ACCOUNT_CONFLICT' || response.status === 409) {
        const error = new Error(data.errorMessage || 'Matrix account conflict - your account may have been used on a different server.');
        (error as Error & { code?: string }).code = 'MATRIX_ACCOUNT_CONFLICT';
        throw error;
      }
      throw new Error(data.error || 'Failed to get Matrix credentials');
    }

    console.log('[Matrix] Device credentials received:', {
      userId: data.userId,
      deviceId: data.deviceId,
      homeserver: data.homeserver,
    });
    return data;
  }, []);

  /**
   * Request new device credentials from the API
   */
  const requestNewDevice = useCallback(async () => {
    console.log('[Matrix] Requesting new device credentials...');
    const response = await fetch('/api/matrix/account?forceNewDevice=true', {
      method: 'POST',
      credentials: 'include',
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || 'Failed to get new device');
    }

    return response.json();
  }, []);

  /**
   * Create a Matrix client with IndexedDB stores
   */
  const createMatrixClient = useCallback(async (options: MatrixClientOptions) => {
    const { accessToken, matrixUserId, deviceId, pendingRecoveryKeyRef } = options;
    const sdk = await loadSdk();

    console.log(`[Matrix] Creating client for device: ${deviceId}`);

    const syncStoreName = `${SYNC_STORE_NAME}-${deviceId}`;
    const cryptoStoreName = `${CRYPTO_STORE_NAME}-${deviceId}`;

    // Create IndexedDB stores
    const indexedDBStore = new sdk.IndexedDBStore({
      indexedDB: window.indexedDB,
      localStorage: window.localStorage,
      dbName: syncStoreName,
    });

    const cryptoStore = new sdk.IndexedDBCryptoStore(
      window.indexedDB,
      cryptoStoreName
    );

    // Create the Matrix client
    const matrixClient = sdk.createClient({
      baseUrl: MATRIX_CONFIG.homeserverUrl,
      accessToken,
      userId: matrixUserId,
      deviceId,
      store: indexedDBStore,
      cryptoStore,
      timelineSupport: true,
      useAuthorizationHeader: true,
      cryptoCallbacks: {
        getSecretStorageKey: async ({ keys }: { keys?: Record<string, object> }) => {
          const keyId = Object.keys(keys || {})[0];

          // Check pending key first
          if (keyId && pendingRecoveryKeyRef.current?.privateKey) {
            console.log('[Matrix Crypto] getSecretStorageKey returning pending key for:', keyId);
            return [keyId, pendingRecoveryKeyRef.current.privateKey];
          }

          // Try to load from localStorage cache
          try {
            const storageKey = `appmeee_recovery_key_${matrixUserId}`;
            const cachedKey = localStorage.getItem(storageKey);
            if (cachedKey && keyId) {
              console.log('[Matrix Crypto] getSecretStorageKey loading cached key for:', keyId);
              const { decodeRecoveryKey } = await import('matrix-js-sdk/lib/crypto-api/recovery-key');
              const decodedKey = decodeRecoveryKey(cachedKey);
              pendingRecoveryKeyRef.current = { privateKey: decodedKey, encodedPrivateKey: cachedKey };
              return [keyId, decodedKey];
            }
          } catch (cacheErr) {
            console.warn('[Matrix Crypto] Failed to load cached recovery key:', cacheErr);
          }

          console.warn('[Matrix Crypto] getSecretStorageKey called but no pending key available');
          throw new Error('Recovery key required - please enter your recovery key');
        },
      },
    });

    // Expose for debugging
    if (typeof window !== 'undefined') {
      (window as unknown as { __MATRIX_CLIENT__: typeof matrixClient }).__MATRIX_CLIENT__ = matrixClient;
    }

    console.log('[Matrix] Starting IndexedDB store...');
    await indexedDBStore.startup();

    // Initialize Rust crypto
    const storagePassword = generateStoragePassword(matrixUserId, deviceId);
    console.log('[Matrix] Initializing Rust crypto for E2E encryption...');
    await matrixClient.initRustCrypto({ storagePassword });

    return { client: matrixClient as MatrixClient, indexedDBStore };
  }, [loadSdk]);

  return {
    loadSdk,
    createMatrixClient,
    fetchMatrixCredentials,
    requestNewDevice,
  };
}
