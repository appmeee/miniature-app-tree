"use client";

/**
 * Matrix Core Provider
 *
 * This is an orchestration layer that composes specialized hooks:
 * - useMatrixClient: SDK loading, client creation, credentials
 * - useCryptoInit: Cross-signing, device verification
 * - useSecretStorageSetup: Backup detection, recovery key handling
 * - useMatrixSync: Sync events, room reconciliation
 * - useMatrixEvents: Timeline, membership, crypto events
 * - useDMRoom: DM room finding/creation
 * - useRecoveryKey: Server-side recovery key storage
 * - useStorageManagement: IndexedDB store cleanup
 */

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
  useRef,
} from "react";
import { PendingEventOrdering } from "matrix-js-sdk";

/**
 * CROSS-TAB COORDINATION
 * Uses BroadcastChannel to prevent multiple tabs from racing during initialization.
 * When one tab starts initialization, others wait or abort.
 */
const MATRIX_BROADCAST_CHANNEL = "appmeee-matrix-coordination";
type CrossTabMessage = {
  type: "INIT_STARTED" | "INIT_COMPLETED" | "INIT_FAILED" | "DEVICE_CREATED";
  tabId: string;
  timestamp: number;
  deviceId?: string;
};
import { useSession } from "next-auth/react";
import { toast } from "sonner";
// BRIDGE_BOTS imported by useCryptoInit hook
import type {
  MatrixClient,
  Room,
  MatrixCoreContextValue,
  SecuritySetupPhase,
} from "./types";
import {
  verifyAndSignDevice,
  crossSignAllUserDevices,
  waitForSelfSigningKeyCache,
} from "./helpers/crypto-helpers";
import { cacheRecoveryKey, getCachedRecoveryKey } from "./utils/storage";
import { deduplicatedRequest } from "./utils/request-dedup";
import { createDebugLogger } from "@/lib/debug";

const log = createDebugLogger("Matrix");

/**
 * GATEKEEPER: Check if cross-signing keys already exist on the server.
 * If they exist, we should NEVER create new ones - only restore.
 * This prevents the bug where multiple cross-signing key sets get created.
 */
async function checkCrossSigningKeysExist(crypto: {
  getCrossSigningKeyId: (type: string) => Promise<string | null>;
}): Promise<boolean> {
  try {
    // Check if master key exists on server - if it does, cross-signing is already set up
    const masterKeyId = await crypto.getCrossSigningKeyId("master");
    const exists = !!masterKeyId;
    log.log(
      `[Gatekeeper] Cross-signing keys exist on server: ${exists}${masterKeyId ? ` (master: ${masterKeyId})` : ""}`,
    );
    return exists;
  } catch (err) {
    // Check if this is a "not found" error (expected for new users with no keys)
    const error = err as {
      errcode?: string;
      httpStatus?: number;
      message?: string;
    };
    const isNotFound =
      error?.errcode === "M_NOT_FOUND" ||
      error?.httpStatus === 404 ||
      error?.message?.includes("404") ||
      error?.message?.includes("not found");

    if (isNotFound) {
      log.log(
        "[Gatekeeper] Cross-signing keys do not exist (404/M_NOT_FOUND) - new user",
      );
      return false;
    }

    log.warn("[Gatekeeper] Failed to check cross-signing keys:", err);
    // For unexpected errors, assume keys exist to be safe (block creation)
    return true;
  }
}

// Import composed hooks
import { useMatrixClient } from "./hooks/use-matrix-client";
import { useCryptoInit } from "./hooks/use-crypto-init";
import { useSecretStorageSetup } from "./hooks/use-secret-storage-setup";
import { useMatrixSync } from "./hooks/use-matrix-sync";
import { useMatrixEvents } from "./hooks/use-matrix-events";
import { useDMRoom } from "./hooks/use-dm-room";
import { useRecoveryKey } from "./hooks/use-recovery-key";
import { useStorageManagement } from "./hooks/use-storage-management";
import { useReadReceipts } from "./hooks/use-read-receipts";
import { useDisappearingMessages } from "./hooks/use-disappearing-messages";
import { useMessaging } from "./hooks/use-messaging";
import { useTyping } from "./hooks/use-typing";
import { useReactions } from "./hooks/use-reactions";
import { useMessageActions } from "./hooks/use-message-actions";

const MatrixCoreContext = createContext<MatrixCoreContextValue | null>(null);

interface MatrixCoreProviderProps {
  children: ReactNode;
}

