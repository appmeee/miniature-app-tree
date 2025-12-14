import { SlackClient, SlackMessage, SlackChannel } from './client';
import { prisma } from '@/lib/db/prisma';
import { MessageDirection, ChannelType } from '@prisma/client';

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
      throw new Error('Slack channel not found');
    }

    let syncedCount = 0;

    for (const slackChannel of slackChannels) {
      try {
        // Create or update conversation
        await prisma.conversation.upsert({
          where: {
            channelId_externalId: {
              channelId: channel.id,
              externalId: slackChannel.id,
            },
          },
          update: {
            title: this.getChannelName(slackChannel),
            metadata: {
              is_private: slackChannel.is_private,
              is_im: slackChannel.is_im,
              is_mpim: slackChannel.is_mpim,
              members: slackChannel.members,
            },
          },
          create: {
            userId: this.userId,
            channelId: channel.id,
            externalId: slackChannel.id,
            title: this.getChannelName(slackChannel),
            metadata: {
              is_private: slackChannel.is_private,
              is_im: slackChannel.is_im,
              is_mpim: slackChannel.is_mpim,
              members: slackChannel.members,
            },
          },
        });

        syncedCount++;
      } catch (error) {
        console.error(`Error syncing Slack channel ${slackChannel.id}:`, error);
      }
    }

    return syncedCount;
  }

  private getChannelName(channel: SlackChannel): string {
    if (channel.is_im) {
      return `DM - ${channel.name || 'Direct Message'}`;
    }
    if (channel.is_mpim) {
      return `Group DM - ${channel.name || 'Group Message'}`;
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

      // Sync messages for each conversation
      for (const conversation of conversations) {
        try {
          const options: any = {
            limit: 100,
          };

          if (since) {
            options.oldest = (since.getTime() / 1000).toString();
          }

          const messages = await this.client.getMessages(conversation.externalId, options);

          for (const slackMessage of messages) {
            try {
              await this.saveMessage(slackMessage, conversation.channelId, conversation.id);
              result.synced++;

              // If it's a thread parent, sync thread messages too
              if (slackMessage.threadTimestamp && slackMessage.timestamp === slackMessage.threadTimestamp) {
                const threadMessages = await this.client.getThreadMessages(
                  slackMessage.channelId,
                  slackMessage.threadTimestamp
                );

                for (const threadMsg of threadMessages.slice(1)) { // Skip parent
                  try {
                    await this.saveMessage(threadMsg, conversation.channelId, conversation.id);
                    result.synced++;
                  } catch (error) {
                    console.error(`Error saving thread message:`, error);
                    result.errors++;
                  }
                }
              }
            } catch (error) {
              console.error(`Error saving Slack message ${slackMessage.id}:`, error);
              result.errors++;
            }
          }

          // Update conversation last message time
          if (messages.length > 0) {
            const latestMessage = messages.reduce((latest, msg) =>
              msg.date > latest.date ? msg : latest
            );

            await prisma.conversation.update({
              where: { id: conversation.id },
              data: {
                lastMessageAt: latestMessage.date,
              },
            });
          }
        } catch (error: any) {
          // Handle "not_in_channel" errors gracefully
          if (error?.data?.error === 'not_in_channel') {
            console.log(`Bot not in channel ${conversation.externalId} (${conversation.title}). Skipping...`);
            // Optionally mark conversation as inaccessible
            await prisma.conversation.update({
              where: { id: conversation.id },
              data: {
                metadata: {
                  ...(conversation.metadata as object || {}),
                  bot_access: false,
                  bot_access_error: 'not_in_channel'
                }
              }
            });
          } else {
            console.error(`Error syncing messages for conversation ${conversation.externalId}:`, error);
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
      console.error('Slack sync error:', error);
      throw error;
    }

    return result;
  }

  private async saveMessage(
    slackMessage: SlackMessage,
    channelId: string,
    conversationId: string
  ): Promise<void> {
    // Process message text to replace user mentions with names
    let processedText = slackMessage.text;

    // Find all user mentions in the format <@U...>
    const userMentions = processedText.match(/<@(U[A-Z0-9]+)>/g) || [];

    if (userMentions.length > 0) {
      // Get user IDs from mentions
      const userIds = userMentions.map(mention => mention.slice(2, -1));

      // Fetch user info for all mentioned users
      const userInfo = await this.client.getUsersInfo(userIds);

      // Replace each mention with the user's name
      for (const mention of userMentions) {
        const userId = mention.slice(2, -1);
        const user = userInfo[userId];
        if (user) {
          processedText = processedText.replace(
            mention,
            `@${user.real_name || user.name}`
          );
        }
      }
    }
    // Check if message already exists
    const existingMessage = await prisma.message.findFirst({
      where: {
        channelId,
        externalId: slackMessage.id,
      },
    });

    const messageData = {
      from: `${slackMessage.userName} (${slackMessage.userId})`,
      content: processedText,
      direction: MessageDirection.INBOUND,
      isRead: true, // Slack doesn't have read/unread for historical messages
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
          externalId: slackMessage.id,
          ...messageData,
        },
      });
    }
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
        console.error('Slack realtime sync error:', error);
      }
    }, 120000); // 2 minutes
  }

  async sendMessage(
    conversationId: string,
    text: string,
    threadTimestamp?: string
  ): Promise<void> {
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { channel: true },
    });

    if (!conversation) {
      throw new Error('Conversation not found');
    }

    // Send message via Slack
    const timestamp = await this.client.sendMessage(
      conversation.externalId,
      text,
      threadTimestamp
    );

    // Save sent message to database
    await prisma.message.create({
      data: {
        userId: this.userId,
        channelId: conversation.channelId,
        conversationId: conversation.id,
        externalId: `${conversation.externalId}-${timestamp}`,
        from: 'Me',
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