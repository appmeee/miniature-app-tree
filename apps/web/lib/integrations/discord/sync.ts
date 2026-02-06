import {
  DiscordClient,
  DiscordMessageData,
  DiscordChannelData,
} from "./client";
import { prisma } from "@/lib/db/prisma";
import { MessageDirection, ChannelType, Prisma } from "@prisma/client";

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
      console.log(
        `[Discord Sync] Bot has access to ${botGuilds.length} guilds`,
      );

      // Get existing guild preferences (which guilds are already tracked)
      const existingGuildPrefs = await prisma.discordGuild.findMany({
        where: { userId: this.userId },
      });
      const existingGuildIds = new Set(
        existingGuildPrefs.map((g) => g.guildId),
      );

      // Count currently enabled guilds
      const enabledGuildCount = existingGuildPrefs.filter(
        (g) => g.syncEnabled,
      ).length;

      // Calculate how many more guilds we can bridge
      const canBridgeMore =
        guildLimit === -1
          ? botGuilds.length
          : Math.max(0, guildLimit - enabledGuildCount);

      console.log(
        `[Discord Sync] Enabled: ${enabledGuildCount}, Limit: ${guildLimit === -1 ? "unlimited" : guildLimit}, Can bridge: ${canBridgeMore}`,
      );

      let bridgedThisRun = 0;

      for (const guild of botGuilds) {
        // Check if we've hit the limit
        if (guildLimit !== -1 && bridgedThisRun >= canBridgeMore) {
          result.skipped++;
          console.log(
            `[Discord Sync] Skipping guild ${guild.name} - reached plan limit`,
          );
          continue;
        }

        // Check if already tracked
        if (existingGuildIds.has(guild.id)) {
          // Already exists, ensure it's enabled
          const existingPref = existingGuildPrefs.find(
            (g) => g.guildId === guild.id,
          );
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
          console.error(
            `[Discord Sync] Error bridging guild ${guild.name}:`,
            err,
          );
          result.errors++;
        }
      }

      console.log(
        `[Discord Sync] Auto-bridge complete: ${result.bridged} bridged, ${result.skipped} skipped, ${result.errors} errors`,
      );
    } catch (err) {
      console.error("[Discord Sync] Auto-bridge failed:", err);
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
      throw new Error("Discord channel not found");
    }

    // Get user's guild sync preferences
    const guildPrefs = await prisma.discordGuild.findMany({
      where: { userId: this.userId },
    });
    const guildPrefMap = new Map(guildPrefs.map((g) => [g.guildId, g]));

    // Filter channels based on guild preferences
    const channelsToSync: DiscordChannelData[] = [];
    let skippedCount = 0;

    for (const discordChannel of discordChannels) {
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

      channelsToSync.push(discordChannel);
    }

    if (channelsToSync.length === 0) {
      return { synced: 0, skipped: skippedCount };
    }

    // Batch optimization: Query all existing conversations in one call
    const externalIds = channelsToSync.map((c) => c.id);
    const existingConversations = await prisma.conversation.findMany({
      where: {
        channelId: channel.id,
        externalId: { in: externalIds },
      },
      select: { id: true, externalId: true },
    });

    const existingByExternalId = new Map(
      existingConversations.map((c) => [c.externalId, c.id]),
    );

    // Separate into creates and updates
    const toCreate: Array<{
      userId: string;
      channelId: string;
      externalId: string;
      title: string;
      metadata: object;
    }> = [];

    const toUpdate: Array<{
      id: string;
      title: string;
      metadata: object;
    }> = [];

    for (const discordChannel of channelsToSync) {
      const conversationData = {
        title: this.getChannelDisplayName(discordChannel),
        metadata: {
          type: discordChannel.type,
          guildId: discordChannel.guildId,
          guildName: discordChannel.guildName,
          position: discordChannel.position,
          parentId: discordChannel.parentId,
        },
      };

      const existingId = existingByExternalId.get(discordChannel.id);
      if (existingId) {
        toUpdate.push({ id: existingId, ...conversationData });
      } else {
        toCreate.push({
          userId: this.userId,
          channelId: channel.id,
          externalId: discordChannel.id,
          ...conversationData,
        });
      }
    }

    // Execute batch operations in a transaction
    await prisma.$transaction(async (tx) => {
      if (toCreate.length > 0) {
        await tx.conversation.createMany({
          data: toCreate,
          skipDuplicates: true,
        });
      }

      for (const update of toUpdate) {
        await tx.conversation.update({
          where: { id: update.id },
          data: { title: update.title, metadata: update.metadata },
        });
      }
    });

    return { synced: channelsToSync.length, skipped: skippedCount };
  }

  private getChannelDisplayName(channel: DiscordChannelData): string {
    if (channel.type === "dm") {
      return channel.name;
    }
    if (channel.guildName) {
      return `${channel.guildName} > #${channel.name}`;
    }
    return `#${channel.name}`;
  }

  async syncMessages(since?: Date): Promise<SyncResult> {
    const result: SyncResult = {
      synced: 0,
      errors: 0,
      channels: 0,
      skippedGuilds: 0,
      skippedOldMessages: 0,
    };

    try {
      await this.client.initialize();

      // First sync channels (respects guild preferences)
      const channelResult = await this.syncChannels();
      result.channels = channelResult.synced;
      result.skippedGuilds = channelResult.skipped;

      // OPTIMIZATION: Default to syncing only messages from last 30 days
      const effectiveSince =
        since || new Date(Date.now() - DEFAULT_SYNC_DAYS * 24 * 60 * 60 * 1000);
      console.log(
        `[Discord Sync] Syncing messages since ${effectiveSince.toISOString()}`,
      );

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

      // Collect all messages to batch save
      for (const conversation of conversations) {
        try {
          // OPTIMIZATION: Limit messages per channel
          const messages = await this.client.getMessages(
            conversation.externalId,
            MAX_MESSAGES_PER_CHANNEL,
          );

          // Filter messages by date and limit
          const messagesToSave: Array<{
            discordMessage: DiscordMessageData;
            channelId: string;
            conversationId: string;
          }> = [];

          let channelSynced = 0;

          for (const discordMessage of messages) {
            // OPTIMIZATION: Skip messages older than date limit
            if (discordMessage.createdAt < effectiveSince) {
              result.skippedOldMessages++;
              continue;
            }

            // OPTIMIZATION: Stop if we've synced enough for this channel
            if (channelSynced >= MAX_MESSAGES_PER_CHANNEL) {
              console.log(
                `[Discord Sync] Channel ${conversation.externalId} hit message limit`,
              );
              break;
            }

            messagesToSave.push({
              discordMessage,
              channelId: conversation.channelId,
              conversationId: conversation.id,
            });
            channelSynced++;
          }

          // Batch save messages for this conversation
          if (messagesToSave.length > 0) {
            const saveResult = await this.batchSaveMessages(messagesToSave);
            result.synced += saveResult.synced;
            result.errors += saveResult.errors;
          }

          // Update conversation last message time
          if (messages.length > 0) {
            const recentMessages = messages.filter(
              (m) => m.createdAt >= effectiveSince,
            );
            if (recentMessages.length > 0) {
              const latestMessage = recentMessages.reduce((latest, msg) =>
                msg.createdAt > latest.createdAt ? msg : latest,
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
          console.error(
            `Error syncing messages for conversation ${conversation.externalId}:`,
            error,
          );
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

      console.log(
        `[Discord Sync] Complete: ${result.synced} synced, ${result.skippedOldMessages} skipped (old), ${result.errors} errors`,
      );
    } catch (error) {
      console.error("Discord sync error:", error);
      throw error;
    }

    return result;
  }

  private async saveMessage(
    discordMessage: DiscordMessageData,
    channelId: string,
    conversationId: string,
  ): Promise<void> {
    // Process message text to replace user mentions with names
    let processedContent = discordMessage.content;

    // Find all user mentions in the format <@userId> or <@!userId>
    const userMentions = processedContent.match(/<@!?(\d+)>/g) || [];

    if (userMentions.length > 0) {
      // Extract unique user IDs
      const userIds = [
        ...new Set(
          userMentions
            .map((mention) => {
              const match = mention.match(/<@!?(\d+)>/);
              return match ? match[1] : null;
            })
            .filter(Boolean) as string[],
        ),
      ];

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
              new RegExp(`<@!?${userId}>`, "g"),
              `@${user.username}`,
            );
          }
        }
      }
    }

    // Replace channel mentions <#channelId> with channel names
    const channelMentions = processedContent.match(/<#(\d+)>/g) || [];
    if (channelMentions.length > 0) {
      // Collect unique channel IDs to batch fetch
      const channelIds = channelMentions.map((m) => m.slice(2, -1));
      const uniqueChannelIds = [...new Set(channelIds)];

      // Batch fetch all channel info in parallel
      const channelInfoMap = new Map<string, { name: string } | null>();
      await Promise.all(
        uniqueChannelIds.map(async (id) => {
          const info = await this.client.getChannelInfo(id);
          channelInfoMap.set(id, info);
        }),
      );

      // Replace mentions using cached data
      for (const mention of channelMentions) {
        const mentionedChannelId = mention.slice(2, -1);
        const channelInfo = channelInfoMap.get(mentionedChannelId);
        if (channelInfo) {
          processedContent = processedContent.replace(
            mention,
            `#${channelInfo.name}`,
          );
        } else {
          processedContent = processedContent.replace(
            mention,
            `#channel-${mentionedChannelId}`,
          );
        }
      }
    }

    // Replace role mentions <@&roleId> with role names
    // Note: Role names would require guild-specific lookups, keeping simple for now
    const roleMentions = processedContent.match(/<@&(\d+)>/g) || [];
    if (roleMentions.length > 0) {
      roleMentions.forEach((mention) => {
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

  /**
   * Batch save messages to avoid N+1 queries
   * Was: 2+ queries per message (findFirst + update/create + mention lookups)
   * Now: 1 batch query + 1 transaction for all messages
   */
  private async batchSaveMessages(
    messages: Array<{
      discordMessage: DiscordMessageData;
      channelId: string;
      conversationId: string;
    }>,
  ): Promise<{ synced: number; errors: number }> {
    const result = { synced: 0, errors: 0 };

    if (messages.length === 0) {
      return result;
    }

    try {
      // Step 1: Collect all user mentions from all messages for batch lookup
      const allUserIds = new Set<string>();
      const allChannelMentionIds = new Set<string>();

      for (const { discordMessage } of messages) {
        // User mentions
        const userMentions = discordMessage.content.match(/<@!?(\d+)>/g) || [];
        for (const mention of userMentions) {
          const match = mention.match(/<@!?(\d+)>/);
          if (match) allUserIds.add(match[1]);
        }

        // Channel mentions
        const channelMentions = discordMessage.content.match(/<#(\d+)>/g) || [];
        for (const mention of channelMentions) {
          allChannelMentionIds.add(mention.slice(2, -1));
        }
      }

      // Batch fetch user info for all mentions
      const userInfo =
        allUserIds.size > 0
          ? await this.client.getUsersInfo(Array.from(allUserIds))
          : {};

      // Batch fetch channel info for all mentions in parallel
      const channelInfoMap = new Map<string, { name: string } | null>();
      if (allChannelMentionIds.size > 0) {
        await Promise.all(
          Array.from(allChannelMentionIds).map(async (mentionedChannelId) => {
            const info = await this.client.getChannelInfo(mentionedChannelId);
            channelInfoMap.set(mentionedChannelId, info);
          }),
        );
      }

      // Step 2: Process all messages
      const processedMessages: Array<{
        discordMessage: DiscordMessageData;
        channelId: string;
        conversationId: string;
        processedContent: string;
      }> = [];

      for (const { discordMessage, channelId, conversationId } of messages) {
        let processedContent = discordMessage.content;

        // Replace user mentions with names
        const userMentions = processedContent.match(/<@!?(\d+)>/g) || [];
        for (const mention of userMentions) {
          const match = mention.match(/<@!?(\d+)>/);
          if (match) {
            const userId = match[1];
            const user = userInfo[userId];
            if (user) {
              processedContent = processedContent.replace(
                new RegExp(`<@!?${userId}>`, "g"),
                `@${user.username}`,
              );
            }
          }
        }

        // Replace channel mentions
        const channelMentions = processedContent.match(/<#(\d+)>/g) || [];
        for (const mention of channelMentions) {
          const mentionedChannelId = mention.slice(2, -1);
          const channelInfoData = channelInfoMap.get(mentionedChannelId);
          if (channelInfoData) {
            processedContent = processedContent.replace(
              mention,
              `#${channelInfoData.name}`,
            );
          } else {
            processedContent = processedContent.replace(
              mention,
              `#channel-${mentionedChannelId}`,
            );
          }
        }

        // Replace role mentions (simple replacement, no lookup needed)
        const roleMentions = processedContent.match(/<@&(\d+)>/g) || [];
        roleMentions.forEach((mention) => {
          const roleId = mention.slice(3, -1);
          processedContent = processedContent.replace(
            mention,
            `@role-${roleId}`,
          );
        });

        processedMessages.push({
          discordMessage,
          channelId,
          conversationId,
          processedContent,
        });
      }

      // Step 3: Batch query for existing messages
      const externalIds = processedMessages.map((m) => m.discordMessage.id);
      const channelIds = [
        ...new Set(processedMessages.map((m) => m.channelId)),
      ];

      const existingMessages = await prisma.message.findMany({
        where: {
          channelId: { in: channelIds },
          externalId: { in: externalIds },
        },
        select: { id: true, externalId: true, channelId: true },
      });

      // Create lookup map: channelId-externalId -> id
      const existingMap = new Map(
        existingMessages.map((m) => [`${m.channelId}-${m.externalId}`, m.id]),
      );

      // Step 4: Separate into creates and updates
      const toCreate: Array<{
        userId: string;
        channelId: string;
        conversationId: string;
        externalId: string;
        from: string;
        content: string;
        direction: MessageDirection;
        isRead: boolean;
        platformIsRead: boolean;
        sentAt: Date;
        metadata: object;
      }> = [];

      const toUpdate: Array<{
        id: string;
        from: string;
        content: string;
        direction: MessageDirection;
        isRead: boolean;
        platformIsRead: boolean;
        sentAt: Date;
        metadata: object;
      }> = [];

      for (const {
        discordMessage,
        channelId,
        conversationId,
        processedContent,
      } of processedMessages) {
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
            isInThread: discordMessage.isInThread,
            threadId: discordMessage.threadId,
            threadName: discordMessage.threadName,
          },
        };

        const existingId = existingMap.get(`${channelId}-${discordMessage.id}`);
        if (existingId) {
          toUpdate.push({ id: existingId, ...messageData });
        } else {
          toCreate.push({
            userId: this.userId,
            channelId,
            conversationId,
            externalId: discordMessage.id,
            ...messageData,
          });
        }
      }

      // Step 5: Execute batch operations in a transaction
      await prisma.$transaction(async (tx) => {
        if (toCreate.length > 0) {
          await tx.message.createMany({
            data: toCreate,
            skipDuplicates: true,
          });
        }

        for (const update of toUpdate) {
          await tx.message.update({
            where: { id: update.id },
            data: {
              from: update.from,
              content: update.content,
              direction: update.direction,
              isRead: update.isRead,
              platformIsRead: update.platformIsRead,
              sentAt: update.sentAt,
              metadata: update.metadata,
            },
          });
        }
      });

      result.synced = processedMessages.length;
    } catch (error) {
      console.error("Error batch saving Discord messages:", error);
      result.errors = messages.length;
    }

    return result;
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
            await this.saveMessage(
              message,
              conversation.channel.id,
              conversation.id,
            );

            // Update conversation last message time
            await prisma.conversation.update({
              where: { id: conversation.id },
              data: { lastMessageAt: message.createdAt },
            });
          }
        } catch (error) {
          console.error("Error processing Discord message:", error);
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
          console.error("Error updating Discord message:", error);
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
          console.error("Error deleting Discord message:", error);
        }
      },
    );
  }

  async sendMessage(
    conversationId: string,
    text: string,
    replyToMessageId?: string,
  ): Promise<void> {
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { channel: true },
    });

    if (!conversation) {
      throw new Error("Conversation not found");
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
      replyToExternalId,
    );

    // Save sent message to database
    await prisma.message.create({
      data: {
        userId: this.userId,
        channelId: conversation.channelId,
        conversationId: conversation.id,
        externalId: messageId,
        from: "Me",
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
