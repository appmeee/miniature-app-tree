import { TeamsClient, TeamsMessage, TeamsChannel, TeamsTeam } from "./client";
import { prisma } from "@/lib/db/prisma";
import { MessageDirection, ChannelType } from "@prisma/client";
import { htmlToText } from "@/lib/utils";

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
      throw new Error("Teams channel not found");
    }

    // Collect all team channels first
    const allTeamChannels: Array<{
      team: TeamsTeam;
      teamsChannel: TeamsChannel;
      externalId: string;
    }> = [];

    for (const team of teams) {
      try {
        const channels = await this.client.getChannels(team.id);
        for (const teamsChannel of channels) {
          allTeamChannels.push({
            team,
            teamsChannel,
            externalId: `${team.id}:${teamsChannel.id}`,
          });
        }
      } catch (error) {
        console.error(`Error getting channels for team ${team.id}:`, error);
      }
    }

    if (allTeamChannels.length === 0) {
      return { teams: teams.length, channels: 0 };
    }

    // Batch optimization: Query all existing conversations in one call
    const externalIds = allTeamChannels.map((tc) => tc.externalId);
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

    for (const { team, teamsChannel, externalId } of allTeamChannels) {
      const conversationData = {
        title: this.getChannelName(team, teamsChannel),
        metadata: {
          teamId: team.id,
          teamName: team.displayName,
          channelId: teamsChannel.id,
          channelName: teamsChannel.displayName,
          membershipType: teamsChannel.membershipType,
        },
      };

      const existingId = existingByExternalId.get(externalId);
      if (existingId) {
        toUpdate.push({ id: existingId, ...conversationData });
      } else {
        toCreate.push({
          userId: this.userId,
          channelId: channel.id,
          externalId,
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

    return { teams: teams.length, channels: allTeamChannels.length };
  }

  private getChannelName(team: TeamsTeam, channel: TeamsChannel): string {
    const prefix = channel.membershipType === "private" ? "🔒 " : "";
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

      // Get channel for determining message direction
      const channelRecord = await prisma.channel.findFirst({
        where: {
          userId: this.userId,
          type: ChannelType.TEAMS,
          isActive: true,
        },
      });

      // Collect messages from all conversations for batch processing
      const allMessagesToSave: Array<{
        msg: TeamsMessage;
        channelId: string;
        conversationId: string;
      }> = [];

      // Sync messages for each conversation (channel)
      for (const conversation of conversations) {
        try {
          const metadata = conversation.metadata as Record<string, unknown>;
          const teamId = metadata?.teamId as string | undefined;
          const teamsChannelId = metadata?.channelId as string | undefined;

          if (!teamId || !teamsChannelId) {
            console.warn(
              `Missing team/channel ID for conversation ${conversation.id}`,
            );
            continue;
          }

          const messages = await this.client.getMessages(
            teamId,
            teamsChannelId,
            50,
          );

          for (const teamsMessage of messages) {
            // Skip messages older than since date
            if (since && teamsMessage.date < since) {
              continue;
            }

            allMessagesToSave.push({
              msg: teamsMessage,
              channelId: conversation.channelId,
              conversationId: conversation.id,
            });
          }
        } catch (error) {
          console.error(
            `Error syncing messages for conversation ${conversation.id}:`,
            error,
          );
          result.errors++;
        }
      }

      // Batch save all messages
      if (allMessagesToSave.length > 0) {
        const saveResult = await this.batchSaveMessages(
          allMessagesToSave,
          channelRecord?.accountId,
        );
        result.synced = saveResult.synced;
        result.errors += saveResult.errors;
      }
    } catch (error) {
      console.error("Error during Teams sync:", error);
      throw error;
    }

    return result;
  }

  /**
   * Batch save messages to avoid N+1 queries
   * Was: 2 queries per message (findFirst + create)
   * Now: 1 batch query + 1 transaction for all messages
   */
  private async batchSaveMessages(
    messages: Array<{
      msg: TeamsMessage;
      channelId: string;
      conversationId: string;
    }>,
    currentUserAccountId?: string | null,
  ): Promise<{ synced: number; errors: number }> {
    const result = { synced: 0, errors: 0 };

    if (messages.length === 0) {
      return result;
    }

    try {
      // Step 1: Batch query for existing messages
      const externalIds = messages.map((m) => m.msg.id);
      const conversationIds = [
        ...new Set(messages.map((m) => m.conversationId)),
      ];

      const existingMessages = await prisma.message.findMany({
        where: {
          conversationId: { in: conversationIds },
          externalId: { in: externalIds },
        },
        select: { id: true, externalId: true, conversationId: true },
      });

      // Create lookup set: conversationId-externalId (for skip check)
      const existingSet = new Set(
        existingMessages.map((m) => `${m.conversationId}-${m.externalId}`),
      );

      // Step 2: Filter out existing messages and prepare creates
      const toCreate: Array<{
        userId: string;
        channelId: string;
        conversationId: string;
        externalId: string;
        from: string;
        content: string;
        direction: MessageDirection;
        sentAt: Date;
        metadata: object;
      }> = [];

      for (const { msg, channelId, conversationId } of messages) {
        // Skip if already exists
        if (existingSet.has(`${conversationId}-${msg.id}`)) {
          continue;
        }

        const isFromMe = currentUserAccountId === msg.fromUserId;

        toCreate.push({
          userId: this.userId,
          channelId,
          conversationId,
          externalId: msg.id,
          from: msg.from,
          content:
            msg.bodyContentType === "html" ? htmlToText(msg.body) : msg.body,
          direction: isFromMe
            ? MessageDirection.OUTBOUND
            : MessageDirection.INBOUND,
          sentAt: msg.date,
          metadata: {
            teamId: msg.teamId,
            teamsChannelId: msg.channelId,
            fromUserId: msg.fromUserId,
            replyToId: msg.replyToId,
            mentions: msg.mentions,
            bodyContentType: msg.bodyContentType,
            attachments: msg.attachments,
          },
        });
      }

      // Step 3: Batch create new messages
      if (toCreate.length > 0) {
        await prisma.message.createMany({
          data: toCreate,
          skipDuplicates: true,
        });
      }

      result.synced = toCreate.length;
    } catch (error) {
      console.error("Error batch saving Teams messages:", error);
      result.errors = messages.length;
    }

    return result;
  }

  async sendMessage(conversationId: string, text: string): Promise<void> {
    await this.client.initialize();

    // Get conversation metadata
    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
    });

    if (!conversation) {
      throw new Error("Conversation not found");
    }

    const metadata = conversation.metadata as any;
    const teamId = metadata?.teamId;
    const teamsChannelId = metadata?.channelId;

    if (!teamId || !teamsChannelId) {
      throw new Error("Missing team or channel ID in conversation metadata");
    }

    const messageId = await this.client.sendMessage(
      teamId,
      teamsChannelId,
      text,
    );

    // Save the sent message
    await prisma.message.create({
      data: {
        userId: this.userId,
        channelId: conversation.channelId,
        conversationId,
        externalId: messageId,
        from: "You",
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
        console.error("[Teams] Polling error:", error);
      }
    };

    // Initial sync
    await poll();

    // Set up interval
    setInterval(poll, pollInterval);
  }
}