export function MatrixCoreProvider({ children }: MatrixCoreProviderProps) {
  const { data: session, status: sessionStatus } = useSession();

  // Core state
  const [client, setClient] = useState<MatrixClient | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [isCryptoEnabled, setIsCryptoEnabled] = useState(false);
  const [cryptoVersion, setCryptoVersion] = useState<string | null>(null);

  // Security setup state
  const [securitySetupPhase, setSecuritySetupPhase] =
    useState<SecuritySetupPhase>("idle");
  const [securitySetupError, setSecuritySetupError] = useState<string | null>(
    null,
  );
  const [hasExistingBackup, setHasExistingBackup] = useState(false);

  // Refs
  const pendingRecoveryKeyRef = useRef<{
    privateKey: Uint8Array;
    encodedPrivateKey?: string;
  } | null>(null);
  const matrixPasswordRef = useRef<string | null>(null);
  const initializingRef = useRef(false);
  const currentDeviceIdRef = useRef<string | null>(null);

  // Mutex to prevent concurrent crypto setup
  // This prevents race conditions where multiple createSecretStorage* calls
  // can run simultaneously and create duplicate keys
  const cryptoSetupMutexRef = useRef<Promise<unknown> | null>(null);

  // CROSS-TAB COORDINATION: Prevent multiple tabs from racing during initialization
  const tabIdRef = useRef<string>(
    `tab_${Date.now()}_${Math.random().toString(36).slice(2)}`,
  );
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);
  const otherTabInitializingRef = useRef<boolean>(false);

  // Setup BroadcastChannel for cross-tab coordination
  useEffect(() => {
    if (typeof window === "undefined" || !window.BroadcastChannel) return;

    try {
      const channel = new BroadcastChannel(MATRIX_BROADCAST_CHANNEL);
      broadcastChannelRef.current = channel;

      channel.onmessage = (event: MessageEvent<CrossTabMessage>) => {
        const msg = event.data;
        if (msg.tabId === tabIdRef.current) return; // Ignore our own messages

        if (msg.type === "INIT_STARTED") {
          log.log(
            `[CrossTab] Another tab (${msg.tabId}) started initialization`,
          );
          otherTabInitializingRef.current = true;
        } else if (
          msg.type === "INIT_COMPLETED" ||
          msg.type === "INIT_FAILED"
        ) {
          log.log(
            `[CrossTab] Another tab (${msg.tabId}) finished initialization: ${msg.type}`,
          );
          otherTabInitializingRef.current = false;
        } else if (msg.type === "DEVICE_CREATED") {
          log.log(
            `[CrossTab] Another tab (${msg.tabId}) created device: ${msg.deviceId}`,
          );
          // If another tab just created a device, we should wait before trying
          otherTabInitializingRef.current = true;
          setTimeout(() => {
            otherTabInitializingRef.current = false;
          }, 5000); // Wait 5 seconds before allowing this tab to try
        }
      };

      return () => {
        channel.close();
        broadcastChannelRef.current = null;
      };
    } catch (err) {
      log.warn("[CrossTab] BroadcastChannel not available:", err);
    }
  }, []);

  // Helper to broadcast cross-tab messages
  const broadcastMessage = useCallback(
    (type: CrossTabMessage["type"], deviceId?: string) => {
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.postMessage({
          type,
          tabId: tabIdRef.current,
          timestamp: Date.now(),
          deviceId,
        } as CrossTabMessage);
      }
    },
    [],
  );

  // Compose hooks
  const {
    loadSdk,
    createMatrixClient,
    fetchMatrixCredentials,
    requestNewDevice,
  } = useMatrixClient();
  const { initializeCrypto, trustBridgeBots } = useCryptoInit();
  const {
    hasServerBackup,
    checkServerRecoveryKey,
    saveRecoveryKeyToServer,
    retrieveRecoveryKeyFromServer,
  } = useRecoveryKey();
  const { clearStores, checkCryptoStoreExists } = useStorageManagement();
  const { checkAndSetupSecretStorage } = useSecretStorageSetup({
    checkServerRecoveryKey,
  });
  const { setupSyncHandlers } = useMatrixSync();
  const { setupEventHandlers } = useMatrixEvents();
  const { getOrCreateDMRoom: getDMRoom } = useDMRoom();

  // Wrapped getOrCreateDMRoom that uses current client
  const getOrCreateDMRoom = useCallback(
    async (targetUserId: string): Promise<string> => {
      if (!client) throw new Error("Not connected to Matrix");
      return getDMRoom(client, targetUserId, loadSdk);
    },
    [client, getDMRoom, loadSdk],
  );

  // Helper for room crypto registration
  const ensureRoomCryptoRegistered = useCallback(
    async (room: Room) => {
      if (!client || !room) return;
      const crypto = client.getCrypto();
      if (!crypto || !room.hasEncryptionStateEvent()) return;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const cryptoBackend = crypto as any;
      if (typeof cryptoBackend.onCryptoEvent !== "function") return;

      const sdk = await loadSdk();
      const timeline = room.getLiveTimeline();
      const state = timeline?.getState?.(sdk.EventTimeline?.FORWARDS ?? "f");
      const encryptionEvent = state?.getStateEvents?.("m.room.encryption", "");
      if (!encryptionEvent) return;

      try {
        await cryptoBackend.onCryptoEvent(room, encryptionEvent);
      } catch (err: unknown) {
        const error = err as Error;
        if (!error?.message?.includes("already")) {
          log.warn("Failed to register room with crypto", err);
        }
      }
    },
    [client, loadSdk],
  );

  // Initialize feature hooks
  const readReceipts = useReadReceipts({ client });
  const disappearingMessages = useDisappearingMessages({ client });
  const messaging = useMessaging({ client, ensureRoomCryptoRegistered });
  const typing = useTyping({ client });
  const reactions = useReactions({ client });
  const messageActions = useMessageActions({ client });

  /**
   * Initialize the Matrix client with full crypto setup
   */
  const initializeClient = useCallback(
    async (
      accessToken: string,
      matrixUserId: string,
      deviceId: string,
      password?: string,
      isRetry = false,
    ) => {
      if (currentDeviceIdRef.current === deviceId && client) {
        log.log(" Already initialized with device", deviceId);
        return;
      }
      currentDeviceIdRef.current = deviceId;
      if (password) matrixPasswordRef.current = password;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let tempClient: any = null;

      try {
        console.time("[Matrix PERF] Total initialization");

        // Check if crypto store exists
        console.time("[Matrix PERF] 1. checkCryptoStoreExists");
        const hasCryptoStore = await checkCryptoStoreExists(deviceId);
        console.timeEnd("[Matrix PERF] 1. checkCryptoStoreExists");
        if (!hasCryptoStore) {
          log.log("No crypto store for device, will create fresh", deviceId);
        }

        // Clear old stores (keep current device)
        console.time("[Matrix PERF] 2. clearStores");
        await clearStores(deviceId);
        console.timeEnd("[Matrix PERF] 2. clearStores");

        // Create client with stores
        console.time("[Matrix PERF] 3. createMatrixClient");
        const { client: matrixClient } = await createMatrixClient({
          accessToken,
          matrixUserId,
          deviceId,
          pendingRecoveryKeyRef,
        });
        console.timeEnd("[Matrix PERF] 3. createMatrixClient");
        tempClient = matrixClient;

        // Initialize crypto (cross-signing, device isolation)
        console.time("[Matrix PERF] 4. initializeCrypto");
        const cryptoResult = await initializeCrypto(matrixClient, {
          matrixUserId,
          password,
          pendingRecoveryKeyRef,
        });
        console.timeEnd("[Matrix PERF] 4. initializeCrypto");
        setIsCryptoEnabled(cryptoResult.isCryptoEnabled);
        setCryptoVersion(cryptoResult.cryptoVersion);

        // Check/setup secret storage
        if (cryptoResult.isCryptoEnabled) {
          console.time("[Matrix PERF] 5. checkAndSetupSecretStorage");
          const storageResult = await checkAndSetupSecretStorage(
            matrixClient,
            matrixUserId,
            password,
            { pendingRecoveryKeyRef },
          );
          console.timeEnd("[Matrix PERF] 5. checkAndSetupSecretStorage");
          setSecuritySetupPhase(storageResult.phase);
          setHasExistingBackup(storageResult.hasExistingBackup);
        }

        // Get SDK for event setup
        console.time("[Matrix PERF] 6. loadSdk");
        const sdk = await loadSdk();
        console.timeEnd("[Matrix PERF] 6. loadSdk");

        // Setup sync handlers
        console.time("[Matrix PERF] 7. setupSyncHandlers");
        setupSyncHandlers(matrixClient, sdk, {
          onRoomsUpdated: setRooms,
          onConnectedChange: setIsConnected,
          onInitialSyncComplete: cryptoResult.isCryptoEnabled
            ? async (syncedClient) => {
                console.time("[Matrix PERF] post-sync trustBridgeBots");
                await trustBridgeBots(syncedClient);
                console.timeEnd("[Matrix PERF] post-sync trustBridgeBots");
              }
            : undefined,
        });
        console.timeEnd("[Matrix PERF] 7. setupSyncHandlers");

        // Setup event handlers
        console.time("[Matrix PERF] 8. setupEventHandlers");
        setupEventHandlers(matrixClient, sdk, {
          onRoomsUpdated: setRooms,
          onNewMessage: messaging.notificationCallbackRef.current || undefined,
          onError: setError,
          onReconnect: async () => {
            await clearStores(undefined, true);
            const credentials = await fetchMatrixCredentials(true);
            if (credentials.provisioned) {
              setClient(null);
              initializingRef.current = false;
              await initializeClient(
                credentials.accessToken,
                credentials.userId,
                credentials.deviceId,
                credentials.password,
              );
            }
          },
        });
        console.timeEnd("[Matrix PERF] 8. setupEventHandlers");

        // Trust bridge bots BEFORE starting sync (critical for E2E encryption)
        // Bridges use cross-signed-tofu: they only share Megolm keys with trusted devices.
        // If sync starts first, initial messages arrive before trust is established,
        // causing permanent "Message unavailable (encrypted)" for those messages.
        if (cryptoResult.isCryptoEnabled) {
          try {
            console.time("[Matrix PERF] 9. trustBridgeBots");
            await trustBridgeBots(matrixClient);
            console.timeEnd("[Matrix PERF] 9. trustBridgeBots");
          } catch (err) {
            log.warn(" Failed to trust bridge bots:", err);
          }
        }

        // Start the client AFTER trust is established
        console.time("[Matrix PERF] 10. startClient");
        await matrixClient.startClient({
          initialSyncLimit: 5,
          lazyLoadMembers: true,
          pollTimeout: 30000,
          pendingEventOrdering: PendingEventOrdering.Detached,
        });
        console.timeEnd("[Matrix PERF] 10. startClient");

        setClient(matrixClient);
        setUserId(matrixUserId);
        setError(null);

        // Expose for debugging
        if (typeof window !== "undefined") {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (window as any).__MATRIX_CLIENT__ = matrixClient;
        }

        console.timeEnd("[Matrix PERF] Total initialization");
        log.log(" Client initialized with E2E encryption");
      } catch (err: unknown) {
        log.error(" Failed to initialize client:", err);

        const error = err as {
          message?: string;
          data?: { error?: string };
          errcode?: string;
        };
        const errorStr = JSON.stringify(err);

        // Specifically detect unpickling/decryption errors (corrupted IndexedDB crypto state)
        // These ALWAYS need a full reset - they cannot be recovered without clearing the store
        const isUnpicklingError =
          error?.message?.includes("unpickling") ||
          error?.message?.includes("failed to be decrypted") ||
          errorStr.includes("unpickling") ||
          errorStr.includes("failed to be decrypted");

        const isKeyConflict =
          isUnpicklingError ||
          error?.message?.includes("already exists") ||
          error?.data?.error?.includes("already exists");

        if (isKeyConflict && !isRetry) {
          // For unpickling errors, skip cooldown - these MUST be fixed immediately
          // The crypto store is corrupted and cannot be used at all
          const deviceChangeCooldownKey = "matrix_last_device_change";
          const lastChange = localStorage.getItem(deviceChangeCooldownKey);
          const now = Date.now();

          if (isUnpicklingError) {
            log.warn(
              " Unpickling error detected - forcing immediate recovery (skipping cooldown)",
            );
            toast.warning("Resetting encryption state", {
              description:
                "Your encrypted message history is being reset due to a corrupted store.",
              duration: 5000,
            });
          } else if (lastChange && now - parseInt(lastChange, 10) < 60000) {
            log.warn(
              ` Device change cooldown active (last change ${Math.round((now - parseInt(lastChange, 10)) / 1000)}s ago)`,
            );
            setError(
              "Matrix encryption error - please wait 60 seconds and try again",
            );
            throw err;
          }

          log.log(
            ` ${isUnpicklingError ? "Unpickling" : "Key conflict"} error, creating new device...`,
          );
          if (tempClient) {
            try {
              tempClient.stopClient();
              tempClient.removeAllListeners();
            } catch {
              /* ignore */
            }
          }

          // Clear the crypto marker to prevent stale state detection
          // This ensures the pre-flight check won't think we have a working device
          if (deviceId) {
            const markerKey = `crypto_initialized_${deviceId}`;
            localStorage.removeItem(markerKey);
            log.log(` Cleared crypto marker: ${markerKey}`);
          }

          await clearStores(undefined, true);
          initializingRef.current = false;
          localStorage.setItem(deviceChangeCooldownKey, String(now));

          // For unpickling errors, set a flag so we can detect repeated failures
          if (isUnpicklingError) {
            const recoveryAttemptKey = "matrix_unpickling_recovery_attempt";
            const lastAttempt = localStorage.getItem(recoveryAttemptKey);
            if (lastAttempt && now - parseInt(lastAttempt, 10) < 5000) {
              // Recovery failed twice within 5 seconds - force page reload
              log.error(
                " Unpickling recovery failed - forcing page reload to clear IndexedDB from memory",
              );
              localStorage.removeItem(recoveryAttemptKey);
              localStorage.setItem("matrix_force_reload", String(now));
              window.location.reload();
              return;
            }
            localStorage.setItem(recoveryAttemptKey, String(now));
          }

          const newCreds = await requestNewDevice();
          return initializeClient(
            newCreds.accessToken,
            newCreds.userId,
            newCreds.deviceId,
            newCreds.password,
            true,
          );
        }

        setError(
          err instanceof Error ? err.message : "Failed to initialize crypto",
        );
        throw err;
      } finally {
        initializingRef.current = false;
      }
    },
    [
      client,
      checkCryptoStoreExists,
      clearStores,
      createMatrixClient,
      initializeCrypto,
      checkAndSetupSecretStorage,
      trustBridgeBots,
      loadSdk,
      setupSyncHandlers,
      setupEventHandlers,
      messaging.notificationCallbackRef,
      fetchMatrixCredentials,
      requestNewDevice,
    ],
  );

  // Auto-connect when session is available
  useEffect(() => {
    if (sessionStatus === "loading") return;
    if (!session?.user) {
      setIsLoading(false);
      return;
    }
    // ATOMIC CHECK: Both conditions must pass, and we set immediately after
    // JavaScript's single-threaded event loop ensures this is atomic
    if (client || initializingRef.current) return;

    // CROSS-TAB: Check if another tab is initializing
    if (otherTabInitializingRef.current) {
      log.log("[CrossTab] Another tab is initializing, waiting...");
      return;
    }

    initializingRef.current = true;

    // Store this initialization's timestamp for race detection
    const initStartTime = Date.now();
    log.log(`[Init] Starting initialization at ${initStartTime}`);

    // Broadcast that we're starting initialization
    broadcastMessage("INIT_STARTED");

    const connect = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const credentials = await fetchMatrixCredentials();
        if (credentials.provisioned) {
          await initializeClient(
            credentials.accessToken,
            credentials.userId,
            credentials.deviceId,
            credentials.password,
          );
          // Broadcast successful initialization
          broadcastMessage("INIT_COMPLETED");
        }
      } catch (err) {
        log.error(" Failed to connect:", err);
        const errorCode = (err as Error & { code?: string }).code;

        // Handle device re-auth failure by requesting new device
        if (errorCode === "DEVICE_REAUTH_FAILED") {
          // Check cooldown before creating new device
          // This prevents rapid device proliferation in error loops
          const deviceChangeCooldownKey = "matrix_last_device_change";
          const lastChange = localStorage.getItem(deviceChangeCooldownKey);
          const now = Date.now();
          if (lastChange && now - parseInt(lastChange, 10) < 60000) {
            log.warn(
              ` [Cooldown] Device change blocked - last change ${Math.round((now - parseInt(lastChange, 10)) / 1000)}s ago`,
            );
            setError("Please wait 60 seconds before retrying");
            initializingRef.current = false;
            return;
          }

          log.log(" Device re-auth failed, requesting new device...");
          try {
            localStorage.setItem(deviceChangeCooldownKey, String(now));
            const newCreds = await requestNewDevice();
            // Broadcast device creation to other tabs
            broadcastMessage("DEVICE_CREATED", newCreds.deviceId);
            await initializeClient(
              newCreds.accessToken,
              newCreds.userId,
              newCreds.deviceId,
              newCreds.password,
            );
            broadcastMessage("INIT_COMPLETED");
            return; // Success after recovery
          } catch (recoveryErr) {
            log.error(" Failed to recover with new device:", recoveryErr);
            setError("Failed to create new device");
            initializingRef.current = false;
            broadcastMessage("INIT_FAILED");
            return;
          }
        }

        setError(err instanceof Error ? err.message : "Failed to connect");
        initializingRef.current = false;
        // Broadcast failed initialization
        broadcastMessage("INIT_FAILED");

        if (errorCode === "MATRIX_ACCOUNT_CONFLICT") {
          toast.error("Matrix Account Sync Issue", {
            description: "Your account was used on a different server.",
            duration: 10000,
          });
        }
      } finally {
        setIsLoading(false);
      }
    };

    connect();
  }, [
    session,
    sessionStatus,
    client,
    fetchMatrixCredentials,
    initializeClient,
    requestNewDevice,
    broadcastMessage,
  ]);

  // Sync continues running on background tabs.
  // stopClient() destroys the OlmMachine (WASM crypto) which cannot be
  // restarted — calling startClient() after that causes null pointer
  // crashes in receiveSyncChanges. AbortErrors from throttled background
  // long-polls are harmless and filtered by the sync error handler.

  // Reconnect
  const reconnect = useCallback(async () => {
    if (client) {
      client.stopClient();
      client.removeAllListeners();
      setClient(null);
    }

    setIsLoading(true);
    setError(null);

    try {
      const credentials = await fetchMatrixCredentials();
      if (credentials.provisioned) {
        await initializeClient(
          credentials.accessToken,
          credentials.userId,
          credentials.deviceId,
          credentials.password,
        );
      }
    } catch (err) {
      const errorCode = (err as Error & { code?: string }).code;

      // Handle device re-auth failure by requesting new device
      if (errorCode === "DEVICE_REAUTH_FAILED") {
        // Check cooldown before creating new device
        // This prevents rapid device proliferation in error loops
        const deviceChangeCooldownKey = "matrix_last_device_change";
        const lastChange = localStorage.getItem(deviceChangeCooldownKey);
        const now = Date.now();
        if (lastChange && now - parseInt(lastChange, 10) < 60000) {
          log.warn(
            ` [Cooldown] Reconnect device change blocked - last change ${Math.round((now - parseInt(lastChange, 10)) / 1000)}s ago`,
          );
          setError("Please wait 60 seconds before retrying");
          throw new Error("Device change cooldown active");
        }

        log.log(" Reconnect: device re-auth failed, requesting new device...");
        localStorage.setItem(deviceChangeCooldownKey, String(now));
        const newCreds = await requestNewDevice();
        await initializeClient(
          newCreds.accessToken,
          newCreds.userId,
          newCreds.deviceId,
          newCreds.password,
        );
        return;
      }

      setError(err instanceof Error ? err.message : "Failed to reconnect");
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [client, fetchMatrixCredentials, initializeClient, requestNewDevice]);

  // Disconnect
  const disconnect = useCallback(() => {
    if (client) {
      client.stopClient();
      client.removeAllListeners();
    }
    setClient(null);
    setIsConnected(false);
    setUserId(null);
    setRooms([]);
    setError(null);
    setIsCryptoEnabled(false);
    setCryptoVersion(null);
  }, [client]);

  const getRoom = useCallback(
    (roomId: string) => {
      return client?.getRoom(roomId) || null;
    },
    [client],
  );

  const isRoomEncrypted = useCallback(
    (roomId: string): boolean => {
      const room = client?.getRoom(roomId);
      return room?.hasEncryptionStateEvent() ?? false;
    },
    [client],
  );

  // Security setup functions
  const createSecretStorageWithPassphrase = useCallback(
    async (passphrase: string): Promise<{ recoveryKey: string } | null> => {
      // MUTEX: Prevent concurrent crypto setup operations
      if (cryptoSetupMutexRef.current) {
        log.warn("[Mutex] Crypto setup already in progress, waiting...");
        try {
          await cryptoSetupMutexRef.current;
        } catch {
          // Previous operation failed, continue with this one
        }
      }

      // Create mutex promise for this operation
      let releaseMutex: () => void;
      cryptoSetupMutexRef.current = new Promise<void>((resolve) => {
        releaseMutex = resolve;
      });

      try {
        if (!client) {
          setSecuritySetupError("Matrix client not connected");
          return null;
        }

        const crypto = client.getCrypto();
        if (!crypto) {
          setSecuritySetupError("Encryption not available");
          return null;
        }

        // GATEKEEPER: Check if cross-signing keys already exist
        // If they do, check if they're RECOVERABLE before blocking
        const keysExist = await checkCrossSigningKeysExist(crypto);
        if (keysExist) {
          // Check if the keys are actually recoverable
          // Keys are recoverable ONLY if private keys are in secret storage OR we have a cached recovery key
          // Secret storage can exist but be empty of cross-signing keys
          const csStatus = await crypto.getCrossSigningStatus();
          const matrixUserId = client.getUserId();
          const cachedKey = matrixUserId
            ? await getCachedRecoveryKey(matrixUserId)
            : null;

          const isRecoverable =
            csStatus.privateKeysInSecretStorage || !!cachedKey;

          log.log(
            "[Gatekeeper/Passphrase] Keys exist, checking recoverability:",
            {
              privateKeysInSecretStorage: csStatus.privateKeysInSecretStorage,
              hasCachedKey: !!cachedKey,
              isRecoverable,
            },
          );

          if (isRecoverable) {
            // Keys exist AND are recoverable - block creation, user should restore
            log.warn(
              "[Gatekeeper] BLOCKED: Cross-signing keys exist and ARE recoverable!",
            );
            log.warn(
              "[Gatekeeper] User must restore with existing recovery key, not create new ones.",
            );
            setSecuritySetupError(
              "Encryption keys already exist for this account. Please use your existing recovery key or passphrase to restore.",
            );
            setSecuritySetupPhase("choose_method");
            setHasExistingBackup(true);
            toast.error("Keys already exist", {
              description:
                'You already have encryption keys. Use "I have a recovery key" to restore them.',
              duration: 8000,
            });
            return null;
          } else {
            // BROKEN STATE: Keys exist but are NOT recoverable
            // This happens when bootstrapCrossSigning succeeded but private keys were never saved
            log.warn(
              "[Gatekeeper] BROKEN STATE DETECTED: Keys exist but are NOT recoverable!",
            );
            log.warn(
              "[Gatekeeper] privateKeysInSecretStorage:",
              csStatus.privateKeysInSecretStorage,
            );
            log.warn(
              "[Gatekeeper] Allowing reset - private keys were never saved to secret storage.",
            );
            toast.warning("Resetting encryption keys", {
              description:
                "Previous keys were corrupted. Creating fresh keys (old encrypted messages will be unreadable).",
              duration: 6000,
            });
            // Continue with key creation - bootstrapCrossSigning with setupNewCrossSigning: true will replace
          }
        } else {
          log.log(
            "[Gatekeeper] No existing keys found, proceeding with new key creation...",
          );
        }

        const recoveryKey =
          await crypto.createRecoveryKeyFromPassphrase(passphrase);
        pendingRecoveryKeyRef.current = recoveryKey;

        await crypto.bootstrapCrossSigning({
          setupNewCrossSigning: true,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          authUploadDeviceSigningKeys: async (makeRequest: any) => {
            try {
              await makeRequest(null);
            } catch (err: unknown) {
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const uiaErr = err as any;
              if (uiaErr?.data?.flows) {
                if (matrixPasswordRef.current && userId) {
                  log.log("[UIA] Authenticating with password...");
                  await makeRequest({
                    type: "m.login.password",
                    identifier: { type: "m.id.user", user: userId },
                    password: matrixPasswordRef.current,
                    session: uiaErr?.data?.session,
                  });
                  log.log("[UIA] Authentication successful");
                } else {
                  log.error("[UIA] Password required but not available");
                  throw new Error(
                    "UIA_PASSWORD_REQUIRED: Interactive authentication required but password not available",
                  );
                }
              } else {
                throw err;
              }
            }
          },
        });

        // Wait for OlmMachine cache to populate
        log.log("[Create/Passphrase] Waiting for self-signing key cache...");
        const passphraseKeysCached = await waitForSelfSigningKeyCache(crypto);
        if (!passphraseKeysCached) {
          log.warn(
            "[Create/Passphrase] Self-signing key not cached - device signing may fail",
          );
        }

        await crypto.bootstrapSecretStorage({
          setupNewSecretStorage: true,
          createSecretStorageKey: async () => recoveryKey,
          setupNewKeyBackup: true,
        });

        await verifyAndSignDevice(client, crypto);

        // Save to server for cross-platform access
        const matrixUserId = client.getUserId();
        if (matrixUserId && recoveryKey.encodedPrivateKey) {
          await saveRecoveryKeyToServer(
            recoveryKey.encodedPrivateKey,
            passphrase,
            matrixUserId,
          );
          const storageKey = `appmeee_recovery_key_${matrixUserId}`;
          localStorage.setItem(storageKey, recoveryKey.encodedPrivateKey);
        }

        return { recoveryKey: recoveryKey.encodedPrivateKey || "" };
      } catch (err) {
        log.error(" Failed to create secret storage:", err);

        // Check for key conflict error - needs device re-registration
        // Build error string from multiple sources for robust detection
        const errObj = err as {
          message?: string;
          errcode?: string;
          data?: { error?: string };
          name?: string;
        };
        const errorParts = [
          errObj.message || "",
          errObj.errcode || "",
          errObj.data?.error || "",
          errObj.name || "",
          String(err),
        ]
          .join(" ")
          .toLowerCase();

        log.log(" Error detection string:", errorParts.substring(0, 200));

        const isKeyConflict =
          errorParts.includes("already exists") ||
          errorParts.includes("one time key") ||
          errorParts.includes("otk") ||
          errorParts.includes("unpickling") ||
          errorParts.includes("keys/upload") ||
          (errorParts.includes("400") && errorParts.includes("key"));

        if (isKeyConflict) {
          // Check unified cooldown before creating new device
          const deviceChangeCooldownKey = "matrix_last_device_change";
          const lastChange = localStorage.getItem(deviceChangeCooldownKey);
          const now = Date.now();
          if (lastChange && now - parseInt(lastChange, 10) < 60000) {
            log.warn(` Device change cooldown active during passphrase setup`);
            setSecuritySetupError(
              "Please wait 60 seconds before retrying encryption setup.",
            );
            return null;
          }

          log.log(" Key conflict detected, attempting automatic recovery...");
          // Show a non-error message while recovering
          setSecuritySetupError(null);
          setSecuritySetupPhase("idle"); // Hide dialog during recovery

          // Trigger reconnect with new device
          try {
            localStorage.setItem(deviceChangeCooldownKey, String(now));
            await clearStores(undefined, true);
            const newCreds = await requestNewDevice();
            await initializeClient(
              newCreds.accessToken,
              newCreds.userId,
              newCreds.deviceId,
              newCreds.password,
              true,
            );
            // Let initializeClient determine the correct phase via checkAndSetupSecretStorage
            // Don't override - if keys exist, it will set hasExistingBackup=true and show restore options
            // If no keys, it will prompt for fresh setup
            log.log(
              " Recovery complete, phase set by checkAndSetupSecretStorage",
            );
          } catch (recoveryErr) {
            log.error(" Auto-recovery failed:", recoveryErr);
            setSecuritySetupError(
              "Encryption sync failed. Please sign out and sign back in to reset.",
            );
            setSecuritySetupPhase("error");
          }
        } else {
          setSecuritySetupError(
            err instanceof Error
              ? err.message
              : "Failed to create security key",
          );
        }
        return null;
      } finally {
        // Release mutex
        releaseMutex!();
        cryptoSetupMutexRef.current = null;
      }
    },
    [
      client,
      userId,
      saveRecoveryKeyToServer,
      clearStores,
      requestNewDevice,
      initializeClient,
    ],
  );

  const createSecretStorageWithGeneratedKey = useCallback(async (): Promise<{
    recoveryKey: string;
  } | null> => {
    // MUTEX: Prevent concurrent crypto setup operations
    if (cryptoSetupMutexRef.current) {
      log.warn("[Mutex] Crypto setup already in progress, waiting...");
      try {
        await cryptoSetupMutexRef.current;
      } catch {
        // Previous operation failed, continue with this one
      }
    }

    // Create mutex promise for this operation
    let releaseMutex: () => void;
    cryptoSetupMutexRef.current = new Promise<void>((resolve) => {
      releaseMutex = resolve;
    });

    try {
      if (!client) {
        setSecuritySetupError("Matrix client not connected");
        return null;
      }

      const crypto = client.getCrypto();
      if (!crypto) {
        setSecuritySetupError("Encryption not available");
        return null;
      }

      // GATEKEEPER: Check if cross-signing keys already exist
      // If they do, check if they're RECOVERABLE before blocking
      const keysExist = await checkCrossSigningKeysExist(crypto);
      if (keysExist) {
        // Check if the keys are actually recoverable
        // Keys are recoverable ONLY if private keys are in secret storage OR we have a cached recovery key
        // Secret storage can exist but be empty of cross-signing keys
        const csStatus = await crypto.getCrossSigningStatus();
        const matrixUserId = client.getUserId();
        const cachedKey = matrixUserId
          ? await getCachedRecoveryKey(matrixUserId)
          : null;

        const isRecoverable =
          csStatus.privateKeysInSecretStorage || !!cachedKey;

        log.log("[Gatekeeper] Keys exist, checking recoverability:", {
          privateKeysInSecretStorage: csStatus.privateKeysInSecretStorage,
          hasCachedKey: !!cachedKey,
          isRecoverable,
        });

        if (isRecoverable) {
          // Keys exist AND are recoverable - block creation, user should restore
          log.warn(
            "[Gatekeeper] BLOCKED: Cross-signing keys exist and ARE recoverable!",
          );
          log.warn(
            "[Gatekeeper] User must restore with existing recovery key, not create new ones.",
          );
          setSecuritySetupError(
            "Encryption keys already exist for this account. Please use your existing recovery key to restore.",
          );
          setSecuritySetupPhase("choose_method");
          setHasExistingBackup(true);
          toast.error("Keys already exist", {
            description:
              'You already have encryption keys. Use "I have a recovery key" to restore them.',
            duration: 8000,
          });
          return null;
        } else {
          // BROKEN STATE: Keys exist but are NOT recoverable
          // This happens when bootstrapCrossSigning succeeded but private keys were never saved
          log.warn(
            "[Gatekeeper] BROKEN STATE DETECTED: Keys exist but are NOT recoverable!",
          );
          log.warn(
            "[Gatekeeper] privateKeysInSecretStorage:",
            csStatus.privateKeysInSecretStorage,
          );
          log.warn(
            "[Gatekeeper] Allowing reset - private keys were never saved to secret storage.",
          );
          toast.warning("Resetting encryption keys", {
            description:
              "Previous keys were corrupted. Creating fresh keys (old encrypted messages will be unreadable).",
            duration: 6000,
          });
          // Continue with key creation - bootstrapCrossSigning with setupNewCrossSigning: true will replace
        }
      } else {
        log.log(
          "[Gatekeeper] No existing keys found, proceeding with new key generation...",
        );
      }

      log.log("[Create/GeneratedKey] Step 1: Creating recovery key...");
      const recoveryKey = await crypto.createRecoveryKeyFromPassphrase();
      pendingRecoveryKeyRef.current = recoveryKey;
      log.log("[Create/GeneratedKey] Step 1 DONE: Recovery key created");

      log.log(
        "[Create/GeneratedKey] Step 2: Bootstrapping cross-signing (setupNewCrossSigning: true)...",
      );
      await crypto.bootstrapCrossSigning({
        setupNewCrossSigning: true,
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        authUploadDeviceSigningKeys: async (makeRequest: any) => {
          try {
            await makeRequest(null);
          } catch (err: unknown) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const uiaErr = err as any;
            if (uiaErr?.data?.flows) {
              if (matrixPasswordRef.current && userId) {
                log.log("[UIA] Authenticating with password...");
                await makeRequest({
                  type: "m.login.password",
                  identifier: { type: "m.id.user", user: userId },
                  password: matrixPasswordRef.current,
                  session: uiaErr?.data?.session,
                });
                log.log("[UIA] Authentication successful");
              } else {
                log.error("[UIA] Password required but not available");
                throw new Error(
                  "UIA_PASSWORD_REQUIRED: Interactive authentication required but password not available",
                );
              }
            } else {
              throw err;
            }
          }
        },
      });
      log.log(
        "[Create/GeneratedKey] Step 2 DONE: bootstrapCrossSigning completed",
      );

      // Wait for OlmMachine cache to populate
      log.log(
        "[Create/GeneratedKey] Step 3: Waiting for self-signing key cache...",
      );
      const generatedKeysCached = await waitForSelfSigningKeyCache(crypto);
      if (!generatedKeysCached) {
        log.warn(
          "[Create/GeneratedKey] Step 3 WARNING: Self-signing key not cached - device signing may fail",
        );
      } else {
        log.log("[Create/GeneratedKey] Step 3 DONE: Self-signing key cached");
      }

      log.log("[Create/GeneratedKey] Step 4: Bootstrapping secret storage...");
      await crypto.bootstrapSecretStorage({
        setupNewSecretStorage: true,
        createSecretStorageKey: async () => recoveryKey,
        setupNewKeyBackup: true,
      });
      log.log("[Create/GeneratedKey] Step 4 DONE: Secret storage created");

      log.log("[Create/GeneratedKey] Step 5: Verifying and signing device...");
      const deviceSigned = await verifyAndSignDevice(client, crypto);
      log.log(
        "[Create/GeneratedKey] Step 5 DONE: Device signed:",
        deviceSigned,
      );

      log.log("[Create/GeneratedKey] Step 6: Saving recovery key...");
      const matrixUserId = client.getUserId();
      if (matrixUserId && recoveryKey.encodedPrivateKey) {
        // Save to localStorage for this device
        const storageKey = `appmeee_recovery_key_${matrixUserId}`;
        localStorage.setItem(storageKey, recoveryKey.encodedPrivateKey);
        log.log(
          "[Create/GeneratedKey] Step 6a: Recovery key saved to localStorage",
        );

        // Also save to server for cross-device access
        // Use the recovery key itself as the "passphrase" for server encryption
        // User will need to enter their recovery key on new devices anyway
        await saveRecoveryKeyToServer(
          recoveryKey.encodedPrivateKey,
          recoveryKey.encodedPrivateKey,
          matrixUserId,
        );
        log.log("[Create/GeneratedKey] Step 6b: Recovery key saved to server");
      }

      log.log("[Create/GeneratedKey] ✓ ALL STEPS COMPLETED SUCCESSFULLY");
      return { recoveryKey: recoveryKey.encodedPrivateKey || "" };
    } catch (err) {
      log.error("[Create/GeneratedKey] ✗ FAILED at some step:", err);

      // Check for key conflict error - needs device re-registration
      // Build error string from multiple sources for robust detection
      const errObj = err as {
        message?: string;
        errcode?: string;
        data?: { error?: string };
        name?: string;
      };
      const errorParts = [
        errObj.message || "",
        errObj.errcode || "",
        errObj.data?.error || "",
        errObj.name || "",
        String(err),
      ]
        .join(" ")
        .toLowerCase();

      log.log(" Error detection string:", errorParts.substring(0, 200));

      const isKeyConflict =
        errorParts.includes("already exists") ||
        errorParts.includes("one time key") ||
        errorParts.includes("otk") ||
        errorParts.includes("unpickling") ||
        errorParts.includes("keys/upload") ||
        (errorParts.includes("400") && errorParts.includes("key"));

      if (isKeyConflict) {
        // Check unified cooldown before creating new device
        const deviceChangeCooldownKey = "matrix_last_device_change";
        const lastChange = localStorage.getItem(deviceChangeCooldownKey);
        const now = Date.now();
        if (lastChange && now - parseInt(lastChange, 10) < 60000) {
          log.warn(` Device change cooldown active during key generation`);
          setSecuritySetupError(
            "Please wait 60 seconds before retrying encryption setup.",
          );
          return null;
        }

        log.log(" Key conflict detected, attempting automatic recovery...");
        // Show a non-error message while recovering
        setSecuritySetupError(null);
        setSecuritySetupPhase("idle"); // Hide dialog during recovery

        // Trigger reconnect with new device
        try {
          localStorage.setItem(deviceChangeCooldownKey, String(now));
          await clearStores(undefined, true);
          const newCreds = await requestNewDevice();
          await initializeClient(
            newCreds.accessToken,
            newCreds.userId,
            newCreds.deviceId,
            newCreds.password,
            true,
          );
          // Let initializeClient determine the correct phase via checkAndSetupSecretStorage
          // Don't override - if keys exist, it will set hasExistingBackup=true and show restore options
          // If no keys, it will prompt for fresh setup
          log.log(
            " Recovery complete, phase set by checkAndSetupSecretStorage",
          );
        } catch (recoveryErr) {
          log.error(" Auto-recovery failed:", recoveryErr);
          setSecuritySetupError(
            "Encryption sync failed. Please sign out and sign back in to reset.",
          );
          setSecuritySetupPhase("error");
        }
      } else {
        setSecuritySetupError(
          err instanceof Error
            ? err.message
            : "Failed to generate security key",
        );
      }
      return null;
    } finally {
      // Release mutex
      releaseMutex!();
      cryptoSetupMutexRef.current = null;
    }
  }, [
    client,
    userId,
    saveRecoveryKeyToServer,
    clearStores,
    requestNewDevice,
    initializeClient,
  ]);

  const restoreWithRecoveryKey = useCallback(
    async (recoveryKey: string): Promise<boolean> => {
      if (!client) {
        setSecuritySetupError("Matrix client not connected");
        return false;
      }
      try {
        const crypto = client.getCrypto();
        if (!crypto) {
          setSecuritySetupError("Encryption not available");
          return false;
        }

        const { decodeRecoveryKey } =
          await import("matrix-js-sdk/lib/crypto-api/recovery-key");
        const decodedKey = decodeRecoveryKey(recoveryKey);
        pendingRecoveryKeyRef.current = {
          privateKey: decodedKey,
          encodedPrivateKey: recoveryKey,
        };

        await crypto.bootstrapSecretStorage({
          createSecretStorageKey: async () => ({ privateKey: decodedKey }),
        });

        // Try to load existing cross-signing keys first
        // Auth handler throws when UIA required but password unavailable
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const authHandler = async (makeRequest: any) => {
          try {
            await makeRequest(null);
          } catch (err: unknown) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const uiaErr = err as any;
            if (uiaErr?.data?.flows) {
              if (matrixPasswordRef.current && userId) {
                log.log("[UIA] Authenticating with password...");
                await makeRequest({
                  type: "m.login.password",
                  identifier: { type: "m.id.user", user: userId },
                  password: matrixPasswordRef.current,
                  session: uiaErr?.data?.session,
                });
                log.log("[UIA] Authentication successful");
              } else {
                // Throw to surface auth failure
                log.error(
                  "[UIA] Password required but not available (OAuth user?)",
                );
                throw new Error(
                  "UIA_PASSWORD_REQUIRED: Interactive authentication required but password not available",
                );
              }
            } else {
              throw err;
            }
          }
        };

        let didUpgradeKeys = false;
        try {
          await crypto.bootstrapCrossSigning({
            setupNewCrossSigning: false, // Try to load existing keys first
            authUploadDeviceSigningKeys: authHandler,
          });
        } catch (crossSignErr) {
          const errMsg = (crossSignErr as Error)?.message || "";
          // RESTORE PATH: If keys use an unsupported algorithm, upgrade them
          // This is DIFFERENT from CREATE paths - user is restoring with their recovery key
          // so upgrading incompatible keys is legitimate (not creating from scratch)
          // OTK conflicts are transient and unrelated to cross-signing — just retry later
          if (
            errMsg.includes("One time key") ||
            errMsg.includes("failed to import")
          ) {
            log.warn(
              "[Restore] OTK/import conflict during cross-signing bootstrap (non-fatal):",
              errMsg,
            );
          } else if (
            errMsg.includes("supported algorithm") ||
            errMsg.includes("Could not decrypt") ||
            errMsg.includes("doesn't match the public key")
          ) {
            log.warn(
              "[Restore] Cross-signing keys mismatch or incompatible, re-creating...",
            );
            try {
              await crypto.bootstrapCrossSigning({
                setupNewCrossSigning: true,
                authUploadDeviceSigningKeys: authHandler,
              });
              didUpgradeKeys = true;
              log.log("[Restore] Cross-signing keys re-created successfully");
            } catch (reCreateErr) {
              const reCreateMsg = (reCreateErr as Error)?.message || "";
              if (reCreateMsg.includes("One time key")) {
                log.warn("[Restore] OTK conflict during re-create (non-fatal)");
              } else {
                throw reCreateErr;
              }
            }
          } else {
            throw crossSignErr;
          }
        }

        // Wait for OlmMachine cache after key upgrade
        // The SDK returns before the cache is updated
        if (didUpgradeKeys) {
          log.log("[Restore] Waiting for self-signing key cache...");
          const keysCached = await waitForSelfSigningKeyCache(crypto);
          if (!keysCached) {
            log.warn("[Restore] Self-signing key not cached after upgrade");
          }
        }

        try {
          await verifyAndSignDevice(client, crypto);
          // Cross-sign ALL user devices so bridges share keys with Safari, iOS, etc.
          await crossSignAllUserDevices(client, crypto);
        } catch (verifyErr) {
          const verifyMsg = (verifyErr as Error)?.message || "";
          // OTK conflicts during device verification are non-fatal
          if (verifyMsg.includes("One time key")) {
            log.warn("[Restore] OTK conflict during device verify (non-fatal)");
          } else {
            throw verifyErr;
          }
        }

        const matrixUserId = client.getUserId();
        if (matrixUserId) {
          await cacheRecoveryKey(matrixUserId, recoveryKey);
        }

        await crypto.loadSessionBackupPrivateKeyFromSecretStorage();
        const backupInfo = (await deduplicatedRequest("getKeyBackupInfo", () =>
          crypto.getKeyBackupInfo(),
        )) as { version?: string } | null;
        if (backupInfo) {
          log.log("Key backup exists, restoring", {
            version: backupInfo.version,
          });
          await crypto.restoreKeyBackup();
        } else {
          // No key backup exists on server - create one (only if none exists)
          log.log(" No key backup exists on server, creating one...");
          try {
            await crypto.resetKeyBackup();
            log.log(" Key backup created successfully");
          } catch (backupErr) {
            log.warn(" Failed to create key backup:", backupErr);
            // Non-fatal - continue without backup
          }
        }

        return true;
      } catch (err) {
        log.error(" Failed to restore:", err);
        const errMsg = err instanceof Error ? err.message : "Invalid recovery key";
        setSecuritySetupError(errMsg);
        // Throw so the dialog can display the specific error
        throw new Error(errMsg);
      }
    },
    [client, userId],
  );

  const restoreWithPassphrase = useCallback(
    async (passphrase: string): Promise<boolean> => {
      if (!client) {
        setSecuritySetupError("Matrix client not connected");
        return false;
      }
      try {
        // Try server-side recovery first
        const serverKey = await retrieveRecoveryKeyFromServer(passphrase);
        if (serverKey) {
          return restoreWithRecoveryKey(serverKey);
        }

        // Fall back to Matrix passphrase derivation
        const crypto = client.getCrypto();
        if (!crypto) {
          setSecuritySetupError("Encryption not available");
          return false;
        }

        const keyInfo = await client.secretStorage.getDefaultKeyId();
        if (!keyInfo) {
          setSecuritySetupError("No secret storage key found");
          return false;
        }

        const keys = await client.secretStorage.isStored(
          "m.cross_signing.master",
        );
        if (!keys?.[keyInfo]?.passphrase) {
          setSecuritySetupError(
            "This backup was not created with a passphrase",
          );
          return false;
        }

        const keyDescription = keys[keyInfo];
        const { deriveRecoveryKeyFromPassphrase } =
          await import("matrix-js-sdk/lib/crypto-api/key-passphrase");
        const derivedKey = await deriveRecoveryKeyFromPassphrase(
          passphrase,
          keyDescription.passphrase.salt,
          keyDescription.passphrase.iterations,
        );

        await crypto.bootstrapSecretStorage({
          createSecretStorageKey: async () => ({ privateKey: derivedKey }),
        });

        // Try to load existing cross-signing keys first
        // Auth handler throws when UIA required but password unavailable
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const passphraseAuthHandler = async (makeRequest: any) => {
          try {
            await makeRequest(null);
          } catch (err: unknown) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const uiaErr = err as any;
            if (uiaErr?.data?.flows) {
              if (matrixPasswordRef.current && userId) {
                log.log("[UIA] Authenticating with password...");
                await makeRequest({
                  type: "m.login.password",
                  identifier: { type: "m.id.user", user: userId },
                  password: matrixPasswordRef.current,
                  session: uiaErr?.data?.session,
                });
                log.log("[UIA] Authentication successful");
              } else {
                // Throw to surface auth failure
                log.error(
                  "[UIA] Password required but not available (OAuth user?)",
                );
                throw new Error(
                  "UIA_PASSWORD_REQUIRED: Interactive authentication required but password not available",
                );
              }
            } else {
              throw err;
            }
          }
        };

        let didUpgradeKeysPassphrase = false;
        try {
          await crypto.bootstrapCrossSigning({
            setupNewCrossSigning: false, // Try to load existing keys first
            authUploadDeviceSigningKeys: passphraseAuthHandler,
          });
        } catch (crossSignErr) {
          const errMsg = (crossSignErr as Error)?.message || "";
          // RESTORE PATH: If keys use an unsupported algorithm, upgrade them
          // This is DIFFERENT from CREATE paths - user is restoring with their passphrase
          // so upgrading incompatible keys is legitimate (not creating from scratch)
          // OTK conflicts are transient and unrelated to cross-signing — just retry later
          if (
            errMsg.includes("One time key") ||
            errMsg.includes("failed to import")
          ) {
            log.warn(
              "[Restore] OTK/import conflict during cross-signing bootstrap (non-fatal):",
              errMsg,
            );
          } else if (
            errMsg.includes("supported algorithm") ||
            errMsg.includes("Could not decrypt") ||
            errMsg.includes("doesn't match the public key")
          ) {
            log.warn(
              "[Restore] Cross-signing keys mismatch or incompatible, re-creating...",
            );
            try {
              await crypto.bootstrapCrossSigning({
                setupNewCrossSigning: true,
                authUploadDeviceSigningKeys: passphraseAuthHandler,
              });
              didUpgradeKeysPassphrase = true;
              log.log("[Restore] Cross-signing keys re-created successfully");
            } catch (reCreateErr) {
              const reCreateMsg = (reCreateErr as Error)?.message || "";
              if (reCreateMsg.includes("One time key")) {
                log.warn("[Restore] OTK conflict during re-create (non-fatal)");
              } else {
                throw reCreateErr;
              }
            }
          } else {
            throw crossSignErr;
          }
        }

        // Wait for OlmMachine cache after key upgrade
        // The SDK returns before the cache is updated
        if (didUpgradeKeysPassphrase) {
          log.log("[Restore] Waiting for self-signing key cache...");
          const keysCached = await waitForSelfSigningKeyCache(crypto);
          if (!keysCached) {
            log.warn("[Restore] Self-signing key not cached after upgrade");
          }
        }

        await verifyAndSignDevice(client, crypto);
        // Cross-sign ALL user devices so bridges share keys with Safari, iOS, etc.
        await crossSignAllUserDevices(client, crypto);
        await crypto.loadSessionBackupPrivateKeyFromSecretStorage();

        const backupInfo = (await deduplicatedRequest("getKeyBackupInfo", () =>
          crypto.getKeyBackupInfo(),
        )) as { version?: string } | null;
        if (backupInfo) {
          log.log("Key backup exists, restoring", {
            version: backupInfo.version,
          });
          await crypto.restoreKeyBackup();
        } else {
          // No key backup exists on server - create one (only if none exists)
          log.log(" No key backup exists on server, creating one...");
          try {
            await crypto.resetKeyBackup();
            log.log(" Key backup created successfully");
          } catch (backupErr) {
            log.warn(" Failed to create key backup:", backupErr);
            // Non-fatal - continue without backup
          }
        }

        return true;
      } catch (err) {
        log.error(" Failed to restore:", err);
        setSecuritySetupError(
          err instanceof Error ? err.message : "Invalid passphrase",
        );
        return false;
      }
    },
    [client, userId, retrieveRecoveryKeyFromServer, restoreWithRecoveryKey],
  );

  const skipSecuritySetup = useCallback(() => {
    setSecuritySetupPhase("idle");
    setSecuritySetupError(null);
  }, []);

  const completeSecuritySetup = useCallback(() => {
    setSecuritySetupPhase("idle");
    setSecuritySetupError(null);
    pendingRecoveryKeyRef.current = null;
  }, []);

  // Include session loading state - users should see "Connecting..." while we wait to auto-connect
  const effectiveLoading = isLoading || sessionStatus === "loading";

  return (
    <MatrixCoreContext.Provider
      value={{
        client,
        isConnected,
        isLoading: effectiveLoading,
        error,
        userId,
        isCryptoEnabled,
        cryptoVersion,
        // Security setup
        securitySetupPhase,
        securitySetupError,
        hasExistingBackup,
        hasServerBackup,
        setSecuritySetupPhase,
        createSecretStorageWithPassphrase,
        createSecretStorageWithGeneratedKey,
        restoreWithRecoveryKey,
        restoreWithPassphrase,
        skipSecuritySetup,
        completeSecuritySetup,
        // Connection
        reconnect,
        disconnect,
        rooms,
        getRoom,
        isRoomEncrypted,
        // Messaging
        sendMessage: messaging.sendMessage,
        sendAttachment: messaging.sendAttachment,
        sendVoiceMessage: messaging.sendVoiceMessage,
        onNewMessageNotification: messaging.onNewMessageNotification,
        // Read receipts
        sendReadReceipt: readReceipts.sendReadReceipt,
        getReadReceipts: readReceipts.getReadReceipts,
        readReceiptPrivacy: readReceipts.readReceiptPrivacy,
        setReadReceiptPrivacy: readReceipts.setReadReceiptPrivacy,
        // Disappearing messages (Matrix-only, not bridged rooms)
        getDisappearingTimer: disappearingMessages.getDisappearingTimer,
        setDisappearingTimer: disappearingMessages.setDisappearingTimer,
        roomRetentionPolicies: disappearingMessages.roomRetentionPolicies,
        isDisappearingSupported: disappearingMessages.isDisappearingSupported,
        getUnsupportedReason: disappearingMessages.getUnsupportedReason,
        // Typing indicators
        sendTyping: typing.sendTyping,
        getTypingUsers: typing.getTypingUsers,
        // Reactions
        sendReaction: reactions.sendReaction,
        removeReaction: reactions.removeReaction,
        getReactions: reactions.getReactions,
        getAggregatedReactions: reactions.getAggregatedReactions,
        // Message actions (edit/unsend)
        editMessage: messageActions.editMessage,
        redactMessage: messageActions.redactMessage,
        canEditMessage: messageActions.canEditMessage,
        canRedactMessage: messageActions.canRedactMessage,
        // Internal helpers
        getOrCreateDMRoom,
        ensureRoomCryptoRegistered,
        loadSdk,
      }}
    >
      {children}
    </MatrixCoreContext.Provider>
  );
}

export function useMatrixCore(): MatrixCoreContextValue {
  const context = useContext(MatrixCoreContext);
  if (!context) {
    throw new Error("useMatrixCore must be used within a MatrixCoreProvider");
  }
  return context;
}

export { MatrixCoreContext };
