import type { BridgeType } from '@/lib/matrix/client';
import type { BridgeStatus } from '@/lib/matrix/bridges';

// Re-export for convenience
export type { BridgeType, BridgeStatus };

// Define types for the Matrix client (avoid importing sdk at module level)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type MatrixClient = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Room = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type MatrixEvent = any;
 
export type MatrixSdk = typeof import('matrix-js-sdk');

// Read receipt type
export interface ReadReceipt {
  userId: string;
  displayName?: string;
  avatarUrl?: string;
  timestamp: number;
}

// Security setup phases
export type SecuritySetupPhase =
  | 'idle'
  | 'choose_method'
  | 'enter_passphrase'
  | 'confirm_passphrase'
  | 'show_recovery_key'
  | 'enter_recovery'
  | 'restoring'
  | 'complete'
  | 'error';

// Message for syncing to Prisma
export interface SyncMessage {
  matrixEventId: string;
  matrixRoomId: string;
  sender: string;
  senderDisplayName?: string;
  content: string;
  htmlContent?: string;
  timestamp: number;
  isEncrypted: boolean;
  eventType: string;
  direction: 'INBOUND' | 'OUTBOUND';
}

// Room for syncing to Prisma
export interface SyncRoom {
  matrixRoomId: string;
  name?: string;
  isDirect?: boolean;
  members?: { userId: string; displayName?: string }[];
  bridgeType?: string;
}

// Recovery key structure
export interface RecoveryKeyInfo {
  privateKey: Uint8Array;
  encodedPrivateKey?: string;
}

// Matrix credentials from API
export interface MatrixCredentials {
  provisioned: boolean;
  accessToken: string;
  userId: string;
  deviceId: string;
  password?: string;
  homeserver?: string;
}

// Bridge command event types
export interface BridgeEventLike {
  getRoomId?: () => string;
  getSender?: () => string;
  getId?: () => string;
  isEncrypted?: () => boolean;
  isDecryptionFailure?: () => boolean;
  getContent?: () => { body?: string; msgtype?: string };
  getType?: () => string;
  room_id?: string;
  sender?: string;
}

// Context value types

// Core Matrix context - connection, auth, crypto
export interface MatrixConnectionContextValue {
  client: MatrixClient | null;
  isConnected: boolean;
  isLoading: boolean;
  error: string | null;
  userId: string | null;
  isCryptoEnabled: boolean;
  cryptoVersion: string | null;
  reconnect: () => Promise<void>;
  disconnect: () => void;
  // SDK loader for other hooks
  loadSdk: () => Promise<MatrixSdk>;
}

// Security setup context (4S / Secret Storage)
export interface MatrixSecurityContextValue {
  securitySetupPhase: SecuritySetupPhase;
  securitySetupError: string | null;
  hasExistingBackup: boolean;
  setSecuritySetupPhase: (phase: SecuritySetupPhase) => void;
  createSecretStorageWithPassphrase: (passphrase: string) => Promise<{ recoveryKey: string } | null>;
  createSecretStorageWithGeneratedKey: () => Promise<{ recoveryKey: string } | null>;
  restoreWithRecoveryKey: (recoveryKey: string) => Promise<boolean>;
  restoreWithPassphrase: (passphrase: string) => Promise<boolean>;
  skipSecuritySetup: () => void;
  completeSecuritySetup: () => void;
}

// Rooms context
export interface MatrixRoomsContextValue {
  rooms: Room[];
  getRoom: (roomId: string) => Room | null;
  isRoomEncrypted: (roomId: string) => boolean;
  getOrCreateDMRoom: (targetUserId: string) => Promise<string>;
  ensureRoomCryptoRegistered: (room: Room) => Promise<void>;
}

// Notification info for new messages
export interface NewMessageNotification {
  roomId: string;
  eventId: string;
  sender: string;
  senderDisplayName?: string;
  content: string;
  roomName?: string;
  bridgeType?: string;
  isEncrypted: boolean;
}

// Messages context
export interface MatrixMessagesContextValue {
  sendMessage: (roomId: string, message: string, replyToEventId?: string) => Promise<void>;
  sendAttachment: (roomId: string, file: File, progressCallback?: (percent: number) => void) => Promise<string>;
  // Notification callback registration
  onNewMessageNotification: (callback: ((notification: NewMessageNotification) => void) | null) => void;
}

// Read receipts context
export interface MatrixReadReceiptsContextValue {
  sendReadReceipt: (roomId: string, eventId: string) => Promise<void>;
  getReadReceipts: (roomId: string, eventId: string) => ReadReceipt[];
  readReceiptPrivacy: boolean;
  setReadReceiptPrivacy: (isPrivate: boolean) => void;
}

// Disappearing messages context (MSC3827)
export interface MatrixDisappearingContextValue {
  getDisappearingTimer: (roomId: string) => number | null;
  setDisappearingTimer: (roomId: string, durationMs: number | null) => Promise<void>;
  roomRetentionPolicies: Record<string, number | null>;
}

// Single bridge context (for individual bridge providers)
export interface BridgeContextValue {
  status: BridgeStatus | null;
  sendCommand: (command: string) => Promise<string>;
  refreshStatus: () => Promise<void>;
  setConnected: (connected: boolean, username?: string) => void;
  disconnect: () => Promise<boolean>;
  createDM: () => Promise<string>;
  recreateRoom: () => Promise<string>;
}

// All bridges context (combined)
export interface MatrixBridgesContextValue {
  sendBridgeCommand: (bridge: BridgeType, command: string) => Promise<string>;
  bridgeStatuses: Record<BridgeType, BridgeStatus | null>;
  refreshBridgeStatus: (bridge: BridgeType) => Promise<void>;
  setBridgeConnected: (bridge: BridgeType, connected: boolean, username?: string) => void;
  disconnectBridge: (bridge: BridgeType) => Promise<boolean>;
  createBridgeDM: (bridge: BridgeType) => Promise<string>;
  recreateBridgeRoom: (bridge: BridgeType) => Promise<string>;
}

// Combined core context (for MatrixCoreProvider)
export interface MatrixCoreContextValue
  extends MatrixConnectionContextValue,
    MatrixSecurityContextValue,
    MatrixRoomsContextValue,
    MatrixMessagesContextValue,
    MatrixReadReceiptsContextValue,
    MatrixDisappearingContextValue {}

// Full combined context (for backwards compatibility)
export interface MatrixContextValue extends MatrixCoreContextValue, MatrixBridgesContextValue {}
