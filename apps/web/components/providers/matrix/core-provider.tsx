'use client';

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

import { createContext, useContext, useState, useEffect, useCallback, ReactNode, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { toast } from 'sonner';
// BRIDGE_BOTS imported by useCryptoInit hook
import type {
  MatrixClient,
  Room,
  MatrixCoreContextValue,
  SecuritySetupPhase,
} from './types';
import { verifyAndSignDevice } from './helpers/crypto-helpers';
import { cacheRecoveryKey } from './utils/storage';
import { deduplicatedRequest } from './utils/request-dedup';
import { createDebugLogger } from '@/lib/debug';

const log = createDebugLogger('Matrix');

/**
 * GATEKEEPER: Check if cross-signing keys already exist on the server.
 * If they exist, we should NEVER create new ones - only restore.
 * This prevents the bug where multiple cross-signing key sets get created.
 */
async function checkCrossSigningKeysExist(crypto: { getCrossSigningKeyId: (type: string) => Promise<string | null> }): Promise<boolean> {
  try {
    // Check if master key exists on server - if it does, cross-signing is already set up
    const masterKeyId = await crypto.getCrossSigningKeyId('master');
    const exists = !!masterKeyId;
    log.log(`[Gatekeeper] Cross-signing keys exist on server: ${exists}${masterKeyId ? ` (master: ${masterKeyId})` : ''}`);
    return exists;
  } catch (err) {
    // Check if this is a "not found" error (expected for new users with no keys)
    const error = err as { errcode?: string; httpStatus?: number; message?: string };
    const isNotFound = error?.errcode === 'M_NOT_FOUND' ||
                       error?.httpStatus === 404 ||
                       error?.message?.includes('404') ||
                       error?.message?.includes('not found');

    if (isNotFound) {
      log.log('[Gatekeeper] Cross-signing keys do not exist (404/M_NOT_FOUND) - new user');
      return false;
    }

    log.warn('[Gatekeeper] Failed to check cross-signing keys:', err);
    // For unexpected errors, assume keys exist to be safe (block creation)
    return true;
  }
}

// Import composed hooks
import { useMatrixClient } from './hooks/use-matrix-client';
import { useCryptoInit } from './hooks/use-crypto-init';
import { useSecretStorageSetup } from './hooks/use-secret-storage-setup';
import { useMatrixSync } from './hooks/use-matrix-sync';
import { useMatrixEvents } from './hooks/use-matrix-events';
import { useDMRoom } from './hooks/use-dm-room';
import { useRecoveryKey } from './hooks/use-recovery-key';
import { useStorageManagement } from './hooks/use-storage-management';
import { useReadReceipts } from './hooks/use-read-receipts';
import { useDisappearingMessages } from './hooks/use-disappearing-messages';
import { useMessaging } from './hooks/use-messaging';
import { useTyping } from './hooks/use-typing';
import { useReactions } from './hooks/use-reactions';
import { useMessageActions } from './hooks/use-message-actions';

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
  const [securitySetupPhase, setSecuritySetupPhase] = useState<SecuritySetupPhase>('idle');
  const [securitySetupError, setSecuritySetupError] = useState<string | null>(null);
  const [hasExistingBackup, setHasExistingBackup] = useState(false);

  // Refs
  const pendingRecoveryKeyRef = useRef<{ privateKey: Uint8Array; encodedPrivateKey?: string } | null>(null);
  const matrixPasswordRef = useRef<string | null>(null);
  const initializingRef = useRef(false);
  const currentDeviceIdRef = useRef<string | null>(null);

  // Compose hooks
  const { loadSdk, createMatrixClient, fetchMatrixCredentials, requestNewDevice } = useMatrixClient();
  const { initializeCrypto, trustBridgeBots } = useCryptoInit();
  const { hasServerBackup, checkServerRecoveryKey, saveRecoveryKeyToServer, retrieveRecoveryKeyFromServer } = useRecoveryKey();
  const { clearStores, checkCryptoStoreExists } = useStorageManagement();
  const { checkAndSetupSecretStorage } = useSecretStorageSetup({ checkServerRecoveryKey });
  const { setupSyncHandlers } = useMatrixSync();
  const { setupEventHandlers } = useMatrixEvents();
  const { getOrCreateDMRoom: getDMRoom } = useDMRoom();

  // Wrapped getOrCreateDMRoom that uses current client
  const getOrCreateDMRoom = useCallback(async (targetUserId: string): Promise<string> => {
    if (!client) throw new Error('Not connected to Matrix');
    return getDMRoom(client, targetUserId, loadSdk);
  }, [client, getDMRoom, loadSdk]);

  // Helper for room crypto registration
  const ensureRoomCryptoRegistered = useCallback(async (room: Room) => {
    if (!client || !room) return;
    const crypto = client.getCrypto();
    if (!crypto || !room.hasEncryptionStateEvent()) return;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cryptoBackend = crypto as any;
    if (typeof cryptoBackend.onCryptoEvent !== 'function') return;

    const sdk = await loadSdk();
    const timeline = room.getLiveTimeline();
    const state = timeline?.getState?.(sdk.EventTimeline?.FORWARDS ?? 'f');
    const encryptionEvent = state?.getStateEvents?.('m.room.encryption', '');
    if (!encryptionEvent) return;

    try {
      await cryptoBackend.onCryptoEvent(room, encryptionEvent);
    } catch (err: unknown) {
      const error = err as Error;
      if (!error?.message?.includes('already')) {
        log.warn('Failed to register room with crypto', err);
      }
    }
  }, [client, loadSdk]);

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
  const initializeClient = useCallback(async (
    accessToken: string,
    matrixUserId: string,
    deviceId: string,
    password?: string,
    isRetry = false
  ) => {
    if (currentDeviceIdRef.current === deviceId && client) {
      log.log(' Already initialized with device', deviceId);
      return;
    }
    currentDeviceIdRef.current = deviceId;
    if (password) matrixPasswordRef.current = password;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let tempClient: any = null;

    try {
      // Check if crypto store exists
      const hasCryptoStore = await checkCryptoStoreExists(deviceId);
      if (!hasCryptoStore) {
        log.log('No crypto store for device, will create fresh', deviceId);
      }

      // Clear old stores (keep current device)
      await clearStores(deviceId);

      // Create client with stores
      const { client: matrixClient } = await createMatrixClient({
        accessToken,
        matrixUserId,
        deviceId,
        pendingRecoveryKeyRef,
      });
      tempClient = matrixClient;

      // Initialize crypto (cross-signing, device isolation)
      const cryptoResult = await initializeCrypto(matrixClient, {
        matrixUserId,
        password,
        pendingRecoveryKeyRef,
      });
      setIsCryptoEnabled(cryptoResult.isCryptoEnabled);
      setCryptoVersion(cryptoResult.cryptoVersion);

      // Check/setup secret storage
      if (cryptoResult.isCryptoEnabled) {
        const storageResult = await checkAndSetupSecretStorage(
          matrixClient,
          matrixUserId,
          password,
          { pendingRecoveryKeyRef }
        );
        setSecuritySetupPhase(storageResult.phase);
        setHasExistingBackup(storageResult.hasExistingBackup);
      }

      // Get SDK for event setup
      const sdk = await loadSdk();

      // Setup sync handlers
      setupSyncHandlers(matrixClient, sdk, {
        onRoomsUpdated: setRooms,
        onConnectedChange: setIsConnected,
      });

      // Setup event handlers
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
              credentials.password
            );
          }
        },
      });

      // Start the client
      await matrixClient.startClient({
        initialSyncLimit: 20,
        lazyLoadMembers: true,
      });

      setClient(matrixClient);
      setUserId(matrixUserId);
      setError(null);

      // Expose for debugging
      if (typeof window !== 'undefined') {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (window as any).__MATRIX_CLIENT__ = matrixClient;
      }

      // Trust bridge bots BEFORE processing messages (critical for E2E encryption)
      // This must complete before encrypted messages arrive from bridges
      if (cryptoResult.isCryptoEnabled) {
        try {
          // Verify our device is cross-signed first (required for mautrix cross-signed-tofu)
          // Use the consolidated helper which includes proper SDK cache wait logic
          const crypto = matrixClient.getCrypto();
          if (crypto) {
            const isVerified = await verifyAndSignDevice(matrixClient, crypto);
            if (isVerified) {
              log.log(' Our device is cross-signed ✓');
            } else {
              log.warn(' Device cross-signing not confirmed - bridges may not share keys');
            }
          }

          // Now trust the bridge bot devices
          await trustBridgeBots(matrixClient);
        } catch (err) {
          log.warn(' Failed to trust bridge bots:', err);
          // Non-fatal - continue but encryption may not work properly
        }
      }

      log.log(' Client initialized with E2E encryption');
    } catch (err: unknown) {
      log.error(' Failed to initialize client:', err);

      const error = err as { message?: string; data?: { error?: string }; errcode?: string };
      const errorStr = JSON.stringify(err);
      const isKeyConflict =
        error?.message?.includes('already exists') ||
        error?.message?.includes('unpickling') ||
        error?.message?.includes('failed to be decrypted') ||
        error?.data?.error?.includes('already exists') ||
        errorStr.includes('unpickling');

      if (isKeyConflict && !isRetry) {
        // Check device creation cooldown
        const lastDeviceCreation = localStorage.getItem('matrix_last_device_creation');
        const now = Date.now();
        if (lastDeviceCreation && (now - parseInt(lastDeviceCreation, 10)) < 60000) {
          setError('Matrix encryption error - please wait and try again');
          throw err;
        }

        log.log(' Key conflict, creating new device...');
        if (tempClient) {
          try {
            tempClient.stopClient();
            tempClient.removeAllListeners();
          } catch { /* ignore */ }
        }

        await clearStores(undefined, true);
        initializingRef.current = false;
        localStorage.setItem('matrix_last_device_creation', String(now));

        const newCreds = await requestNewDevice();
        return initializeClient(newCreds.accessToken, newCreds.userId, newCreds.deviceId, newCreds.password, true);
      }

      setError(err instanceof Error ? err.message : 'Failed to initialize crypto');
      throw err;
    } finally {
      initializingRef.current = false;
    }
  }, [
    client, checkCryptoStoreExists, clearStores, createMatrixClient, initializeCrypto,
    checkAndSetupSecretStorage, trustBridgeBots, loadSdk, setupSyncHandlers, setupEventHandlers,
    messaging.notificationCallbackRef, fetchMatrixCredentials, requestNewDevice
  ]);

  // Auto-connect when session is available
  useEffect(() => {
    if (sessionStatus === 'loading') return;
    if (!session?.user) {
      setIsLoading(false);
      return;
    }
    if (client || initializingRef.current) return;

    initializingRef.current = true;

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
            credentials.password
          );
        }
      } catch (err) {
        log.error(' Failed to connect:', err);
        const errorCode = (err as Error & { code?: string }).code;

        // Handle device re-auth failure by requesting new device
        if (errorCode === 'DEVICE_REAUTH_FAILED') {
          log.log(' Device re-auth failed, requesting new device...');
          try {
            const newCreds = await requestNewDevice();
            await initializeClient(
              newCreds.accessToken,
              newCreds.userId,
              newCreds.deviceId,
              newCreds.password
            );
            return; // Success after recovery
          } catch (recoveryErr) {
            log.error(' Failed to recover with new device:', recoveryErr);
            setError('Failed to create new device');
            initializingRef.current = false;
            return;
          }
        }

        setError(err instanceof Error ? err.message : 'Failed to connect');
        initializingRef.current = false;

        if (errorCode === 'MATRIX_ACCOUNT_CONFLICT') {
          toast.error('Matrix Account Sync Issue', {
            description: 'Your account was used on a different server.',
            duration: 10000,
          });
        }
      } finally {
        setIsLoading(false);
      }
    };

    connect();
  }, [session, sessionStatus, client, fetchMatrixCredentials, initializeClient, requestNewDevice]);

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
          credentials.password
        );
      }
    } catch (err) {
      const errorCode = (err as Error & { code?: string }).code;

      // Handle device re-auth failure by requesting new device
      if (errorCode === 'DEVICE_REAUTH_FAILED') {
        log.log(' Reconnect: device re-auth failed, requesting new device...');
        const newCreds = await requestNewDevice();
        await initializeClient(
          newCreds.accessToken,
          newCreds.userId,
          newCreds.deviceId,
          newCreds.password
        );
        return;
      }

      setError(err instanceof Error ? err.message : 'Failed to reconnect');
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

  const getRoom = useCallback((roomId: string) => {
    return client?.getRoom(roomId) || null;
  }, [client]);

  const isRoomEncrypted = useCallback((roomId: string): boolean => {
    const room = client?.getRoom(roomId);
    return room?.hasEncryptionStateEvent() ?? false;
  }, [client]);

  // Security setup functions
  const createSecretStorageWithPassphrase = useCallback(async (passphrase: string): Promise<{ recoveryKey: string } | null> => {
    if (!client) {
      setSecuritySetupError('Matrix client not connected');
      return null;
    }
    try {
      const crypto = client.getCrypto();
      if (!crypto) {
        setSecuritySetupError('Encryption not available');
        return null;
      }

      // GATEKEEPER: Check if cross-signing keys already exist
      // If they do, we should NOT create new ones - user must restore with existing key
      const keysExist = await checkCrossSigningKeysExist(crypto);
      if (keysExist) {
        log.warn('[Gatekeeper] BLOCKED: Cross-signing keys already exist on server!');
        log.warn('[Gatekeeper] User must restore with existing recovery key, not create new ones.');
        setSecuritySetupError('Encryption keys already exist for this account. Please use your existing recovery key or passphrase to restore, or reset all keys if you\'ve lost access.');
        setSecuritySetupPhase('choose_method');
        toast.error('Keys already exist', {
          description: 'You already have encryption keys. Use "I have a recovery key" to restore them.',
          duration: 8000,
        });
        return null;
      }

      log.log('[Gatekeeper] No existing keys found, proceeding with new key creation...');

      const recoveryKey = await crypto.createRecoveryKeyFromPassphrase(passphrase);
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
            if (uiaErr?.data?.flows && matrixPasswordRef.current && userId) {
              await makeRequest({
                type: 'm.login.password',
                identifier: { type: 'm.id.user', user: userId },
                password: matrixPasswordRef.current,
                session: uiaErr?.data?.session,
              });
            } else {
              throw err;
            }
          }
        },
      });

      await crypto.bootstrapSecretStorage({
        setupNewSecretStorage: true,
        createSecretStorageKey: async () => recoveryKey,
        setupNewKeyBackup: true,
      });

      await verifyAndSignDevice(client, crypto);

      // Save to server for cross-platform access
      const matrixUserId = client.getUserId();
      if (matrixUserId && recoveryKey.encodedPrivateKey) {
        saveRecoveryKeyToServer(recoveryKey.encodedPrivateKey, passphrase, matrixUserId);
        const storageKey = `appmeee_recovery_key_${matrixUserId}`;
        localStorage.setItem(storageKey, recoveryKey.encodedPrivateKey);
      }

      return { recoveryKey: recoveryKey.encodedPrivateKey || '' };
    } catch (err) {
      log.error(' Failed to create secret storage:', err);

      // Check for key conflict error - needs device re-registration
      // Build error string from multiple sources for robust detection
      const errObj = err as { message?: string; errcode?: string; data?: { error?: string }; name?: string };
      const errorParts = [
        errObj.message || '',
        errObj.errcode || '',
        errObj.data?.error || '',
        errObj.name || '',
        String(err),
      ].join(' ').toLowerCase();

      log.log(' Error detection string:', errorParts.substring(0, 200));

      const isKeyConflict =
        errorParts.includes('already exists') ||
        errorParts.includes('one time key') ||
        errorParts.includes('otk') ||
        errorParts.includes('unpickling') ||
        errorParts.includes('keys/upload') ||
        (errorParts.includes('400') && errorParts.includes('key'));

      if (isKeyConflict) {
        log.log(' Key conflict detected, attempting automatic recovery...');
        // Show a non-error message while recovering
        setSecuritySetupError(null);
        setSecuritySetupPhase('idle'); // Hide dialog during recovery

        // Trigger reconnect with new device
        try {
          await clearStores(undefined, true);
          const newCreds = await requestNewDevice();
          await initializeClient(newCreds.accessToken, newCreds.userId, newCreds.deviceId, newCreds.password, true);
          // After successful recovery, show the setup dialog again
          setSecuritySetupPhase('choose_method');
        } catch (recoveryErr) {
          log.error(' Auto-recovery failed:', recoveryErr);
          setSecuritySetupError('Encryption sync failed. Please sign out and sign back in to reset.');
          setSecuritySetupPhase('error');
        }
      } else {
        setSecuritySetupError(err instanceof Error ? err.message : 'Failed to create security key');
      }
      return null;
    }
  }, [client, userId, saveRecoveryKeyToServer, clearStores, requestNewDevice, initializeClient]);

  const createSecretStorageWithGeneratedKey = useCallback(async (): Promise<{ recoveryKey: string } | null> => {
    if (!client) {
      setSecuritySetupError('Matrix client not connected');
      return null;
    }
    try {
      const crypto = client.getCrypto();
      if (!crypto) {
        setSecuritySetupError('Encryption not available');
        return null;
      }

      // GATEKEEPER: Check if cross-signing keys already exist
      // If they do, we should NOT create new ones - user must restore with existing key
      const keysExist = await checkCrossSigningKeysExist(crypto);
      if (keysExist) {
        log.warn('[Gatekeeper] BLOCKED: Cross-signing keys already exist on server!');
        log.warn('[Gatekeeper] User must restore with existing recovery key, not create new ones.');
        setSecuritySetupError('Encryption keys already exist for this account. Please use your existing recovery key to restore, or reset all keys if you\'ve lost access.');
        setSecuritySetupPhase('choose_method');
        toast.error('Keys already exist', {
          description: 'You already have encryption keys. Use "I have a recovery key" to restore them.',
          duration: 8000,
        });
        return null;
      }

      log.log('[Gatekeeper] No existing keys found, proceeding with new key generation...');

      const recoveryKey = await crypto.createRecoveryKeyFromPassphrase();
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
            if (uiaErr?.data?.flows && matrixPasswordRef.current && userId) {
              await makeRequest({
                type: 'm.login.password',
                identifier: { type: 'm.id.user', user: userId },
                password: matrixPasswordRef.current,
                session: uiaErr?.data?.session,
              });
            } else {
              throw err;
            }
          }
        },
      });

      await crypto.bootstrapSecretStorage({
        setupNewSecretStorage: true,
        createSecretStorageKey: async () => recoveryKey,
        setupNewKeyBackup: true,
      });

      await verifyAndSignDevice(client, crypto);

      const matrixUserId = client.getUserId();
      if (matrixUserId && recoveryKey.encodedPrivateKey) {
        // Save to localStorage for this device
        const storageKey = `appmeee_recovery_key_${matrixUserId}`;
        localStorage.setItem(storageKey, recoveryKey.encodedPrivateKey);

        // Also save to server for cross-device access
        // Use the recovery key itself as the "passphrase" for server encryption
        // User will need to enter their recovery key on new devices anyway
        await saveRecoveryKeyToServer(recoveryKey.encodedPrivateKey, recoveryKey.encodedPrivateKey, matrixUserId);
        log.log(' Recovery key saved to server for cross-device access');
      }

      return { recoveryKey: recoveryKey.encodedPrivateKey || '' };
    } catch (err) {
      log.error(' Failed to create secret storage:', err);

      // Check for key conflict error - needs device re-registration
      // Build error string from multiple sources for robust detection
      const errObj = err as { message?: string; errcode?: string; data?: { error?: string }; name?: string };
      const errorParts = [
        errObj.message || '',
        errObj.errcode || '',
        errObj.data?.error || '',
        errObj.name || '',
        String(err),
      ].join(' ').toLowerCase();

      log.log(' Error detection string:', errorParts.substring(0, 200));

      const isKeyConflict =
        errorParts.includes('already exists') ||
        errorParts.includes('one time key') ||
        errorParts.includes('otk') ||
        errorParts.includes('unpickling') ||
        errorParts.includes('keys/upload') ||
        (errorParts.includes('400') && errorParts.includes('key'));

      if (isKeyConflict) {
        log.log(' Key conflict detected, attempting automatic recovery...');
        // Show a non-error message while recovering
        setSecuritySetupError(null);
        setSecuritySetupPhase('idle'); // Hide dialog during recovery

        // Trigger reconnect with new device
        try {
          await clearStores(undefined, true);
          const newCreds = await requestNewDevice();
          await initializeClient(newCreds.accessToken, newCreds.userId, newCreds.deviceId, newCreds.password, true);
          // After successful recovery, show the setup dialog again
          setSecuritySetupPhase('choose_method');
        } catch (recoveryErr) {
          log.error(' Auto-recovery failed:', recoveryErr);
          setSecuritySetupError('Encryption sync failed. Please sign out and sign back in to reset.');
          setSecuritySetupPhase('error');
        }
      } else {
        setSecuritySetupError(err instanceof Error ? err.message : 'Failed to generate security key');
      }
      return null;
    }
  }, [client, userId, saveRecoveryKeyToServer, clearStores, requestNewDevice, initializeClient]);

  const restoreWithRecoveryKey = useCallback(async (recoveryKey: string): Promise<boolean> => {
    if (!client) {
      setSecuritySetupError('Matrix client not connected');
      return false;
    }
    try {
      const crypto = client.getCrypto();
      if (!crypto) {
        setSecuritySetupError('Encryption not available');
        return false;
      }

      const { decodeRecoveryKey } = await import('matrix-js-sdk/lib/crypto-api/recovery-key');
      const decodedKey = decodeRecoveryKey(recoveryKey);
      pendingRecoveryKeyRef.current = { privateKey: decodedKey, encodedPrivateKey: recoveryKey };

      await crypto.bootstrapSecretStorage({
        createSecretStorageKey: async () => ({ privateKey: decodedKey }),
      });

      // Try to load existing cross-signing keys first
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const authHandler = async (makeRequest: any) => {
        try {
          await makeRequest(null);
        } catch (err: unknown) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const uiaErr = err as any;
          if (uiaErr?.data?.flows && matrixPasswordRef.current && userId) {
            await makeRequest({
              type: 'm.login.password',
              identifier: { type: 'm.id.user', user: userId },
              password: matrixPasswordRef.current,
              session: uiaErr?.data?.session,
            });
          }
        }
      };

      try {
        await crypto.bootstrapCrossSigning({
          setupNewCrossSigning: false, // Try to load existing keys first
          authUploadDeviceSigningKeys: authHandler,
        });
      } catch (crossSignErr) {
        const errMsg = (crossSignErr as Error)?.message || '';
        // Handle "unsupported algorithm" error by re-creating cross-signing keys
        // This happens when keys were encrypted with an old/incompatible method
        if (errMsg.includes('supported algorithm') || errMsg.includes('Could not decrypt')) {
          log.warn('Cross-signing keys use unsupported algorithm, re-creating...');
          await crypto.bootstrapCrossSigning({
            setupNewCrossSigning: true, // Create new keys with supported algorithm
            authUploadDeviceSigningKeys: authHandler,
          });
          log.log('Cross-signing keys re-created with supported algorithm');
        } else {
          throw crossSignErr;
        }
      }

      await verifyAndSignDevice(client, crypto);

      const matrixUserId = client.getUserId();
      if (matrixUserId) {
        await cacheRecoveryKey(matrixUserId, recoveryKey);
      }

      await crypto.loadSessionBackupPrivateKeyFromSecretStorage();
      const backupInfo = await deduplicatedRequest(
        'getKeyBackupInfo',
        () => crypto.getKeyBackupInfo()
      ) as { version?: string } | null;
      if (backupInfo) {
        log.log('Key backup exists, restoring', { version: backupInfo.version });
        await crypto.restoreKeyBackup();
      } else {
        // No key backup exists on server - create one (only if none exists)
        log.log(' No key backup exists on server, creating one...');
        try {
          await crypto.resetKeyBackup();
          log.log(' Key backup created successfully');
        } catch (backupErr) {
          log.warn(' Failed to create key backup:', backupErr);
          // Non-fatal - continue without backup
        }
      }

      return true;
    } catch (err) {
      log.error(' Failed to restore:', err);
      setSecuritySetupError(err instanceof Error ? err.message : 'Invalid recovery key');
      return false;
    }
  }, [client, userId]);

  const restoreWithPassphrase = useCallback(async (passphrase: string): Promise<boolean> => {
    if (!client) {
      setSecuritySetupError('Matrix client not connected');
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
        setSecuritySetupError('Encryption not available');
        return false;
      }

      const keyInfo = await client.secretStorage.getDefaultKeyId();
      if (!keyInfo) {
        setSecuritySetupError('No secret storage key found');
        return false;
      }

      const keys = await client.secretStorage.isStored('m.cross_signing.master');
      if (!keys?.[keyInfo]?.passphrase) {
        setSecuritySetupError('This backup was not created with a passphrase');
        return false;
      }

      const keyDescription = keys[keyInfo];
      const { deriveRecoveryKeyFromPassphrase } = await import('matrix-js-sdk/lib/crypto-api/key-passphrase');
      const derivedKey = await deriveRecoveryKeyFromPassphrase(
        passphrase,
        keyDescription.passphrase.salt,
        keyDescription.passphrase.iterations
      );

      await crypto.bootstrapSecretStorage({
        createSecretStorageKey: async () => ({ privateKey: derivedKey }),
      });

      // Try to load existing cross-signing keys first
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const passphraseAuthHandler = async (makeRequest: any) => {
        try {
          await makeRequest(null);
        } catch (err: unknown) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const uiaErr = err as any;
          if (uiaErr?.data?.flows && matrixPasswordRef.current && userId) {
            await makeRequest({
              type: 'm.login.password',
              identifier: { type: 'm.id.user', user: userId },
              password: matrixPasswordRef.current,
              session: uiaErr?.data?.session,
            });
          }
        }
      };

      try {
        await crypto.bootstrapCrossSigning({
          setupNewCrossSigning: false, // Try to load existing keys first
          authUploadDeviceSigningKeys: passphraseAuthHandler,
        });
      } catch (crossSignErr) {
        const errMsg = (crossSignErr as Error)?.message || '';
        // Handle "unsupported algorithm" error by re-creating cross-signing keys
        if (errMsg.includes('supported algorithm') || errMsg.includes('Could not decrypt')) {
          log.warn('Cross-signing keys use unsupported algorithm, re-creating...');
          await crypto.bootstrapCrossSigning({
            setupNewCrossSigning: true, // Create new keys with supported algorithm
            authUploadDeviceSigningKeys: passphraseAuthHandler,
          });
          log.log('Cross-signing keys re-created with supported algorithm');
        } else {
          throw crossSignErr;
        }
      }

      await verifyAndSignDevice(client, crypto);
      await crypto.loadSessionBackupPrivateKeyFromSecretStorage();

      const backupInfo = await deduplicatedRequest(
        'getKeyBackupInfo',
        () => crypto.getKeyBackupInfo()
      ) as { version?: string } | null;
      if (backupInfo) {
        log.log('Key backup exists, restoring', { version: backupInfo.version });
        await crypto.restoreKeyBackup();
      } else {
        // No key backup exists on server - create one (only if none exists)
        log.log(' No key backup exists on server, creating one...');
        try {
          await crypto.resetKeyBackup();
          log.log(' Key backup created successfully');
        } catch (backupErr) {
          log.warn(' Failed to create key backup:', backupErr);
          // Non-fatal - continue without backup
        }
      }

      return true;
    } catch (err) {
      log.error(' Failed to restore:', err);
      setSecuritySetupError(err instanceof Error ? err.message : 'Invalid passphrase');
      return false;
    }
  }, [client, userId, retrieveRecoveryKeyFromServer, restoreWithRecoveryKey]);

  const skipSecuritySetup = useCallback(() => {
    setSecuritySetupPhase('idle');
    setSecuritySetupError(null);
  }, []);

  const completeSecuritySetup = useCallback(() => {
    setSecuritySetupPhase('idle');
    setSecuritySetupError(null);
    pendingRecoveryKeyRef.current = null;
  }, []);

  return (
    <MatrixCoreContext.Provider
      value={{
        client,
        isConnected,
        isLoading,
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
    throw new Error('useMatrixCore must be used within a MatrixCoreProvider');
  }
  return context;
}

export { MatrixCoreContext };
