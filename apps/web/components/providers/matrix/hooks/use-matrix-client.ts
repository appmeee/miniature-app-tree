/**
 * Matrix client creation and IndexedDB store management
 *
 * Handles:
 * - Dynamic SDK loading
 * - IndexedDB store creation (sync + crypto)
 * - Matrix client instantiation
 * - Basic credential fetching
 */

import { useCallback, useRef } from "react";
import { MATRIX_CONFIG } from "@/lib/matrix/client";
import { configureMatrixLogger } from "@/lib/matrix/logger-config";
import {
  SYNC_STORE_NAME,
  CRYPTO_STORE_NAME,
  generateStoragePassword,
} from "../constants";
import { getCachedRecoveryKey } from "../utils/storage";
import type { MatrixClient } from "../types";

export interface MatrixClientOptions {
  accessToken: string;
  matrixUserId: string;
  deviceId: string;
  pendingRecoveryKeyRef: React.MutableRefObject<{
    privateKey: Uint8Array;
    encodedPrivateKey?: string;
  } | null>;
  onDeviceReset?: (newCredentials: {
    accessToken: string;
    deviceId: string;
  }) => void;
}

export interface UseMatrixClientReturn {
  loadSdk: () => Promise<typeof import("matrix-js-sdk")>;
  createMatrixClient: (options: MatrixClientOptions) => Promise<{
    client: MatrixClient;
    indexedDBStore: InstanceType<typeof import("matrix-js-sdk").IndexedDBStore>;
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
  const sdkRef = useRef<typeof import("matrix-js-sdk") | null>(null);

  /**
   * Dynamically load the Matrix SDK (code-splitting)
   * Also configures the Matrix logger for reduced verbosity in production
   */
  const loadSdk = useCallback(async () => {
    if (sdkRef.current) return sdkRef.current;

    // Configure logger before loading SDK to suppress noisy logs
    // (e.g., PerSessionKeyBackupDownloader making 10k+ 404 requests)
    await configureMatrixLogger();

    const sdk = await import("matrix-js-sdk");
    sdkRef.current = sdk;
    return sdk;
  }, []);

  /**
   * Detect client type for device ID prefix
   * Returns browser-specific type for web clients
   */
  type ClientType =
    | "DESKTOP"
    | "WEB"
    | "WEB_CHROME"
    | "WEB_FIREFOX"
    | "WEB_SAFARI"
    | "WEB_EDGE"
    | "WEB_OPERA"
    | "WEB_BRAVE"
    | "WEB_ARC"
    | "WEB_OTHER"
    | "MOBILE"
    | "MOBILE_IOS"
    | "MOBILE_ANDROID";

  const getClientType = useCallback((): ClientType => {
    if (typeof window === "undefined") return "WEB";

    const ua = navigator.userAgent;

    // Check if running in Electron (desktop app)
    if ("electron" in window || ua.includes("Electron")) {
      return "DESKTOP";
    }

    // Check if mobile browser
    if (/iPhone|iPad|iPod/i.test(ua)) {
      return "MOBILE_IOS";
    }
    if (/Android/i.test(ua)) {
      return "MOBILE_ANDROID";
    }
    if (/webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
      return "MOBILE";
    }

    // Web browser detection (order matters - more specific first)
    // Arc browser identifies itself uniquely
    if (ua.includes("Arc/")) {
      return "WEB_ARC";
    }
    // Brave has a specific API check
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    if ((navigator as any).brave?.isBrave) {
      return "WEB_BRAVE";
    }
    // Opera (check before Chrome as Opera includes Chrome in UA)
    if (ua.includes("OPR/") || ua.includes("Opera/")) {
      return "WEB_OPERA";
    }
    // Edge (check before Chrome as Edge includes Chrome in UA)
    if (ua.includes("Edg/")) {
      return "WEB_EDGE";
    }
    // Firefox
    if (ua.includes("Firefox/") && !ua.includes("Seamonkey/")) {
      return "WEB_FIREFOX";
    }
    // Safari (check after Chrome/Edge/Opera which all include Safari in UA)
    if (
      ua.includes("Safari/") &&
      !ua.includes("Chrome/") &&
      !ua.includes("Chromium/")
    ) {
      return "WEB_SAFARI";
    }
    // Chrome (includes Chromium-based browsers not detected above)
    if (ua.includes("Chrome/") || ua.includes("Chromium/")) {
      return "WEB_CHROME";
    }

    // Unknown but definitely a web browser
    return "WEB_OTHER";
  }, []);

  /**
   * Store device ID for this client type (local cache - server is source of truth)
   */
  const setClientDeviceId = useCallback(
    (userId: string, deviceId: string): void => {
      const clientType = getClientType();
      const storageKey = `matrix_device_${clientType}_${userId}`;
      localStorage.setItem(storageKey, deviceId);
      console.log(`[Matrix] Stored ${clientType} device: ${deviceId}`);
    },
    [getClientType],
  );

  /**
   * Fetch Matrix credentials from our API
   * Client tells API which device ID to use (based on client type)
   * API logs in with that device ID so access token matches
   */
  const fetchMatrixCredentials = useCallback(
    async (forceNew = false) => {
      console.log("[Matrix] Fetching Matrix credentials...", { forceNew });

      // Get or create device ID for this client type
      // We need to tell API which device ID to use for login
      const clientType = getClientType();

      // Build URL with client type (API will use this for device ID)
      const params = new URLSearchParams({ clientType });
      if (forceNew) {
        params.append("forceNewDevice", "true");
      }

      const url = `/api/matrix/account?${params.toString()}`;
      const response = await fetch(url, {
        method: forceNew ? "POST" : "GET",
        credentials: "include",
      });

      const contentType = response.headers.get("content-type");
      if (!contentType?.includes("application/json")) {
        const text = await response.text();
        console.error("[Matrix] API returned non-JSON response:", {
          status: response.status,
          contentType,
          bodyPreview: text.substring(0, 200),
        });
        throw new Error(
          `API returned ${contentType || "unknown"} instead of JSON (status: ${response.status})`,
        );
      }

      const data = await response.json();

      if (!response.ok) {
        console.error("[Matrix] API error:", data);
        if (
          data.error === "MATRIX_ACCOUNT_CONFLICT" ||
          response.status === 409
        ) {
          const error = new Error(
            data.errorMessage ||
              "Matrix account conflict - your account may have been used on a different server.",
          );
          (error as Error & { code?: string }).code = "MATRIX_ACCOUNT_CONFLICT";
          throw error;
        }
        if (data.error === "DEVICE_REAUTH_FAILED") {
          // Device exists but re-auth failed - expose this so caller can decide to force new
          const error = new Error(
            data.errorMessage || "Device re-authentication failed",
          );
          (error as Error & { code?: string; deviceId?: string }).code =
            "DEVICE_REAUTH_FAILED";
          (error as Error & { code?: string; deviceId?: string }).deviceId =
            data.deviceId;
          throw error;
        }
        throw new Error(data.error || "Failed to get Matrix credentials");
      }

      // Store the device ID locally for this client type
      if (data.deviceId && data.userId) {
        setClientDeviceId(data.userId, data.deviceId);
      }

      console.log("[Matrix] Device credentials ready:", {
        userId: data.userId,
        deviceId: data.deviceId,
        clientType,
        homeserver: data.homeserver,
      });
      return data;
    },
    [getClientType, setClientDeviceId],
  );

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
      forceNewDevice: "true",
    });

    const response = await fetch(`/api/matrix/account?${params.toString()}`, {
      method: "POST",
      credentials: "include",
    });

    if (!response.ok) {
      const error = await response
        .json()
        .catch(() => ({ error: "Unknown error" }));
      throw new Error(error.error || "Failed to create new device");
    }

    const data = await response.json();

    // Store the new device ID locally
    if (data.deviceId && data.userId) {
      setClientDeviceId(data.userId, data.deviceId);
    }

    console.log("[Matrix] New device created:", {
      userId: data.userId,
      deviceId: data.deviceId,
      clientType,
    });

    return data;
  }, [getClientType, setClientDeviceId]);

  /**
   * Check if crypto store was created for a different device
   * The Rust crypto store is encrypted with a device-specific password.
   * If the device ID changes, we need to clear the store before init.
   */
  const checkCryptoStoreDeviceMismatch = useCallback(
    (deviceId: string): boolean => {
      const storedDeviceId = localStorage.getItem("matrix_crypto_store_device");
      if (storedDeviceId && storedDeviceId !== deviceId) {
        console.log(
          `[Matrix] Crypto store device mismatch: stored=${storedDeviceId}, current=${deviceId}`,
        );
        return true;
      }
      return false;
    },
    [],
  );

  /**
   * Clear the Rust crypto store (used when device changes)
   */
  const clearRustCryptoStore = useCallback(async (): Promise<void> => {
    const rustStores = [
      "matrix-js-sdk::matrix-sdk-crypto",
      "matrix-js-sdk::matrix-sdk-crypto-meta",
    ];

    console.log("[Matrix] Clearing Rust crypto stores due to device change...");

    await Promise.all(
      rustStores.map((storeName) => {
        return new Promise<void>((resolve) => {
          const request = indexedDB.deleteDatabase(storeName);
          request.onsuccess = () => {
            console.log(`[Matrix] Deleted ${storeName}`);
            resolve();
          };
          request.onerror = () => {
            console.warn(`[Matrix] Failed to delete ${storeName}`);
            resolve();
          };
          request.onblocked = () => {
            console.warn(`[Matrix] Blocked deleting ${storeName}`);
            resolve();
          };
        });
      }),
    );

    // Clear the stored device marker
    localStorage.removeItem("matrix_crypto_store_device");
  }, []);

  /**
   * Check if device needs reset (user cleared IndexedDB but server still has OTKs)
   *
   * Checks the Rust crypto store (matrix-js-sdk::matrix-sdk-crypto) which contains
   * the actual E2E encryption keys. If this store is empty/missing but the device
   * has been used before (marker in localStorage), we need to reset the device.
   */
  const needsDeviceReset = useCallback(
    async (deviceId: string): Promise<boolean> => {
      const markerKey = `crypto_initialized_${deviceId}`;
      const hasMarker = localStorage.getItem(markerKey) === "true";

      // The Rust crypto store used by matrix-js-sdk
      const rustCryptoStoreName = "matrix-js-sdk::matrix-sdk-crypto";

      return new Promise((resolve) => {
        const request = indexedDB.open(rustCryptoStoreName);

        request.onerror = () => {
          if (hasMarker) {
            console.log(
              `[Matrix] Crypto store inaccessible but marker exists - need device reset`,
            );
            resolve(true);
          } else {
            console.log(
              `[Matrix] Crypto store inaccessible, no marker - fresh setup`,
            );
            resolve(false);
          }
        };

        request.onsuccess = () => {
          const db = request.result;
          const hasStores = db.objectStoreNames.length > 0;
          db.close();

          if (!hasStores && hasMarker) {
            console.log(
              `[Matrix] Crypto store empty but marker exists - IndexedDB was cleared, need reset`,
            );
            resolve(true);
          } else if (!hasStores) {
            console.log(
              `[Matrix] Crypto store empty, no marker - fresh user setup`,
            );
            resolve(false);
          } else {
            console.log(
              `[Matrix] Crypto store has data - normal initialization`,
            );
            resolve(false);
          }
        };

        request.onupgradeneeded = (event) => {
          // Abort to prevent creating an empty phantom database
          const transaction = (event.target as IDBOpenDBRequest).transaction;
          if (transaction) {
            transaction.abort();
          }

          if (hasMarker) {
            console.log(
              `[Matrix] Crypto store being created but marker exists - need reset`,
            );
            resolve(true);
          } else {
            console.log(`[Matrix] New crypto store, no marker - fresh setup`);
            resolve(false);
          }
        };
      });
    },
    [],
  );

  /**
   * Mark crypto as successfully initialized for this device
   * Called after initRustCrypto() succeeds
   * Also stores the device ID so we can detect mismatches on next load
   */
  const markCryptoInitialized = useCallback((deviceId: string): void => {
    const markerKey = `crypto_initialized_${deviceId}`;
    localStorage.setItem(markerKey, "true");
    // Store which device the crypto store was created for
    localStorage.setItem("matrix_crypto_store_device", deviceId);
    console.log(`[Matrix] Marked crypto initialized for device: ${deviceId}`);
  }, []);

  /**
   * Reset device on server - clears OTKs while keeping same device ID
   * Returns result with success flag and error details for proper handling
   */
  const resetDeviceOnServer = useCallback(async (): Promise<
    | {
        success: true;
        accessToken: string;
        deviceId: string;
      }
    | {
        success: false;
        error: string;
        canRetry: boolean;
      }
  > => {
    const clientType = getClientType();
    console.log(
      `[Matrix] Resetting ${clientType} device on server to clear OTKs...`,
    );

    try {
      const response = await fetch(
        `/api/matrix/account?clientType=${clientType}&resetDevice=true`,
        {
          method: "POST",
          credentials: "include",
        },
      );

      if (!response.ok) {
        const error = await response
          .json()
          .catch(() => ({ error: "Unknown error" }));
        console.error(`[Matrix] Device reset failed:`, error);
        return {
          success: false,
          error: error.error || error.errorMessage || `HTTP ${response.status}`,
          canRetry: response.status >= 500 || response.status === 429,
        };
      }

      const data = await response.json();
      console.log(`[Matrix] Device reset successful: ${data.deviceId}`);
      return {
        success: true,
        accessToken: data.accessToken,
        deviceId: data.deviceId,
      };
    } catch (err) {
      console.error(`[Matrix] Device reset request failed:`, err);
      return {
        success: false,
        error: err instanceof Error ? err.message : "Network error",
        canRetry: true,
      };
    }
  }, [getClientType]);

  /**
   * Create a Matrix client with IndexedDB stores
   */
  const createMatrixClient = useCallback(
    async (options: MatrixClientOptions) => {
      let {
        accessToken,
        matrixUserId,
        deviceId,
        pendingRecoveryKeyRef,
        onDeviceReset,
      } = options;
      const sdk = await loadSdk();

      console.log(`[Matrix] Creating client for device: ${deviceId}`);

      // PRE-FLIGHT CHECK: Detect if user cleared IndexedDB but server still has OTKs
      // This causes OTK conflict errors - the SDK generates new keys with same
      // sequential IDs but different values, and the server rejects them.
      const shouldReset = await needsDeviceReset(deviceId);

      if (shouldReset) {
        console.log(
          `[Matrix] IndexedDB cleared - resetting device on server to clear OTKs...`,
        );

        // Use UNIFIED cooldown for any device change (reset or new device creation)
        // This prevents the scenario where pre-flight cooldown leads to reactive new device
        const deviceChangeCooldownKey = "matrix_last_device_change";
        const lastChange = localStorage.getItem(deviceChangeCooldownKey);
        const now = Date.now();

        if (lastChange && now - parseInt(lastChange, 10) < 60000) {
          // Cooldown active - skip reset and let normal init proceed
          // If there's still an OTK conflict, the reactive handler will also be blocked
          console.warn(
            `[Matrix] Device change cooldown active, skipping pre-flight reset (last change ${Math.round((now - parseInt(lastChange, 10)) / 1000)}s ago)`,
          );
        } else {
          // No cooldown - proceed with device reset
          localStorage.setItem(deviceChangeCooldownKey, String(now));

          const resetResult = await resetDeviceOnServer();

          if (resetResult.success) {
            console.log(
              `[Matrix] Device reset successful, using new credentials`,
            );
            accessToken = resetResult.accessToken;
            // deviceId stays the same (that's the point of reset vs forceNew)

            // Notify caller about the credential change
            if (onDeviceReset) {
              onDeviceReset({
                accessToken: resetResult.accessToken,
                deviceId: resetResult.deviceId,
              });
            }
          } else {
            // Device reset failed - this will cause OTK conflicts, so we must fail clearly
            const errorMsg =
              `Device reset required but failed: ${resetResult.error}. ` +
              `Please ${resetResult.canRetry ? "try again or " : ""}clear your browser data and sign in again.`;
            console.error(`[Matrix] ${errorMsg}`);
            throw new Error(errorMsg);
          }
        }
      }

      // PRE-FLIGHT CHECK #2: Check if crypto store was created for a different device
      // The Rust crypto store is encrypted with a device-specific password.
      // If we try to open it with a different device's password, we get "unpickling" errors.
      const hasCryptoMismatch = checkCryptoStoreDeviceMismatch(deviceId);
      if (hasCryptoMismatch) {
        console.log(
          `[Matrix] Device changed - clearing Rust crypto store to prevent unpickling errors`,
        );
        await clearRustCryptoStore();
      }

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
        cryptoStoreName,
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
          getSecretStorageKey: async (
            { keys }: { keys: Record<string, object> },
            _name: string,
          ): Promise<[string, Uint8Array<ArrayBuffer>] | null> => {
            const keyId = Object.keys(keys || {})[0];

            // Check pending key first
            if (keyId && pendingRecoveryKeyRef.current?.privateKey) {
              console.log(
                "[Matrix Crypto] getSecretStorageKey returning pending key for:",
                keyId,
              );
              return [keyId, pendingRecoveryKeyRef.current.privateKey as Uint8Array<ArrayBuffer>];
            }

            // Try to load from localStorage cache (decrypting if needed)
            try {
              const cachedKey = await getCachedRecoveryKey(matrixUserId);
              if (cachedKey && keyId) {
                console.log(
                  "[Matrix Crypto] getSecretStorageKey loading cached key for:",
                  keyId,
                );
                const { decodeRecoveryKey } =
                  await import("matrix-js-sdk/lib/crypto-api/recovery-key");
                const decodedKey = decodeRecoveryKey(cachedKey);
                pendingRecoveryKeyRef.current = {
                  privateKey: decodedKey,
                  encodedPrivateKey: cachedKey,
                };
                return [keyId, decodedKey as Uint8Array<ArrayBuffer>];
              }
            } catch (cacheErr) {
              console.warn(
                "[Matrix Crypto] Failed to load cached recovery key:",
                cacheErr,
              );
            }

            console.warn(
              "[Matrix Crypto] getSecretStorageKey called but no pending key available",
            );
            throw new Error(
              "Recovery key required - please enter your recovery key",
            );
          },
        },
      });

      // Expose for debugging
      if (typeof window !== "undefined") {
        (
          window as unknown as { __MATRIX_CLIENT__: typeof matrixClient }
        ).__MATRIX_CLIENT__ = matrixClient;
      }

      console.log("[Matrix] Starting IndexedDB store...");
      await indexedDBStore.startup();

      // Initialize Rust crypto
      const storagePassword = generateStoragePassword(matrixUserId, deviceId);
      console.log("[Matrix] Initializing Rust crypto for E2E encryption...");
      await matrixClient.initRustCrypto({ storagePassword });

      // Patch receiveSyncChanges to catch DehydratedDevices null pointer crash.
      // The WASM OlmMachine has a bug where the DehydratedDevices struct has a
      // null Device reference, causing "null pointer passed to rust" which kills
      // the client. The crash is in device list processing, not in to-device
      // event handling (which carries room key shares needed for decryption).
      //
      // Strategy: on null pointer crash, retry WITHOUT device lists so that
      // to-device events (key shares) are still processed. Only return empty
      // as a last resort if the retry also fails.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const crypto = matrixClient.getCrypto() as any;
      if (crypto?.receiveSyncChanges) {
        const original = crypto.receiveSyncChanges.bind(crypto);
        crypto.receiveSyncChanges = async (args: unknown) => {
          try {
            return await original(args);
          } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : String(err);
            if (msg.includes("null pointer")) {
              console.warn(
                "[Matrix] Caught null pointer in receiveSyncChanges — retrying without device lists",
              );
              // Retry with device lists stripped out so key shares still process
              try {
                // eslint-disable-next-line @typescript-eslint/no-unused-vars
                const { devices: _, ...strippedArgs } =
                  args as Record<string, unknown>;
                return await original(strippedArgs);
              } catch (retryErr: unknown) {
                const retryMsg =
                  retryErr instanceof Error
                    ? retryErr.message
                    : String(retryErr);
                if (retryMsg.includes("null pointer")) {
                  console.warn(
                    "[Matrix] Retry also hit null pointer — returning empty",
                  );
                  return [];
                }
                throw retryErr;
              }
            }
            throw err;
          }
        };
      }

      // Mark crypto as successfully initialized
      // This is used to detect if IndexedDB is cleared later
      markCryptoInitialized(deviceId);

      return { client: matrixClient as MatrixClient, indexedDBStore };
    },
    [
      loadSdk,
      needsDeviceReset,
      resetDeviceOnServer,
      markCryptoInitialized,
      checkCryptoStoreDeviceMismatch,
      clearRustCryptoStore,
    ],
  );

  return {
    loadSdk,
    createMatrixClient,
    fetchMatrixCredentials,
    requestNewDevice,
  };
}
