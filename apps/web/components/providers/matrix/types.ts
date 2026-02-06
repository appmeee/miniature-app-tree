import type { BridgeType } from "@/lib/matrix/client";
import type { BridgeStatus } from "@/lib/matrix/bridges";
import type { BridgeCapabilities } from "@/lib/integrations/types";

// Re-export for convenience
export type { BridgeType, BridgeStatus, BridgeCapabilities };

// Define types for the Matrix client (avoid importing sdk at module level)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type MatrixClient = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Room = any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type MatrixEvent = any;

export type MatrixSdk = typeof import("matrix-js-sdk");

// Read receipt type
export interface ReadReceipt {
  userId: string;
  displayName?: string;
  avatarUrl?: string;
  timestamp: number;
}

// Security setup phases
export type SecuritySetupPhase =
  | "idle"
  | "choose_method"
  | "enter_passphrase"
  | "confirm_passphrase"
  | "show_recovery_key"
  | "save_key_passphrase"
  | "enter_recovery"
  | "restoring"
  | "complete"
  | "error";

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
  direction: "INBOUND" | "OUTBOUND";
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
  hasServerBackup: boolean; // Recovery key exists on server (cross-platform sync)
  setSecuritySetupPhase: (phase: SecuritySetupPhase) => void;
  createSecretStorageWithPassphrase: (
    passphrase: string,
  ) => Promise<{ recoveryKey: string } | null>;
  createSecretStorageWithGeneratedKey: () => Promise<{
    recoveryKey: string;
  } | null>;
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
  isMention: boolean;
  isDirectMessage: boolean;
}

// Messages context
export interface MatrixMessagesContextValue {
  sendMessage: (
    roomId: string,
    message: string,
    replyToEventId?: string,
  ) => Promise<void>;
  sendAttachment: (
    roomId: string,
    file: File,
    progressCallback?: (percent: number) => void,
  ) => Promise<string>;
  sendVoiceMessage: (
    roomId: string,
    audioBlob: Blob,
    durationSeconds: number,
  ) => Promise<string>;
  // Notification callback registration
  onNewMessageNotification: (
    callback: ((notification: NewMessageNotification) => void) | null,
  ) => void;
}

// Read receipts context
export interface MatrixReadReceiptsContextValue {
  sendReadReceipt: (roomId: string, eventId: string) => Promise<void>;
  getReadReceipts: (roomId: string, eventId: string) => ReadReceipt[];
  readReceiptPrivacy: boolean;
  setReadReceiptPrivacy: (isPrivate: boolean) => void;
}

// Disappearing messages context (MSC3827)
// NOTE: Only works for pure Matrix rooms, not bridged conversations
export interface MatrixDisappearingContextValue {
  getDisappearingTimer: (roomId: string) => number | null;
  setDisappearingTimer: (
    roomId: string,
    durationMs: number | null,
  ) => Promise<void>;
  roomRetentionPolicies: Record<string, number | null>;
  isDisappearingSupported: (roomId: string) => boolean;
  getUnsupportedReason: (roomId: string) => string | null;
}

// Typing user info
export interface TypingUser {
  userId: string;
  displayName?: string;
}

// Typing indicators context
export interface MatrixTypingContextValue {
  sendTyping: (
    roomId: string,
    isTyping: boolean,
    timeout?: number,
  ) => Promise<void>;
  getTypingUsers: (roomId: string) => TypingUser[];
}

// Reaction info
export interface Reaction {
  eventId: string;
  sender: string;
  senderDisplayName?: string;
  emoji: string;
  timestamp: number;
}

// Aggregated reaction (grouped by emoji)
export interface AggregatedReaction {
  emoji: string;
  count: number;
  users: Array<{ userId: string; displayName?: string }>;
  includesMe: boolean;
  myReactionEventId?: string;
}

// Reactions context
export interface MatrixReactionsContextValue {
  sendReaction: (
    roomId: string,
    targetEventId: string,
    emoji: string,
  ) => Promise<void>;
  removeReaction: (roomId: string, reactionEventId: string) => Promise<void>;
  getReactions: (roomId: string, targetEventId: string) => Reaction[];
  getAggregatedReactions: (
    roomId: string,
    targetEventId: string,
  ) => AggregatedReaction[];
}

// Message actions context (edit/unsend)
export interface MatrixMessageActionsContextValue {
  editMessage: (
    roomId: string,
    eventId: string,
    newContent: string,
  ) => Promise<void>;
  redactMessage: (
    roomId: string,
    eventId: string,
    reason?: string,
  ) => Promise<void>;
  canEditMessage: (eventId: string, senderId: string) => boolean;
  canRedactMessage: (eventId: string, senderId: string) => boolean;
}

