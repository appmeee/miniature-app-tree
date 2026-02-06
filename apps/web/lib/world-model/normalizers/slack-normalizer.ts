/**
 * Slack Message Normalizer
 *
 * Transforms Slack-specific message formats into the unified NormalizedMessage structure.
 * Handles Slack's unique features like mentions, channels, emojis, and file attachments.
 */

import type { MessageNormalizer, NormalizedMessage } from "./index";

// =============================================================================
// SLACK-SPECIFIC TYPES
// =============================================================================

interface SlackUser {
  id: string;
  name?: string;
  real_name?: string;
  profile?: {
    email?: string;
    display_name?: string;
  };
}

interface SlackFile {
  id: string;
  name: string;
  mimetype: string;
  size: number;
  url_private?: string;
  url_private_download?: string;
  permalink?: string;
}

interface SlackReaction {
  name: string;
  count: number;
  users: string[];
}

interface SlackBlock {
  type: string;
  block_id?: string;
  text?: {
    type: string;
    text: string;
  };
  elements?: unknown[];
}

interface SlackMessage {
  ts: string;
  channel: string;
  user?: string;
  bot_id?: string;
  text: string;
  thread_ts?: string;
  reply_count?: number;
  reply_users?: string[];
  reply_users_count?: number;
  files?: SlackFile[];
  reactions?: SlackReaction[];
  blocks?: SlackBlock[];
  attachments?: SlackAttachment[];
  edited?: {
    user: string;
    ts: string;
  };
  subtype?: string;
  // Rich text formatting
  mrkdwn?: boolean;
  // User mentions in text: <@U123456>
  // Channel mentions: <#C123456|channel-name>
  // Links: <https://url.com|display text>
  // Emoji: :emoji_name:
}

interface SlackAttachment {
  id?: number;
  fallback?: string;
  color?: string;
  pretext?: string;
  author_name?: string;
  author_link?: string;
  author_icon?: string;
  title?: string;
  title_link?: string;
  text?: string;
  fields?: Array<{
    title: string;
    value: string;
    short: boolean;
  }>;
  image_url?: string;
  thumb_url?: string;
  footer?: string;
  footer_icon?: string;
  ts?: number;
}

// Extended message with user context for denormalization
interface SlackMessageWithContext extends SlackMessage {
  userInfo?: SlackUser;
  recipientUsers?: SlackUser[];
}

// =============================================================================
// SLACK NORMALIZER
// =============================================================================

export class SlackNormalizer implements MessageNormalizer {
  /**
   * Convert Slack timestamp (seconds.microseconds) to Unix milliseconds
   */
  private parseSlackTimestamp(ts: string): number {
    const seconds = parseFloat(ts);
    return Math.floor(seconds * 1000);
  }

  /**
   * Convert Unix milliseconds to Slack timestamp format
   */
  private toSlackTimestamp(ms: number): string {
    return (ms / 1000).toFixed(6);
  }

  /**
   * Parse Slack's mrkdwn formatted text to extract mentions and clean text
   * Slack format: <@U123456> for users, <#C123456|name> for channels
   */
  private parseSlackText(text: string): {
    cleanText: string;
    mentions: Array<{ type: "user" | "channel"; id: string; name?: string }>;
  } {
    const mentions: Array<{
      type: "user" | "channel";
      id: string;
      name?: string;
    }> = [];
    let cleanText = text;

    // Parse user mentions: <@U123456> or <@U123456|display_name>
    const userMentionRegex = /<@([A-Z0-9]+)(?:\|([^>]+))?>/g;
    let match;
    while ((match = userMentionRegex.exec(text)) !== null) {
      mentions.push({
        type: "user",
        id: match[1],
        name: match[2],
      });
    }
    cleanText = cleanText.replace(userMentionRegex, (_, userId, name) => {
      return name ? `@${name}` : `@user:${userId}`;
    });

    // Parse channel mentions: <#C123456|channel-name>
    const channelMentionRegex = /<#([A-Z0-9]+)(?:\|([^>]+))?>/g;
    while ((match = channelMentionRegex.exec(text)) !== null) {
      mentions.push({
        type: "channel",
        id: match[1],
        name: match[2],
      });
    }
    cleanText = cleanText.replace(channelMentionRegex, (_, channelId, name) => {
      return name ? `#${name}` : `#channel:${channelId}`;
    });

    // Parse links: <https://url.com|display text> or <https://url.com>
    const linkRegex = /<(https?:\/\/[^|>]+)(?:\|([^>]+))?>/g;
    cleanText = cleanText.replace(linkRegex, (_, url, displayText) => {
      return displayText || url;
    });

    // Convert Slack emoji shortcodes (leave as-is for now, could map to unicode)
    // :emoji_name: format is already readable

    return { cleanText, mentions };
  }

