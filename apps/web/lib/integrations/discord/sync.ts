import { DiscordClient, DiscordMessageData, DiscordChannelData } from './client';
import { prisma } from '@/lib/db/prisma';
import { MessageDirection, ChannelType, Prisma } from '@prisma/client';

interface SyncResult {
  synced: number;
  errors: number;
  channels: number;
  skippedGuilds: number;
  skippedOldMessages: number;
}

interface ChannelFilter {
  include?: string[];
  exclude?: string[];
}

// ═══════════════════════════════════════════════════════════════════════════
// SYNC OPTIMIZATIONS
// Discord servers can have 1000+ messages per hour in busy channels.
// These limits prevent overwhelming the database and API.
// ═══════════════════════════════════════════════════════════════════════════

const DEFAULT_SYNC_DAYS = 30; // Only sync messages from last 30 days by default
const MAX_MESSAGES_PER_CHANNEL = 50; // Limit messages per channel per sync
// Note: SKIP_BUSY_CHANNEL_THRESHOLD could be used for future busy channel detection

interface BridgeResult {
  bridged: number;
  skipped: number;
  errors: number;
}

export class DiscordSyncService {
  private client: DiscordClient;
  private userId: string;

  constructor(userId: string) {
    this.userId = userId;
    this.client = new DiscordClient(userId);
  }

  /**
   * Auto-bridge guilds that aren't bridged yet, up to the user's plan limit.
   * @param guildLimit Maximum number of guilds allowed (-1 for unlimited)
   */
  async autoBridgeGuilds(guildLimit: number): Promise<BridgeResult> {
    const result: BridgeResult = { bridged: 0, skipped: 0, errors: 0 };

    try {
      await this.client.initialize();

      // Get all guilds the bot has access to
      const botGuilds = await this.client.getGuilds();
      console.log(`[Discord Sync] Bot has access to ${botGuilds.length} guilds`);

      // Get existing guild preferences (which guilds are already tracked)
      const existingGuildPrefs = await prisma.discordGuild.findMany({
        where: { userId: this.userId },
      });
      const existingGuildIds = new Set(existingGuildPrefs.map(g => g.guildId));

      // Count currently enabled guilds
      const enabledGuildCount = existingGuildPrefs.filter(g => g.syncEnabled).length;

      // Calculate how many more guilds we can bridge
      const canBridgeMore = guildLimit === -1
        ? botGuilds.length
        : Math.max(0, guildLimit - enabledGuildCount);

      console.log(`[Discord Sync] Enabled: ${enabledGuildCount}, Limit: ${guildLimit === -1 ? 'unlimited' : guildLimit}, Can bridge: ${canBridgeMore}`);

      let bridgedThisRun = 0;

      for (const guild of botGuilds) {
        // Check if we've hit the limit
        if (guildLimit !== -1 && bridgedThisRun >= canBridgeMore) {
          result.skipped++;
          console.log(`[Discord Sync] Skipping guild ${guild.name} - reached plan limit`);
          continue;
        }

        // Check if already tracked
        if (existingGuildIds.has(guild.id)) {
          // Already exists, ensure it's enabled
          const existingPref = existingGuildPrefs.find(g => g.guildId === guild.id);
          if (existingPref && !existingPref.syncEnabled) {
            // Re-enable if disabled
            await prisma.discordGuild.update({
              where: { id: existingPref.id },
              data: { syncEnabled: true },
            });
            result.bridged++;
            bridgedThisRun++;
            console.log(`[Discord Sync] Re-enabled guild: ${guild.name}`);
          }
          continue;
        }

        try {
          // Create new guild preference entry
          await prisma.discordGuild.create({
            data: {
              userId: this.userId,
              guildId: guild.id,
              name: guild.name,
              syncEnabled: true,
              channelFilter: Prisma.JsonNull,
            },
          });
          result.bridged++;
          bridgedThisRun++;
          console.log(`[Discord Sync] Bridged new guild: ${guild.name}`);
        } catch (err) {
          console.error(`[Discord Sync] Error bridging guild ${guild.name}:`, err);
          result.errors++;
        }
      }

      console.log(`[Discord Sync] Auto-bridge complete: ${result.bridged} bridged, ${result.skipped} skipped, ${result.errors} errors`);
    } catch (err) {
      console.error('[Discord Sync] Auto-bridge failed:', err);
      result.errors++;
    }

    return result;
  }

