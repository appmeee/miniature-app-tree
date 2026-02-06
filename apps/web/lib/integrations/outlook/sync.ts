import { OutlookClient, OutlookMessage } from "./client";
import { prisma } from "@/lib/db/prisma";
import { MessageDirection, ChannelType } from "@prisma/client";
import { auditLogger } from "@/lib/monitoring/audit-logger";

interface SyncResult {
  synced: number;
  errors: number;
}

export class OutlookSyncService {
  private client: OutlookClient;
  private userId: string;

  constructor(userId: string) {
    this.userId = userId;
    this.client = new OutlookClient(userId);
  }

  async syncMessages(since?: Date): Promise<SyncResult> {
    const result: SyncResult = { synced: 0, errors: 0 };

    try {
      // Get channel first (needed for all operations)
      const channel = await prisma.channel.findFirst({
        where: {
          userId: this.userId,
          type: ChannelType.OUTLOOK,
          isActive: true,
        },
      });

      if (!channel) {
        throw new Error("Outlook channel not found");
      }

      // Fetch messages from Outlook
      const messages = await this.client.listMessages("inbox", 100);

      // Filter by since date if provided
      const filteredMessages = since
        ? messages.filter((m) => m.date > since)
        : messages;

      // Batch save all messages
      if (filteredMessages.length > 0) {
        const saveResult = await this.batchSaveMessages(
          filteredMessages,
          channel.id,
        );
        result.synced = saveResult.synced;
        result.errors = saveResult.errors;
      }

      // Update last sync timestamp
      await prisma.channel.update({
        where: { id: channel.id },
        data: { lastSyncAt: new Date() },
      });

      // Log successful sync
      await auditLogger.log({
        userId: this.userId,
        action: "CHANNEL_CONNECTED",
        level: "INFO",
        message: `Outlook sync completed: ${result.synced} messages synced, ${result.errors} errors`,
        metadata: {
          channelType: "OUTLOOK",
          synced: result.synced,
          errors: result.errors,
        },
      });
    } catch (error) {
      console.error("Outlook sync error:", error);

      // Log sync error
      await auditLogger.logError(
        "CHANNEL_ERROR",
        `Outlook sync failed: ${error instanceof Error ? error.message : "Unknown error"}`,
        error instanceof Error ? error : undefined,
        { channelType: "OUTLOOK" },
      );

      throw error;
    }

    return result;
  }

