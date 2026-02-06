import { SlackClient, SlackMessage, SlackChannel } from "./client";
import { prisma } from "@/lib/db/prisma";
import { MessageDirection, ChannelType } from "@prisma/client";

interface SyncResult {
  synced: number;
  errors: number;
  channels: number;
}

export class SlackSyncService {
  private client: SlackClient;
  private userId: string;

  constructor(userId: string) {
    this.userId = userId;
    this.client = new SlackClient(userId);
  }

  async syncChannels(): Promise<number> {
    await this.client.initialize();

    // Get all Slack channels
    const slackChannels = await this.client.listChannels();

    // Get our stored channel
    const channel = await prisma.channel.findFirst({
      where: {
        userId: this.userId,
        type: ChannelType.SLACK,
        isActive: true,
      },
    });

    if (!channel) {
      throw new Error("Slack channel not found");
    }

    if (slackChannels.length === 0) {
      return 0;
    }

    // Batch optimization: Query all existing conversations in one call
    const externalIds = slackChannels.map((c) => c.id);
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

    for (const slackChannel of slackChannels) {
      const conversationData = {
        title: this.getChannelName(slackChannel),
        metadata: {
          is_private: slackChannel.is_private,
          is_im: slackChannel.is_im,
          is_mpim: slackChannel.is_mpim,
          members: slackChannel.members,
        },
      };

      const existingId = existingByExternalId.get(slackChannel.id);
      if (existingId) {
        toUpdate.push({ id: existingId, ...conversationData });
      } else {
        toCreate.push({
          userId: this.userId,
          channelId: channel.id,
          externalId: slackChannel.id,
          ...conversationData,
        });
      }
    }

    // Execute batch operations in a transaction
    await prisma.$transaction(async (tx) => {
      // Batch create new conversations
      if (toCreate.length > 0) {
        await tx.conversation.createMany({
          data: toCreate,
          skipDuplicates: true,
        });
      }

      // Updates must be individual (Prisma limitation)
      for (const update of toUpdate) {
        await tx.conversation.update({
          where: { id: update.id },
          data: { title: update.title, metadata: update.metadata },
        });
      }
    });

    return slackChannels.length;
  }

  private getChannelName(channel: SlackChannel): string {
    if (channel.is_im) {
      return `DM - ${channel.name || "Direct Message"}`;
    }
    if (channel.is_mpim) {
      return `Group DM - ${channel.name || "Group Message"}`;
    }
    return channel.is_private ? `🔒 ${channel.name}` : `# ${channel.name}`;
  }

  async syncMessages(since?: Date): Promise<SyncResult> {
    const result: SyncResult = { synced: 0, errors: 0, channels: 0 };

    try {
      await this.client.initialize();

      // First sync channels
      result.channels = await this.syncChannels();

      // Get all conversations
      const conversations = await prisma.conversation.findMany({
        where: {
          channel: {
            userId: this.userId,
            type: ChannelType.SLACK,
            isActive: true,
          },
        },
        include: {
          channel: true,
        },
      });

      // Collect all messages to batch save (per conversation for manageable batch sizes)
      for (const conversation of conversations) {
        try {
          const options: { limit: number; oldest?: string } = {
            limit: 100,
          };

          if (since) {
            options.oldest = (since.getTime() / 1000).toString();
          }

          const messages = await this.client.getMessages(
            conversation.externalId,
            options,
          );

          // Collect all messages (main + thread) for this conversation
          const messagesToSave: Array<{
            slackMessage: SlackMessage;
            channelId: string;
            conversationId: string;
          }> = [];

          for (const slackMessage of messages) {
            messagesToSave.push({
              slackMessage,
              channelId: conversation.channelId,
              conversationId: conversation.id,
            });

            // If it's a thread parent, collect thread messages too
            if (
              slackMessage.threadTimestamp &&
              slackMessage.timestamp === slackMessage.threadTimestamp
            ) {
              try {
                const threadMessages = await this.client.getThreadMessages(
                  slackMessage.channelId,
                  slackMessage.threadTimestamp,
                );

                // Add thread replies (skip parent which is already in main messages)
                for (const threadMsg of threadMessages.slice(1)) {
                  messagesToSave.push({
                    slackMessage: threadMsg,
                    channelId: conversation.channelId,
                    conversationId: conversation.id,
                  });
                }
              } catch (threadError) {
                console.error(`Error fetching thread messages:`, threadError);
              }
            }
          }

          // Batch save all messages for this conversation
          if (messagesToSave.length > 0) {
            const saveResult = await this.batchSaveMessages(messagesToSave);
            result.synced += saveResult.synced;
            result.errors += saveResult.errors;
          }

          // Update conversation last message time
          if (messages.length > 0) {
            const latestMessage = messages.reduce((latest, msg) =>
              msg.date > latest.date ? msg : latest,
            );

            await prisma.conversation.update({
              where: { id: conversation.id },
              data: {
                lastMessageAt: latestMessage.date,
              },
            });
          }
        } catch (error: unknown) {
          // Handle "not_in_channel" errors gracefully
          const slackError = error as { data?: { error?: string } };
          if (slackError?.data?.error === "not_in_channel") {
            console.log(
              `Bot not in channel ${conversation.externalId} (${conversation.title}). Skipping...`,
            );
            // Optionally mark conversation as inaccessible
            await prisma.conversation.update({
              where: { id: conversation.id },
              data: {
                metadata: {
                  ...((conversation.metadata as object) || {}),
                  bot_access: false,
                  bot_access_error: "not_in_channel",
                },
              },
            });
          } else {
            console.error(
              `Error syncing messages for conversation ${conversation.externalId}:`,
              error,
            );
            result.errors++;
          }
        }
      }

      // Update last sync timestamp
      await prisma.channel.updateMany({
        where: {
          userId: this.userId,
          type: ChannelType.SLACK,
          isActive: true,
        },
        data: {
          lastSyncAt: new Date(),
        },
      });
    } catch (error) {
      console.error("Slack sync error:", error);
      throw error;
    }

    return result;
  }

