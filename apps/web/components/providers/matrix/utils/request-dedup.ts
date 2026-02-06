/**
 * Request deduplication utility for Matrix crypto operations
 *
 * Prevents multiple concurrent/rapid requests to the same Matrix endpoints
 * (e.g., getKeyBackupInfo, checkKeyBackupAndEnable) which can cause
 * ERR_INSUFFICIENT_RESOURCES in browsers.
 */

interface CacheEntry<T> {
  promise: Promise<T>;
  timestamp: number;
}

// Cache for in-flight and recent requests
const requestCache = new Map<string, CacheEntry<unknown>>();

// Default cache TTL: 5 seconds
const DEFAULT_CACHE_TTL_MS = 5000;

/**
 * Deduplicate async requests by key.
 * If a request with the same key is already in-flight or was completed
 * within the cache TTL, return the cached result instead of making a new request.
 *
 * @param key Unique identifier for this request type
 * @param requestFn The async function to execute
 * @param cacheTtlMs How long to cache results (default: 5000ms)
 * @returns The result of the request (possibly cached)
 */
export async function deduplicatedRequest<T>(
  key: string,
  requestFn: () => Promise<T>,
  cacheTtlMs: number = DEFAULT_CACHE_TTL_MS,
): Promise<T> {
  const now = Date.now();
  const existing = requestCache.get(key) as CacheEntry<T> | undefined;

  // Return cached result if still valid
  if (existing && now - existing.timestamp < cacheTtlMs) {
    return existing.promise;
  }

  // Create new request and cache it
  const promise = requestFn();
  requestCache.set(key, { promise, timestamp: now });

  // Clean up cache entry after TTL
  promise
    .finally(() => {
      setTimeout(() => {
        const entry = requestCache.get(key);
        if (entry?.promise === promise) {
          requestCache.delete(key);
        }
      }, cacheTtlMs);
    })
    .catch(() => {
      // Ignore errors in cleanup
    });

  return promise;
}

/**
 * Clear all cached requests (useful for testing or reconnection)
 */
export function clearRequestCache(): void {
  requestCache.clear();
}

/**
 * Get the current cache size (useful for debugging)
 */
export function getRequestCacheSize(): number {
  return requestCache.size;
}
