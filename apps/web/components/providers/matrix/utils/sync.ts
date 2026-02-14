import type { SyncMessage, SyncRoom } from "../types";
import { detectBridgeType } from "./bridge-detection";
import { createDebugLogger } from "@/lib/debug";

const log = createDebugLogger("MatrixSync");

// Cache of already-synced message IDs to reduce API calls
const syncedMessages = new Set<string>();

/**
 * Sync a message to Prisma database
 * @param forceUpdate - bypass client-side cache (used when updating encrypted messages with decrypted content)
 */
export async function syncMessageToPrisma(
  message: SyncMessage,
  room: SyncRoom,
  forceUpdate?: boolean,
): Promise<void> {
  // Skip if already synced (client-side cache), unless force updating
  if (!forceUpdate && syncedMessages.has(message.matrixEventId)) {
    return;
  }

  try {
    const response = await fetch("/api/matrix/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        action: "syncMessage",
        data: message,
      }),
    });

    if (!response.ok) {
      const data = await response.json();

      // If room not mapped, sync the room first
      if (data.error?.includes("Room not mapped")) {
        log.log(" Room not mapped, syncing room first...");

        const bridgeType = detectBridgeType(room.members);

        const roomSyncResponse = await fetch("/api/matrix/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            action: "syncRoom",
            data: { ...room, bridgeType },
          }),
        });

        if (!roomSyncResponse.ok) {
          const roomError = await roomSyncResponse.json();
          log.error(" Room sync failed:", roomError);
          return;
        }

        log.log(" Room synced successfully, retrying message sync...");

        // Retry message sync
        const retryResponse = await fetch("/api/matrix/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            action: "syncMessage",
            data: message,
          }),
        });

        if (!retryResponse.ok) {
          const retryError = await retryResponse.json();
          log.error(" Message sync retry failed:", retryError);
          return;
        }
      } else {
        log.error(" Message sync failed:", data);
        return;
      }
    }

    // Add to cache after successful sync
    syncedMessages.add(message.matrixEventId);
  } catch (err) {
    log.error(" Sync error:", err);
  }
}

/**
 * Sync a room to Prisma database
 */
export async function syncRoomToPrisma(room: SyncRoom): Promise<boolean> {
  try {
    const response = await fetch("/api/matrix/sync", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        action: "syncRoom",
        data: room,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      log.error(" Room sync failed:", error);
      return false;
    }

    return true;
  } catch (err) {
    log.error(" Room sync error:", err);
    return false;
  }
}

/**
 * Delete stale room mappings from database
 */
export async function deleteStaleRoomMappings(
  roomIds: string[],
): Promise<number> {
  if (roomIds.length === 0) return 0;

  try {
    const response = await fetch("/api/matrix/rooms", {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ roomIds }),
    });

    if (response.ok) {
      const result = await response.json();
      console.log(`[Matrix] Cleaned up ${result.deleted} stale room mappings`);
      return result.deleted;
    } else {
      log.error(" Failed to delete stale mappings:", await response.text());
      return 0;
    }
  } catch (err) {
    log.error(" Failed to delete stale room mappings:", err);
    return 0;
  }
}

/**
 * Clear the synced messages cache
 */
export function clearSyncedMessagesCache(): void {
  syncedMessages.clear();
}

/**
 * Check if a message has been synced
 */
export function isMessageSynced(eventId: string): boolean {
  return syncedMessages.has(eventId);
}

/**
 * Get synced messages cache size (for debugging)
 */
export function getSyncedMessagesCacheSize(): number {
  return syncedMessages.size;
}

/**
 * Sync all rooms from Matrix client to database
 * This should be called after initial Matrix sync completes
 */
export async function syncAllRoomsToPrisma(
  rooms: Array<{
    roomId: string;
    name: string;
    isDirect: boolean;
    members: Array<{ userId: string; displayName?: string }>;
  }>,
  options?: {
    onProgress?: (synced: number, total: number) => void;
    includeMessages?: boolean;
    messageLimit?: number;
  },
): Promise<{ synced: number; failed: number; skipped: number }> {
  const result = { synced: 0, failed: 0, skipped: 0 };
  const total = rooms.length;

  console.log(`[Matrix] Starting bulk sync of ${total} rooms...`);

  for (let i = 0; i < rooms.length; i++) {
    const room = rooms[i];

    // Skip bot rooms (management rooms, not actual contacts)
    const isBotRoom = room.members.some(
      (m) => m.userId.includes("bot:") && room.members.length <= 2,
    );
    if (isBotRoom && room.members.length === 2) {
      // This might be a bridge management room, skip it
      const otherMember = room.members.find((m) => !m.userId.includes("bot:"));
      if (!otherMember) {
        result.skipped++;
        continue;
      }
    }

    try {
      const bridgeType = detectBridgeType(room.members);

      const response = await fetch("/api/matrix/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "syncRoom",
          data: {
            matrixRoomId: room.roomId,
            name: room.name,
            isDirect: room.isDirect,
            bridgeType,
            members: room.members,
          },
        }),
      });

      if (response.ok) {
        const data = await response.json();
        if (data.synced || data.reason === "already_mapped") {
          result.synced++;
        } else {
          result.skipped++;
        }
      } else {
        result.failed++;
        console.error(
          `[Matrix] Failed to sync room ${room.roomId}:`,
          await response.text(),
        );
      }
    } catch (err) {
      result.failed++;
      console.error(`[Matrix] Error syncing room ${room.roomId}:`, err);
    }

    // Report progress
    options?.onProgress?.(i + 1, total);

    // Small delay to avoid overwhelming the API
    if (i % 10 === 9) {
      await new Promise((r) => setTimeout(r, 100));
    }
  }

  console.log(
    `[Matrix] Bulk sync complete: ${result.synced} synced, ${result.failed} failed, ${result.skipped} skipped`,
  );
  return result;
}