  /**
   * Batch save messages to avoid N+1 queries
   * Was: 2 queries per message (findFirst + update/create)
   * Now: 1 batch query + 1 transaction for all messages
   */
  private async batchSaveMessages(
    messages: Array<{
      slackMessage: SlackMessage;
      channelId: string;
      conversationId: string;
    }>,
  ): Promise<{ synced: number; errors: number }> {
    const result = { synced: 0, errors: 0 };

    if (messages.length === 0) {
      return result;
    }

    try {
      // Step 1: Collect all user mentions from all messages for batch user lookup
      const allUserIds = new Set<string>();
      for (const { slackMessage } of messages) {
        const userMentions = slackMessage.text.match(/<@(U[A-Z0-9]+)>/g) || [];
        for (const mention of userMentions) {
          allUserIds.add(mention.slice(2, -1));
        }
      }

      // Batch fetch user info for all mentions
      const userInfo =
        allUserIds.size > 0
          ? await this.client.getUsersInfo(Array.from(allUserIds))
          : {};

      // Step 2: Process all messages and collect external IDs
      const processedMessages: Array<{
        slackMessage: SlackMessage;
        channelId: string;
        conversationId: string;
        processedText: string;
      }> = [];

      for (const { slackMessage, channelId, conversationId } of messages) {
        let processedText = slackMessage.text;

        // Replace user mentions with names
        const userMentions = processedText.match(/<@(U[A-Z0-9]+)>/g) || [];
        for (const mention of userMentions) {
          const userId = mention.slice(2, -1);
          const user = userInfo[userId];
          if (user) {
            processedText = processedText.replace(
              mention,
              `@${user.real_name || user.name}`,
            );
          }
        }

        processedMessages.push({
          slackMessage,
          channelId,
          conversationId,
          processedText,
        });
      }

      // Step 3: Batch query for existing messages
      const externalIds = processedMessages.map((m) => m.slackMessage.id);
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
        slackMessage,
        channelId,
        conversationId,
        processedText,
      } of processedMessages) {
        const messageData = {
          from: `${slackMessage.userName} (${slackMessage.userId})`,
          content: processedText,
          direction: MessageDirection.INBOUND,
          isRead: false,
          platformIsRead: true,
          sentAt: slackMessage.date,
          metadata: {
            userId: slackMessage.userId,
            userName: slackMessage.userName,
            timestamp: slackMessage.timestamp,
            threadTimestamp: slackMessage.threadTimestamp,
            attachments: slackMessage.attachments,
            reactions: slackMessage.reactions,
          },
        };

        const existingId = existingMap.get(`${channelId}-${slackMessage.id}`);
        if (existingId) {
          toUpdate.push({ id: existingId, ...messageData });
        } else {
          toCreate.push({
            userId: this.userId,
            channelId,
            conversationId,
            externalId: slackMessage.id,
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
      console.error("Error batch saving messages:", error);
      result.errors = messages.length;
    }

    return result;
  }

  async startRealtimeSync(): Promise<void> {
    // Set up periodic sync every 2 minutes
    setInterval(async () => {
      try {
        const channel = await prisma.channel.findFirst({
          where: {
            userId: this.userId,
            type: ChannelType.SLACK,
          },
          select: { lastSyncAt: true },
        });

        await this.syncMessages(channel?.lastSyncAt || undefined);
      } catch (error) {
        console.error("Slack realtime sync error:", error);
      }
    }, 120000); // 2 minutes
  }

  async sendMessage(
    conversationId: string,
    text: string,
    threadTimestamp?: string,
  ): Promise<void> {
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { channel: true },
    });

    if (!conversation) {
      throw new Error("Conversation not found");
    }

    // Send message via Slack
    const timestamp = await this.client.sendMessage(
      conversation.externalId,
      text,
      threadTimestamp,
    );

    // Save sent message to database
    await prisma.message.create({
      data: {
        userId: this.userId,
        channelId: conversation.channelId,
        conversationId: conversation.id,
        externalId: `${conversation.externalId}-${timestamp}`,
        from: "Me",
        content: text,
        direction: MessageDirection.OUTBOUND,
        isRead: true,
        sentAt: new Date(parseFloat(timestamp) * 1000),
        metadata: {
          timestamp,
          threadTimestamp,
        },
      },
    });
  }
}