// Single bridge context (for individual bridge providers)
export interface BridgeContextValue {
  status: BridgeStatus | null;
  /** Bridge capabilities (features supported by this bridge) */
  capabilities: BridgeCapabilities;
  sendCommand: (command: string) => Promise<string>;
  refreshStatus: () => Promise<void>;
  setConnected: (connected: boolean, username?: string) => void;
  disconnect: () => Promise<boolean>;
  createDM: () => Promise<string>;
  recreateRoom: () => Promise<string>;
}

// Discord channel info extracted from Matrix room state
export interface DiscordChannelInfo {
  roomId: string;
  channelName: string;
  // Discord channel ID if parseable from room name/state
  channelId?: string;
  // Category this channel belongs to
  categoryId?: string;
}

// Discord category info (from Matrix space rooms)
export interface DiscordCategoryInfo {
  categoryId: string; // Matrix room ID of the category space
  categoryName: string;
  channels: DiscordChannelInfo[];
}

// Discord guild info extracted from Matrix room state
export interface DiscordGuildInfo {
  guildName: string;
  // Discord guild ID if parseable from room name/state
  guildId?: string;
  // Guild icon URL from Matrix room avatar
  icon?: string;
  // Flat list of all channels (for backwards compatibility)
  channels: DiscordChannelInfo[];
  // Channels organized by category
  categories: DiscordCategoryInfo[];
  // Channels not in any category
  uncategorizedChannels: DiscordChannelInfo[];
}

// Available Discord guild (from bridge command, may not be bridged yet)
export interface AvailableDiscordGuild {
  id: string;
  name: string;
  bridged: boolean;
}

// Slack channel info extracted from Matrix room state
export interface SlackChannelInfo {
  roomId: string;
  channelName: string;
  // Slack channel ID if available
  channelId?: string;
  // Whether it's a DM/group chat vs a channel
  isDirect?: boolean;
}

// Slack workspace info extracted from Matrix room state
export interface SlackWorkspaceInfo {
  workspaceName: string;
  // Slack workspace/team ID if available
  workspaceId?: string;
  // Workspace icon URL from Matrix room avatar
  icon?: string;
  // All channels in this workspace
  channels: SlackChannelInfo[];
  // Direct messages in this workspace
  directMessages: SlackChannelInfo[];
}

// All bridges context (combined)
export interface MatrixBridgesContextValue {
  sendBridgeCommand: (bridge: BridgeType, command: string) => Promise<string>;
  bridgeStatuses: Record<BridgeType, BridgeStatus | null>;
  refreshBridgeStatus: (bridge: BridgeType) => Promise<void>;
  setBridgeConnected: (
    bridge: BridgeType,
    connected: boolean,
    username?: string,
  ) => void;
  disconnectBridge: (bridge: BridgeType) => Promise<boolean>;
  createBridgeDM: (bridge: BridgeType) => Promise<string>;
  recreateBridgeRoom: (bridge: BridgeType) => Promise<string>;
  /** Get capabilities for a specific bridge type */
  getBridgeCapabilities: (bridge: BridgeType) => BridgeCapabilities;
  // Get Discord guilds and channels from Matrix room state (fast, no bridge commands)
  getDiscordGuilds: () => DiscordGuildInfo[];
  // Fetch all available Discord guilds via bridge command (includes unbridged)
  fetchAvailableDiscordGuilds: () => Promise<AvailableDiscordGuild[]>;
  // Bridge a Discord guild
  bridgeDiscordGuild: (guildId: string) => Promise<string>;
  // Get Slack workspaces and channels from Matrix room state (fast, no bridge commands)
  getSlackWorkspaces: () => SlackWorkspaceInfo[];
}

// Combined core context (for MatrixCoreProvider)
export interface MatrixCoreContextValue
  extends
    MatrixConnectionContextValue,
    MatrixSecurityContextValue,
    MatrixRoomsContextValue,
    MatrixMessagesContextValue,
    MatrixReadReceiptsContextValue,
    MatrixDisappearingContextValue,
    MatrixTypingContextValue,
    MatrixReactionsContextValue,
    MatrixMessageActionsContextValue {}

// Full combined context (for backwards compatibility)
export interface MatrixContextValue
  extends MatrixCoreContextValue, MatrixBridgesContextValue {}
