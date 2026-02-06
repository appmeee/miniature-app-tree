/**
 * Debug logging utility
 *
 * - In development: logs to console (browser + server)
 * - In production server-side: logs to Vercel logs
 * - In production client-side: silent (no browser console output)
 */

const isDev = process.env.NODE_ENV === "development";
const isServer = typeof window === "undefined";

// In production, only log server-side (goes to Vercel logs)
const shouldLog = isDev || isServer;

/**
 * Debug logger - logs in dev or server-side only
 * Use this for verbose debug output that shouldn't appear in production browser console
 */
export const debug = {
  log: (prefix: string, message: string, data?: unknown) => {
    if (shouldLog) {
      if (data !== undefined) {
        console.log(`[${prefix}] ${message}`, data);
      } else {
        console.log(`[${prefix}] ${message}`);
      }
    }
  },

  warn: (prefix: string, message: string, data?: unknown) => {
    if (shouldLog) {
      if (data !== undefined) {
        console.warn(`[${prefix}] ${message}`, data);
      } else {
        console.warn(`[${prefix}] ${message}`);
      }
    }
  },

  error: (prefix: string, message: string, data?: unknown) => {
    // Errors always log - users need to see these for bug reports
    if (data !== undefined) {
      console.error(`[${prefix}] ${message}`, data);
    } else {
      console.error(`[${prefix}] ${message}`);
    }
  },

  /**
   * Log sensitive data (message content, tokens, etc.)
   * ONLY logs in development, never in production (even server-side)
   */
  sensitive: (prefix: string, message: string, data?: unknown) => {
    if (isDev) {
      if (data !== undefined) {
        console.log(`[${prefix}] ${message}`, data);
      } else {
        console.log(`[${prefix}] ${message}`);
      }
    }
  },
};

/**
 * Create a namespaced debug logger
 * @example
 * const log = createDebugLogger('Matrix');
 * log.log('Connected'); // [Matrix] Connected
 */
export function createDebugLogger(namespace: string) {
  return {
    log: (message: string, data?: unknown) =>
      debug.log(namespace, message, data),
    warn: (message: string, data?: unknown) =>
      debug.warn(namespace, message, data),
    error: (message: string, data?: unknown) =>
      debug.error(namespace, message, data),
    sensitive: (message: string, data?: unknown) =>
      debug.sensitive(namespace, message, data),
  };
}
