import { GmailClient, GmailMessage } from './client';
import { prisma } from '@/lib/db/prisma';
import { MessageDirection, ChannelType } from '@prisma/client';
import { auditLogger } from '@/lib/monitoring/audit-logger';

interface SyncResult {
  synced: number;
  errors: number;
}

export class GmailSyncService {
  private client: GmailClient;
  private userId: string;

  constructor(userId: string) {
    this.userId = userId;
    this.client = new GmailClient(userId);
  }

  async syncMessages(since?: Date): Promise<SyncResult> {
    const result: SyncResult = { synced: 0, errors: 0 };

    try {
      await this.client.initialize();

      // Get the channel to find existing messages
      const channel = await prisma.channel.findFirst({
        where: {
          userId: this.userId,
          type: ChannelType.GMAIL,
          isActive: true,
        },
      });

      if (!channel) {
        throw new Error('Gmail channel not found');
      }

      // Build query based on since date
      let query = 'in:inbox';
      if (since) {
        const dateString = since.toISOString().split('T')[0];
        query += ` after:${dateString}`;
      }

      // Step 1: Get message IDs only (1 API call)
      const messageIds = await this.client.listMessageIds(query, 100);

      if (messageIds.length === 0) {
        return result;
      }

      // Step 2: Check which messages already exist in our database (bulk query)
      const existingMessages = await prisma.message.findMany({
        where: {
          channelId: channel.id,
          externalId: { in: messageIds.map(m => m.id) },
        },
        select: { externalId: true },
      });

      const existingIds = new Set(existingMessages.map(m => m.externalId));

      // Step 3: Only fetch full content for NEW messages
      const newMessageIds = messageIds.filter(m => !existingIds.has(m.id));

      console.log(`[Gmail] Found ${messageIds.length} messages, ${newMessageIds.length} are new`);

      if (newMessageIds.length === 0) {
        return result;
      }

      // Step 4: Fetch new messages in parallel batches (limited concurrency)
      const newMessages = await this.client.getMessagesBatch(
        newMessageIds.map(m => m.id),
        10 // Fetch 10 at a time
      );

      // Step 5: Save each new message
      for (const gmailMessage of newMessages) {
        try {
          await this.saveMessage(gmailMessage);
          result.synced++;
        } catch (error) {
          console.error(`Error saving Gmail message ${gmailMessage.id}:`, error);
          result.errors++;
        }
      }

      // Update last sync timestamp (reuse channel from earlier)
      await prisma.channel.update({
        where: { id: channel.id },
        data: { lastSyncAt: new Date() },
      });

      // Log successful sync
      await auditLogger.log({
        userId: this.userId,
        action: 'CHANNEL_CONNECTED',
        level: 'INFO',
        message: `Gmail sync completed: ${result.synced} messages synced, ${result.errors} errors`,
        metadata: {
          channelType: 'GMAIL',
          synced: result.synced,
          errors: result.errors,
        },
      });

    } catch (error) {
      console.error('Gmail sync error:', error);

      // Log sync error
      await auditLogger.logError(
        'CHANNEL_ERROR',
        `Gmail sync failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        error instanceof Error ? error : undefined,
        { channelType: 'GMAIL' }
      );

      throw error;
    }

    return result;
  }

  private async saveMessage(gmailMessage: GmailMessage): Promise<void> {
    // Get or create channel
    const channel = await prisma.channel.findFirst({
      where: {
        userId: this.userId,
        type: ChannelType.GMAIL,
      },
    });

    if (!channel) {
      throw new Error('Gmail channel not found');
    }

    // Get or create conversation
    let conversation = await prisma.conversation.findFirst({
      where: {
        channelId: channel.id,
        externalId: gmailMessage.threadId,
      },
    });

    if (!conversation) {
      conversation = await prisma.conversation.create({
        data: {
          userId: this.userId,
          channelId: channel.id,
          externalId: gmailMessage.threadId,
          title: gmailMessage.subject,
          lastMessageAt: gmailMessage.date,
        },
      });
    }

    // Check if message already exists
    const existingMessage = await prisma.message.findFirst({
      where: {
        channelId: channel.id,
        externalId: gmailMessage.id,
      },
    });

    const gmailIsRead = !gmailMessage.labels.includes('UNREAD');

    if (existingMessage) {
      // Update existing message
      await prisma.message.update({
        where: { id: existingMessage.id },
        data: {
          content: gmailMessage.body,
          htmlContent: gmailMessage.body, // Gmail body is often HTML
          isRead: gmailIsRead, // Sync Gmail read status to AppMeee for email
          platformIsRead: gmailIsRead, // Store original Gmail status
          metadata: {
            threadId: gmailMessage.threadId,
            labels: gmailMessage.labels,
            attachments: gmailMessage.attachments,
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
          externalId: gmailMessage.id,
          from: gmailMessage.from,
          content: gmailMessage.body,
          htmlContent: gmailMessage.body,
          attachments: gmailMessage.attachments,
          direction: MessageDirection.INBOUND,
          isRead: gmailIsRead, // Sync Gmail read status to AppMeee for email
          platformIsRead: gmailIsRead, // Store original Gmail status
          sentAt: gmailMessage.date,
          metadata: {
            to: gmailMessage.to,
            cc: gmailMessage.cc,    // Include CC recipients
            subject: gmailMessage.subject,
            labels: gmailMessage.labels,
          },
        },
      });

      // Update conversation last message time
      await prisma.conversation.update({
        where: { id: conversation.id },
        data: {
          lastMessageAt: gmailMessage.date,
          isRead: !gmailMessage.labels.includes('UNREAD'),
        },
      });
    }
  }

  /**
   * @deprecated Don't use in serverless - intervals don't work properly
   * Background sync is handled by frontend polling (useBackgroundSync hook)
   * For production real-time, use Gmail Push Notifications (Pub/Sub)
   */
  async startRealtimeSync(): Promise<void> {
    console.warn('[Gmail] startRealtimeSync is deprecated - use frontend polling instead');
    // Removed: setInterval loops that caused excessive API usage
    // Background sync is now handled by:
    // 1. Frontend: useBackgroundSync hook (every 5 minutes)
    // 2. Production: Gmail Pub/Sub push notifications (recommended)
  }

  async markMessageAsRead(messageId: string): Promise<void> {
    // Find the message in our database
    const message = await prisma.message.findFirst({
      where: {
        externalId: messageId,
        channel: {
          userId: this.userId,
          type: ChannelType.GMAIL,
        },
      },
      include: {
        conversation: true,
      },
    });

    if (!message) {
      throw new Error('Message not found');
    }

    // Mark as read in Gmail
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

  async sendReply(messageId: string, replyContent: string): Promise<void> {
    // Get original message with metadata
    const originalMessage = await prisma.message.findFirst({
      where: {
        externalId: messageId,
        channel: {
          userId: this.userId,
          type: ChannelType.GMAIL,
        },
      },
    });

    if (!originalMessage || !originalMessage.metadata) {
      throw new Error('Original message not found');
    }

    const metadata = originalMessage.metadata as any;
    const subject = metadata.subject || 'No Subject';
    const to = metadata.to || originalMessage.from;

    // Send reply via Gmail
    const sentMessageId = await this.client.sendMessage(
      originalMessage.from,
      `Re: ${subject}`,
      replyContent
    );

    // Save sent message to database
    await prisma.message.create({
      data: {
        userId: this.userId,
        channelId: originalMessage.channelId,
        conversationId: originalMessage.conversationId,
        externalId: sentMessageId,
        from: to,
        content: replyContent,
        direction: MessageDirection.OUTBOUND,
        isRead: true,
        sentAt: new Date(),
        metadata: {
          inReplyTo: messageId,
          subject: `Re: ${subject}`,
        },
      },
    });
  }
}