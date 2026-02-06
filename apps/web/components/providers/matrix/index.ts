// Core provider (connection, crypto, rooms, messages, read receipts, disappearing messages)
export {
  MatrixCoreProvider,
  useMatrixCore,
  MatrixCoreContext,
} from './core-provider';

// Types
export type {
  MatrixClient,
  Room,
  MatrixEvent,
  MatrixSdk,
  ReadReceipt,
  SecuritySetupPhase,
  SyncMessage,
  SyncRoom,
  RecoveryKeyInfo,
  MatrixCredentials,
  BridgeEventLike,
  MatrixConnectionContextValue,
  MatrixSecurityContextValue,
  MatrixRoomsContextValue,
  MatrixMessagesContextValue,
  MatrixReadReceiptsContextValue,
  MatrixDisappearingContextValue,
  BridgeContextValue,
  MatrixBridgesContextValue,
  MatrixCoreContextValue,
  MatrixContextValue,
  BridgeType,
  BridgeStatus,
} from './types';

// Constants
export {
  SYNC_STORE_NAME,
  CRYPTO_STORE_NAME,
  BRIDGE_COMMAND_TIMEOUT,
  BRIDGE_POLL_INTERVAL,
  ROOM_UPDATE_DEBOUNCE,
  PROCESSED_EVENTS_CACHE_SIZE,
  INITIAL_SYNC_LIMIT,
  HISTORICAL_MESSAGE_AGE,
  generateStoragePassword,
} from './constants';

// Utilities
export {
  detectBridgeType,
  detectBridgeTypeFromUser,
  clearStores,
  checkCryptoStoreExists,
  getCachedRecoveryKey,
  cacheRecoveryKey,
  clearCachedRecoveryKey,
  getReadReceiptPrivacy,
  setReadReceiptPrivacy,
  syncMessageToPrisma,
  syncRoomToPrisma,
  syncAllRoomsToPrisma,
  deleteStaleRoomMappings,
  clearSyncedMessagesCache,
  isMessageSynced,
  getSyncedMessagesCacheSize,
} from './utils';

// Bridge hooks (for components that only need specific bridges)
export {
  useWhatsAppBridge,
  useDiscordBridge,
  useSlackBridge,
  useSignalBridge,
  WhatsAppBridgeContext,
  DiscordBridgeContext,
  SlackBridgeContext,
  SignalBridgeContext,
  useBridgeBase,
} from './hooks';

// Providers
export {
  MatrixBridgesProvider,
  useMatrixBridges,
  MatrixBridgesContext,
} from './providers';
