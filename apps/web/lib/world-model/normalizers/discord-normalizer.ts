/**
 * Discord Message Normalizer
 *
 * Transforms Discord-specific message formats into the unified NormalizedMessage structure.
 * Handles Discord's unique features like embeds, reactions, mentions, attachments, and message types.
 */

import type { MessageNormalizer, NormalizedMessage } from './index';

// =============================================================================
// DISCORD-SPECIFIC TYPES
// =============================================================================

interface DiscordUser {
  id: string;
  username: string;
  discriminator?: string;
  global_name?: string;
  avatar?: string;
  bot?: boolean;
  system?: boolean;
  email?: string;
}

interface DiscordMember {
  user?: DiscordUser;
  nick?: string;
  avatar?: string;
  roles: string[];
  joined_at: string;
  premium_since?: string;
}

interface DiscordAttachment {
  id: string;
  filename: string;
  description?: string;
  content_type?: string;
  size: number;
  url: string;
  proxy_url: string;
  height?: number;
  width?: number;
  ephemeral?: boolean;
}

interface DiscordEmbed {
  title?: string;
  type?: 'rich' | 'image' | 'video' | 'gifv' | 'article' | 'link';
  description?: string;
  url?: string;
  timestamp?: string;
  color?: number;
  footer?: {
    text: string;
    icon_url?: string;
    proxy_icon_url?: string;
  };
  image?: {
    url: string;
    proxy_url?: string;
    height?: number;
    width?: number;
  };
  thumbnail?: {
    url: string;
    proxy_url?: string;
    height?: number;
    width?: number;
  };
  video?: {
    url?: string;
    proxy_url?: string;
    height?: number;
    width?: number;
  };
  provider?: {
    name?: string;
    url?: string;
  };
  author?: {
    name: string;
    url?: string;
    icon_url?: string;
    proxy_icon_url?: string;
  };
  fields?: Array<{
    name: string;
    value: string;
    inline?: boolean;
  }>;
}

interface DiscordReaction {
  count: number;
  me: boolean;
  emoji: {
    id: string | null;
    name: string | null;
    animated?: boolean;
  };
}

interface DiscordMessageReference {
  message_id?: string;
  channel_id?: string;
  guild_id?: string;
  fail_if_not_exists?: boolean;
}

interface DiscordMention {
  id: string;
  username: string;
  discriminator?: string;
  global_name?: string;
  avatar?: string;
}

interface DiscordChannel {
  id: string;
  type: number;
  name?: string;
}

interface DiscordMessage {
  id: string;
  channel_id: string;
  guild_id?: string;
  author: DiscordUser;
  member?: DiscordMember;
  content: string;
  timestamp: string; // ISO 8601
  edited_timestamp?: string | null;
  tts: boolean;
  mention_everyone: boolean;
  mentions: DiscordMention[];
  mention_roles: string[];
  mention_channels?: DiscordChannel[];
  attachments: DiscordAttachment[];
  embeds: DiscordEmbed[];
  reactions?: DiscordReaction[];
  nonce?: string | number;
  pinned: boolean;
  webhook_id?: string;
  type: DiscordMessageType;
  activity?: {
    type: number;
    party_id?: string;
  };
  application?: {
    id: string;
    name: string;
    icon?: string;
    description?: string;
  };
  application_id?: string;
  message_reference?: DiscordMessageReference;
  flags?: number;
  referenced_message?: DiscordMessage | null;
  thread?: {
    id: string;
    name: string;
    type: number;
  };
  components?: unknown[];
  sticker_items?: Array<{
    id: string;
    name: string;
    format_type: number;
  }>;
}

// Discord message types
enum DiscordMessageType {
  DEFAULT = 0,
  RECIPIENT_ADD = 1,
  RECIPIENT_REMOVE = 2,
  CALL = 3,
  CHANNEL_NAME_CHANGE = 4,
  CHANNEL_ICON_CHANGE = 5,
  CHANNEL_PINNED_MESSAGE = 6,
  USER_JOIN = 7,
  GUILD_BOOST = 8,
  GUILD_BOOST_TIER_1 = 9,
  GUILD_BOOST_TIER_2 = 10,
  GUILD_BOOST_TIER_3 = 11,
  CHANNEL_FOLLOW_ADD = 12,
  GUILD_DISCOVERY_DISQUALIFIED = 14,
  GUILD_DISCOVERY_REQUALIFIED = 15,
  GUILD_DISCOVERY_GRACE_PERIOD_INITIAL_WARNING = 16,
  GUILD_DISCOVERY_GRACE_PERIOD_FINAL_WARNING = 17,
  THREAD_CREATED = 18,
  REPLY = 19,
  CHAT_INPUT_COMMAND = 20,
  THREAD_STARTER_MESSAGE = 21,
  GUILD_INVITE_REMINDER = 22,
  CONTEXT_MENU_COMMAND = 23,
  AUTO_MODERATION_ACTION = 24,
}

