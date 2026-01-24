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
import { configureMatrixLogger } from '@/lib/matrix/logger-config';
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
   * Also configures the Matrix logger for reduced verbosity in production
   */
  const loadSdk = useCallback(async () => {
    if (sdkRef.current) return sdkRef.current;

    // Configure logger before loading SDK to suppress noisy logs
    // (e.g., PerSessionKeyBackupDownloader making 10k+ 404 requests)
    await configureMatrixLogger();

    const sdk = await import('matrix-js-sdk');
    sdkRef.current = sdk;
    return sdk;
  }, []);

  /**
   * Detect client type for device ID prefix
   * Returns browser-specific type for web clients
   */
  type ClientType = 'DESKTOP' | 'WEB' | 'WEB_CHROME' | 'WEB_FIREFOX' | 'WEB_SAFARI' | 'WEB_EDGE' | 'WEB_OPERA' | 'WEB_BRAVE' | 'WEB_ARC' | 'WEB_OTHER' | 'MOBILE' | 'MOBILE_IOS' | 'MOBILE_ANDROID';

  const getClientType = useCallback((): ClientType => {
    if (typeof window === 'undefined') return 'WEB';

    const ua = navigator.userAgent;

    // Check if running in Electron (desktop app)
    if ('electron' in window || ua.includes('Electron')) {
      return 'DESKTOP';
    }

    // Check if mobile browser
    if (/iPhone|iPad|iPod/i.test(ua)) {
      return 'MOBILE_IOS';
    }
    if (/Android/i.test(ua)) {
      return 'MOBILE_ANDROID';
    }
    if (/webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
      return 'MOBILE';
    }

    // Web browser detection (order matters - more specific first)
    // Arc browser identifies itself uniquely
    if (ua.includes('Arc/')) {
      return 'WEB_ARC';
    }
    // Brave has a specific API check
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((navigator as any).brave?.isBrave) {
      return 'WEB_BRAVE';
    }
    // Opera (check before Chrome as Opera includes Chrome in UA)
    if (ua.includes('OPR/') || ua.includes('Opera/')) {
      return 'WEB_OPERA';
    }
    // Edge (check before Chrome as Edge includes Chrome in UA)
    if (ua.includes('Edg/')) {
      return 'WEB_EDGE';
    }
    // Firefox
    if (ua.includes('Firefox/') && !ua.includes('Seamonkey/')) {
      return 'WEB_FIREFOX';
    }
    // Safari (check after Chrome/Edge/Opera which all include Safari in UA)
    if (ua.includes('Safari/') && !ua.includes('Chrome/') && !ua.includes('Chromium/')) {
      return 'WEB_SAFARI';
    }
    // Chrome (includes Chromium-based browsers not detected above)
    if (ua.includes('Chrome/') || ua.includes('Chromium/')) {
      return 'WEB_CHROME';
    }

    // Unknown but definitely a web browser
    return 'WEB_OTHER';
  }, []);

  /**
   * Store device ID for this client type (local cache - server is source of truth)
   */
  const setClientDeviceId = useCallback((userId: string, deviceId: string): void => {
    const clientType = getClientType();
    const storageKey = `matrix_device_${clientType}_${userId}`;
    localStorage.setItem(storageKey, deviceId);
    console.log(`[Matrix] Stored ${clientType} device: ${deviceId}`);
  }, [getClientType]);

  /**
   * Fetch Matrix credentials from our API
   * Client tells API which device ID to use (based on client type)
   * API logs in with that device ID so access token matches
   */
  const fetchMatrixCredentials = useCallback(async (forceNew = false) => {
    console.log('[Matrix] Fetching Matrix credentials...', { forceNew });

    // Get or create device ID for this client type
    // We need to tell API which device ID to use for login
    const clientType = getClientType();

    // Build URL with client type (API will use this for device ID)
    const params = new URLSearchParams({ clientType });
    if (forceNew) {
      params.append('forceNewDevice', 'true');
    }

    const url = `/api/matrix/account?${params.toString()}`;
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
      if (data.error === 'DEVICE_REAUTH_FAILED') {
        // Device exists but re-auth failed - expose this so caller can decide to force new
        const error = new Error(data.errorMessage || 'Device re-authentication failed');
        (error as Error & { code?: string; deviceId?: string }).code = 'DEVICE_REAUTH_FAILED';
        (error as Error & { code?: string; deviceId?: string }).deviceId = data.deviceId;
        throw error;
      }
      throw new Error(data.error || 'Failed to get Matrix credentials');
    }

    // Store the device ID locally for this client type
    if (data.deviceId && data.userId) {
      setClientDeviceId(data.userId, data.deviceId);
    }

    console.log('[Matrix] Device credentials ready:', {
      userId: data.userId,
      deviceId: data.deviceId,
      clientType,
      homeserver: data.homeserver,
    });
    return data;
  }, [getClientType, setClientDeviceId]);

  /**
   * Request new device - tells API to create a NEW device for this client type
   * Used when recovering from key conflicts or resetting device
   */
  const requestNewDevice = useCallback(async () => {
    const clientType = getClientType();
    console.log(`[Matrix] Requesting new ${clientType} device...`);

    // Tell API to create new device for this client type
    const params = new URLSearchParams({
      clientType,
      forceNewDevice: 'true',
    });

    const response = await fetch(`/api/matrix/account?${params.toString()}`, {
      method: 'POST',
      credentials: 'include',
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ error: 'Unknown error' }));
      throw new Error(error.error || 'Failed to create new device');
    }

    const data = await response.json();

    // Store the new device ID locally
    if (data.deviceId && data.userId) {
      setClientDeviceId(data.userId, data.deviceId);
    }

    console.log('[Matrix] New device created:', {
      userId: data.userId,
      deviceId: data.deviceId,
      clientType,
    });

    return data;
  }, [getClientType, setClientDeviceId]);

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