  /**
   * Convert clean text back to Slack mrkdwn format
   */
  private toSlackMrkdwn(text: string): string {
    // Convert @mentions back to Slack format
    // This is a basic implementation - would need user ID lookup in practice
    return text
      .replace(/@user:([A-Z0-9]+)/g, "<@$1>")
      .replace(/#channel:([A-Z0-9]+)/g, "<#$1>");
  }

  /**
   * Normalize a Slack message to the unified format
   */
  normalize(rawMessage: unknown): NormalizedMessage {
    const msg = rawMessage as SlackMessageWithContext;

    // Validate required fields
    if (!msg.ts || !msg.channel) {
      throw new Error(
        "Invalid Slack message: missing required fields (ts, channel)",
      );
    }

    // Parse and clean the message text
    const { cleanText } = this.parseSlackText(msg.text || "");

    // Determine thread ID - use thread_ts if it exists, otherwise message ts
    const threadId = msg.thread_ts || msg.ts;

    // Build sender information
    const from = {
      id: msg.user || msg.bot_id || "unknown",
      name: msg.userInfo?.real_name || msg.userInfo?.name,
      email: msg.userInfo?.profile?.email,
      handle: msg.userInfo?.profile?.display_name || msg.userInfo?.name,
    };

    // Build recipient list (Slack doesn't have explicit recipients, use channel)
    // In a real implementation, you might want to extract mentioned users
    const to: NormalizedMessage["to"] = [];
    if (msg.recipientUsers) {
      for (const user of msg.recipientUsers) {
        to.push({
          id: user.id,
          name: user.real_name || user.name,
          email: user.profile?.email,
          handle: user.profile?.display_name || user.name,
        });
      }
    }

    // Normalize attachments (files)
    const attachments: NormalizedMessage["attachments"] = [];
    if (msg.files) {
      for (const file of msg.files) {
        attachments.push({
          id: file.id,
          name: file.name,
          mimeType: file.mimetype,
          size: file.size,
          url: file.url_private_download || file.url_private || file.permalink,
        });
      }
    }

    // Build metadata with Slack-specific fields
    const metadata: Record<string, unknown> = {
      slackChannel: msg.channel,
      slackTs: msg.ts,
      subtype: msg.subtype,
      reactions: msg.reactions,
      blocks: msg.blocks,
      legacyAttachments: msg.attachments,
      edited: msg.edited,
      replyCount: msg.reply_count,
      replyUsers: msg.reply_users,
      mrkdwn: msg.mrkdwn,
    };

    // Remove undefined values from metadata
    for (const key of Object.keys(metadata)) {
      if (metadata[key] === undefined) {
        delete metadata[key];
      }
    }

    return {
      id: `slack_${msg.channel}_${msg.ts}`,
      threadId: `slack_thread_${threadId}`,
      channel: "slack",
      from,
      to,
      content: {
        text: cleanText,
      },
      attachments,
      timestamp: this.parseSlackTimestamp(msg.ts),
      isRead: true, // Slack doesn't have read receipts in the standard API
      metadata,
    };
  }

  /**
   * Convert a normalized message back to Slack format for sending
   */
  denormalize(normalized: NormalizedMessage): SlackMessage {
    // Extract Slack-specific info from metadata if available
    const metadata = normalized.metadata as Record<string, unknown>;
    const slackChannel = (metadata?.slackChannel as string) || "";
    const originalTs = (metadata?.slackTs as string) || "";

    // Convert text back to Slack mrkdwn format
    const mrkdwnText = this.toSlackMrkdwn(normalized.content.text);

    // Build the Slack message
    const slackMessage: SlackMessage = {
      ts: originalTs || this.toSlackTimestamp(normalized.timestamp),
      channel: slackChannel || normalized.threadId.replace("slack_thread_", ""),
      text: mrkdwnText,
    };

    // Add thread_ts if this is a threaded message
    if (
      normalized.threadId &&
      normalized.threadId !== `slack_thread_${slackMessage.ts}`
    ) {
      slackMessage.thread_ts = normalized.threadId.replace("slack_thread_", "");
    }

    // Reconstruct files array if there were attachments
    if (normalized.attachments.length > 0) {
      slackMessage.files = normalized.attachments.map((att) => ({
        id: att.id,
        name: att.name,
        mimetype: att.mimeType,
        size: att.size,
        url_private: att.url,
      }));
    }

    // Restore other Slack-specific fields from metadata
    if (metadata?.blocks) {
      slackMessage.blocks = metadata.blocks as SlackBlock[];
    }
    if (metadata?.reactions) {
      slackMessage.reactions = metadata.reactions as SlackReaction[];
    }
    if (metadata?.subtype) {
      slackMessage.subtype = metadata.subtype as string;
    }

    return slackMessage;
  }
}