  /**
   * Batch save messages to avoid N+1 queries
   * Was: 3 queries per message (channel findFirst, conversation findFirst, message findFirst)
   * Now: 2 batch queries + 1 transaction for all messages
   */
  private async batchSaveMessages(
    messages: OutlookMessage[],
    channelId: string,
  ): Promise<{ synced: number; errors: number }> {
    const result = { synced: 0, errors: 0 };

    if (messages.length === 0) {
      return result;
    }

    try {
      // Step 1: Batch query for existing conversations by conversationId
      const conversationExternalIds = [
        ...new Set(messages.map((m) => m.conversationId)),
      ];
      const existingConversations = await prisma.conversation.findMany({
        where: {
          channelId,
          externalId: { in: conversationExternalIds },
        },
        select: { id: true, externalId: true },
      });

      const conversationMap = new Map(
        existingConversations.map((c) => [c.externalId, c.id]),
      );

      // Step 2: Create missing conversations
      const missingConversationIds = conversationExternalIds.filter(
        (id) => !conversationMap.has(id),
      );

      if (missingConversationIds.length > 0) {
        // Group messages by conversationId to get subject for each
        const conversationSubjects = new Map<
          string,
          { subject: string; date: Date }
        >();
        for (const msg of messages) {
          if (missingConversationIds.includes(msg.conversationId)) {
            const existing = conversationSubjects.get(msg.conversationId);
            if (!existing || msg.date > existing.date) {
              conversationSubjects.set(msg.conversationId, {
                subject: msg.subject,
                date: msg.date,
              });
            }
          }
        }

        const conversationsToCreate = missingConversationIds.map(
          (externalId) => ({
            userId: this.userId,
            channelId,
            externalId,
            title: conversationSubjects.get(externalId)?.subject || "Untitled",
            lastMessageAt:
              conversationSubjects.get(externalId)?.date || new Date(),
          }),
        );

        await prisma.conversation.createMany({
          data: conversationsToCreate,
          skipDuplicates: true,
        });

        // Re-fetch to get IDs of newly created conversations
        const newConversations = await prisma.conversation.findMany({
          where: {
            channelId,
            externalId: { in: missingConversationIds },
          },
          select: { id: true, externalId: true },
        });

        for (const conv of newConversations) {
          conversationMap.set(conv.externalId, conv.id);
        }
      }

      // Step 3: Batch query for existing messages
      const messageExternalIds = messages.map((m) => m.id);
      const existingMessages = await prisma.message.findMany({
        where: {
          channelId,
          externalId: { in: messageExternalIds },
        },
        select: { id: true, externalId: true },
      });

      const existingMessageMap = new Map(
        existingMessages.map((m) => [m.externalId, m.id]),
      );

      // Step 4: Separate into creates and updates
      const toCreate: Array<{
        userId: string;
        channelId: string;
        conversationId: string;
        externalId: string;
        from: string;
        content: string;
        htmlContent: string | null;
        attachments: string[];
        direction: MessageDirection;
        isRead: boolean;
        platformIsRead: boolean;
        sentAt: Date;
        metadata: object;
      }> = [];

      const toUpdate: Array<{
        id: string;
        content: string;
        htmlContent: string | null;
        isRead: boolean;
        platformIsRead: boolean;
        metadata: object;
      }> = [];

      const conversationsToUpdate = new Map<
        string,
        { lastMessageAt: Date; isRead: boolean }
      >();

      for (const outlookMessage of messages) {
        const conversationId = conversationMap.get(
          outlookMessage.conversationId,
        );
        if (!conversationId) {
          console.error(
            `Conversation not found for message ${outlookMessage.id}`,
          );
          result.errors++;
          continue;
        }

        const existingId = existingMessageMap.get(outlookMessage.id);

        if (existingId) {
          toUpdate.push({
            id: existingId,
            content:
              outlookMessage.bodyContentType === "html"
                ? outlookMessage.preview
                : outlookMessage.body,
            htmlContent:
              outlookMessage.bodyContentType === "html"
                ? outlookMessage.body
                : null,
            isRead: outlookMessage.isRead,
            platformIsRead: outlookMessage.isRead,
            metadata: {
              conversationId: outlookMessage.conversationId,
              hasAttachments: outlookMessage.hasAttachments,
              attachments: outlookMessage.attachments,
            },
          });
        } else {
          toCreate.push({
            userId: this.userId,
            channelId,
            conversationId,
            externalId: outlookMessage.id,
            from: outlookMessage.from,
            content:
              outlookMessage.bodyContentType === "html"
                ? outlookMessage.preview
                : outlookMessage.body,
            htmlContent:
              outlookMessage.bodyContentType === "html"
                ? outlookMessage.body
                : null,
            attachments: outlookMessage.attachments.map((att) => att.name),
            direction: MessageDirection.INBOUND,
            isRead: outlookMessage.isRead,
            platformIsRead: outlookMessage.isRead,
            sentAt: outlookMessage.date,
            metadata: {
              to: outlookMessage.to,
              cc: outlookMessage.cc,
              subject: outlookMessage.subject,
              conversationId: outlookMessage.conversationId,
              hasAttachments: outlookMessage.hasAttachments,
            },
          });

          // Track conversation updates (only for new messages)
          const existing = conversationsToUpdate.get(conversationId);
          if (!existing || outlookMessage.date > existing.lastMessageAt) {
            conversationsToUpdate.set(conversationId, {
              lastMessageAt: outlookMessage.date,
              isRead: outlookMessage.isRead,
            });
          }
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
              content: update.content,
              htmlContent: update.htmlContent,
              isRead: update.isRead,
              platformIsRead: update.platformIsRead,
              metadata: update.metadata,
            },
          });
        }

        // Update conversation timestamps in parallel
        await Promise.all(
          Array.from(conversationsToUpdate.entries()).map(
            ([conversationId, data]) =>
              tx.conversation.update({
                where: { id: conversationId },
                data: {
                  lastMessageAt: data.lastMessageAt,
                  isRead: data.isRead,
                },
              }),
          ),
        );
      });

      result.synced = toCreate.length + toUpdate.length;
    } catch (error) {
      console.error("Error batch saving Outlook messages:", error);
      result.errors = messages.length;
    }

    return result;
  }

  async startRealtimeSync(): Promise<void> {
    // Set up periodic sync every 1 minute
    // Note: Microsoft Graph also supports webhooks (subscriptions) for real push notifications
    // but that requires a publicly accessible endpoint and additional setup
    setInterval(async () => {
      try {
        const channel = await prisma.channel.findFirst({
          where: {
            userId: this.userId,
            type: ChannelType.OUTLOOK,
          },
          select: { lastSyncAt: true },
        });

        await this.syncMessages(channel?.lastSyncAt || undefined);
      } catch (error) {
        console.error("Outlook realtime sync error:", error);
      }
    }, 60000);
  }

  async markMessageAsRead(messageId: string): Promise<void> {
    // Find the message in our database
    const message = await prisma.message.findFirst({
      where: {
        externalId: messageId,
        channel: {
          userId: this.userId,
          type: ChannelType.OUTLOOK,
        },
      },
      include: {
        conversation: true,
      },
    });

    if (!message) {
      throw new Error("Message not found");
    }

    // Mark as read in Outlook
    await this.client.markAsRead(messageId);

    // Update local database
    await prisma.message.update({
      where: { id: message.id },
      data: { isRead: true },
    });

    // Update conversation read status if this was the latest message
    if (message.conversation) {
      const unreadCount = await prisma.message.count({
        where: {
          conversationId: message.conversationId,
          isRead: false,
        },
      });

      if (unreadCount === 0) {
        await prisma.conversation.update({
          where: { id: message.conversationId },
          data: { isRead: true },
        });
      }
    }
  }
}
