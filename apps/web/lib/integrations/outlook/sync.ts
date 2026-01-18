import { OutlookClient, OutlookMessage } from './client';
import { prisma } from '@/lib/db/prisma';
import { MessageDirection, ChannelType } from '@prisma/client';
import { auditLogger } from '@/lib/monitoring/audit-logger';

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
      // Fetch messages from Outlook
      const messages = await this.client.listMessages('inbox', 100);

      // Filter by since date if provided
      const filteredMessages = since
        ? messages.filter(m => m.date > since)
        : messages;

      // Process each message
      for (const outlookMessage of filteredMessages) {
        try {
          await this.saveMessage(outlookMessage);
          result.synced++;
        } catch (error) {
          console.error(`Error saving Outlook message ${outlookMessage.id}:`, error);
          result.errors++;
        }
      }

      // Update last sync timestamp
      const channel = await prisma.channel.findFirst({
        where: {
          userId: this.userId,
          type: ChannelType.OUTLOOK,
          isActive: true,
        },
      });

      if (channel) {
        await prisma.channel.update({
          where: { id: channel.id },
          data: { lastSyncAt: new Date() },
        });
      }

      // Log successful sync
      await auditLogger.log({
        userId: this.userId,
        action: 'CHANNEL_CONNECTED',
        level: 'INFO',
        message: `Outlook sync completed: ${result.synced} messages synced, ${result.errors} errors`,
        metadata: {
          channelType: 'OUTLOOK',
          synced: result.synced,
          errors: result.errors,
        },
      });

    } catch (error) {
      console.error('Outlook sync error:', error);

      // Log sync error
      await auditLogger.logError(
        'CHANNEL_ERROR',
        `Outlook sync failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        error instanceof Error ? error : undefined,
        { channelType: 'OUTLOOK' }
      );

      throw error;
    }

    return result;
  }

  private async saveMessage(outlookMessage: OutlookMessage): Promise<void> {
    // Get channel
    const channel = await prisma.channel.findFirst({
      where: {
        userId: this.userId,
        type: ChannelType.OUTLOOK,
      },
    });

    if (!channel) {
      throw new Error('Outlook channel not found');
    }

    // Get or create conversation based on conversationId
    let conversation = await prisma.conversation.findFirst({
      where: {
        channelId: channel.id,
        externalId: outlookMessage.conversationId,
      },
    });

    if (!conversation) {
      conversation = await prisma.conversation.create({
        data: {
          userId: this.userId,
          channelId: channel.id,
          externalId: outlookMessage.conversationId,
          title: outlookMessage.subject,
          lastMessageAt: outlookMessage.date,
        },
      });
    }

    // Check if message already exists
    const existingMessage = await prisma.message.findFirst({
      where: {
        channelId: channel.id,
        externalId: outlookMessage.id,
      },
    });

    if (existingMessage) {
      // Update existing message
      await prisma.message.update({
        where: { id: existingMessage.id },
        data: {
          content: outlookMessage.bodyContentType === 'html'
            ? outlookMessage.preview
            : outlookMessage.body,
          htmlContent: outlookMessage.bodyContentType === 'html'
            ? outlookMessage.body
            : undefined,
          isRead: outlookMessage.isRead, // Sync Outlook read status to AppMeee for email
          platformIsRead: outlookMessage.isRead, // Store original Outlook status
          metadata: {
            conversationId: outlookMessage.conversationId,
            hasAttachments: outlookMessage.hasAttachments,
            attachments: outlookMessage.attachments,
          },
        },
      });
    } else {
      // Create new message
      await prisma.message.create({
        data: {
          userId: this.userId,
          channelId: channel.id,
          conversationId: conversation.id,
          externalId: outlookMessage.id,
          from: outlookMessage.from,
          content: outlookMessage.bodyContentType === 'html'
            ? outlookMessage.preview
            : outlookMessage.body,
          htmlContent: outlookMessage.bodyContentType === 'html'
            ? outlookMessage.body
            : undefined,
          attachments: outlookMessage.attachments.map(att => att.name),
          direction: MessageDirection.INBOUND,
          isRead: outlookMessage.isRead, // Sync Outlook read status to AppMeee for email
          platformIsRead: outlookMessage.isRead, // Store original Outlook status
          sentAt: outlookMessage.date,
          metadata: {
            to: outlookMessage.to,
            cc: outlookMessage.cc,
            subject: outlookMessage.subject,
            conversationId: outlookMessage.conversationId,
            hasAttachments: outlookMessage.hasAttachments,
          },
        },
      });

      // Update conversation last message time
      await prisma.conversation.update({
        where: { id: conversation.id },
        data: {
          lastMessageAt: outlookMessage.date,
          isRead: outlookMessage.isRead,
        },
      });
    }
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
        console.error('Outlook realtime sync error:', error);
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
      throw new Error('Message not found');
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
