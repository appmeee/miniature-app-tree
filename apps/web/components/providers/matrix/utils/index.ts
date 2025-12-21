// Bridge detection utilities
export { detectBridgeType, detectBridgeTypeFromUser } from './bridge-detection';

// Storage utilities
export {
  clearStores,
  checkCryptoStoreExists,
  getCachedRecoveryKey,
  cacheRecoveryKey,
  clearCachedRecoveryKey,
  getReadReceiptPrivacy,
  setReadReceiptPrivacy,
} from './storage';

// Sync utilities
export {
  syncMessageToPrisma,
  syncRoomToPrisma,
  syncAllRoomsToPrisma,
  deleteStaleRoomMappings,
  clearSyncedMessagesCache,
  isMessageSynced,
  getSyncedMessagesCacheSize,
} from './sync';
