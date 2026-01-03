'use client';

import { createContext, useContext, useState, useEffect, useCallback, ReactNode, useRef } from 'react';
import { useSession } from 'next-auth/react';
import { toast } from 'sonner';
import { MATRIX_CONFIG, BRIDGE_BOTS } from '@/lib/matrix/client';
import type {
  MatrixClient,
  Room,
  MatrixCoreContextValue,
  ReadReceipt,
  SecuritySetupPhase,
  NewMessageNotification,
} from './types';
import {
  SYNC_STORE_NAME,
  CRYPTO_STORE_NAME,
  generateStoragePassword,
} from './constants';
import { detectBridgeType } from './utils/bridge-detection';
import { syncMessageToPrisma } from './utils/sync';

// Create the core context
const MatrixCoreContext = createContext<MatrixCoreContextValue | null>(null);

interface MatrixCoreProviderProps {
  children: ReactNode;
}

export function MatrixCoreProvider({ children }: MatrixCoreProviderProps) {
  const { data: session, status: sessionStatus } = useSession();
  const [client, setClient] = useState<MatrixClient | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [isCryptoEnabled, setIsCryptoEnabled] = useState(false);
  const [cryptoVersion, setCryptoVersion] = useState<string | null>(null);

  // Read receipt privacy state (true = private/hidden from others)
  // Initialize with false to avoid hydration mismatch, then load from localStorage in useEffect
  const [readReceiptPrivacy, setReadReceiptPrivacyState] = useState<boolean>(false);

  // Disappearing messages state (MSC3827 room retention policies)
  const [roomRetentionPolicies, setRoomRetentionPolicies] = useState<Record<string, number | null>>({});

  // Security setup state (4S / Secret Storage)
  const [securitySetupPhase, setSecuritySetupPhase] = useState<SecuritySetupPhase>('idle');
  const [securitySetupError, setSecuritySetupError] = useState<string | null>(null);
  const [hasExistingBackup, setHasExistingBackup] = useState(false);
  const [hasServerBackup, setHasServerBackup] = useState(false); // Recovery key exists on server
  const pendingRecoveryKeyRef = useRef<{ privateKey: Uint8Array; encodedPrivateKey?: string } | null>(null);
  const matrixPasswordRef = useRef<string | null>(null);
  const lastPassphraseRef = useRef<string | null>(null); // Store passphrase temporarily for server sync

  // Store SDK module reference
  const sdkRef = useRef<typeof import('matrix-js-sdk') | null>(null);
  const initializingRef = useRef(false);
  const currentDeviceIdRef = useRef<string | null>(null);
  const roomCacheRef = useRef<Record<string, string>>({});
  const isHandlingAuthError = useRef(false); // Prevent infinite loops during token refresh
  const notificationCallbackRef = useRef<((notification: NewMessageNotification) => void) | null>(null);

  // Load read receipt privacy from localStorage after hydration (avoids SSR mismatch)
  useEffect(() => {
    const stored = localStorage.getItem('matrix-read-receipt-privacy');
    if (stored === 'true') {
      setReadReceiptPrivacyState(true);
    }
  }, []);

  // Helper to detect authentication errors
  const isAuthError = useCallback((error: unknown): boolean => {
    const err = error as {
      httpStatus?: number;
      errcode?: string;
      data?: { errcode?: string };
      message?: string;
      name?: string;
    };

    // Check HTTP status
    if (err?.httpStatus === 401) return true;

    // Check Matrix error codes
    if (err?.errcode === 'M_UNKNOWN_TOKEN') return true;
    if (err?.data?.errcode === 'M_UNKNOWN_TOKEN') return true;

    // Check error message
    const message = err?.message?.toLowerCase() || String(error).toLowerCase();
    if (
      message.includes('invalid access token') ||
      message.includes('[401]') ||
      message.includes('m_unknown_token') ||
      message.includes('unauthorized')
    ) {
      return true;
    }

    return false;
  }, []);

  // Load SDK dynamically
  const loadSdk = useCallback(async () => {
    if (sdkRef.current) return sdkRef.current;
    const sdk = await import('matrix-js-sdk');
    sdkRef.current = sdk;
    return sdk;
  }, []);

  // Helper: Check if recovery key exists on server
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

  // Helper: Save recovery key to server (encrypted with passphrase)
  const saveRecoveryKeyToServer = useCallback(async (
    recoveryKey: string,
    passphrase: string,
    matrixUserId: string
  ): Promise<boolean> => {
    try {
      const response = await fetch('/api/user/recovery-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recoveryKey, passphrase, matrixUserId }),
      });
      if (!response.ok) {
        console.warn('[Matrix] Failed to save recovery key to server:', await response.text());
        return false;
      }
      setHasServerBackup(true);
      console.log('[Matrix Crypto] Recovery key saved to server for cross-platform access');
      return true;
    } catch (err) {
      console.warn('[Matrix] Error saving recovery key to server:', err);
      return false;
    }
  }, []);

  // Helper: Retrieve recovery key from server
  const retrieveRecoveryKeyFromServer = useCallback(async (
    passphrase: string
  ): Promise<string | null> => {
    try {
      const response = await fetch('/api/user/recovery-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passphrase }),
      });
      if (!response.ok) {
        if (response.status === 401) {
          throw new Error('Invalid passphrase');
        }
        return null;
      }
      const data = await response.json();
      console.log('[Matrix Crypto] Recovery key retrieved from server');
      return data.recoveryKey;
    } catch (err) {
      console.warn('[Matrix] Error retrieving recovery key from server:', err);
      throw err;
    }
  }, []);

  // Fetch Matrix credentials from API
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
      // Handle specific error codes with better messages
      if (data.error === 'MATRIX_ACCOUNT_CONFLICT' || response.status === 409) {
        const error = new Error(data.errorMessage || 'Matrix account conflict - your account may have been used on a different server.');
        (error as Error & { code?: string }).code = 'MATRIX_ACCOUNT_CONFLICT';
        throw error;
      }
      throw new Error(data.error || 'Failed to get Matrix credentials');
    }

    console.log('[Matrix] Fresh device credentials received:', {
      userId: data.userId,
      deviceId: data.deviceId,
      homeserver: data.homeserver,
    });
    return data;
  }, []);

  // Helper to clear IndexedDB stores
  const clearStores = useCallback(async (excludeDeviceId?: string, forceAll = false) => {
    console.log('[Matrix] Cleaning up IndexedDB stores...', { excludeDeviceId, forceAll });
    try {
      const databases = await window.indexedDB.databases();
      const deletePromises: Promise<void>[] = [];

      for (const db of databases) {
        if (!db.name) continue;
        if (!db.name.includes('appmeee-matrix') && !db.name.includes('matrix-js-sdk')) continue;
        if (excludeDeviceId && db.name.includes(excludeDeviceId)) {
          console.log(`[Matrix] Keeping current store: ${db.name}`);
          continue;
        }
        if (!forceAll && (db.name === 'matrix-js-sdk::matrix-sdk-crypto' || db.name === 'matrix-js-sdk::matrix-sdk-crypto-meta')) {
          console.log(`[Matrix] Keeping SDK crypto store: ${db.name}`);
          continue;
        }
        console.log(`[Matrix] Deleting store: ${db.name}`);

        const dbName = db.name;
        deletePromises.push(new Promise<void>((resolve) => {
          const request = window.indexedDB.deleteDatabase(dbName);
          request.onsuccess = () => {
            console.log(`[Matrix] Successfully deleted: ${dbName}`);
            resolve();
          };
          request.onerror = () => {
            console.warn(`[Matrix] Failed to delete: ${dbName}`, request.error);
            resolve();
          };
          request.onblocked = () => {
            console.warn(`[Matrix] Delete blocked for: ${dbName} - database in use`);
            resolve();
          };
        }));
      }

      if (deletePromises.length > 0) {
        console.log(`[Matrix] Waiting for ${deletePromises.length} database deletions...`);
        await Promise.all(deletePromises);
        console.log('[Matrix] All database deletions completed');
      }
    } catch (err) {
      console.warn('[Matrix] Failed to enumerate databases:', err);
    }
  }, []);

  // Request new device credentials from the API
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

  // Check if crypto store exists for a device
  const checkCryptoStoreExists = useCallback(async (deviceId: string): Promise<boolean> => {
    try {
      const databases = await window.indexedDB.databases();
      const cryptoStoreName = `${CRYPTO_STORE_NAME}-${deviceId}`;
      return databases.some(db => db.name === cryptoStoreName);
    } catch {
      return false;
    }
  }, []);

  // Helper to ensure room is registered with crypto before encryption
  const ensureRoomCryptoRegistered = useCallback(async (room: Room) => {
    if (!client || !room) return;

    const crypto = client.getCrypto();
    if (!crypto) return;

    if (!room.hasEncryptionStateEvent()) return;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const cryptoBackend = crypto as any;
    if (typeof cryptoBackend.onCryptoEvent !== 'function') {
      console.log('[Matrix] onCryptoEvent not available on crypto backend');
      return;
    }

    const sdk = await loadSdk();
    const timeline = room.getLiveTimeline();
    const state = timeline?.getState?.(sdk.EventTimeline?.FORWARDS ?? 'f');
    const encryptionEvent = state?.getStateEvents?.('m.room.encryption', '');

    if (!encryptionEvent) {
      console.log(`[Matrix] Room ${room.roomId} has encryption flag but no state event`);
      return;
    }

    console.log(`[Matrix] Ensuring room ${room.roomId} is registered with crypto...`);
    try {
      await cryptoBackend.onCryptoEvent(room, encryptionEvent);
      console.log(`[Matrix] Room ${room.roomId} registered with crypto successfully`);
    } catch (err: unknown) {
      const error = err as Error;
      if (!error?.message?.includes('already')) {
        console.warn(`[Matrix] Failed to register room with crypto:`, err);
      }
    }
  }, [client, loadSdk]);

  // Get or create DM room with a user
  const getOrCreateDMRoom = useCallback(async (targetUserId: string): Promise<string> => {
    if (!client) throw new Error('Not connected to Matrix');

    // Wait for initial sync to complete before creating rooms (prevents duplicates)
    const syncState = client.getSyncState();
    if (syncState !== 'SYNCING' && syncState !== 'PREPARED') {
      console.log(`[Matrix] Waiting for sync to complete before getting/creating room (state: ${syncState})...`);
      await new Promise<void>((resolve) => {
        const checkSync = () => {
          const state = client.getSyncState();
          if (state === 'SYNCING' || state === 'PREPARED') {
            resolve();
          } else {
            setTimeout(checkSync, 500);
          }
        };
        // Don't wait forever - max 10 seconds
        setTimeout(() => resolve(), 10000);
        checkSync();
      });
    }

    // Helper to check if a room is a bridged channel (not a DM with the bot)
    // Must be defined before cache check so we can validate cached rooms
    const isBridgedChannel = (room: Room): boolean => {
      try {
        const roomName = room.name?.toLowerCase() || '';

        // Check room name - bridged Discord channels start with # or have server names
        if (roomName.startsWith('#') || roomName.includes(' - #')) {
          return true; // Looks like a Discord channel name
        }

        // Admin DM rooms typically have "bridge bot" in the name OR are named after the bridge
        const isBotAdminRoom = roomName.includes('bridge bot') ||
                               roomName.includes('bridgebot') ||
                               roomName === 'discord bridge bot' ||
                               roomName === 'discord' ||
                               roomName === 'whatsapp bridge bot' ||
                               roomName === 'whatsapp' ||
                               roomName === 'slack bridge bot' ||
                               roomName === 'slack' ||
                               roomName === 'signal bridge bot' ||
                               roomName === 'signal' ||
                               roomName === 'imessage bridge bot' ||
                               roomName === 'imessage';

        if (isBotAdminRoom) {
          return false; // This IS the admin room
        }

        // Check for bridge state events - any room with bridge state is a bridged channel
        const timeline = room.getLiveTimeline?.();
        const state = timeline?.getState?.('f');
        if (state) {
          const bridgeEvents = [
            ...(state.getStateEvents?.('m.bridge') || []),
            ...(state.getStateEvents?.('uk.half-shot.bridge') || []),
          ];
          // If the room has ANY bridge state events, it's a bridged channel
          if (bridgeEvents.length > 0) {
            return true;
          }
        }

        // If room has more than 2 members and isn't explicitly a bot admin room,
        // it's probably a bridged group/channel
        const memberCount = room.getJoinedMemberCount?.() || 0;
        if (memberCount > 2) {
          return true;
        }
      } catch {
        // Ignore errors
      }
      return false;
    };

    // Check if this is a bridge bot - we need special handling for management rooms
    const bridgeBotPrefixesForCache = ['@discordbot:', '@whatsappbot:', '@slackbot:', '@signalbot:', '@telegrambot:', '@imessagebot:'];
    const isBridgeBotForCache = bridgeBotPrefixesForCache.some(prefix => targetUserId.startsWith(prefix));

    // Helper to check if a room has bot messages (indicating management room)
    const roomHasBotMessages = (room: Room, botUserId: string): boolean => {
      try {
        const timeline = room.getLiveTimeline?.();
        const events = timeline?.getEvents?.() || [];
        for (const event of events.slice(-50)) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const sender = (event as any).getSender?.() || (event as any).sender;
          if (sender === botUserId) return true;
        }
      } catch {
        // Ignore errors
      }
      return false;
    };

    // Check cache first, but validate:
    // - For bridge bots: cached room must have bot messages (be the management room)
    // - For others: cached room must not be a bridged channel
    if (roomCacheRef.current[targetUserId]) {
      const cachedRoom = client.getRoom(roomCacheRef.current[targetUserId]);
      if (cachedRoom) {
        if (isBridgeBotForCache) {
          // For bridge bots, verify it's the management room by checking for bot messages
          if (roomHasBotMessages(cachedRoom, targetUserId)) {
            console.log(`[Matrix] Using cached management room for ${targetUserId}: ${roomCacheRef.current[targetUserId]}`);
            return roomCacheRef.current[targetUserId];
          }
          console.log(`[Matrix] Clearing cached room for bridge bot ${targetUserId} - no bot messages found`);
        } else if (!isBridgedChannel(cachedRoom)) {
          console.log(`[Matrix] Using cached room for ${targetUserId}: ${roomCacheRef.current[targetUserId]}`);
          return roomCacheRef.current[targetUserId];
        } else {
          console.log(`[Matrix] Clearing invalid cached room for ${targetUserId}`);
        }
      }
      delete roomCacheRef.current[targetUserId];
    }

    // FIRST: Check Matrix's official m.direct account data for the canonical DM room
    // For bridge bots, we verify the room has bot activity before using it
    try {
      const directEvent = client.getAccountData?.('m.direct');
      const directContent = directEvent?.getContent?.() || {};
      const dmRoomIds = directContent[targetUserId];
      if (dmRoomIds && Array.isArray(dmRoomIds) && dmRoomIds.length > 0) {
        for (const roomId of dmRoomIds) {
          const room = client.getRoom(roomId);
          if (!room) continue;

          if (isBridgeBotForCache) {
            // For bridge bots, only use m.direct room if bot has sent messages there
            if (roomHasBotMessages(room, targetUserId)) {
              console.log(`[Matrix] Found management room via m.direct for ${targetUserId}: ${roomId} (${room.name})`);
              roomCacheRef.current[targetUserId] = roomId;
              return roomId;
            }
          } else if (!isBridgedChannel(room)) {
            console.log(`[Matrix] Found DM room via m.direct for ${targetUserId}: ${roomId} (${room.name})`);
            roomCacheRef.current[targetUserId] = roomId;
            return roomId;
          }
        }
        if (isBridgeBotForCache) {
          console.log(`[Matrix] m.direct has ${dmRoomIds.length} rooms for ${targetUserId} but none have bot messages`);
        } else {
          console.log(`[Matrix] m.direct has ${dmRoomIds.length} rooms for ${targetUserId} but all are bridged channels`);
        }
      }
    } catch (err) {
      console.warn('[Matrix] Failed to check m.direct account data:', err);
    }

    // FALLBACK: Search through rooms manually
    // For bridge bots, we need to find the MANAGEMENT ROOM - the room where the bot
    // has actually sent messages. This is different from just any DM with the bot.
    const existingRooms = client.getRooms();
    let bestRoom: { roomId: string; isDirect: boolean; memberCount: number; hasBotMessages: boolean } | null = null;

    // Check if this is a bridge bot - we need special handling for management rooms
    const bridgeBotPrefixes = ['@discordbot:', '@whatsappbot:', '@slackbot:', '@signalbot:', '@telegrambot:', '@imessagebot:'];
    const isBridgeBot = bridgeBotPrefixes.some(prefix => targetUserId.startsWith(prefix));

    for (const room of existingRooms) {
      const allMembers = [
        ...room.getJoinedMembers(),
        ...room.getMembersWithMembership('invite'),
      ];

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const hasTarget = allMembers.some((m: any) => m.userId === targetUserId);
      if (!hasTarget) continue;

      const isDirect = room.isDmRoom?.() ?? false;
      const memberCount = allMembers.length;

      // For bridge bots, check if the bot has sent messages in this room
      // This indicates it's the management room, not just a room it was invited to
      // Check this BEFORE isBridgedChannel filter - management rooms might have bridge state
      let hasBotMessages = false;
      if (isBridgeBot) {
        try {
          const timeline = room.getLiveTimeline?.();
          const events = timeline?.getEvents?.() || [];
          // Look through recent events to see if the bot sent any messages
          for (const event of events.slice(-50)) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const sender = (event as any).getSender?.() || (event as any).sender;
            if (sender === targetUserId) {
              hasBotMessages = true;
              break;
            }
          }
        } catch (e) {
          console.warn(`[Matrix] Failed to check room events for ${room.roomId}:`, e);
        }

        // For bridge bots: STRONGLY prefer rooms where the bot has sent messages
        // This is the management room where commands will actually be processed
        // We return immediately - this is the correct room regardless of other factors
        if (hasBotMessages) {
          console.log(`[Matrix] Found bridge management room with ${targetUserId}: ${room.roomId} (${room.name}) - bot has sent messages here`);
          roomCacheRef.current[targetUserId] = room.roomId;
          return room.roomId;
        }
      }

      // For non-bridge-bots or when no management room found, skip bridged channels
      if (isBridgedChannel(room)) continue;

      // Non-bridge-bot: prefer DMs with exactly 2 members (user + bot)
      if (!isBridgeBot && isDirect && memberCount === 2) {
        console.log(`[Matrix] Found existing DM room with ${targetUserId}: ${room.roomId} (${room.name})`);
        roomCacheRef.current[targetUserId] = room.roomId;
        return room.roomId;
      }

      // Track best fallback room (prefer DMs, then by member count)
      const isBetterRoom = !bestRoom ||
        (isDirect && !bestRoom.isDirect) ||
        (memberCount < bestRoom.memberCount);
      if (isBetterRoom) {
        bestRoom = { roomId: room.roomId, isDirect, memberCount, hasBotMessages };
      }
    }

    if (bestRoom) {
      console.log(`[Matrix] Using best available room with ${targetUserId}: ${bestRoom.roomId} (hasBotMessages: ${bestRoom.hasBotMessages})`);
      roomCacheRef.current[targetUserId] = bestRoom.roomId;
      return bestRoom.roomId;
    }

    // No existing room found - create a new DM
    console.log(`[Matrix] No existing room found with ${targetUserId}, creating new DM...`);
    const sdk = await loadSdk();
    let retries = 3;
    let delay = 1000;

    // isBridgeBot was already determined above when searching for management rooms

    while (retries > 0) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const roomOptions: any = {
          is_direct: true,
          invite: [targetUserId],
          preset: sdk.Preset.TrustedPrivateChat,
        };

        // Only enable encryption for non-bridge-bot rooms
        // Bridge bots can't decrypt encrypted messages, so admin commands won't work
        if (!isBridgeBot) {
          roomOptions.initial_state = [
            {
              type: 'm.room.encryption',
              state_key: '',
              content: {
                algorithm: 'm.megolm.v1.aes-sha2',
              },
            },
          ];
        }

        const result = await client.createRoom(roomOptions);

        console.log(`Created ${isBridgeBot ? 'unencrypted bridge bot' : 'encrypted'} DM room ${result.room_id} with ${targetUserId}`);
        roomCacheRef.current[targetUserId] = result.room_id;
        return result.room_id;
      } catch (err: unknown) {
        const error = err as { httpStatus?: number; data?: { retry_after_ms?: number } };
        if (error.httpStatus === 429 && retries > 1) {
          const retryAfter = error.data?.retry_after_ms || delay;
          console.log(`Rate limited, waiting ${retryAfter}ms before retry...`);
          await new Promise(resolve => setTimeout(resolve, retryAfter));
          delay *= 2;
          retries--;
        } else {
          throw err;
        }
      }
    }

    throw new Error('Failed to create room after retries');
  }, [client, loadSdk]);

  // Initialize Matrix client with credentials and E2E encryption
  const initializeClient = useCallback(async (accessToken: string, matrixUserId: string, deviceId: string, password?: string, isRetry = false) => {
    if (currentDeviceIdRef.current === deviceId && client) {
      console.log('[Matrix] Already initialized with device', deviceId, ', skipping...');
      return;
    }
    currentDeviceIdRef.current = deviceId;

    if (password) {
      matrixPasswordRef.current = password;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let tempClient: any = null;

    try {
      const sdk = await loadSdk();

      const hasCryptoStore = await checkCryptoStoreExists(deviceId);
      if (!hasCryptoStore && !isRetry) {
        // Check if we recently created a device to prevent rate limiting loops
        const lastDeviceCreation = localStorage.getItem('matrix_last_device_creation');
        const now = Date.now();
        const DEVICE_CREATION_COOLDOWN = 60000; // 1 minute cooldown

        if (lastDeviceCreation && (now - parseInt(lastDeviceCreation, 10)) < DEVICE_CREATION_COOLDOWN) {
          console.log(`[Matrix] Device creation on cooldown, proceeding with existing device ${deviceId}`);
          // Don't request new device, try to initialize with existing one
        } else {
          console.log(`[Matrix] No crypto store found for device ${deviceId}, requesting new device...`);
          localStorage.setItem('matrix_last_device_creation', String(now));
          await clearStores(undefined, true);
          initializingRef.current = false;
          currentDeviceIdRef.current = null;
          const newCreds = await requestNewDevice();
          return initializeClient(newCreds.accessToken, newCreds.userId, newCreds.deviceId, newCreds.password, true);
        }
      }

      const actualDeviceId = deviceId;
      console.log(`[Matrix] Initializing client for device: ${actualDeviceId}`);

      await clearStores(actualDeviceId);

      const syncStoreName = `${SYNC_STORE_NAME}-${actualDeviceId}`;
      const cryptoStoreName = `${CRYPTO_STORE_NAME}-${actualDeviceId}`;

      const indexedDBStore = new sdk.IndexedDBStore({
        indexedDB: window.indexedDB,
        localStorage: window.localStorage,
        dbName: syncStoreName,
      });

      const cryptoStore = new sdk.IndexedDBCryptoStore(
        window.indexedDB,
        cryptoStoreName
      );

      const matrixClient = sdk.createClient({
        baseUrl: MATRIX_CONFIG.homeserverUrl,
        accessToken,
        userId: matrixUserId,
        deviceId: actualDeviceId,
        store: indexedDBStore,
        cryptoStore,
        timelineSupport: true,
        useAuthorizationHeader: true,
        cryptoCallbacks: {
          getSecretStorageKey: async ({ keys }: { keys?: Record<string, object> }) => {
            const keyId = Object.keys(keys || {})[0];

            if (keyId && pendingRecoveryKeyRef.current?.privateKey) {
              console.log('[Matrix Crypto] getSecretStorageKey called, returning pending key for:', keyId);
              return [keyId, pendingRecoveryKeyRef.current.privateKey];
            }

            try {
              const storageKey = `appmeee_recovery_key_${matrixUserId}`;
              const cachedKey = localStorage.getItem(storageKey);
              if (cachedKey && keyId) {
                console.log('[Matrix Crypto] getSecretStorageKey called, loading cached key for:', keyId);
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
      tempClient = matrixClient;

      // Expose client for debugging (remove in production)
      if (typeof window !== 'undefined') {
        (window as unknown as { __MATRIX_CLIENT__: typeof matrixClient }).__MATRIX_CLIENT__ = matrixClient;
      }

      console.log('[Matrix] Starting IndexedDB store...');
      await indexedDBStore.startup();

      const storagePassword = generateStoragePassword(matrixUserId, actualDeviceId);

      console.log('Initializing Rust crypto for E2E encryption...');
      await matrixClient.initRustCrypto({
        storagePassword,
      });

      const crypto = matrixClient.getCrypto();
      if (crypto) {
        setIsCryptoEnabled(true);
        const version = await crypto.getVersion();
        setCryptoVersion(version || 'Rust Crypto');

        // Set device isolation mode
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

        // Bootstrap cross-signing
        try {
          const crossSigningStatus = await crypto.getCrossSigningStatus();
          console.log('[Matrix Crypto] Cross-signing status:', crossSigningStatus);

          const needsBootstrap = !crossSigningStatus.privateKeysInSecretStorage &&
                                  !crossSigningStatus.privateKeysCachedLocally;

          if (needsBootstrap) {
            console.log('[Matrix Crypto] Bootstrapping cross-signing (first time setup)...');
            await crypto.bootstrapCrossSigning({
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              authUploadDeviceSigningKeys: async (makeRequest: any) => {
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
              },
            });
            console.log('[Matrix Crypto] Cross-signing bootstrapped successfully');
          } else {
            console.log('[Matrix Crypto] Cross-signing already set up, skipping bootstrap');
          }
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
        }

        // Check secret storage
        try {
          console.log('[Matrix Crypto] Checking secret storage and key backup status...');

          const hasSecretStorage = await matrixClient.secretStorage.hasKey();
          const storageKey = `appmeee_recovery_key_${matrixUserId}`;
          const cachedRecoveryKey = localStorage.getItem(storageKey);

          console.log('[Matrix Crypto] Secret storage exists:', hasSecretStorage);
          console.log('[Matrix Crypto] Cached recovery key exists:', !!cachedRecoveryKey);

          if (hasSecretStorage && cachedRecoveryKey) {
            console.log('[Matrix Crypto] Found cached recovery key, auto-bootstrapping...');
            try {
              const { decodeRecoveryKey } = await import('matrix-js-sdk/lib/crypto-api/recovery-key');
              const decodedKey = decodeRecoveryKey(cachedRecoveryKey);
              pendingRecoveryKeyRef.current = { privateKey: decodedKey, encodedPrivateKey: cachedRecoveryKey };
              await crypto.bootstrapSecretStorage({
                createSecretStorageKey: async () => ({ privateKey: decodedKey }),
              });
              console.log('[Matrix Crypto] Secret storage bootstrap complete');

              // Load the session backup private key from secret storage immediately
              // This is essential for decrypting messages from backup on page reload
              try {
                await crypto.loadSessionBackupPrivateKeyFromSecretStorage();
                console.log('[Matrix Crypto] Session backup key loaded from secret storage');

                // Verify backup is enabled and trusted
                const backupInfo = await crypto.checkKeyBackupAndEnable();
                console.log('[Matrix Crypto] Backup trust after loading:', backupInfo?.trustInfo);
              } catch (backupKeyErr) {
                console.log('[Matrix Crypto] Backup key load attempt:', (backupKeyErr as Error)?.message);
              }

              // Cross-signing keys will be loaded after first sync completes
              // (public keys arrive via /keys/query during sync)
              console.log('[Matrix Crypto] Secret storage ready, cross-signing keys will load after sync');
            } catch (autoBootstrapErr: unknown) {
              const errMsg = (autoBootstrapErr as Error)?.message || '';
              console.warn('[Matrix Crypto] Auto-bootstrap with cached key failed:', errMsg);

              // Only remove cached key if it's definitely invalid (not for transient errors)
              // Common invalid key errors: "Invalid recovery key", "wrong key", "bad MAC"
              const isInvalidKey = errMsg.toLowerCase().includes('invalid') ||
                                   errMsg.toLowerCase().includes('wrong key') ||
                                   errMsg.toLowerCase().includes('bad mac') ||
                                   errMsg.toLowerCase().includes('decryption failed');

              if (isInvalidKey) {
                console.warn('[Matrix Crypto] Cached key is invalid, removing from storage');
                localStorage.removeItem(storageKey);
              } else {
                console.log('[Matrix Crypto] Keeping cached key - error may be transient');
              }
              pendingRecoveryKeyRef.current = null;
            }
          }

          const currentKeyBackup = await crypto.checkKeyBackupAndEnable();
          const activeVersion = await crypto.getActiveSessionBackupVersion();

          console.log('[Matrix Crypto] Key backup exists:', currentKeyBackup?.backupInfo?.version || 'none');
          console.log('[Matrix Crypto] Active backup version we trust:', activeVersion);

          // Check for server backup if no local backup (cross-platform sync)
          let serverBackupExists = false;
          if (!cachedRecoveryKey) {
            const serverStatus = await checkServerRecoveryKey();
            serverBackupExists = serverStatus.exists;
            if (serverBackupExists) {
              console.log('[Matrix Crypto] Server backup found - user can restore with passphrase');
            }
          }

          if (!hasSecretStorage && !currentKeyBackup && !serverBackupExists) {
            console.log('[Matrix Crypto] No security setup found, prompting user...');
            setHasExistingBackup(false);
            setSecuritySetupPhase('choose_method');
          } else if ((hasSecretStorage || currentKeyBackup || serverBackupExists) && !activeVersion && !cachedRecoveryKey) {
            console.log('[Matrix Crypto] Existing backup found but no cached key - showing options...');
            setHasExistingBackup(true);
            // Show choose_method so user can either enter recovery key OR reset if they lost it
            // If server backup exists, user can enter their passphrase to retrieve it
            setSecuritySetupPhase('choose_method');
          } else if (activeVersion) {
            console.log('[Matrix Crypto] Key backup is trusted and active');
            try {
              await crypto.loadSessionBackupPrivateKeyFromSecretStorage();
              const backupInfo = await crypto.getKeyBackupInfo();
              if (backupInfo) {
                console.log('[Matrix Crypto] Restoring keys from backup...');
                await crypto.restoreKeyBackup();
                console.log('[Matrix Crypto] Key restore complete');
              }
              setSecuritySetupPhase('idle');
            } catch (restoreErr) {
              console.warn('[Matrix Crypto] Failed to restore from backup:', restoreErr);
              setSecuritySetupPhase('idle');
            }
          } else {
            console.log('[Matrix Crypto] Security setup state unclear, staying idle');
            setSecuritySetupPhase('idle');
          }
        } catch (secretStorageErr: unknown) {
          const errMsg = (secretStorageErr as Error)?.message || '';
          console.warn('[Matrix Crypto] Secret storage check failed:', errMsg);

          // Check if we have a cached recovery key or server backup - if so, prompt for entry rather than fresh setup
          const cachedKey = localStorage.getItem(`appmeee_recovery_key_${matrixUserId}`);
          if (cachedKey) {
            console.log('[Matrix Crypto] Error during storage check but cached key exists - prompting for verification');
            setHasExistingBackup(true);
            setSecuritySetupPhase('enter_recovery');
          } else {
            // Check for server backup (cross-platform sync)
            const serverStatus = await checkServerRecoveryKey();
            if (serverStatus.exists) {
              console.log('[Matrix Crypto] No local key but server backup exists - user can restore with passphrase');
              setHasExistingBackup(true);
              setSecuritySetupPhase('choose_method');
            } else {
              console.log('[Matrix Crypto] No cached key and storage check failed - prompting fresh setup');
              setHasExistingBackup(false);
              setSecuritySetupPhase('choose_method');
            }
          }
        }
      } else {
        setIsCryptoEnabled(false);
        setCryptoVersion(null);
        console.warn('Crypto initialization returned no crypto instance');
      }

      // Set up event handlers
      let roomReconciliationDone = false;
      let crossSigningKeyLoadDone = false;

      // Inline function to reconcile room mappings
      const reconcileRoomMappingsForClient = async (clientInstance: MatrixClient) => {
        try {
          console.log('[Matrix] Reconciling room mappings with actual membership...');

          const joinedRooms = clientInstance.getRooms();
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const joinedRoomIds = new Set(joinedRooms.map((r: any) => r.roomId));
          console.log(`[Matrix] Client is joined to ${joinedRoomIds.size} rooms`);

          const response = await fetch('/api/matrix/rooms', {
            credentials: 'include',
          });

          if (!response.ok) {
            console.error('[Matrix] Failed to fetch room mappings:', await response.text());
            return;
          }

          const data = await response.json();
          const dbRooms: Array<{
            conversationId: string;
            matrixRoomId: string;
            title: string;
            bridgeType: string;
          }> = data.rooms || [];

          console.log(`[Matrix] Database has ${dbRooms.length} room mappings`);

          const staleRoomIds: string[] = [];
          const roomsRejoined: string[] = [];
          const roomsToVerify: string[] = [];

          for (const dbRoom of dbRooms) {
            if (!joinedRoomIds.has(dbRoom.matrixRoomId)) {
              console.log(`[Matrix] Stale mapping detected: ${dbRoom.title} (${dbRoom.matrixRoomId})`);

              try {
                console.log(`[Matrix] Attempting to rejoin room ${dbRoom.matrixRoomId}...`);
                await clientInstance.joinRoom(dbRoom.matrixRoomId);
                console.log(`[Matrix] Successfully rejoined room ${dbRoom.matrixRoomId}`);
                roomsRejoined.push(dbRoom.matrixRoomId);
              } catch (joinErr: unknown) {
                const errMsg = (joinErr as { message?: string; data?: { error?: string } })?.message || (joinErr as { data?: { error?: string } })?.data?.error || String(joinErr);
                console.log(`[Matrix] Cannot rejoin room ${dbRoom.matrixRoomId}: ${errMsg}`);
                staleRoomIds.push(dbRoom.matrixRoomId);
              }
            } else {
              roomsToVerify.push(dbRoom.matrixRoomId);
            }
          }

          console.log(`[Matrix] Verifying membership for ${roomsToVerify.length} rooms...`);
          for (const roomId of roomsToVerify) {
            const room = clientInstance.getRoom(roomId);
            if (room) {
              const myMembership = room.getMyMembership();
              if (myMembership !== 'join') {
                console.log(`[Matrix] Room ${roomId} has membership '${myMembership}', attempting to rejoin...`);
                try {
                  await clientInstance.joinRoom(roomId);
                  console.log(`[Matrix] Successfully rejoined room ${roomId}`);
                  roomsRejoined.push(roomId);
                } catch (joinErr: unknown) {
                  const errMsg = (joinErr as { message?: string; data?: { error?: string } })?.message || (joinErr as { data?: { error?: string } })?.data?.error || String(joinErr);
                  console.log(`[Matrix] Cannot rejoin room ${roomId}: ${errMsg}`);
                  staleRoomIds.push(roomId);
                }
              }
            }
          }

          if (staleRoomIds.length > 0) {
            console.log(`[Matrix] Deleting ${staleRoomIds.length} stale room mappings...`);

            const deleteResponse = await fetch('/api/matrix/rooms', {
              method: 'DELETE',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify({ roomIds: staleRoomIds }),
            });

            if (deleteResponse.ok) {
              const result = await deleteResponse.json();
              console.log(`[Matrix] Cleaned up ${result.deleted} stale room mappings`);
            } else {
              console.error('[Matrix] Failed to delete stale mappings:', await deleteResponse.text());
            }
          }

          console.log(`[Matrix] Room reconciliation complete:`, {
            joinedRooms: joinedRoomIds.size,
            dbMappings: dbRooms.length,
            rejoinedRooms: roomsRejoined.length,
            deletedStale: staleRoomIds.length,
          });
        } catch (err) {
          console.error('[Matrix] Room reconciliation failed:', err);
        }
      };

      // Track sync cycles for debugging
      let syncCycleCount = 0;
      let electronBridgesInitialized = false;

      matrixClient.on(sdk.ClientEvent.Sync, (state: string, prevState: string | null, data?: { nextSyncToken?: string; catchingUp?: boolean }) => {
        syncCycleCount++;
        console.log(`Matrix sync state: ${prevState} -> ${state} (cycle #${syncCycleCount}, token: ${data?.nextSyncToken?.substring(0, 20)}..., catchingUp: ${data?.catchingUp})`);
        setIsConnected(state === 'PREPARED' || state === 'SYNCING');

        // Log detailed sync state periodically
        if (syncCycleCount % 10 === 0 || state === 'SYNCING') {
          console.log(`[Matrix Sync] Cycle ${syncCycleCount}: state=${state}, rooms=${matrixClient.getRooms().length}`);
        }

        if (state === 'PREPARED') {
          setRooms(matrixClient.getRooms());

          // Auto-accept any pending bridge bot invites that arrived while offline
          const bridgeBotPrefixes = ['@discordbot:', '@whatsappbot:', '@slackbot:', '@signalbot:', '@telegrambot:', '@imessagebot:'];
          const myUserId = matrixClient.getUserId();
          const invitedRooms = matrixClient.getRooms().filter(room => {
            const membership = room.getMyMembership?.();
            return membership === 'invite';
          });

          // Also check for rooms we were invited to but haven't fully synced yet
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const allInvitedRooms = (matrixClient as any).getVisibleRooms?.()?.filter((room: Room) => {
            const membership = room.getMyMembership?.();
            return membership === 'invite';
          }) || invitedRooms;

          console.log(`[Matrix] Checking ${allInvitedRooms.length} invited rooms for bridge bot invites...`);

          for (const room of allInvitedRooms) {
            // For invited rooms, we need to check WHO invited us (the sender of our invite event)
            // We can't see other joined members when we're only invited
            let invitedByBridgeBot = false;

            // Method 1: Get the invite event from room state
            if (myUserId) {
              const myMemberEvent = room.currentState?.getStateEvents?.('m.room.member', myUserId);
              if (myMemberEvent) {
                const inviter = myMemberEvent.getSender?.();
                if (inviter && bridgeBotPrefixes.some(prefix => inviter.startsWith(prefix))) {
                  invitedByBridgeBot = true;
                  console.log(`[Matrix] Invite from bridge bot: ${inviter}`);
                }
              }
            }

            // Method 2: Check any visible members (fallback)
            if (!invitedByBridgeBot) {
              const members = room.getMembersWithMembership?.('join') || [];
              invitedByBridgeBot = members.some((m: { userId: string }) =>
                bridgeBotPrefixes.some(prefix => m.userId.startsWith(prefix))
              );
            }

            // NOTE: Auto-join disabled - bridge handles room creation/joining
            // Auto-joining causes "ghost rooms" where user gets invited but room has no messages
            // The bridge (mautrix-imessage) properly creates and joins rooms when messages arrive
            if (invitedByBridgeBot) {
              console.log(`[Matrix] Bridge room invite detected (not auto-joining): ${room.name || room.roomId}`);
              // Don't auto-join - let user decide or let bridge handle it properly
            }
          }

          // Initialize Electron bridges when Matrix is ready (macOS iMessage bridge)
          if (!electronBridgesInitialized && typeof window !== 'undefined' && 'electronAPI' in window) {
            electronBridgesInitialized = true;
            const electronApi = window.electronAPI as {
              mautrixImessage?: {
                initialize: (config: { homeserverUrl: string; userId: string; accessToken: string }) => Promise<void>;
              };
            };
            const matrixUserId = matrixClient.getUserId();
            if (matrixUserId && electronApi.mautrixImessage) {
              console.log('[Matrix] Initializing Electron bridges with Matrix config...');
              electronApi.mautrixImessage.initialize({
                homeserverUrl: MATRIX_CONFIG.homeserverUrl,
                userId: matrixUserId,
                accessToken: matrixClient.getAccessToken() || '',
              }).then(() => {
                console.log('[Matrix] Electron iMessage bridge initialized');
              }).catch((err: Error) => {
                console.warn('[Matrix] Failed to initialize Electron iMessage bridge:', err.message);
              });
            }
          }

          if (!roomReconciliationDone) {
            roomReconciliationDone = true;
            (async () => {
              try {
                await reconcileRoomMappingsForClient(matrixClient);

                console.log('[Matrix] Syncing existing bridge rooms to database...');
                const allRooms = matrixClient.getRooms();
                console.log(`[Matrix] Client has ${allRooms.length} rooms`);

                let syncedCount = 0;

                for (const room of allRooms) {
                  const members = room.getJoinedMembers() || [];

                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  const bridgeType = detectBridgeType(members.map((m: any) => ({ userId: m.userId, displayName: m.name })));

                  if (bridgeType) {
                    try {
                      await fetch('/api/matrix/sync', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        credentials: 'include',
                        body: JSON.stringify({
                          action: 'syncRoom',
                          data: {
                            matrixRoomId: room.roomId,
                            name: room.name || `${bridgeType} DM`,
                            isDirect: room.getJoinedMemberCount() === 2,
                            bridgeType,
                            // eslint-disable-next-line @typescript-eslint/no-explicit-any
                            members: members.map((m: any) => ({
                              userId: m.userId,
                              displayName: m.name,
                            })),
                          },
                        }),
                      });
                      syncedCount++;

                      try {
                        await matrixClient.scrollback(room, 50);
                        console.log(`[Matrix] Scrollback complete for room: ${room.name}`);
                      } catch (scrollErr) {
                        console.log(`[Matrix] Scrollback not available for ${room.name}:`, scrollErr);
                      }

                      const timeline = room.getLiveTimeline();
                      const events = timeline?.getEvents() || [];
                      console.log(`[Matrix] Timeline has ${events.length} events for ${room.name || room.roomId}`);

                      let msgCount = 0;
                      let skippedEncrypted = 0;
                      let skippedNoContent = 0;

                      for (const event of events) {
                        const eventType = event.getType();
                        let msgContent: { body?: string; formatted_body?: string } | null = null;
                        let wasEncrypted = false;

                        if (eventType === 'm.room.encrypted') {
                          wasEncrypted = true;
                          // eslint-disable-next-line @typescript-eslint/no-explicit-any
                          const clearEvent = (event as any).getClearContent?.();
                          if (clearEvent?.body) {
                            msgContent = clearEvent as { body?: string; formatted_body?: string };
                          } else {
                            try {
                              if (event.isEncrypted?.() && !(event as { isBeingDecrypted?: () => boolean })?.isBeingDecrypted?.()) {
                                await matrixClient.decryptEventIfNeeded(event);
                              }
                              const decryptedContent = event.getClearContent?.() || event.getContent?.();
                              if (decryptedContent?.body && !String(decryptedContent.body).includes('m.megolm.v1')) {
                                msgContent = decryptedContent as { body?: string; formatted_body?: string };
                              } else {
                                skippedEncrypted++;
                              }
                            } catch {
                              skippedEncrypted++;
                            }
                          }
                        } else if (eventType === 'm.room.message') {
                          const content = event.getContent();
                          if (content?.body) {
                            msgContent = content as { body?: string; formatted_body?: string };
                          } else {
                            skippedNoContent++;
                          }
                        }

                        if (msgContent?.body && !msgContent.body.includes('m.megolm.v1.aes-sha2')) {
                          const eventSender = event.getSender();

                          try {
                            await fetch('/api/matrix/sync', {
                              method: 'POST',
                              headers: { 'Content-Type': 'application/json' },
                              credentials: 'include',
                              body: JSON.stringify({
                                action: 'syncMessage',
                                data: {
                                  matrixEventId: event.getId(),
                                  matrixRoomId: room.roomId,
                                  sender: eventSender,
                                  senderDisplayName: room.getMember(eventSender || '')?.name,
                                  content: msgContent.body,
                                  htmlContent: msgContent.formatted_body,
                                  timestamp: event.getTs(),
                                  isEncrypted: wasEncrypted || event.isEncrypted?.() || false,
                                  eventType: wasEncrypted ? 'm.room.encrypted' : eventType,
                                  direction: eventSender === matrixClient.getUserId() ? 'OUTBOUND' : 'INBOUND',
                                },
                              }),
                            });
                            msgCount++;
                          } catch {
                            // Silently skip failed messages
                          }
                        }
                      }
                      console.log(`[Matrix] Synced ${msgCount} messages from ${room.name || room.roomId}`, {
                        skippedEncrypted,
                        skippedNoContent,
                        totalEventsProcessed: events.length,
                      });
                    } catch (err) {
                      console.error(`[Matrix] Failed to sync room ${room.roomId}:`, err);
                    }
                  }
                }

                console.log(`[Matrix] Synced ${syncedCount} bridge rooms to database`);
              } catch (err) {
                console.error('[Matrix] Room sync error:', err);
              }
            })();
          }
        }
      });

      const processedEventIds = new Set<string>();

      let roomUpdateTimeout: NodeJS.Timeout | null = null;
      const scheduleRoomUpdate = () => {
        if (roomUpdateTimeout) return;
        roomUpdateTimeout = setTimeout(() => {
          roomUpdateTimeout = null;
          setRooms([...matrixClient.getRooms()]);
        }, 500);
      };

      // Listen for new rooms being added to the client (e.g., from bridge invites)
      matrixClient.on(sdk.ClientEvent.Room, (room: Room) => {
        console.log(`[Matrix] New room added to client: ${room.name || room.roomId}`);
        scheduleRoomUpdate();
      });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      matrixClient.on(sdk.RoomEvent.Timeline, async (event: any, room: any, toStartOfTimeline?: boolean) => {
        scheduleRoomUpdate();

        const eventType = event.getType();
        const sender = event.getSender?.();
        const roomId = room?.roomId;

        // Debug: Log ALL timeline events (temporary)
        console.log('[Matrix Timeline] Event received:', {
          eventType,
          sender: sender?.substring(0, 30),
          roomId: roomId?.substring(0, 30),
          toStartOfTimeline,
          age: event.getAge?.(),
        });

        // Debug: Log ALL events for bridge bot rooms (not just messages)
        const isBridgeBotRoom = room?.getJoinedMembers?.()?.some((m: { userId: string }) =>
          m.userId.includes('whatsappbot') || m.userId.includes('discordbot') ||
          m.userId.includes('slackbot') || m.userId.includes('signalbot')
        );
        if (isBridgeBotRoom) {
          console.log(`[Matrix Debug] Timeline event in bridge room:`, {
            roomId,
            eventType,
            sender,
            eventId: event.getId?.(),
            toStartOfTimeline,
            isEncrypted: event.isEncrypted?.(),
            isBeingDecrypted: event.isBeingDecrypted?.(),
            isDecryptionFailure: event.isDecryptionFailure?.(),
          });
        }

        if (eventType !== 'm.room.message' && eventType !== 'm.room.encrypted') return;

        const eventId = event.getId();

        if (processedEventIds.has(eventId)) return;
        processedEventIds.add(eventId);

        if (processedEventIds.size > 1000) {
          const iterator = processedEventIds.values();
          for (let i = 0; i < 500; i++) iterator.next();
          processedEventIds.clear();
        }

        const isHistorical = toStartOfTimeline === true || event.getAge() > 30000;

        if (event.isBeingDecrypted?.()) return;
        if (event.isDecryptionFailure?.()) {
          console.log('[Matrix] Decryption failed for event:', eventId);
          return;
        }

        let content = event.getContent();
        const wasEncrypted = eventType === 'm.room.encrypted';

        if (wasEncrypted) {
          const clearContent = event.getClearContent?.();
          if (clearContent?.body) {
            content = clearContent;
            console.log('[Matrix] Using decrypted content for event:', eventId);
          } else if (!content?.body || String(content.body).includes('m.megolm.v1')) {
            console.log('[Matrix] Event still encrypted, waiting for decryption:', eventId);
            return;
          }
        }

        if (!content?.body) return;

        if (!isHistorical) {
          console.log('[Matrix] New message in room:', roomId, 'from:', sender);

          // Trigger notification for new inbound messages (not from self)
          if (sender !== matrixClient.getUserId() && notificationCallbackRef.current) {
            const senderMember = room?.getMember(sender);
            const members = room?.getJoinedMembers?.() || [];
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const bridgeType = detectBridgeType(members.map((m: any) => ({ userId: m.userId, displayName: m.name })));

            notificationCallbackRef.current({
              roomId,
              eventId: eventId,
              sender,
              senderDisplayName: senderMember?.name,
              content: content.body,
              roomName: room?.name,
              bridgeType: bridgeType || undefined,
              isEncrypted: wasEncrypted || event.isEncrypted?.() || false,
            });
          }
        }

        const messageContent = content.body;
        if (!messageContent || messageContent.includes('m.megolm.v1.aes-sha2')) {
          console.log('[Matrix] Skipping sync - content appears to be encrypted ciphertext');
          return;
        }

        syncMessageToPrisma({
          matrixEventId: eventId,
          matrixRoomId: roomId,
          sender,
          senderDisplayName: room?.getMember(sender)?.name,
          content: messageContent,
          htmlContent: content.formatted_body,
          timestamp: event.getTs(),
          isEncrypted: wasEncrypted || event.isEncrypted?.() || false,
          eventType: wasEncrypted ? 'm.room.encrypted' : eventType,
          direction: sender === matrixClient.getUserId() ? 'OUTBOUND' : 'INBOUND',
        }, {
          matrixRoomId: roomId,
          name: room?.name,
          isDirect: room?.getJoinedMemberCount?.() === 2,
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          members: room?.getJoinedMembers?.()?.map((m: any) => ({
            userId: m.userId,
            displayName: m.name,
          })),
        }).catch(err => {
          console.error('[Matrix] Failed to sync message:', err);
        });
      });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      matrixClient.on(sdk.RoomMemberEvent.Membership, async (event: any, member: any) => {
        if (member.membership === 'invite' && member.userId === matrixClient.getUserId()) {
          const sender = event.getSender();
          // Check if sender is a bridge bot (flexible matching for different server names)
          const bridgeBotPrefixes = ['@discordbot:', '@whatsappbot:', '@slackbot:', '@signalbot:', '@telegrambot:', '@imessagebot:'];
          const isBridgeBot = sender && bridgeBotPrefixes.some(prefix => sender.startsWith(prefix));

          if (isBridgeBot) {
            console.log(`Auto-accepting invite from bridge bot: ${sender}`);
            try {
              await matrixClient.joinRoom(member.roomId);
              console.log(`Successfully joined room ${member.roomId} from ${sender}`);

              // Update rooms state immediately so new rooms appear in the UI
              scheduleRoomUpdate();

              setTimeout(async () => {
                const room = matrixClient.getRoom(member.roomId);
                if (room) {
                  console.log(`[Matrix] Syncing newly joined room: ${room.name || member.roomId}`);

                  let bridgeType: string | undefined;
                  if (sender.includes('@discordbot:')) bridgeType = 'DISCORD';
                  else if (sender.includes('@whatsappbot:')) bridgeType = 'WHATSAPP';
                  else if (sender.includes('@slackbot:')) bridgeType = 'SLACK';
                  else if (sender.includes('@signalbot:')) bridgeType = 'SIGNAL';
                  else if (sender.includes('@telegrambot:')) bridgeType = 'TELEGRAM';
                  else if (sender.includes('@imessagebot:')) bridgeType = 'IMESSAGE';

                  const members = room.getJoinedMembers() || [];

                  try {
                    await fetch('/api/matrix/sync', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      credentials: 'include',
                      body: JSON.stringify({
                        action: 'syncRoom',
                        data: {
                          matrixRoomId: member.roomId,
                          name: room.name || `${bridgeType || 'Bridge'} DM`,
                          isDirect: room.getJoinedMemberCount() === 2,
                          bridgeType,
                          // eslint-disable-next-line @typescript-eslint/no-explicit-any
                          members: members.map((m: any) => ({
                            userId: m.userId,
                            displayName: m.name,
                          })),
                        },
                      }),
                    });
                    console.log(`[Matrix] Successfully synced new ${bridgeType} room`);
                  } catch (err) {
                    console.error(`[Matrix] Failed to sync new room:`, err);
                  }
                }
              }, 1000);
            } catch (err) {
              console.error(`Failed to join room ${member.roomId}:`, err);
            }
          }
        }
      });

      // Handle crypto events
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (matrixClient as any).on('crypto.verificationRequestReceived', (request: any) => {
        console.log('[Matrix Crypto] Verification request received:', request?.userId);
      });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (matrixClient as any).on('crypto.keyBackupStatus', (enabled: boolean) => {
        console.log('[Matrix Crypto] Key backup status:', enabled);
      });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (matrixClient as any).on('crossSigning.keysChanged', async () => {
        console.log('[Matrix Crypto] Cross-signing keys changed');

        // Now that public keys have arrived, try to load private keys from secret storage
        if (!crossSigningKeyLoadDone && crypto && pendingRecoveryKeyRef.current) {
          crossSigningKeyLoadDone = true;
          try {
            const csStatus = await crypto.getCrossSigningStatus();
            console.log('[Matrix Crypto] Status after keysChanged:', csStatus);

            if (csStatus.publicKeysOnDevice &&
                csStatus.privateKeysInSecretStorage &&
                (!csStatus.privateKeysCachedLocally?.masterKey ||
                 !csStatus.privateKeysCachedLocally?.selfSigningKey ||
                 !csStatus.privateKeysCachedLocally?.userSigningKey)) {
              console.log('[Matrix Crypto] Loading cross-signing private keys from secret storage...');
              await crypto.bootstrapCrossSigning({
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                authUploadDeviceSigningKeys: async (makeRequest: any) => {
                  await makeRequest(null);
                },
              });
              console.log('[Matrix Crypto] Cross-signing keys loaded successfully');

              // Load the session backup private key from secret storage
              // This is essential for decrypting messages from backup
              try {
                await crypto.loadSessionBackupPrivateKeyFromSecretStorage();
                console.log('[Matrix Crypto] Session backup key loaded from secret storage');
              } catch (backupKeyErr) {
                console.log('[Matrix Crypto] Failed to load backup key:', (backupKeyErr as Error)?.message);
              }

              // Now check and enable key backup
              const backupVersion = await crypto.getActiveSessionBackupVersion();
              console.log('[Matrix Crypto] Active backup version after key load:', backupVersion);

              // Verify backup is properly enabled
              const backupInfo = await crypto.checkKeyBackupAndEnable();
              console.log('[Matrix Crypto] Backup trust after key load:', backupInfo?.trustInfo);
            }
          } catch (err) {
            console.log('[Matrix Crypto] Cross-signing key load attempt:', (err as Error)?.message);
          }
        }
      });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (matrixClient as any).on('crypto.devicesUpdated', (userIds: string[], initialFetch: boolean) => {
        console.log('[Matrix Crypto] Devices updated for:', userIds, 'initial:', initialFetch);
      });

      // Log to-device events (room key sharing)
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      matrixClient.on(sdk.ClientEvent.ToDeviceEvent, (event: any) => {
        const eventType = event.getType?.();
        const sender = event.getSender?.();
        console.log(`[Matrix ToDevice] Received to-device event:`, {
          type: eventType,
          sender,
          content: event.getContent?.(),
        });
      });

      // Log room key events from crypto
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (matrixClient as any).on('crypto.roomKeyReceived', (roomId: string, sessionId: string) => {
        console.log(`[Matrix Crypto] Room key received for room ${roomId}, session ${sessionId}`);
      });

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (matrixClient as any).on('crypto.roomKeyRequestCancellation', (req: any) => {
        console.log('[Matrix Crypto] Room key request cancellation:', req);
      });

      matrixClient.on(sdk.HttpApiEvent.SessionLoggedOut, () => {
        console.log('[Matrix] Session logged out');
        setIsConnected(false);
        setError('Session logged out');
      });

      // Handle decryption events - sync decrypted messages to Prisma
      const decryptionFailures = new Set<string>();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      matrixClient.on(sdk.MatrixEventEvent.Decrypted, async (event: any) => {
        const eventId = event.getId?.();
        const roomId = event.getRoomId?.();
        const sender = event.getSender?.();

        if (event.isDecryptionFailure?.()) {
          if (!decryptionFailures.has(eventId)) {
            decryptionFailures.add(eventId);
            if (decryptionFailures.size <= 5) {
              console.log('[Matrix Crypto] Cannot decrypt event (missing room keys):', {
                eventId,
                roomId,
                sender,
                error: event.getDecryptionFailureReason?.(),
              });
            } else if (decryptionFailures.size === 6) {
              console.log('[Matrix Crypto] Additional decryption failures suppressed');
            }
          }
        } else {
          // Successful decryption - now sync to Prisma
          const content = event.getContent?.();
          console.log('[Matrix Crypto] Successfully decrypted event:', {
            eventId,
            roomId,
            sender,
            hasBody: !!content?.body,
          });

          // Skip if no content (processedEventIds check removed - Timeline handler
          // adds eventId before encryption check, so we can't rely on it here.
          // The API handles duplicates via upsert.)
          if (!content?.body) {
            console.log('[Matrix Crypto] No body content, skipping sync');
            return;
          }

          // Get room for metadata
          const room = matrixClient.getRoom(roomId);
          const members = room?.getJoinedMembers?.() || [];

          // Sync the decrypted message to Prisma
          console.log('[Matrix Crypto] Syncing decrypted message to Prisma:', eventId);
          try {
            await syncMessageToPrisma({
              matrixEventId: eventId,
              matrixRoomId: roomId,
              sender,
              senderDisplayName: room?.getMember(sender)?.name,
              content: content.body,
              htmlContent: content.formatted_body,
              timestamp: event.getTs?.() || Date.now(),
              isEncrypted: true,
              eventType: 'm.room.encrypted',
              direction: sender === matrixClient.getUserId() ? 'OUTBOUND' : 'INBOUND',
            }, {
              matrixRoomId: roomId,
              name: room?.name,
              isDirect: room?.getJoinedMemberCount?.() === 2,
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              members: members.map((m: any) => ({
                userId: m.userId,
                displayName: m.name,
              })),
            });
            console.log('[Matrix Crypto] Decrypted message synced successfully');
          } catch (err) {
            console.error('[Matrix Crypto] Failed to sync decrypted message:', err);
          }
        }
      });

      // Handle sync errors - especially auth errors which need token refresh
      matrixClient.on(sdk.ClientEvent.SyncUnexpectedError, async (error: Error) => {
        console.error('[Matrix Sync] Unexpected sync error:', error);

        // Check if this is an authentication error (expired/invalid token)
        if (isAuthError(error) && !isHandlingAuthError.current) {
          isHandlingAuthError.current = true;
          console.log('[Matrix Sync] Authentication error detected, attempting recovery...');

          // Preserve recovery key info before any cleanup
          const currentUserId = matrixClient.getUserId();
          const recoveryKeyStorageKey = currentUserId ? `appmeee_recovery_key_${currentUserId}` : null;
          const hasCachedRecoveryKey = recoveryKeyStorageKey ? !!localStorage.getItem(recoveryKeyStorageKey) : false;

          console.log('[Matrix Sync] Recovery context:', {
            currentUserId,
            hasCachedRecoveryKey,
            timestamp: new Date().toISOString(),
          });

          try {
            // Stop the current client
            matrixClient.stopClient();
            matrixClient.removeAllListeners();

            // Clear IndexedDB stores to ensure clean slate
            await clearStores(undefined, true);

            // Get fresh credentials (force new device/token)
            const credentials = await fetchMatrixCredentials(true);

            console.log('[Matrix Sync] Fresh credentials received:', {
              userId: credentials.userId,
              deviceId: credentials.deviceId,
              sameUser: credentials.userId === currentUserId,
            });

            if (credentials.provisioned) {
              console.log('[Matrix Sync] Reinitializing with fresh credentials...');
              setClient(null);
              initializingRef.current = false;

              // Reinitialize with fresh credentials
              await initializeClient(
                credentials.accessToken,
                credentials.userId,
                credentials.deviceId,
                credentials.password
              );
              console.log('[Matrix Sync] Successfully reconnected with fresh credentials');
            }
          } catch (reconnectErr) {
            console.error('[Matrix Sync] Failed to recover from auth error:', reconnectErr);
            setError('Session expired. Please refresh the page and sign in again.');
          } finally {
            isHandlingAuthError.current = false;
          }
        }
      });

      await matrixClient.startClient({
        initialSyncLimit: 20,
        lazyLoadMembers: true,
      });

      setClient(matrixClient);
      setUserId(matrixUserId);
      setError(null);

      // Debug: expose client globally for console diagnostics
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (window as any).__MATRIX_CLIENT__ = matrixClient;

      console.log('Matrix client initialized with Rust E2E encryption');
    } catch (err: unknown) {
      console.error('Failed to initialize Matrix client:', err);

      const error = err as { message?: string; data?: { error?: string }; errcode?: string };
      const errorStr = JSON.stringify(err);
      const isKeyConflict =
        error?.message?.includes('already exists') ||
        error?.message?.includes('unpickling') ||
        error?.message?.includes('failed to be decrypted') ||
        error?.data?.error?.includes('already exists') ||
        (error?.errcode === 'M_UNKNOWN' && errorStr.includes('already exists')) ||
        errorStr.includes('unpickling');

      if (isKeyConflict && !isRetry) {
        // Check device creation cooldown to prevent rate limiting
        const lastDeviceCreation = localStorage.getItem('matrix_last_device_creation');
        const now = Date.now();
        const DEVICE_CREATION_COOLDOWN = 60000; // 1 minute cooldown

        if (lastDeviceCreation && (now - parseInt(lastDeviceCreation, 10)) < DEVICE_CREATION_COOLDOWN) {
          console.log('[Matrix] Key conflict but device creation on cooldown, not creating new device');
          setError('Matrix encryption error - please wait a moment and try again');
          throw err;
        }

        console.log('[Matrix] Key conflict detected, stopping client and clearing ALL stores...');

        if (tempClient) {
          try {
            tempClient.stopClient();
            tempClient.removeAllListeners();
            console.log('[Matrix] Client stopped for key conflict recovery');
          } catch (stopErr) {
            console.warn('[Matrix] Error stopping client:', stopErr);
          }
        }

        await clearStores(undefined, true);
        initializingRef.current = false;
        localStorage.setItem('matrix_last_device_creation', String(now));
        try {
          const newCreds = await requestNewDevice();
          return initializeClient(newCreds.accessToken, newCreds.userId, newCreds.deviceId, newCreds.password, true);
        } catch (recoverErr) {
          console.error('[Matrix] Failed to get new device:', recoverErr);
          setError('Failed to recover from key conflict');
          throw recoverErr;
        }
      }

      setError(err instanceof Error ? err.message : 'Failed to initialize crypto');
      throw err;
    } finally {
      initializingRef.current = false;
    }
  }, [loadSdk, clearStores, requestNewDevice, checkCryptoStoreExists, client, isAuthError, fetchMatrixCredentials]);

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
        console.error('Failed to connect to Matrix:', err);
        const errorMessage = err instanceof Error ? err.message : 'Failed to connect';
        setError(errorMessage);
        initializingRef.current = false;

        // Show user-friendly toast for specific errors
        const errorCode = (err as Error & { code?: string }).code;
        if (errorCode === 'MATRIX_ACCOUNT_CONFLICT') {
          toast.error('Matrix Account Sync Issue', {
            description: 'Your account was used on a different server. If you just switched environments (dev/prod), this is expected. Contact support if this persists.',
            duration: 10000,
          });
        }
      } finally {
        setIsLoading(false);
      }
    };

    connect();
  }, [session, sessionStatus, client, fetchMatrixCredentials, initializeClient]);

  // Reconnect manually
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
      setError(err instanceof Error ? err.message : 'Failed to reconnect');
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, [client, fetchMatrixCredentials, initializeClient]);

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

  // Send message
  const sendMessage = useCallback(async (roomId: string, message: string, replyToEventId?: string, retryCount = 0) => {
    if (!client) throw new Error('Not connected to Matrix');

    let room = client.getRoom(roomId);

    // Pre-check: If room is not available locally, try to join it first
    if (!room && retryCount === 0) {
      console.log(`[Matrix] Room ${roomId} not in local state, attempting to join...`);
      try {
        await client.joinRoom(roomId);
        // Wait for sync to update local state
        await new Promise(resolve => setTimeout(resolve, 1000));
        room = client.getRoom(roomId);
        if (room) {
          console.log(`[Matrix] Successfully joined room ${roomId}`);
        }
      } catch (joinErr) {
        console.warn(`[Matrix] Could not join room ${roomId}:`, joinErr);
        // Continue anyway - the send will fail with a proper error
      }
    }

    const isEncrypted = room?.hasEncryptionStateEvent() ?? false;

    if (isEncrypted && room) {
      console.log(`[Matrix] Room ${roomId} is encrypted, preparing to encrypt...`);
      try {
        await ensureRoomCryptoRegistered(room);

        const crypto = client.getCrypto();
        if (crypto) {
          const members = room.getJoinedMembers();
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const memberIds = members.map((m: any) => m.userId);

          // Find bridge bot users - they need special handling for E2E
          const bridgeBotIds = memberIds.filter((id: string) =>
            id.includes('bot:') ||
            Object.values(BRIDGE_BOTS).some(botId => id === botId)
          );

          console.log(`[Matrix] Downloading keys for ${memberIds.length} room members (${bridgeBotIds.length} bridge bots)...`);

          // Download device keys with forced refresh via crypto API
          const deviceInfo = await crypto.getUserDeviceInfo(memberIds, true);

          // Log device info for debugging
          for (const botId of bridgeBotIds) {
            const botDevices = deviceInfo.get(botId);
            if (botDevices && botDevices.size > 0) {
              console.log(`[Matrix] Bridge bot ${botId} has ${botDevices.size} device(s)`);
              for (const [deviceId] of botDevices) {
                console.log(`[Matrix]   - Device: ${deviceId}`);
              }
            } else {
              console.log(`[Matrix] Bridge bot ${botId} has no known devices - keys may not be shared`);
            }
          }

          console.log(`[Matrix] Device keys downloaded for room members`);

          // Small delay to ensure crypto backend has processed device keys
          await new Promise(resolve => setTimeout(resolve, 100));

          await crypto.prepareToEncrypt(room);
          console.log(`[Matrix] Encryption prepared for room ${roomId}`);
        }
      } catch (err) {
        console.warn(`[Matrix] Failed to prepare encryption for room ${roomId}:`, err);
      }
    }

    try {
      const content: Record<string, unknown> = {
        msgtype: 'm.text',
        body: message,
      };

      if (replyToEventId) {
        const replyEvent = room?.findEventById(replyToEventId);
        const replyBody = replyEvent?.getContent()?.body || '';
        const replySender = replyEvent?.getSender() || '';

        content.body = `> <${replySender}> ${replyBody.split('\n')[0]}\n\n${message}`;
        content.format = 'org.matrix.custom.html';
        content.formatted_body = `<mx-reply><blockquote><a href="https://matrix.to/#/${roomId}/${replyToEventId}">In reply to</a> <a href="https://matrix.to/#/${replySender}">${replySender}</a><br/>${replyBody}</blockquote></mx-reply>${message}`;
        content['m.relates_to'] = {
          'm.in_reply_to': {
            event_id: replyToEventId,
          },
        };
      }

      await client.sendMessage(roomId, content);
    } catch (err: unknown) {
      const error = err as { errcode?: string; message?: string; data?: { errcode?: string; error?: string } };
      const errCode = error?.errcode || error?.data?.errcode;
      const errMsg = error?.message || error?.data?.error || String(err);

      if ((errCode === 'M_FORBIDDEN' && errMsg.includes('not in room')) && retryCount === 0) {
        console.log(`[Matrix] Not in room ${roomId}, attempting to rejoin...`);

        try {
          await client.joinRoom(roomId);
          console.log(`[Matrix] Successfully rejoined room ${roomId}, retrying send...`);
          await new Promise(resolve => setTimeout(resolve, 500));
          return sendMessage(roomId, message, replyToEventId, 1);
        } catch (joinErr: unknown) {
          const joinErrMsg = (joinErr as { message?: string; data?: { error?: string } })?.message || (joinErr as { data?: { error?: string } })?.data?.error || String(joinErr);
          console.error(`[Matrix] Failed to rejoin room ${roomId}:`, joinErrMsg);

          console.log(`[Matrix] Marking stale room for cleanup: ${roomId}`);

          try {
            await fetch('/api/matrix/rooms', {
              method: 'DELETE',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify({ roomIds: [roomId] }),
            });
            console.log(`[Matrix] Stale room ${roomId} removed from database`);
          } catch (cleanupErr) {
            console.error(`[Matrix] Failed to cleanup stale room:`, cleanupErr);
          }

          throw new Error('This conversation is no longer available. The contact may need to message you again to start a new conversation.');
        }
      }

      throw err;
    }
  }, [client, ensureRoomCryptoRegistered]);

  // Send attachment
  const sendAttachment = useCallback(async (
    roomId: string,
    file: File,
    progressCallback?: (percent: number) => void
  ): Promise<string> => {
    if (!client) throw new Error('Not connected to Matrix');

    const room = client.getRoom(roomId);
    const isEncrypted = room?.hasEncryptionStateEvent() ?? false;

    let msgtype: string;
    if (file.type.startsWith('image/')) {
      msgtype = 'm.image';
    } else if (file.type.startsWith('video/')) {
      msgtype = 'm.video';
    } else if (file.type.startsWith('audio/')) {
      msgtype = 'm.audio';
    } else {
      msgtype = 'm.file';
    }

    if (isEncrypted && room) {
      try {
        await ensureRoomCryptoRegistered(room);
        const crypto = client.getCrypto();
        if (crypto) {
          const members = room.getJoinedMembers();
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const memberIds = members.map((m: any) => m.userId);
          await crypto.getUserDeviceInfo(memberIds, true);
          await crypto.prepareToEncrypt(room);
        }
      } catch (err) {
        console.warn(`[Matrix] Failed to prepare encryption for attachment:`, err);
      }
    }

    try {
      console.log(`[Matrix] Uploading file: ${file.name} (${file.size} bytes, ${file.type})`);

      const uploadResponse = await client.uploadContent(file, {
        name: file.name,
        progressHandler: (progress: { loaded: number; total: number }) => {
          if (progressCallback && progress.total > 0) {
            progressCallback(Math.round((progress.loaded / progress.total) * 100));
          }
        },
      });

      const mxcUrl = uploadResponse.content_uri;
      console.log(`[Matrix] File uploaded, MXC URL: ${mxcUrl}`);

      const content: Record<string, unknown> = {
        msgtype,
        body: file.name,
        url: mxcUrl,
        info: {
          size: file.size,
          mimetype: file.type,
        },
      };

      if (msgtype === 'm.image' && typeof window !== 'undefined') {
        try {
          const dimensions = await getImageDimensions(file);
          (content.info as Record<string, unknown>).w = dimensions.width;
          (content.info as Record<string, unknown>).h = dimensions.height;
        } catch {
          // Ignore dimension errors
        }
      }

      await client.sendMessage(roomId, content);
      console.log(`[Matrix] Attachment sent successfully`);

      return mxcUrl;
    } catch (err) {
      console.error(`[Matrix] Failed to send attachment:`, err);
      throw err;
    }
  }, [client, ensureRoomCryptoRegistered]);

  // Helper to get image dimensions
  const getImageDimensions = (file: File): Promise<{ width: number; height: number }> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        resolve({ width: img.width, height: img.height });
        URL.revokeObjectURL(img.src);
      };
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  };

  // Register callback for new message notifications
  const onNewMessageNotification = useCallback((callback: ((notification: NewMessageNotification) => void) | null) => {
    notificationCallbackRef.current = callback;
  }, []);

  // Read receipt functions
  const setReadReceiptPrivacy = useCallback((isPrivate: boolean) => {
    setReadReceiptPrivacyState(isPrivate);
    if (typeof window !== 'undefined') {
      localStorage.setItem('matrix-read-receipt-privacy', String(isPrivate));
    }
    console.log(`[Matrix] Read receipt privacy set to: ${isPrivate ? 'private' : 'public'}`);
  }, []);

  const sendReadReceipt = useCallback(async (roomId: string, eventId: string) => {
    if (!client) {
      console.warn('[Matrix] Cannot send read receipt: not connected');
      return;
    }

    try {
      const room = client.getRoom(roomId);
      if (!room) {
        console.warn('[Matrix] Cannot send read receipt: room not found');
        return;
      }

      const event = room.findEventById(eventId);
      if (!event) {
        console.warn('[Matrix] Cannot send read receipt: event not found');
        return;
      }

      const receiptType = readReceiptPrivacy ? 'm.read.private' : 'm.read';
      await client.sendReadReceipt(event, receiptType);
      console.log(`[Matrix] Sent ${receiptType} receipt for event ${eventId}`);
    } catch (err) {
      console.error('[Matrix] Failed to send read receipt:', err);
    }
  }, [client, readReceiptPrivacy]);

  const getReadReceipts = useCallback((roomId: string, eventId: string): ReadReceipt[] => {
    if (!client) return [];

    try {
      const room = client.getRoom(roomId);
      if (!room) return [];

      const event = room.findEventById(eventId);
      if (!event) return [];

      const receipts = room.getReceiptsForEvent(event);
      if (!receipts || !receipts.length) return [];

      return receipts
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .filter((r: any) => r.type === 'm.read')
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((r: any) => {
          const member = room.getMember(r.userId);
          return {
            userId: r.userId,
            displayName: member?.name,
            avatarUrl: member?.getAvatarUrl?.(client.baseUrl, 24, 24, 'crop', false),
            timestamp: r.data?.ts || Date.now(),
          };
        })
        .filter((r: ReadReceipt) => r.userId !== client.getUserId());
    } catch (err) {
      console.error('[Matrix] Failed to get read receipts:', err);
      return [];
    }
  }, [client]);

  // MSC3827 Disappearing Messages Functions
  const getDisappearingTimer = useCallback((roomId: string): number | null => {
    if (roomRetentionPolicies[roomId] !== undefined) {
      return roomRetentionPolicies[roomId];
    }

    if (!client) return null;

    try {
      const room = client.getRoom(roomId);
      if (!room) return null;

      const retentionEvent = room.currentState?.getStateEvents('m.room.retention', '');
      if (retentionEvent) {
        const content = retentionEvent.getContent();
        const maxLifetime = content?.max_lifetime;
        if (typeof maxLifetime === 'number' && maxLifetime > 0) {
          return maxLifetime;
        }
      }
    } catch (err) {
      console.error('[Matrix] Failed to get disappearing timer:', err);
    }

    return null;
  }, [client, roomRetentionPolicies]);

  const setDisappearingTimer = useCallback(async (roomId: string, durationMs: number | null): Promise<void> => {
    if (!client) {
      throw new Error('Not connected to Matrix');
    }

    try {
      const room = client.getRoom(roomId);
      if (!room) {
        throw new Error('Room not found');
      }

      console.log(`[Matrix] Setting disappearing timer for room ${roomId}:`, durationMs);

      const retentionContent = durationMs !== null
        ? {
            max_lifetime: durationMs,
            min_lifetime: 0,
          }
        : {
            max_lifetime: 0,
          };

      await client.sendStateEvent(roomId, 'm.room.retention', retentionContent, '');

      setRoomRetentionPolicies(prev => ({
        ...prev,
        [roomId]: durationMs,
      }));

      console.log(`[Matrix] Disappearing timer set successfully for room ${roomId}`);
    } catch (err) {
      console.error('[Matrix] Failed to set disappearing timer:', err);
      throw err;
    }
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

      const recoveryKey = await crypto.createRecoveryKeyFromPassphrase(passphrase);
      pendingRecoveryKeyRef.current = recoveryKey;

      console.log('[Matrix Crypto] Bootstrapping cross-signing...');
      await crypto.bootstrapCrossSigning({
        setupNewCrossSigning: true, // Force new keys even if orphaned keys exist locally
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        authUploadDeviceSigningKeys: async (makeRequest: any) => {
          try {
            await makeRequest(null);
          } catch (err: unknown) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const uiaErr = err as any;
            if (uiaErr?.data?.flows && matrixPasswordRef.current && userId) {
              console.log('[Matrix Crypto] UIA required, authenticating with password...');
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

      console.log('[Matrix Crypto] Bootstrapping secret storage...');
      await crypto.bootstrapSecretStorage({
        setupNewSecretStorage: true, // Force new storage even if orphaned data exists
        createSecretStorageKey: async () => recoveryKey,
        setupNewKeyBackup: true,
      });

      console.log('[Matrix Crypto] Secret storage bootstrapped with passphrase');

      // Save recovery key to server for cross-platform access
      const matrixUserId = client.getUserId();
      if (matrixUserId && recoveryKey.encodedPrivateKey) {
        // Store passphrase reference for potential re-sync
        lastPassphraseRef.current = passphrase;

        // Save to server (non-blocking - don't fail setup if server save fails)
        saveRecoveryKeyToServer(recoveryKey.encodedPrivateKey, passphrase, matrixUserId)
          .then(success => {
            if (success) {
              toast.success('Recovery key backed up to cloud for cross-platform access');
            }
          })
          .catch(err => {
            console.warn('[Matrix Crypto] Server backup failed (non-critical):', err);
          });

        // Also cache locally
        const storageKey = `appmeee_recovery_key_${matrixUserId}`;
        localStorage.setItem(storageKey, recoveryKey.encodedPrivateKey);
      }

      return { recoveryKey: recoveryKey.encodedPrivateKey || '' };
    } catch (err) {
      console.error('[Matrix Crypto] Failed to create secret storage:', err);
      setSecuritySetupError(err instanceof Error ? err.message : 'Failed to create security key');
      return null;
    }
  }, [client, userId, saveRecoveryKeyToServer]);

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

      const recoveryKey = await crypto.createRecoveryKeyFromPassphrase();
      pendingRecoveryKeyRef.current = recoveryKey;

      console.log('[Matrix Crypto] Bootstrapping cross-signing...');
      await crypto.bootstrapCrossSigning({
        setupNewCrossSigning: true, // Force new keys even if orphaned keys exist locally
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        authUploadDeviceSigningKeys: async (makeRequest: any) => {
          try {
            await makeRequest(null);
          } catch (err: unknown) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const uiaErr = err as any;
            if (uiaErr?.data?.flows && matrixPasswordRef.current && userId) {
              console.log('[Matrix Crypto] UIA required, authenticating with password...');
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

      console.log('[Matrix Crypto] Bootstrapping secret storage...');
      await crypto.bootstrapSecretStorage({
        setupNewSecretStorage: true, // Force new storage even if orphaned data exists
        createSecretStorageKey: async () => recoveryKey,
        setupNewKeyBackup: true,
      });

      console.log('[Matrix Crypto] Secret storage bootstrapped with generated key');

      try {
        const matrixUserId = client.getUserId();
        if (matrixUserId && recoveryKey.encodedPrivateKey) {
          const storageKey = `appmeee_recovery_key_${matrixUserId}`;
          localStorage.setItem(storageKey, recoveryKey.encodedPrivateKey);
          console.log('[Matrix Crypto] Recovery key cached for device');
        }
      } catch (storageErr) {
        console.warn('[Matrix Crypto] Failed to cache recovery key:', storageErr);
      }

      return { recoveryKey: recoveryKey.encodedPrivateKey || '' };
    } catch (err) {
      console.error('[Matrix Crypto] Failed to create secret storage:', err);
      setSecuritySetupError(err instanceof Error ? err.message : 'Failed to generate security key');
      return null;
    }
  }, [client, userId]);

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
      console.log('[Matrix Crypto] Set pending recovery key for restore');

      await crypto.bootstrapSecretStorage({
        createSecretStorageKey: async () => ({ privateKey: decodedKey }),
      });

      // Load cross-signing keys and sign this device - essential for bridge trust
      console.log('[Matrix Crypto] Loading cross-signing keys to verify this device...');
      await crypto.bootstrapCrossSigning({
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
            }
            // If no password available, the keys are already uploaded - this is fine
          }
        },
      });
      console.log('[Matrix Crypto] Device verified via cross-signing');

      try {
        const matrixUserId = client.getUserId();
        if (matrixUserId) {
          const storageKey = `appmeee_recovery_key_${matrixUserId}`;
          localStorage.setItem(storageKey, recoveryKey);
          console.log('[Matrix Crypto] Recovery key cached for device');
        }
      } catch (storageErr) {
        console.warn('[Matrix Crypto] Failed to cache recovery key:', storageErr);
      }

      await crypto.loadSessionBackupPrivateKeyFromSecretStorage();

      const backupInfo = await crypto.getKeyBackupInfo();
      if (backupInfo) {
        console.log('[Matrix Crypto] Restoring keys from backup...');
        await crypto.restoreKeyBackup();
        console.log('[Matrix Crypto] Key restore complete');
      }

      return true;
    } catch (err) {
      console.error('[Matrix Crypto] Failed to restore with recovery key:', err);
      setSecuritySetupError(err instanceof Error ? err.message : 'Invalid recovery key or passphrase');
      return false;
    }
  }, [client]);

  const restoreWithPassphrase = useCallback(async (passphrase: string): Promise<boolean> => {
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

      // First, try to retrieve recovery key from server (cross-platform sync)
      try {
        const serverKey = await retrieveRecoveryKeyFromServer(passphrase);
        if (serverKey) {
          console.log('[Matrix Crypto] Retrieved recovery key from server, using it to restore...');
          // We have the recovery key from server, use restoreWithRecoveryKey logic
          const { decodeRecoveryKey } = await import('matrix-js-sdk/lib/crypto-api/recovery-key');
          const decodedKey = decodeRecoveryKey(serverKey);

          pendingRecoveryKeyRef.current = { privateKey: decodedKey, encodedPrivateKey: serverKey };

          await crypto.bootstrapSecretStorage({
            createSecretStorageKey: async () => ({ privateKey: decodedKey }),
          });

          // Load cross-signing keys and sign this device
          await crypto.bootstrapCrossSigning({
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
                }
              }
            },
          });

          // Cache locally
          const matrixUserId = client.getUserId();
          if (matrixUserId) {
            const storageKey = `appmeee_recovery_key_${matrixUserId}`;
            localStorage.setItem(storageKey, serverKey);
          }

          await crypto.loadSessionBackupPrivateKeyFromSecretStorage();
          const backupInfo = await crypto.getKeyBackupInfo();
          if (backupInfo) {
            await crypto.restoreKeyBackup();
          }

          return true;
        }
      } catch (serverErr) {
        // If error is "Invalid passphrase", the passphrase is wrong - don't continue
        if ((serverErr as Error)?.message?.includes('Invalid passphrase')) {
          throw serverErr;
        }
        // Otherwise, fall through to try Matrix passphrase restore
        console.log('[Matrix Crypto] Server key retrieval failed, trying Matrix passphrase restore...');
      }

      // Fall back to Matrix passphrase restore
      const keyInfo = await client.secretStorage.getDefaultKeyId();
      if (!keyInfo) {
        setSecuritySetupError('No secret storage key found');
        return false;
      }

      const keys = await client.secretStorage.isStored('m.cross_signing.master');
      if (!keys || !keys[keyInfo]) {
        setSecuritySetupError('Secret storage not properly configured');
        return false;
      }

      const keyDescription = keys[keyInfo];
      if (!keyDescription.passphrase) {
        setSecuritySetupError('This backup was not created with a passphrase');
        return false;
      }

      const { deriveRecoveryKeyFromPassphrase } = await import('matrix-js-sdk/lib/crypto-api/key-passphrase');
      const derivedKey = await deriveRecoveryKeyFromPassphrase(
        passphrase,
        keyDescription.passphrase.salt,
        keyDescription.passphrase.iterations
      );

      await crypto.bootstrapSecretStorage({
        createSecretStorageKey: async () => ({ privateKey: derivedKey }),
      });

      // Load cross-signing keys and sign this device - essential for bridge trust
      console.log('[Matrix Crypto] Loading cross-signing keys to verify this device...');
      await crypto.bootstrapCrossSigning({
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
            }
            // If no password available, the keys are already uploaded - this is fine
          }
        },
      });
      console.log('[Matrix Crypto] Device verified via cross-signing');

      await crypto.loadSessionBackupPrivateKeyFromSecretStorage();

      const backupInfo = await crypto.getKeyBackupInfo();
      if (backupInfo) {
        console.log('[Matrix Crypto] Restoring keys from backup...');
        await crypto.restoreKeyBackup();
        console.log('[Matrix Crypto] Key restore complete');
      }

      return true;
    } catch (err) {
      console.error('[Matrix Crypto] Failed to restore with passphrase:', err);
      setSecuritySetupError(err instanceof Error ? err.message : 'Invalid passphrase');
      return false;
    }
  }, [client, userId]);

  const skipSecuritySetup = useCallback(() => {
    setSecuritySetupPhase('idle');
    setSecuritySetupError(null);
    console.log('[Matrix Crypto] User skipped security setup');
  }, []);

  const completeSecuritySetup = useCallback(() => {
    setSecuritySetupPhase('idle');
    setSecuritySetupError(null);
    pendingRecoveryKeyRef.current = null;
    console.log('[Matrix Crypto] Security setup completed');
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
        sendMessage,
        sendAttachment,
        // Notification callback
        onNewMessageNotification,
        // Read receipts
        sendReadReceipt,
        getReadReceipts,
        readReceiptPrivacy,
        setReadReceiptPrivacy,
        // Disappearing messages (MSC3827)
        getDisappearingTimer,
        setDisappearingTimer,
        roomRetentionPolicies,
        // Internal helpers for bridges provider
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
