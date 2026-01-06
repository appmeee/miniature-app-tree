import { TeamsClient, TeamsMessage, TeamsChannel, TeamsTeam } from './client';
import { prisma } from '@/lib/db/prisma';
import { MessageDirection, ChannelType } from '@prisma/client';

interface SyncResult {
  synced: number;
  errors: number;
  channels: number;
  teams: number;
}

export class TeamsSyncService {
  private client: TeamsClient;
  private userId: string;

  constructor(userId: string) {
    this.userId = userId;
    this.client = new TeamsClient(userId);
  }

  async syncChannels(): Promise<{ teams: number; channels: number }> {
    await this.client.initialize();

    // Get all Teams the user is a member of
    const teams = await this.client.getTeams();

    // Get our stored channel record
    const channel = await prisma.channel.findFirst({
      where: {
        userId: this.userId,
        type: ChannelType.TEAMS,
        isActive: true,
      },
    });

    if (!channel) {
      throw new Error('Teams channel not found');
    }

    let teamsCount = 0;
    let channelsCount = 0;

    for (const team of teams) {
      teamsCount++;

      try {
        // Get all channels in this team
        const channels = await this.client.getChannels(team.id);

        for (const teamsChannel of channels) {
          try {
            // Create unique external ID combining team and channel
            const externalId = `${team.id}:${teamsChannel.id}`;

            // Create or update conversation
            await prisma.conversation.upsert({
              where: {
                channelId_externalId: {
                  channelId: channel.id,
                  externalId,
                },
              },
              update: {
                title: this.getChannelName(team, teamsChannel),
                metadata: {
                  teamId: team.id,
                  teamName: team.displayName,
                  channelId: teamsChannel.id,
                  channelName: teamsChannel.displayName,
                  membershipType: teamsChannel.membershipType,
                },
              },
              create: {
                userId: this.userId,
                channelId: channel.id,
                externalId,
                title: this.getChannelName(team, teamsChannel),
                metadata: {
                  teamId: team.id,
                  teamName: team.displayName,
                  channelId: teamsChannel.id,
                  channelName: teamsChannel.displayName,
                  membershipType: teamsChannel.membershipType,
                },
              },
            });

            channelsCount++;
          } catch (error) {
            console.error(`Error syncing Teams channel ${teamsChannel.id}:`, error);
          }
        }
      } catch (error) {
        console.error(`Error getting channels for team ${team.id}:`, error);
      }
    }

    return { teams: teamsCount, channels: channelsCount };
  }

  private getChannelName(team: TeamsTeam, channel: TeamsChannel): string {
    const prefix = channel.membershipType === 'private' ? '🔒 ' : '';
    return `${team.displayName} > ${prefix}${channel.displayName}`;
  }

  async syncMessages(since?: Date): Promise<SyncResult> {
    const result: SyncResult = { synced: 0, errors: 0, channels: 0, teams: 0 };

    try {
      await this.client.initialize();

      // First sync channels
      const channelSync = await this.syncChannels();
      result.teams = channelSync.teams;
      result.channels = channelSync.channels;

      // Get all conversations
      const conversations = await prisma.conversation.findMany({
        where: {
          channel: {
            userId: this.userId,
            type: ChannelType.TEAMS,
            isActive: true,
          },
        },
        include: {
          channel: true,
        },
      });

      // Sync messages for each conversation (channel)
      for (const conversation of conversations) {
        try {
          const metadata = conversation.metadata as any;
          const teamId = metadata?.teamId;
          const channelId = metadata?.channelId;

          if (!teamId || !channelId) {
            console.warn(`Missing team/channel ID for conversation ${conversation.id}`);
            continue;
          }

          const messages = await this.client.getMessages(teamId, channelId, 50);

          for (const teamsMessage of messages) {
            try {
              // Skip messages older than since date
              if (since && teamsMessage.date < since) {
                continue;
              }

              await this.saveMessage(teamsMessage, conversation.channelId, conversation.id);
              result.synced++;
            } catch (error) {
              console.error(`Error saving Teams message:`, error);
              result.errors++;
            }
          }
        } catch (error) {
          console.error(`Error syncing messages for conversation ${conversation.id}:`, error);
          result.errors++;
        }
      }
    } catch (error) {
      console.error('Error during Teams sync:', error);
      throw error;
    }

    return result;
  }

  private async saveMessage(
    msg: TeamsMessage,
    channelId: string,
    conversationId: string
  ): Promise<void> {
    // Check if message already exists
    const existing = await prisma.message.findFirst({
      where: {
        conversationId,
        externalId: msg.id,
      },
    });

    if (existing) {
      return; // Skip if already saved
    }

    // Determine direction (from current user or not)
    const channel = await prisma.channel.findUnique({
      where: { id: channelId },
    });

    const isFromMe = channel?.accountId === msg.fromUserId;

    await prisma.message.create({
      data: {
        userId: this.userId,
        channelId,
        conversationId,
        externalId: msg.id,
        from: msg.from,
        content: this.stripHtml(msg.body),
        direction: isFromMe ? MessageDirection.OUTBOUND : MessageDirection.INBOUND,
        sentAt: msg.date,
        metadata: {
          teamId: msg.teamId,
          teamsChannelId: msg.channelId, // Renamed to avoid confusion with our channelId
          fromUserId: msg.fromUserId,
          replyToId: msg.replyToId,
          mentions: msg.mentions,
          bodyContentType: msg.bodyContentType,
          attachments: msg.attachments,
        },
      },
    });
  }

  private stripHtml(html: string): string {
    // Simple HTML strip - for more complex cases, use a proper parser
    return html
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .trim();
  }

  async sendMessage(conversationId: string, text: string): Promise<void> {
    await this.client.initialize();

    // Get conversation metadata
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
    });

    if (!conversation) {
      throw new Error('Conversation not found');
    }

    const metadata = conversation.metadata as any;
    const teamId = metadata?.teamId;
    const teamsChannelId = metadata?.channelId;

    if (!teamId || !teamsChannelId) {
      throw new Error('Missing team or channel ID in conversation metadata');
    }

    const messageId = await this.client.sendMessage(teamId, teamsChannelId, text);

    // Save the sent message
    await prisma.message.create({
      data: {
        userId: this.userId,
        channelId: conversation.channelId,
        conversationId,
        externalId: messageId,
        from: 'You',
        content: text,
        direction: MessageDirection.OUTBOUND,
        sentAt: new Date(),
        metadata: {
          teamId,
          teamsChannelId,
        },
      },
    });
  }

  async startRealtimeSync(): Promise<void> {
    // Teams doesn't have a simple webhook model like Slack
    // Use polling instead (every 2 minutes)
    const pollInterval = 2 * 60 * 1000; // 2 minutes

    const poll = async () => {
      try {
        const since = new Date(Date.now() - pollInterval);
        await this.syncMessages(since);
      } catch (error) {
        console.error('[Teams] Polling error:', error);
      }
    };

    // Initial sync
    await poll();

    // Set up interval
    setInterval(poll, pollInterval);
  }
}
