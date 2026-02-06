/**
 * Slack message normalizer.
 * Transforms Slack Web API message format to normalized format.
 */

import type { ChannelType } from "@prisma/client";
import type {
  NormalizedMessage,
  NormalizedAttachment,
  NormalizedReaction,
  SlackMetadata,
  MessagePreview,
} from "../types";
import { getAttachmentType } from "../types";
import { BaseNormalizer } from "./base";
import type { SlackMessage } from "../slack/client";

/**
 * Slack-specific message normalizer.
 */
export class SlackNormalizer extends BaseNormalizer<SlackMessage> {
  readonly platform: ChannelType = "SLACK";

  private teamId: string;

  constructor(teamId: string = "unknown") {
    super();
    this.teamId = teamId;
  }

  setTeamId(teamId: string): void {
    this.teamId = teamId;
  }

  normalize(raw: SlackMessage): NormalizedMessage {
    const platformMetadata: SlackMetadata = {
      type: "SLACK",
      teamId: this.teamId,
      channelId: raw.channelId,
      threadTs: raw.threadTimestamp,
    };

    return {
      id: this.generateId(raw.id),
      externalId: raw.id,
      conversationId: raw.channelId,
      content: raw.text,
      contentType: "rich_text", // Slack uses mrkdwn
      sender: {
        id: this.generateId(raw.userId),
        externalId: raw.userId,
        name: raw.userName,
        // Slack avatar URLs require user profile fetch
        avatarUrl: undefined,
      },
      sentAt: raw.date,
      editedAt: undefined, // Slack edit info would be in message_changed events
      threadId: raw.threadTimestamp,
      replyToId:
        raw.threadTimestamp !== raw.timestamp ? raw.threadTimestamp : undefined,
      attachments: this.normalizeAttachments(raw.attachments || []),
      reactions: this.normalizeReactions(raw.reactions || []),
      platform: platformMetadata,
      isFromMe: false, // Set by caller based on current user context
    };
  }

  denormalize(normalized: NormalizedMessage): SlackMessage {
    const platform = normalized.platform as SlackMetadata;

    return {
      id: normalized.externalId,
      channelId: platform.channelId,
      userId: normalized.sender.externalId,
      userName: normalized.sender.name,
      text: normalized.content,
      timestamp: this.extractTimestamp(normalized.externalId),
      threadTimestamp: normalized.threadId,
      date: normalized.sentAt,
      attachments: normalized.attachments.map((att) => ({
        name: att.filename,
        mimetype: att.mimeType,
        url_private: att.url,
      })),
      reactions: normalized.reactions.map((r) => ({
        name: r.emoji.replace(/:/g, ""),
        users: r.users,
        count: r.count,
      })),
    };
  }

  normalizePreview(raw: SlackMessage): MessagePreview {
    return {
      id: this.generateId(raw.id),
      content: this.truncate(raw.text, 100),
      sender: {
        id: this.generateId(raw.userId),
        externalId: raw.userId,
        name: raw.userName,
        avatarUrl: undefined,
      },
      sentAt: raw.date,
      isFromMe: false,
      isRead: undefined,
      hasAttachments: (raw.attachments?.length || 0) > 0,
      attachmentCount: raw.attachments?.length || 0,
    };
  }

  normalizeAttachments(
    rawAttachments: NonNullable<SlackMessage["attachments"]>,
  ): NormalizedAttachment[] {
    return rawAttachments.map((att, index) => ({
      id: `attachment_${index}`,
      type: getAttachmentType(att.mimetype || "application/octet-stream"),
      filename: att.name,
      mimeType: att.mimetype || "application/octet-stream",
      sizeBytes: 0, // Slack doesn't always provide size in basic attachment info
      url: att.url_private,
      thumbnailUrl: this.isImageType(att.mimetype)
        ? att.url_private
        : undefined,
    }));
  }

  normalizeReactions(
    rawReactions: NonNullable<SlackMessage["reactions"]>,
  ): NormalizedReaction[] {
    return rawReactions.map((reaction) => ({
      emoji: `:${reaction.name}:`,
      count: reaction.count,
      users: reaction.users,
      includesMe: false, // Would need current user ID to determine
    }));
  }

  /**
   * Extract Slack timestamp from message ID (format: channelId-ts)
   */
  private extractTimestamp(messageId: string): string {
    const parts = messageId.split("-");
    return parts.length > 1 ? parts.slice(1).join("-") : messageId;
  }

  private isImageType(mimeType?: string): boolean {
    return mimeType?.startsWith("image/") ?? false;
  }
}

/**
 * Factory function - requires teamId for proper metadata.
 */
export function createSlackNormalizer(teamId: string): SlackNormalizer {
  return new SlackNormalizer(teamId);
}

/**
 * Default instance for cases where teamId isn't known yet.
 */
let defaultInstance: SlackNormalizer | null = null;

export function getSlackNormalizer(): SlackNormalizer {
  if (!defaultInstance) {
    defaultInstance = new SlackNormalizer();
  }
  return defaultInstance;
}