  async syncChannels(): Promise<{ synced: number; skipped: number }> {
    await this.client.initialize();

    // Get all Discord channels
    const discordChannels = await this.client.getChannels();

    // Get our stored channel
    const channel = await prisma.channel.findFirst({
      where: {
        userId: this.userId,
        type: ChannelType.DISCORD,
        isActive: true,
      },
    });

    if (!channel) {
      throw new Error('Discord channel not found');
    }

    // Get user's guild sync preferences
    const guildPrefs = await prisma.discordGuild.findMany({
      where: { userId: this.userId },
    });
    const guildPrefMap = new Map(guildPrefs.map(g => [g.guildId, g]));

    let syncedCount = 0;
    let skippedCount = 0;

    for (const discordChannel of discordChannels) {
      try {
        // Check if this is a guild channel and if guild sync is enabled
        if (discordChannel.guildId) {
          const guildPref = guildPrefMap.get(discordChannel.guildId);

          // If guild exists in prefs and sync is disabled, skip it
          if (guildPref && !guildPref.syncEnabled) {
            skippedCount++;
            continue;
          }

          // Check channel filters if set
          if (guildPref?.channelFilter) {
            const filter = guildPref.channelFilter as ChannelFilter;

            // If include list exists and channel not in it, skip
            if (filter.include && !filter.include.includes(discordChannel.id)) {
              skippedCount++;
              continue;
            }

            // If exclude list exists and channel is in it, skip
            if (filter.exclude && filter.exclude.includes(discordChannel.id)) {
              skippedCount++;
              continue;
            }
          }
        }

        // Create or update conversation
        await prisma.conversation.upsert({
          where: {
            channelId_externalId: {
              channelId: channel.id,
              externalId: discordChannel.id,
            },
          },
          update: {
            title: this.getChannelDisplayName(discordChannel),
            metadata: {
              type: discordChannel.type,
              guildId: discordChannel.guildId,
              guildName: discordChannel.guildName,
              position: discordChannel.position,
              parentId: discordChannel.parentId,
            },
          },
          create: {
            userId: this.userId,
            channelId: channel.id,
            externalId: discordChannel.id,
            title: this.getChannelDisplayName(discordChannel),
            metadata: {
              type: discordChannel.type,
              guildId: discordChannel.guildId,
              guildName: discordChannel.guildName,
              position: discordChannel.position,
              parentId: discordChannel.parentId,
            },
          },
        });

        syncedCount++;
      } catch (error) {
        console.error(`Error syncing Discord channel ${discordChannel.id}:`, error);
      }
    }

    return { synced: syncedCount, skipped: skippedCount };
  }

  private getChannelDisplayName(channel: DiscordChannelData): string {
    if (channel.type === 'dm') {
      return channel.name;
    }
    if (channel.guildName) {
      return `${channel.guildName} > #${channel.name}`;
    }
    return `#${channel.name}`;
  }