// =============================================================================
// DISCORD NORMALIZER
// =============================================================================

export class DiscordNormalizer implements MessageNormalizer {
  /**
   * Parse Discord ISO timestamp to Unix milliseconds
   */
  private parseDiscordTimestamp(isoString: string): number {
    return new Date(isoString).getTime();
  }

  /**
   * Parse Discord's markdown and mention format
   * Discord format: <@123456789> for users, <@!123456789> for nickname mentions
   *                 <#123456789> for channels, <@&123456789> for roles
   *                 <:emoji:123456789> for custom emojis
   */
  private parseDiscordContent(
    content: string,
    mentions: DiscordMention[]
  ): {
    cleanText: string;
    parsedMentions: Array<{ type: 'user' | 'channel' | 'role' | 'emoji'; id: string; name?: string }>;
  } {
    const parsedMentions: Array<{ type: 'user' | 'channel' | 'role' | 'emoji'; id: string; name?: string }> = [];
    let cleanText = content;

    // Create a map of user IDs to usernames for replacement
    const userMap = new Map<string, string>();
    for (const mention of mentions) {
      userMap.set(mention.id, mention.global_name || mention.username);
    }

    // Parse user mentions: <@123456789> or <@!123456789>
    const userMentionRegex = /<@!?(\d+)>/g;
    let match;
    while ((match = userMentionRegex.exec(content)) !== null) {
      const userId = match[1];
      const userName = userMap.get(userId);
      parsedMentions.push({
        type: 'user',
        id: userId,
        name: userName,
      });
    }
    cleanText = cleanText.replace(userMentionRegex, (_, userId) => {
      const name = userMap.get(userId);
      return name ? `@${name}` : `@user:${userId}`;
    });

    // Parse channel mentions: <#123456789>
    const channelMentionRegex = /<#(\d+)>/g;
    while ((match = channelMentionRegex.exec(content)) !== null) {
      parsedMentions.push({
        type: 'channel',
        id: match[1],
      });
    }
    cleanText = cleanText.replace(channelMentionRegex, '#channel:$1');

    // Parse role mentions: <@&123456789>
    const roleMentionRegex = /<@&(\d+)>/g;
    while ((match = roleMentionRegex.exec(content)) !== null) {
      parsedMentions.push({
        type: 'role',
        id: match[1],
      });
    }
    cleanText = cleanText.replace(roleMentionRegex, '@role:$1');

    // Parse custom emojis: <:name:123456789> or <a:name:123456789> (animated)
    const emojiRegex = /<a?:(\w+):(\d+)>/g;
    while ((match = emojiRegex.exec(content)) !== null) {
      parsedMentions.push({
        type: 'emoji',
        id: match[2],
        name: match[1],
      });
    }
    cleanText = cleanText.replace(emojiRegex, ':$1:');

    return { cleanText, parsedMentions };
  }

