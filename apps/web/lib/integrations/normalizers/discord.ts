/**
 * Discord message normalizer.
 * Transforms Discord.js message format to normalized format.
 */

import type { ChannelType } from "@prisma/client";
import type {
  NormalizedMessage,
  NormalizedAttachment,
  NormalizedReaction,
  DiscordMetadata,
  MessagePreview,
} from "../types";
import { getAttachmentType } from "../types";
import { BaseNormalizer } from "./base";
import type { DiscordMessageData } from "../discord/client";

/**
 * Discord-specific message normalizer.
 */
export class DiscordNormalizer extends BaseNormalizer<DiscordMessageData> {
  readonly platform: ChannelType = "DISCORD";

  normalize(raw: DiscordMessageData): NormalizedMessage {
    const platformMetadata: DiscordMetadata = {
      type: "DISCORD",
      guildId: raw.guildId,
      channelId: raw.channelId,
    };

    return {
      id: this.generateId(raw.id),
      externalId: raw.id,
      conversationId: raw.threadId || raw.channelId,
      content: raw.content,
      contentType: "text", // Discord uses markdown
      sender: {
        id: this.generateId(raw.author.id),
        externalId: raw.author.id,
        name: raw.author.username,
        avatarUrl: raw.author.avatar
          ? `https://cdn.discordapp.com/avatars/${raw.author.id}/${raw.author.avatar}.png`
          : undefined,
      },
      sentAt: this.parseDate(raw.createdAt),
      editedAt: raw.editedAt ? this.parseDate(raw.editedAt) : undefined,
      threadId: raw.threadId,
      replyToId: raw.replyTo,
      attachments: this.normalizeAttachments(raw.attachments),
      reactions: [], // Discord reactions handled separately via gateway
      platform: platformMetadata,
      isFromMe: false, // Set by caller based on current user context
    };
  }

  denormalize(normalized: NormalizedMessage): DiscordMessageData {
    const platform = normalized.platform as DiscordMetadata;

    return {
      id: normalized.externalId,
      channelId: platform.channelId,
      guildId: platform.guildId,
      author: {
        id: normalized.sender.externalId,
        username: normalized.sender.name,
        discriminator: "0", // Legacy field
        avatar: normalized.sender.avatarUrl
          ? this.extractAvatarHash(normalized.sender.avatarUrl)
          : undefined,
      },
      content: normalized.content,
      createdAt: normalized.sentAt,
      editedAt: normalized.editedAt,
      attachments: normalized.attachments.map((att) => ({
        name: att.filename,
        url: att.url,
        contentType: att.mimeType,
        size: att.sizeBytes,
      })),
      mentions: [],
      replyTo: normalized.replyToId,
      threadId: normalized.threadId,
      isInThread: !!normalized.threadId,
    };
  }

  normalizePreview(raw: DiscordMessageData): MessagePreview {
    return {
      id: this.generateId(raw.id),
      content: this.truncate(raw.content, 100),
      sender: {
        id: this.generateId(raw.author.id),
        externalId: raw.author.id,
        name: raw.author.username,
        avatarUrl: raw.author.avatar
          ? `https://cdn.discordapp.com/avatars/${raw.author.id}/${raw.author.avatar}.png`
          : undefined,
      },
      sentAt: this.parseDate(raw.createdAt),
      isFromMe: false,
      isRead: undefined,
      hasAttachments: raw.attachments.length > 0,
      attachmentCount: raw.attachments.length,
    };
  }

  normalizeAttachments(
    rawAttachments: DiscordMessageData["attachments"],
  ): NormalizedAttachment[] {
    return rawAttachments.map((att, index) => ({
      id: `attachment_${index}`,
      type: getAttachmentType(att.contentType || "application/octet-stream"),
      filename: att.name,
      mimeType: att.contentType || "application/octet-stream",
      sizeBytes: att.size,
      url: att.url,
      thumbnailUrl: this.isImageType(att.contentType) ? att.url : undefined,
    }));
  }

  normalizeReactions(rawReactions: unknown[]): NormalizedReaction[] {
    // Discord reactions from gateway events
    // Format: { emoji: { name: string, id?: string }, count: number, me: boolean }
    return (rawReactions as DiscordReaction[]).map((reaction) => ({
      emoji: reaction.emoji.id
        ? `<:${reaction.emoji.name}:${reaction.emoji.id}>`
        : reaction.emoji.name,
      count: reaction.count,
      users: [], // Would need to fetch user list
      includesMe: reaction.me,
    }));
  }

  private extractAvatarHash(url: string): string | undefined {
    const match = url.match(/\/avatars\/\d+\/([a-f0-9]+)\./);
    return match?.[1];
  }

  private isImageType(contentType?: string): boolean {
    return contentType?.startsWith("image/") ?? false;
  }
}

/**
 * Discord reaction format from gateway.
 */
interface DiscordReaction {
  emoji: {
    name: string;
    id?: string;
  };
  count: number;
  me: boolean;
}

/**
 * Singleton instance for reuse.
 */
let instance: DiscordNormalizer | null = null;

export function getDiscordNormalizer(): DiscordNormalizer {
  if (!instance) {
    instance = new DiscordNormalizer();
  }
  return instance;
}
