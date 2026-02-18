/**
 * Local cache for manually-encrypted outbound messages.
 *
 * When we encrypt via cryptoBackend.encryptEvent() and send with
 * client.sendEvent(), the SDK has no local echo for the plaintext.
 * This cache stores the original content so conversation-view can
 * display it instead of "Message unavailable (encrypted)".
 */

interface CachedMessage {
  body: string;
  roomId: string;
  timestamp: number;
}

const MAX_CACHE_SIZE = 500;
const MAX_AGE_MS = 60 * 60 * 1000; // 1 hour

const cache = new Map<string, CachedMessage>();

/**
 * Store plaintext content for a message we're about to encrypt and send.
 * Key is `${roomId}:${timestamp}` since we don't have an event ID yet.
 */
export function cacheSentMessage(roomId: string, body: string): void {
  pruneStale();
  const key = `${roomId}:${Date.now()}`;
  cache.set(key, { body, roomId, timestamp: Date.now() });
}

/**
 * Look up a cached message for a room sent around a given time.
 * Used when the SDK returns "Message unavailable" for our own outbound events.
 */
export function getCachedMessage(
  roomId: string,
  eventTimestamp: number,
  toleranceMs = 5000,
): string | null {
  for (const [, entry] of cache) {
    if (entry.roomId !== roomId) continue;
    if (Math.abs(entry.timestamp - eventTimestamp) <= toleranceMs) {
      return entry.body;
    }
  }
  return null;
}

/**
 * Get all cached messages for a room, newest first.
 */
export function getCachedMessagesForRoom(roomId: string): CachedMessage[] {
  const results: CachedMessage[] = [];
  for (const [, entry] of cache) {
    if (entry.roomId === roomId) {
      results.push(entry);
    }
  }
  return results.sort((a, b) => b.timestamp - a.timestamp);
}

function pruneStale(): void {
  const now = Date.now();
  for (const [key, entry] of cache) {
    if (now - entry.timestamp > MAX_AGE_MS) {
      cache.delete(key);
    }
  }
  // Evict oldest if over size limit
  if (cache.size > MAX_CACHE_SIZE) {
    const entries = [...cache.entries()].sort(
      (a, b) => a[1].timestamp - b[1].timestamp,
    );
    const toRemove = entries.slice(0, cache.size - MAX_CACHE_SIZE);
    for (const [key] of toRemove) {
      cache.delete(key);
    }
  }
}
