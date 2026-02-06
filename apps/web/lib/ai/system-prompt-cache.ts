/**
 * System Prompt Cache
 *
 * Caches system prompts using an LRU cache to avoid re-computing identical prompts.
 * System prompts are typically deterministic based on a small set of parameters
 * (platform, tone, length, etc.) so caching them provides significant savings.
 *
 * Cache keys are computed by hashing the prompt parameters, and the cache
 * has a configurable size limit to prevent unbounded memory growth.
 */

import { LRUCache } from "lru-cache";

// ═══════════════════════════════════════════════════════════════════════════
// Types
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Parameters for generating a system prompt cache key
 */
export interface PromptCacheKey {
  type:
    | "smart-reply"
    | "email-classifier"
    | "instant-intro"
    | "prioritize"
    | "summarize"
    | "categorize";
  params: Record<string, string | number | boolean | undefined | null>;
}

/**
 * Cached prompt entry with metadata for debugging
 */
interface CachedPrompt {
  prompt: string;
  createdAt: number;
  hitCount: number;
}

/**
 * Cache statistics for monitoring
 */
export interface PromptCacheStats {
  size: number;
  maxSize: number;
  hits: number;
  misses: number;
  hitRate: number;
  totalHits: number;
}

// ═══════════════════════════════════════════════════════════════════════════
// Configuration
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Maximum number of system prompts to cache.
 * Each prompt is typically 500-2000 characters, so 500 entries ~ 1MB max.
 */
const MAX_CACHE_SIZE = 500;

/**
 * TTL for cached prompts (1 hour).
 * Prompts are static, but we expire them to handle code deployments that
 * might change prompt templates.
 */
const CACHE_TTL_MS = 60 * 60 * 1000;

// ═══════════════════════════════════════════════════════════════════════════
// Cache Implementation
// ═══════════════════════════════════════════════════════════════════════════

// The LRU cache instance
const promptCache = new LRUCache<string, CachedPrompt>({
  max: MAX_CACHE_SIZE,
  ttl: CACHE_TTL_MS,
});

// Cache statistics
let cacheHits = 0;
let cacheMisses = 0;

/**
 * Generate a stable cache key from prompt parameters.
 * Uses sorted JSON stringification to ensure consistent key generation.
 */
function generateCacheKey(key: PromptCacheKey): string {
  const sortedParams = Object.keys(key.params)
    .sort()
    .reduce<Record<string, unknown>>((acc, k) => {
      const value = key.params[k];
      // Only include defined values to ensure cache hits for equivalent prompts
      if (value !== undefined && value !== null) {
        acc[k] = value;
      }
      return acc;
    }, {});

  return `${key.type}:${JSON.stringify(sortedParams)}`;
}

/**
 * Get a cached system prompt or generate and cache it.
 *
 * @param key - The cache key parameters
 * @param generator - Function to generate the prompt if not cached
 * @returns The system prompt (from cache or freshly generated)
 */
export function getCachedPrompt(
  key: PromptCacheKey,
  generator: () => string,
): string {
  const cacheKey = generateCacheKey(key);
  const cached = promptCache.get(cacheKey);

  if (cached) {
    cacheHits++;
    cached.hitCount++;
    return cached.prompt;
  }

  cacheMisses++;
  const prompt = generator();

  promptCache.set(cacheKey, {
    prompt,
    createdAt: Date.now(),
    hitCount: 0,
  });

  return prompt;
}

/**
 * Get a cached system prompt (without generating).
 * Useful for checking if a prompt is cached without side effects.
 */
export function peekCachedPrompt(key: PromptCacheKey): string | undefined {
  const cacheKey = generateCacheKey(key);
  return promptCache.get(cacheKey)?.prompt;
}

/**
 * Invalidate a specific cached prompt.
 */
export function invalidatePrompt(key: PromptCacheKey): boolean {
  const cacheKey = generateCacheKey(key);
  return promptCache.delete(cacheKey);
}

/**
 * Invalidate all cached prompts of a specific type.
 */
export function invalidatePromptsByType(type: PromptCacheKey["type"]): number {
  const prefix = `${type}:`;
  let invalidated = 0;

  for (const key of promptCache.keys()) {
    if (key.startsWith(prefix)) {
      promptCache.delete(key);
      invalidated++;
    }
  }

  return invalidated;
}

/**
 * Clear all cached prompts.
 */
export function clearPromptCache(): void {
  promptCache.clear();
  cacheHits = 0;
  cacheMisses = 0;
}

/**
 * Get cache statistics for monitoring.
 */
export function getPromptCacheStats(): PromptCacheStats {
  const total = cacheHits + cacheMisses;
  return {
    size: promptCache.size,
    maxSize: MAX_CACHE_SIZE,
    hits: cacheHits,
    misses: cacheMisses,
    hitRate: total > 0 ? cacheHits / total : 0,
    totalHits: Array.from(promptCache.values()).reduce(
      (sum, v) => sum + v.hitCount,
      0,
    ),
  };
}

/**
 * Reset cache statistics (for testing or after deployments).
 */
export function resetPromptCacheStats(): void {
  cacheHits = 0;
  cacheMisses = 0;
}

// ═══════════════════════════════════════════════════════════════════════════
// Pre-built Prompt Helpers
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Get cached smart reply system prompt.
 * Caches based on platform and tone parameters.
 */
export function getCachedSmartReplyPrompt(
  platform: string,
  tone: string,
  length: string,
  generator: () => string,
): string {
  return getCachedPrompt(
    {
      type: "smart-reply",
      params: { platform, tone, length },
    },
    generator,
  );
}

/**
 * Get cached email classifier system prompt.
 * This prompt is static so it's cached with no parameters.
 */
export function getCachedEmailClassifierPrompt(
  generator: () => string,
): string {
  return getCachedPrompt(
    {
      type: "email-classifier",
      params: {},
    },
    generator,
  );
}

/**
 * Get cached instant intro system prompt.
 * Caches based on tone parameter.
 */
export function getCachedInstantIntroPrompt(
  tone: string,
  generator: () => string,
): string {
  return getCachedPrompt(
    {
      type: "instant-intro",
      params: { tone },
    },
    generator,
  );
}

/**
 * Get cached prioritize system prompt.
 * This prompt is static so it's cached with no parameters.
 */
export function getCachedPrioritizePrompt(generator: () => string): string {
  return getCachedPrompt(
    {
      type: "prioritize",
      params: {},
    },
    generator,
  );
}

/**
 * Get cached summarize system prompt.
 * This prompt is static so it's cached with no parameters.
 */
export function getCachedSummarizePrompt(generator: () => string): string {
  return getCachedPrompt(
    {
      type: "summarize",
      params: {},
    },
    generator,
  );
}

/**
 * Get cached categorize system prompt.
 * This prompt is static so it's cached with no parameters.
 */
export function getCachedCategorizePrompt(generator: () => string): string {
  return getCachedPrompt(
    {
      type: "categorize",
      params: {},
    },
    generator,
  );
}
