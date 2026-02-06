/**
 * Message Normalizers
 *
 * Main entry point for the message normalization system.
 * Provides a unified interface for converting messages from any platform
 * to a common NormalizedMessage format and back.
 */

// =============================================================================
// NORMALIZED MESSAGE TYPES
// =============================================================================

/**
 * A participant (sender or recipient) in a message
 */
export interface MessageParticipant {
  /** Unique identifier for the participant */
  id: string;
  /** Email address, if available */
  email?: string;
  /** Display name, if available */
  name?: string;
  /** Platform-specific handle (username, phone number, etc.) */
  handle?: string;
}

/**
 * An attachment on a message
 */
export interface MessageAttachment {
  /** Unique identifier for the attachment */
  id: string;
  /** Filename or display name */
  name: string;
  /** MIME type of the attachment */
  mimeType: string;
  /** Size in bytes */
  size: number;
  /** URL to access the attachment, if available */
  url?: string;
}

/**
 * The content of a message
 */
export interface MessageContent {
  /** Plain text content */
  text: string;
  /** HTML-formatted content, if available */
  html?: string;
  /** Subject line (for email) */
  subject?: string;
}

/**
 * A normalized message structure that works across all platforms.
 * This is the common format used by the world model.
 */
export interface NormalizedMessage {
  /** Unique identifier for this message */
  id: string;
  /** Thread/conversation identifier */
  threadId: string;
  /** The communication channel */
  channel: "email" | "slack" | "discord" | "imessage" | "matrix";
  /** The message sender */
  from: MessageParticipant;
  /** The message recipients */
  to: MessageParticipant[];
  /** The message content */
  content: MessageContent;
  /** File attachments */
  attachments: MessageAttachment[];
  /** Unix timestamp in milliseconds */
  timestamp: number;
  /** Whether the message has been read */
  isRead: boolean;
  /** Platform-specific metadata preserved for denormalization */
  metadata: Record<string, unknown>;
}

// =============================================================================
// NORMALIZER INTERFACE
// =============================================================================

/**
 * Interface for platform-specific message normalizers.
 * Each normalizer handles conversion to and from the unified format.
 */
export interface MessageNormalizer {
  /**
   * Convert a raw platform message to the normalized format.
   * @param rawMessage The platform-specific message object
   * @returns The normalized message
   * @throws Error if the message is invalid or missing required fields
   */
  normalize(rawMessage: unknown): NormalizedMessage;

  /**
   * Convert a normalized message back to the platform format.
   * Optional - not all normalizers support denormalization.
   * @param normalized The normalized message
   * @returns The platform-specific message object
   */
  denormalize?(normalized: NormalizedMessage): unknown;
}

// =============================================================================
// NORMALIZER EXPORTS
// =============================================================================

export { SlackNormalizer } from "./slack-normalizer";
export { EmailNormalizer } from "./email-normalizer";
export { DiscordNormalizer } from "./discord-normalizer";
export { IMessageNormalizer } from "./imessage-normalizer";
export { MatrixNormalizer } from "./matrix-normalizer";

// =============================================================================
// NORMALIZER REGISTRY
// =============================================================================

// Import normalizers
import { SlackNormalizer } from "./slack-normalizer";
import { EmailNormalizer } from "./email-normalizer";
import { DiscordNormalizer } from "./discord-normalizer";
import { IMessageNormalizer } from "./imessage-normalizer";
import { MatrixNormalizer } from "./matrix-normalizer";

/**
 * Registry mapping channel names to their normalizers.
 * Normalizers are instantiated once and reused.
 */
const normalizers: Record<string, MessageNormalizer> = {
  slack: new SlackNormalizer(),
  email: new EmailNormalizer(),
  discord: new DiscordNormalizer(),
  imessage: new IMessageNormalizer(),
  matrix: new MatrixNormalizer(),
};

/**
 * Get a normalizer instance for a specific channel.
 * @param channel The channel name
 * @returns The normalizer instance or undefined if not found
 */
export function getNormalizer(channel: string): MessageNormalizer | undefined {
  return normalizers[channel.toLowerCase()];
}

