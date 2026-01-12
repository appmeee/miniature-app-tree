/**
 * DM room management hook
 *
 * Handles:
 * - Finding existing DM rooms
 * - Creating new DM rooms with encryption
 * - Bridge bot management room detection
 * - Room caching for performance
 */

import { useCallback, useRef } from 'react';
import type { MatrixClient, Room } from '../types';

const BRIDGE_BOT_PREFIXES = ['@discordbot:', '@whatsappbot:', '@slackbot:', '@signalbot:', '@telegrambot:', '@imessagebot:'];

export interface UseDMRoomReturn {
  getOrCreateDMRoom: (client: MatrixClient, targetUserId: string, loadSdk: () => Promise<typeof import('matrix-js-sdk')>) => Promise<string>;
  clearRoomCache: (userId?: string) => void;
}

export function useDMRoom(): UseDMRoomReturn {
  const roomCacheRef = useRef<Record<string, string>>({});

  /**
   * Check if a room is a bridged channel (not a DM with the bot)
   */
  const isBridgedChannel = useCallback((room: Room): boolean => {
    try {
      const roomName = room.name?.toLowerCase() || '';

      // Check room name - bridged Discord channels start with # or have server names
      if (roomName.startsWith('#') || roomName.includes(' - #')) {
        return true;
      }

      // Admin DM rooms typically have "bridge bot" in the name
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

      // Check for bridge state events
      const timeline = room.getLiveTimeline?.();
      const state = timeline?.getState?.('f');
      if (state) {
        const bridgeEvents = [
          ...(state.getStateEvents?.('m.bridge') || []),
          ...(state.getStateEvents?.('uk.half-shot.bridge') || []),
        ];
        if (bridgeEvents.length > 0) {
          return true;
        }
      }

      // If room has more than 2 members and isn't a bot admin room
      const memberCount = room.getJoinedMemberCount?.() || 0;
      if (memberCount > 2) {
        return true;
      }
    } catch {
      // Ignore errors
    }
    return false;
  }, []);

  /**
   * Check if current user is still a member of the room (joined or invited)
   */
  const isUserMemberOfRoom = useCallback((room: Room, userId: string): boolean => {
    try {
      const member = room.getMember(userId);
      if (!member) return false;
      const membership = member.membership;
      return membership === 'join' || membership === 'invite';
    } catch {
      return false;
    }
  }, []);

  /**
   * Check if a room is a bot management room.
   *
   * The definitive signal: bot has sent messages in this room.
   * - Management rooms: bot sends QR codes, welcome messages, command responses
   * - Bridged contact rooms: ALL messages come from puppets, NEVER from the bot
   */
  const isBotManagementRoom = useCallback((room: Room, botUserId: string): boolean => {
    try {
      const timeline = room.getLiveTimeline?.();
      const events = timeline?.getEvents?.() || [];

      // Check last 100 events for bot messages
      for (const event of events.slice(-100)) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const sender = (event as any).getSender?.() || (event as any).sender;
        if (sender === botUserId) {
          return true;
        }
      }
      return false;
    } catch {
      return false;
    }
  }, []);

  /**
   * Wait for sync to complete before room operations
   */
  const waitForSync = useCallback(async (client: MatrixClient): Promise<void> => {
    const syncState = client.getSyncState();
    if (syncState === 'SYNCING' || syncState === 'PREPARED') return;

    console.log(`[Matrix] Waiting for sync (state: ${syncState})...`);
    await new Promise<void>((resolve) => {
      const checkSync = () => {
        const state = client.getSyncState();
        if (state === 'SYNCING' || state === 'PREPARED') {
          resolve();
        } else {
          setTimeout(checkSync, 500);
        }
      };
      setTimeout(() => resolve(), 10000); // Max 10 seconds
      checkSync();
    });
  }, []);

  /**
   * Check m.direct account data for existing DM room
   */
  const findRoomInMDirect = useCallback((
    client: MatrixClient,
    targetUserId: string,
    isBridgeBot: boolean
  ): string | null => {
    const myUserId = client.getUserId();
    if (!myUserId) return null;

    try {
      const directEvent = client.getAccountData?.('m.direct');
      const directContent = directEvent?.getContent?.() || {};
      const dmRoomIds = directContent[targetUserId];

      if (!dmRoomIds || !Array.isArray(dmRoomIds) || dmRoomIds.length === 0) {
        return null;
      }

      for (const roomId of dmRoomIds) {
        const room = client.getRoom(roomId);
        if (!room) continue;

        const isMember = isUserMemberOfRoom(room, myUserId);

        if (isBridgeBot) {
          // Management room = bot has sent messages in this room
          if (isBotManagementRoom(room, targetUserId)) {
            // Return the room even if user left - caller will re-join
            console.log(`[Matrix] Found management room via m.direct for ${targetUserId}: ${roomId} (member: ${isMember})`);
            return roomId;
          }
        } else if (!isBridgedChannel(room)) {
          // For non-bot rooms, only return if user is still a member
          if (isMember) {
            console.log(`[Matrix] Found DM room via m.direct for ${targetUserId}: ${roomId}`);
            return roomId;
          }
        }
      }

      console.log(`[Matrix] m.direct has ${dmRoomIds.length} rooms for ${targetUserId} but none suitable`);
    } catch (err) {
      console.warn('[Matrix] Failed to check m.direct account data:', err);
    }
    return null;
  }, [isBridgedChannel, isBotManagementRoom, isUserMemberOfRoom]);

  /**
   * Search existing rooms for a suitable DM room
   */
  const findExistingRoom = useCallback((
    client: MatrixClient,
    targetUserId: string,
    isBridgeBot: boolean
  ): string | null => {
    const myUserId = client.getUserId();
    if (!myUserId) return null;

    const existingRooms = client.getRooms();
    let bestRoom: { roomId: string; isDirect: boolean; memberCount: number } | null = null;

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

      // For bridge bots, ONLY return a management room (exactly 2 members: me + bot)
      // Do NOT fall back to other rooms - they are bridged contact rooms, not bot control rooms
      if (isBridgeBot) {
        if (isBotManagementRoom(room, targetUserId)) {
          console.log(`[Matrix] Found bridge management room: ${room.roomId}`);
          return room.roomId;
        }
        // Skip this room - it's not the bot management room (likely a bridged contact)
        continue;
      }

      // Skip bridged channels for non-bot targets
      if (isBridgedChannel(room)) continue;

      // Prefer DMs with exactly 2 members
      if (isDirect && memberCount === 2) {
        console.log(`[Matrix] Found existing DM room: ${room.roomId}`);
        return room.roomId;
      }

      // Track best fallback room (only for non-bridge-bot cases)
      const isBetterRoom = !bestRoom ||
        (isDirect && !bestRoom.isDirect) ||
        (memberCount < bestRoom.memberCount);
      if (isBetterRoom) {
        bestRoom = { roomId: room.roomId, isDirect, memberCount };
      }
    }

    // Only use bestRoom for non-bridge-bot targets
    if (bestRoom && !isBridgeBot) {
      console.log(`[Matrix] Using best available room: ${bestRoom.roomId}`);
      return bestRoom.roomId;
    }

    return null;
  }, [isBridgedChannel, isBotManagementRoom]);

  /**
   * Create a new encrypted DM room
   */
  const createNewDMRoom = useCallback(async (
    client: MatrixClient,
    targetUserId: string,
    loadSdk: () => Promise<typeof import('matrix-js-sdk')>
  ): Promise<string> => {
    console.log(`[Matrix] Creating new DM room with ${targetUserId}...`);
    const sdk = await loadSdk();

    let retries = 3;
    let delay = 1000;

    while (retries > 0) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const roomOptions: any = {
          is_direct: true,
          invite: [targetUserId],
          preset: sdk.Preset.TrustedPrivateChat,
          // Always enable encryption - mautrix bridges support E2BE
          initial_state: [
            {
              type: 'm.room.encryption',
              state_key: '',
              content: {
                algorithm: 'm.megolm.v1.aes-sha2',
              },
            },
          ],
        };

        const result = await client.createRoom(roomOptions);
        console.log(`[Matrix] Created encrypted DM room ${result.room_id}`);
        return result.room_id;
      } catch (err: unknown) {
        const error = err as { httpStatus?: number; data?: { retry_after_ms?: number } };
        if (error.httpStatus === 429 && retries > 1) {
          const retryAfter = error.data?.retry_after_ms || delay;
          console.log(`[Matrix] Rate limited, waiting ${retryAfter}ms...`);
          await new Promise(resolve => setTimeout(resolve, retryAfter));
          delay *= 2;
          retries--;
        } else {
          throw err;
        }
      }
    }

    throw new Error('Failed to create room after retries');
  }, []);

  /**
   * Get or create a DM room with a user
   */
  const getOrCreateDMRoom = useCallback(async (
    client: MatrixClient,
    targetUserId: string,
    loadSdk: () => Promise<typeof import('matrix-js-sdk')>
  ): Promise<string> => {
    if (!client) throw new Error('Not connected to Matrix');

    // Wait for initial sync to complete
    await waitForSync(client);

    const myUserId = client.getUserId();
    const isBridgeBot = BRIDGE_BOT_PREFIXES.some(prefix => targetUserId.startsWith(prefix));

    // Check cache first (with validation)
    if (roomCacheRef.current[targetUserId]) {
      const cachedRoom = client.getRoom(roomCacheRef.current[targetUserId]);
      if (cachedRoom && myUserId) {
        // First check: are we still a member of this room?
        if (!isUserMemberOfRoom(cachedRoom, myUserId)) {
          console.log(`[Matrix] Clearing cached room - user is no longer a member`);
          delete roomCacheRef.current[targetUserId];
        } else if (isBridgeBot) {
          // Management room = bot has sent messages in this room
          if (isBotManagementRoom(cachedRoom, targetUserId)) {
            console.log(`[Matrix] Using cached management room for ${targetUserId}`);
            return roomCacheRef.current[targetUserId];
          }
          console.log(`[Matrix] Clearing cached room for bridge bot - not a management room`);
          delete roomCacheRef.current[targetUserId];
        } else if (!isBridgedChannel(cachedRoom)) {
          console.log(`[Matrix] Using cached room for ${targetUserId}`);
          return roomCacheRef.current[targetUserId];
        } else {
          console.log(`[Matrix] Clearing invalid cached room`);
          delete roomCacheRef.current[targetUserId];
        }
      } else {
        delete roomCacheRef.current[targetUserId];
      }
    }

    // Check m.direct account data
    const mDirectRoom = findRoomInMDirect(client, targetUserId, isBridgeBot);
    if (mDirectRoom) {
      // Check if we need to re-join (for bridge bot rooms, we might have left)
      const room = client.getRoom(mDirectRoom);
      const needsRejoin = room && !isUserMemberOfRoom(room, myUserId);

      if (needsRejoin) {
        console.log(`[Matrix] Re-joining room ${mDirectRoom} (user had left)`);
        try {
          await client.joinRoom(mDirectRoom);
          console.log(`[Matrix] Successfully re-joined room ${mDirectRoom}`);
          roomCacheRef.current[targetUserId] = mDirectRoom;
          return mDirectRoom;
        } catch (joinErr) {
          console.warn(`[Matrix] Failed to re-join room ${mDirectRoom}, will create new:`, joinErr);
          // Fall through to create new room
        }
      } else {
        // User is already a member, use the room
        roomCacheRef.current[targetUserId] = mDirectRoom;
        return mDirectRoom;
      }
    }

    // Search existing rooms
    const existingRoom = findExistingRoom(client, targetUserId, isBridgeBot);
    if (existingRoom) {
      roomCacheRef.current[targetUserId] = existingRoom;
      return existingRoom;
    }

    // Create new room
    const newRoomId = await createNewDMRoom(client, targetUserId, loadSdk);
    roomCacheRef.current[targetUserId] = newRoomId;
    return newRoomId;
  }, [waitForSync, isBridgedChannel, isBotManagementRoom, isUserMemberOfRoom, findRoomInMDirect, findExistingRoom, createNewDMRoom]);

  /**
   * Clear the room cache
   */
  const clearRoomCache = useCallback((userId?: string) => {
    if (userId) {
      delete roomCacheRef.current[userId];
    } else {
      roomCacheRef.current = {};
    }
  }, []);

  return {
    getOrCreateDMRoom,
    clearRoomCache,
  };
}