  /**
   * Convert clean text back to Discord markdown format
   */
  private toDiscordContent(text: string): string {
    // Convert @mentions back to Discord format
    return text
      .replace(/@user:(\d+)/g, '<@$1>')
      .replace(/#channel:(\d+)/g, '<#$1>')
      .replace(/@role:(\d+)/g, '<@&$1>');
  }

  /**
   * Extract text from embeds for inclusion in content
   */
  private extractEmbedText(embeds: DiscordEmbed[]): string {
    const parts: string[] = [];

    for (const embed of embeds) {
      if (embed.title) {
        parts.push(`[${embed.title}]`);
      }
      if (embed.description) {
        parts.push(embed.description);
      }
      if (embed.fields) {
        for (const field of embed.fields) {
          parts.push(`${field.name}: ${field.value}`);
        }
      }
    }

    return parts.join('\n');
  }

  /**
   * Determine thread ID based on message structure
   */
  private getThreadId(msg: DiscordMessage): string {
    // If message is in a thread, use thread ID
    if (msg.thread) {
      return `discord_thread_${msg.thread.id}`;
    }

    // If this is a reply, use the referenced message's ID as thread root
    if (msg.message_reference?.message_id) {
      return `discord_thread_${msg.message_reference.message_id}`;
    }

    // For DMs or non-threaded channel messages, use channel ID
    return `discord_channel_${msg.channel_id}`;
  }

  /**
   * Normalize a Discord message to the unified format
   */
  normalize(rawMessage: unknown): NormalizedMessage {
    const msg = rawMessage as DiscordMessage;

    // Validate required fields
    if (!msg.id || !msg.channel_id || !msg.author) {
      throw new Error('Invalid Discord message: missing required fields (id, channel_id, author)');
    }

    // Parse and clean the message content
    const { cleanText } = this.parseDiscordContent(msg.content, msg.mentions);

    // Include embed content in the text if present
    let fullText = cleanText;
    if (msg.embeds && msg.embeds.length > 0) {
      const embedText = this.extractEmbedText(msg.embeds);
      if (embedText) {
        fullText = fullText ? `${fullText}\n\n${embedText}` : embedText;
      }
    }

    // Build sender information
    const from = {
      id: msg.author.id,
      name: msg.member?.nick || msg.author.global_name || msg.author.username,
      handle: msg.author.username + (msg.author.discriminator ? `#${msg.author.discriminator}` : ''),
      email: msg.author.email,
    };

    // Build recipient list from mentions
    const to: NormalizedMessage['to'] = msg.mentions.map((mention) => ({
      id: mention.id,
      name: mention.global_name || mention.username,
      handle: mention.username + (mention.discriminator ? `#${mention.discriminator}` : ''),
    }));

    // Normalize attachments
    const attachments: NormalizedMessage['attachments'] = msg.attachments.map((att) => ({
      id: att.id,
      name: att.filename,
      mimeType: att.content_type || 'application/octet-stream',
      size: att.size,
      url: att.url,
    }));

    // Build metadata with Discord-specific fields
    const metadata: Record<string, unknown> = {
      guildId: msg.guild_id,
      channelId: msg.channel_id,
      messageType: msg.type,
      embeds: msg.embeds.length > 0 ? msg.embeds : undefined,
      reactions: msg.reactions,
      pinned: msg.pinned,
      tts: msg.tts,
      mentionEveryone: msg.mention_everyone,
      mentionRoles: msg.mention_roles.length > 0 ? msg.mention_roles : undefined,
      mentionChannels: msg.mention_channels,
      editedTimestamp: msg.edited_timestamp,
      messageReference: msg.message_reference,
      referencedMessage: msg.referenced_message
        ? {
            id: msg.referenced_message.id,
            content: msg.referenced_message.content,
            author: msg.referenced_message.author.username,
          }
        : undefined,
      thread: msg.thread,
      webhookId: msg.webhook_id,
      flags: msg.flags,
      components: msg.components?.length ? msg.components : undefined,
      stickerItems: msg.sticker_items,
    };

    // Remove undefined values from metadata
    for (const key of Object.keys(metadata)) {
      if (metadata[key] === undefined) {
        delete metadata[key];
      }
    }

    return {
      id: `discord_${msg.id}`,
      threadId: this.getThreadId(msg),
      channel: 'discord',
      from,
      to,
      content: {
        text: fullText,
      },
      attachments,
      timestamp: this.parseDiscordTimestamp(msg.timestamp),
      isRead: true, // Discord doesn't have traditional read receipts
      metadata,
    };
  }

  /**
   * Convert a normalized message back to Discord format for sending
   */
  denormalize(normalized: NormalizedMessage): Record<string, unknown> {
    const metadata = normalized.metadata as Record<string, unknown>;

    // Convert text back to Discord format
    const content = this.toDiscordContent(normalized.content.text);

    // Build the Discord message structure for sending
    const discordMessage: Record<string, unknown> = {
      content,
      tts: (metadata?.tts as boolean) || false,
    };

    // Add channel ID - prefer metadata, then extract from threadId
    if (metadata?.channelId) {
      discordMessage.channel_id = metadata.channelId;
    } else {
      // Try to extract channel ID from threadId
      const channelMatch = normalized.threadId.match(/discord_channel_(\d+)/);
      if (channelMatch) {
        discordMessage.channel_id = channelMatch[1];
      } else {
        // For thread messages (discord_thread_*), extract thread ID as the target
        const threadMatch = normalized.threadId.match(/discord_thread_(\d+)/);
        if (threadMatch) {
          // Thread ID is the target channel for thread replies
          discordMessage.channel_id = threadMatch[1];
        }
      }
    }

    // Add message reference for replies
    if (metadata?.messageReference) {
      discordMessage.message_reference = metadata.messageReference;
    }

    // Restore embeds if present
    if (metadata?.embeds) {
      discordMessage.embeds = metadata.embeds;
    }

    // Add components if present
    if (metadata?.components) {
      discordMessage.components = metadata.components;
    }

    // Note: Attachments would need to be handled separately via multipart form data

    return discordMessage;
  }
}