/**
 * Check if a normalizer exists for a channel.
 * @param channel The channel name
 * @returns True if a normalizer exists
 */
export function hasNormalizer(channel: string): boolean {
  return channel.toLowerCase() in normalizers;
}

/**
 * Get all supported channel names.
 * @returns Array of channel names
 */
export function getSupportedChannels(): string[] {
  return Object.keys(normalizers);
}

// =============================================================================
// UNIFIED NORMALIZATION FUNCTIONS
// =============================================================================

/**
 * Normalize a message from any supported platform to the unified format.
 *
 * @param channel The source channel (slack, email, discord, imessage, matrix)
 * @param rawMessage The platform-specific message object
 * @returns The normalized message
 * @throws Error if no normalizer exists for the channel or the message is invalid
 *
 * @example
 * ```typescript
 * const slackMessage = { ts: '1234567890.123456', channel: 'C123', user: 'U456', text: 'Hello' };
 * const normalized = normalizeMessage('slack', slackMessage);
 * console.log(normalized.content.text); // 'Hello'
 * ```
 */
export function normalizeMessage(
  channel: string,
  rawMessage: unknown,
): NormalizedMessage {
  const normalizer = normalizers[channel.toLowerCase()];
  if (!normalizer) {
    const supported = Object.keys(normalizers).join(", ");
    throw new Error(
      `No normalizer for channel: ${channel}. Supported channels: ${supported}`,
    );
  }
  return normalizer.normalize(rawMessage);
}

/**
 * Convert a normalized message back to its platform-specific format.
 *
 * @param channel The target channel
 * @param normalized The normalized message
 * @returns The platform-specific message object
 * @throws Error if no normalizer exists or denormalization is not supported
 *
 * @example
 * ```typescript
 * const normalized = { ... };
 * const slackMessage = denormalizeMessage('slack', normalized);
 * await slackClient.postMessage(slackMessage);
 * ```
 */
export function denormalizeMessage(
  channel: string,
  normalized: NormalizedMessage,
): unknown {
  const normalizer = normalizers[channel.toLowerCase()];
  if (!normalizer) {
    const supported = Object.keys(normalizers).join(", ");
    throw new Error(
      `No normalizer for channel: ${channel}. Supported channels: ${supported}`,
    );
  }
  if (!normalizer.denormalize) {
    throw new Error(`Denormalization not supported for channel: ${channel}`);
  }
  return normalizer.denormalize(normalized);
}

/**
 * Batch normalize multiple messages from the same channel.
 *
 * @param channel The source channel
 * @param rawMessages Array of platform-specific messages
 * @returns Array of normalized messages (invalid messages are filtered out)
 *
 * @example
 * ```typescript
 * const slackMessages = await slackClient.getMessages();
 * const normalized = normalizeMessages('slack', slackMessages);
 * ```
 */
export function normalizeMessages(
  channel: string,
  rawMessages: unknown[],
): {
  normalized: NormalizedMessage[];
  errors: Array<{ index: number; error: Error }>;
} {
  const normalizer = normalizers[channel.toLowerCase()];
  if (!normalizer) {
    const supported = Object.keys(normalizers).join(", ");
    throw new Error(
      `No normalizer for channel: ${channel}. Supported channels: ${supported}`,
    );
  }

  const normalized: NormalizedMessage[] = [];
  const errors: Array<{ index: number; error: Error }> = [];

  for (let i = 0; i < rawMessages.length; i++) {
    try {
      normalized.push(normalizer.normalize(rawMessages[i]));
    } catch (err) {
      errors.push({
        index: i,
        error: err instanceof Error ? err : new Error(String(err)),
      });
    }
  }

  return { normalized, errors };
}

/**
 * Validate that a raw message can be normalized without throwing.
 *
 * @param channel The source channel
 * @param rawMessage The platform-specific message
 * @returns True if the message can be normalized
 */
export function canNormalize(channel: string, rawMessage: unknown): boolean {
  const normalizer = normalizers[channel.toLowerCase()];
  if (!normalizer) return false;

  try {
    normalizer.normalize(rawMessage);
    return true;
  } catch {
    return false;
  }
}
