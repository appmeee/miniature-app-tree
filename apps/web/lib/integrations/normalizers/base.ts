/**
 * Base interface for message normalizers.
 * Each platform implements this to transform raw messages
 * to the unified NormalizedMessage format.
 */

import type { ChannelType } from "@prisma/client";
import type {
  NormalizedMessage,
  MessagePreview,
  NormalizedAttachment,
  NormalizedReaction,
} from "../types";

/**
 * Interface for platform-specific message normalizers.
 * @template TRaw - The raw message type from the platform API
 */
export interface MessageNormalizer<TRaw = unknown> {
  /** The platform this normalizer handles */
  readonly platform: ChannelType;

  /**
   * Transform a raw platform message to normalized format.
   * @param raw - Raw message from platform API
   */
  normalize(raw: TRaw): NormalizedMessage;

  /**
   * Transform a normalized message back to platform format.
   * Used when sending messages that need platform-specific structure.
   * @param normalized - Normalized message
   */
  denormalize(normalized: NormalizedMessage): TRaw;

  /**
   * Create a lightweight preview for list views.
   * More efficient than full normalization for inbox display.
   * @param raw - Raw message from platform API
   */
  normalizePreview(raw: TRaw): MessagePreview;

  /**
   * Normalize attachments from raw format.
   * @param rawAttachments - Raw attachment array from platform
   */
  normalizeAttachments?(rawAttachments: unknown[]): NormalizedAttachment[];

  /**
   * Normalize reactions from raw format.
   * @param rawReactions - Raw reaction array from platform
   */
  normalizeReactions?(rawReactions: unknown[]): NormalizedReaction[];
}

/**
 * Base class with common normalizer functionality.
 */
export abstract class BaseNormalizer<
  TRaw = unknown,
> implements MessageNormalizer<TRaw> {
  abstract readonly platform: ChannelType;
  abstract normalize(raw: TRaw): NormalizedMessage;
  abstract denormalize(normalized: NormalizedMessage): TRaw;

  normalizePreview(raw: TRaw): MessagePreview {
    const full = this.normalize(raw);
    return {
      id: full.id,
      content: full.content,
      sender: full.sender,
      sentAt: full.sentAt,
      isFromMe: full.isFromMe,
      isRead: full.isRead,
      hasAttachments: full.attachments.length > 0,
      attachmentCount: full.attachments.length,
    };
  }

  /**
   * Generate a unique internal ID from platform-specific data.
   */
  protected generateId(externalId: string): string {
    return `${this.platform.toLowerCase()}_${externalId}`;
  }

  /**
   * Parse a date from various formats.
   */
  protected parseDate(value: string | number | Date | undefined): Date {
    if (!value) return new Date();
    if (value instanceof Date) return value;
    if (typeof value === "number") {
      // Handle Unix timestamps (seconds or milliseconds)
      return new Date(value < 1e12 ? value * 1000 : value);
    }
    return new Date(value);
  }

  /**
   * Truncate text to a maximum length.
   */
  protected truncate(text: string, maxLength: number): string {
    if (text.length <= maxLength) return text;
    return text.slice(0, maxLength - 3) + "...";
  }
}