  async syncMessages(since?: Date): Promise<SyncResult> {
    const result: SyncResult = { synced: 0, errors: 0, channels: 0, skippedGuilds: 0, skippedOldMessages: 0 };

    try {
      await this.client.initialize();

      // First sync channels (respects guild preferences)
      const channelResult = await this.syncChannels();
      result.channels = channelResult.synced;
      result.skippedGuilds = channelResult.skipped;

      // OPTIMIZATION: Default to syncing only messages from last 30 days
      const effectiveSince = since || new Date(Date.now() - DEFAULT_SYNC_DAYS * 24 * 60 * 60 * 1000);
      console.log(`[Discord Sync] Syncing messages since ${effectiveSince.toISOString()}`);

      // Get all conversations
      const conversations = await prisma.conversation.findMany({
        where: {
          channel: {
            userId: this.userId,
            type: ChannelType.DISCORD,
            isActive: true,
          },
        },
        include: {
          channel: true,
        },
      });

      // Sync messages for each conversation
      for (const conversation of conversations) {
        try {
          // OPTIMIZATION: Limit messages per channel
          const messages = await this.client.getMessages(conversation.externalId, MAX_MESSAGES_PER_CHANNEL);

          let channelSynced = 0;

          for (const discordMessage of messages) {
            // OPTIMIZATION: Skip messages older than date limit
            if (discordMessage.createdAt < effectiveSince) {
              result.skippedOldMessages++;
              continue;
            }

            // OPTIMIZATION: Stop if we've synced enough for this channel
            if (channelSynced >= MAX_MESSAGES_PER_CHANNEL) {
              console.log(`[Discord Sync] Channel ${conversation.externalId} hit message limit`);
              break;
            }

            try {
              await this.saveMessage(discordMessage, conversation.channelId, conversation.id);
              result.synced++;
              channelSynced++;
            } catch (error) {
              console.error(`Error saving Discord message ${discordMessage.id}:`, error);
              result.errors++;
            }
          }

          // Update conversation last message time
          if (messages.length > 0) {
            const recentMessages = messages.filter(m => m.createdAt >= effectiveSince);
            if (recentMessages.length > 0) {
              const latestMessage = recentMessages.reduce((latest, msg) =>
                msg.createdAt > latest.createdAt ? msg : latest
              );

              await prisma.conversation.update({
                where: { id: conversation.id },
                data: {
                  lastMessageAt: latestMessage.createdAt,
                },
              });
            }
          }
        } catch (error) {
          console.error(`Error syncing messages for conversation ${conversation.externalId}:`, error);
          result.errors++;
        }
      }

      // Update last sync timestamp
      await prisma.channel.updateMany({
        where: {
          userId: this.userId,
          type: ChannelType.DISCORD,
          isActive: true,
        },
        data: {
          lastSyncAt: new Date(),
        },
      });

      console.log(`[Discord Sync] Complete: ${result.synced} synced, ${result.skippedOldMessages} skipped (old), ${result.errors} errors`);
    } catch (error) {
      console.error('Discord sync error:', error);
      throw error;
    }

    return result;
  }

