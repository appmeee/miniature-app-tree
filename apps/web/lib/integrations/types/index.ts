/**
 * Integration types - unified adapter architecture
 */

// Result and error handling
export {
  type Result,
  type IntegrationError,
  type IntegrationErrorCode,
  ok,
  err,
  integrationError,
  unwrap,
  mapResult,
  chainResult,
} from "./result";

// Capabilities
export {
  type ChannelCapabilities,
  DEFAULT_CAPABILITIES,
  DISCORD_CAPABILITIES,
  SLACK_CAPABILITIES,
  GMAIL_CAPABILITIES,
  IMESSAGE_CAPABILITIES,
  MATRIX_CAPABILITIES,
  OUTLOOK_CAPABILITIES,
  TEAMS_CAPABILITIES,
  getCapabilities,
  hasCapability,
} from "./capabilities";

// Status and health
export {
  type IntegrationStatus,
  type ConnectionState,
  type TokenStatus,
  type RateLimitState,
  type SyncProgress,
  type SyncCheckpoint,
  type TokenRefreshStrategy,
  type StatusIndicator,
  DEFAULT_TOKEN_REFRESH_STRATEGY,
  getStatusIndicator,
  shouldRefreshToken,
  getRetryDelay,
} from "./status";

// Message types
export {
  type NormalizedMessage,
  type MessageSender,
  type NormalizedAttachment,
  type NormalizedReaction,
  type PlatformMetadata,
  type DiscordMetadata,
  type SlackMetadata,
  type GmailMetadata,
  type IMessageMetadata,
  type MatrixMetadata,
  type OutlookMetadata,
  type TeamsMetadata,
  type GenericMetadata,
  type MessagePreview,
  toMessagePreview,
  getAttachmentType,
  truncateContent,
} from "./message";

// Adapter interface
export {
  type IntegrationAdapter,
  type SyncOptions,
  type SyncResult,
  type ConversationSyncError,
  type SendOptions,
  type SendAttachment,
  type SendResult,
  type EncryptedCredentials,
  type OAuthCredentials,
  type AdapterFactory,
  type AdapterEvent,
  type AdapterEventHandler,
  BaseAdapter,
} from "./adapter";

// Bridge adapter interface (Matrix-bridged platforms)
export {
  type BridgeAdapter,
  type BridgeLoginMethod,
  type BridgeLoginResult,
  type BridgeStatus,
  type BridgeCapabilities,
  BaseBridgeAdapter,
  WHATSAPP_BRIDGE_CAPABILITIES,
  SIGNAL_BRIDGE_CAPABILITIES,
  DISCORD_BRIDGE_CAPABILITIES,
  SLACK_BRIDGE_CAPABILITIES,
  IMESSAGE_BRIDGE_CAPABILITIES,
  LINKEDIN_BRIDGE_CAPABILITIES,
  GOOGLEMESSAGES_BRIDGE_CAPABILITIES,
  GOOGLEVOICE_BRIDGE_CAPABILITIES,
  TELEGRAM_BRIDGE_CAPABILITIES,
  MESSENGER_BRIDGE_CAPABILITIES,
  INSTAGRAM_BRIDGE_CAPABILITIES,
} from "./bridge-adapter";
