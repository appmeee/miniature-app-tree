// IndexedDB store names
export const SYNC_STORE_NAME = "appmeee-matrix-sync";
export const CRYPTO_STORE_NAME = "appmeee-matrix-crypto";

// Timeouts
export const BRIDGE_COMMAND_TIMEOUT = 30000; // 30 seconds
export const BRIDGE_POLL_INTERVAL = 5000; // 5 seconds - fallback polling for bridge responses
export const ROOM_UPDATE_DEBOUNCE = 500; // 500ms

// Limits
export const PROCESSED_EVENTS_CACHE_SIZE = 1000;
export const INITIAL_SYNC_LIMIT = 20;
export const HISTORICAL_MESSAGE_AGE = 30000; // 30 seconds

// Helper to generate a deterministic storage password from credentials
export function generateStoragePassword(
  userId: string,
  deviceId: string,
): string {
  return `appmeee-${userId}-${deviceId}`;
}
