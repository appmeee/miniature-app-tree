/**
 * Normalized message format for cross-platform compatibility.
 * All platform-specific messages are transformed to this structure.
 */

/**
 * Unified message structure across all platforms.
 */
export interface NormalizedMessage {
  /** Internal message ID */
  id: string;
  /** Platform-specific message ID */
  externalId: string;
  /** Conversation this message belongs to */
  conversationId: string;

  // Content
  /** Message text content */
  content: string;
  /** Content format */
  contentType: "text" | "rich_text" | "html";

  // Sender
  /** Sender information */
  sender: MessageSender;

  // Timing
  /** When the message was sent */
  sentAt: Date;
  /** When the message was last edited (if applicable) */
  editedAt?: Date;

  // Threading
  /** Thread ID (for threaded conversations) */
  threadId?: string;
  /** ID of message being replied to */
  replyToId?: string;

  // Attachments
  /** File attachments */
  attachments: NormalizedAttachment[];

  // Reactions
  /** Emoji reactions */
  reactions: NormalizedReaction[];

  // Platform-specific metadata (discriminated union)
  /** Platform-specific data */
  platform: PlatformMetadata;

  // Flags
  /** Whether this message is from the current user */
  isFromMe: boolean;
  /** Whether this message has been read */
  isRead?: boolean;
  /** Whether this message has been deleted */
  isDeleted?: boolean;
}

/**
 * Message sender information.
 */
export interface MessageSender {
  /** Internal user/contact ID */
  id: string;
  /** Platform-specific user ID */
  externalId: string;
  /** Display name */
  name: string;
  /** Avatar URL (if available) */
  avatarUrl?: string;
  /** Email address (if available) */
  email?: string;
}

/**
 * Normalized file attachment.
 */
export interface NormalizedAttachment {
  /** Attachment ID */
  id: string;
  /** Attachment type */
  type: "image" | "video" | "audio" | "file";
  /** Original filename */
  filename: string;
  /** MIME type */
  mimeType: string;
  /** File size in bytes */
  sizeBytes: number;
  /** URL to download/view the attachment */
  url: string;
  /** Thumbnail URL (for images/videos) */
  thumbnailUrl?: string;
  /** Width in pixels (for images/videos) */
  width?: number;
  /** Height in pixels (for images/videos) */
  height?: number;
  /** Duration in milliseconds (for audio/video) */
  durationMs?: number;
}

/**
 * Normalized emoji reaction.
 */
export interface NormalizedReaction {
  /** Emoji character or shortcode */
  emoji: string;
  /** Number of users who reacted */
  count: number;
  /** User IDs who reacted */
  users: string[];
  /** Whether current user reacted */
  includesMe: boolean;
}

/**
 * Discriminated union for platform-specific metadata.
 * Ensures type safety when accessing platform-specific fields.
 */
export type PlatformMetadata =
  | DiscordMetadata
  | SlackMetadata
  | GmailMetadata
  | IMessageMetadata
  | MatrixMetadata
  | OutlookMetadata
  | TeamsMetadata
  | GenericMetadata;

export interface DiscordMetadata {
  type: "DISCORD";
  /** Guild (server) ID */
  guildId?: string;
  /** Channel ID */
  channelId: string;
  /** Webhook ID (if sent via webhook) */
  webhookId?: string;
  /** Message flags (e.g., ephemeral) */
  flags?: number;
}

export interface SlackMetadata {
  type: "SLACK";
  /** Workspace/team ID */
  teamId: string;
  /** Channel ID */
  channelId: string;
  /** Bot ID (if sent by bot) */
  botId?: string;
  /** Thread timestamp */
  threadTs?: string;
}

export interface GmailMetadata {
  type: "GMAIL";
  /** Gmail thread ID */
  threadId: string;
  /** Gmail message ID */
  messageId: string;
  /** Label IDs applied to this message */
  labelIds: string[];
  /** Email subject line */
  subject?: string;
  /** CC recipients */
  cc?: string[];
  /** BCC recipients */
  bcc?: string[];
}

export interface IMessageMetadata {
  type: "IMESSAGE";
  /** Chat GUID */
  chatGuid: string;
  /** Handle ID */
  handleId: string;
  /** Whether sent via SMS fallback */
  isSms?: boolean;
  /** Tapback reactions */
  tapbacks?: Array<{
    type: number;
    sender: string;
  }>;
}

export interface MatrixMetadata {
  type: "MATRIX";
  /** Room ID */
  roomId: string;
  /** Event ID */
  eventId: string;
  /** Event type (m.room.message, etc.) */
  eventType: string;
  /** Transaction ID (for sent messages) */
  transactionId?: string;
}

export interface OutlookMetadata {
  type: "OUTLOOK";
  /** Message ID */
  messageId: string;
  /** Conversation ID */
  conversationId: string;
  /** Internet message ID */
  internetMessageId?: string;
  /** Email subject line */
  subject?: string;
  /** Importance level */
  importance?: "low" | "normal" | "high";
}

export interface TeamsMetadata {
  type: "TEAMS";
  /** Team ID */
  teamId?: string;
  /** Channel ID */
  channelId: string;
  /** Chat ID (for 1:1/group chats) */
  chatId?: string;
  /** Message type */
  messageType?: "message" | "chatMessage";
}

export interface GenericMetadata {
  type: "UNKNOWN";
  /** Raw platform-specific data */
  raw?: Record<string, unknown>;
}

/**
 * Preview version of NormalizedMessage for list views.
 * Contains only essential fields for performance.
 */
export type MessagePreview = Pick<
  NormalizedMessage,
  "id" | "content" | "sender" | "sentAt" | "isFromMe" | "isRead"
> & {
  /** Whether message has attachments */
  hasAttachments: boolean;
  /** Attachment count */
  attachmentCount: number;
};

/**
 * Extract a preview from a full normalized message.
 */
export function toMessagePreview(message: NormalizedMessage): MessagePreview {
  return {
    id: message.id,
    content: message.content,
    sender: message.sender,
    sentAt: message.sentAt,
    isFromMe: message.isFromMe,
    isRead: message.isRead,
    hasAttachments: message.attachments.length > 0,
    attachmentCount: message.attachments.length,
  };
}

/**
 * Get attachment type from MIME type.
 */
export function getAttachmentType(
  mimeType: string,
): NormalizedAttachment["type"] {
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType.startsWith("video/")) return "video";
  if (mimeType.startsWith("audio/")) return "audio";
  return "file";
}

/**
 * Truncate message content for preview.
 */
export function truncateContent(
  content: string,
  maxLength: number = 100,
): string {
  if (content.length <= maxLength) return content;
  return content.slice(0, maxLength - 3) + "...";
}