  private async saveMessage(
    discordMessage: DiscordMessageData,
    channelId: string,
    conversationId: string
  ): Promise<void> {
    // Process message text to replace user mentions with names
    let processedContent = discordMessage.content;

    // Find all user mentions in the format <@userId> or <@!userId>
    const userMentions = processedContent.match(/<@!?(\d+)>/g) || [];

    if (userMentions.length > 0) {
      // Extract unique user IDs
      const userIds = [...new Set(userMentions.map(mention => {
        const match = mention.match(/<@!?(\d+)>/);
        return match ? match[1] : null;
      }).filter(Boolean) as string[])];

      // Fetch user information for all mentioned users
      const userInfo = await this.client.getUsersInfo(userIds);

      // Replace each mention with the user's name
      for (const mention of userMentions) {
        const match = mention.match(/<@!?(\d+)>/);
        if (match) {
          const userId = match[1];
          const user = userInfo[userId];
          if (user) {
            processedContent = processedContent.replace(
              new RegExp(`<@!?${userId}>`, 'g'),
              `@${user.username}`
            );
          }
        }
      }
    }

    // Replace channel mentions <#channelId> with channel names
    const channelMentions = processedContent.match(/<#(\d+)>/g) || [];
    if (channelMentions.length > 0) {
      for (const mention of channelMentions) {
        const mentionedChannelId = mention.slice(2, -1);
        const channelInfo = await this.client.getChannelInfo(mentionedChannelId);
        if (channelInfo) {
          processedContent = processedContent.replace(mention, `#${channelInfo.name}`);
        } else {
          processedContent = processedContent.replace(mention, `#channel-${mentionedChannelId}`);
        }
      }
    }

    // Replace role mentions <@&roleId> with role names
    // Note: Role names would require guild-specific lookups, keeping simple for now
    const roleMentions = processedContent.match(/<@&(\d+)>/g) || [];
    if (roleMentions.length > 0) {
      roleMentions.forEach(mention => {
        const roleId = mention.slice(3, -1);
        processedContent = processedContent.replace(mention, `@role-${roleId}`);
      });
    }

    // Check if message already exists
    const existingMessage = await prisma.message.findFirst({
      where: {
        channelId,
        externalId: discordMessage.id,
      },
    });

    const messageData = {
      from: `${discordMessage.author.username}#${discordMessage.author.discriminator}`,
      content: processedContent,
      direction: MessageDirection.INBOUND,
      isRead: false,
      platformIsRead: true,
      sentAt: discordMessage.createdAt,
      metadata: {
        authorId: discordMessage.author.id,
        authorUsername: discordMessage.author.username,
        authorAvatar: discordMessage.author.avatar,
        guildId: discordMessage.guildId,
        attachments: discordMessage.attachments,
        mentions: discordMessage.mentions,
        replyTo: discordMessage.replyTo,
        editedAt: discordMessage.editedAt,
        // Thread information
        isInThread: discordMessage.isInThread,
        threadId: discordMessage.threadId,
        threadName: discordMessage.threadName,
      },
    };

    if (existingMessage) {
      // Update existing message
      await prisma.message.update({
        where: { id: existingMessage.id },
        data: messageData,
      });
    } else {
      // Create new message
      await prisma.message.create({
        data: {
          userId: this.userId,
          channelId,
          conversationId,
          externalId: discordMessage.id,
          ...messageData,
        },
      });
    }
  }

  async startRealtimeSync(): Promise<void> {
    await this.client.initialize();

    // Set up realtime handlers
    this.client.setupRealtimeHandlers(
      // On new message
      async (message) => {
        try {
          const conversation = await prisma.conversation.findFirst({
            where: {
              channel: {
                userId: this.userId,
                type: ChannelType.DISCORD,
              },
              externalId: message.channelId,
            },
            include: {
              channel: true,
            },
          });

          if (conversation) {
            await this.saveMessage(message, conversation.channel.id, conversation.id);

            // Update conversation last message time
            await prisma.conversation.update({
              where: { id: conversation.id },
              data: { lastMessageAt: message.createdAt },
            });
          }
        } catch (error) {
          console.error('Error processing Discord message:', error);
        }
      },

      // On message update
      async (oldMessage, newMessage) => {
        try {
          const existingMessage = await prisma.message.findFirst({
            where: {
              externalId: newMessage.id,
              channel: {
                userId: this.userId,
                type: ChannelType.DISCORD,
              },
            },
          });

          if (existingMessage) {
            await prisma.message.update({
              where: { id: existingMessage.id },
              data: {
                content: newMessage.content,
                metadata: {
                  ...((existingMessage.metadata as any) || {}),
                  editedAt: newMessage.editedAt,
                },
              },
            });
          }
        } catch (error) {
          console.error('Error updating Discord message:', error);
        }
      },

      // On message delete
      async (messageId, channelId) => {
        try {
          await prisma.message.deleteMany({
            where: {
              externalId: messageId,
              channel: {
                userId: this.userId,
                type: ChannelType.DISCORD,
              },
            },
          });
        } catch (error) {
          console.error('Error deleting Discord message:', error);
        }
      }
    );
  }

  async sendMessage(
    conversationId: string,
    text: string,
    replyToMessageId?: string
  ): Promise<void> {
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { channel: true },
    });

    if (!conversation) {
      throw new Error('Conversation not found');
    }

    // Get the external message ID if replying
    let replyToExternalId: string | undefined;
    if (replyToMessageId) {
      const replyToMessage = await prisma.message.findUnique({
        where: { id: replyToMessageId },
      });
      replyToExternalId = replyToMessage?.externalId;
    }

    // Send message via Discord
    const messageId = await this.client.sendMessage(
      conversation.externalId,
      text,
      replyToExternalId
    );

    // Save sent message to database
    await prisma.message.create({
      data: {
        userId: this.userId,
        channelId: conversation.channelId,
        conversationId: conversation.id,
        externalId: messageId,
        from: 'Me',
        content: text,
        direction: MessageDirection.OUTBOUND,
        isRead: true,
        sentAt: new Date(),
        metadata: {
          replyTo: replyToExternalId,
        },
      },
    });
  }
}