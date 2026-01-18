import { prisma } from '@/lib/db/prisma';
import { MessageDirection, ChannelType } from '@prisma/client';

interface SyncResult {
  synced: number;
  errors: number;
  conversations: number;
}

interface IMessageData {
  id: string;
  text: string;
  date: Date;
  isFromMe: boolean;
  sender: string;
  chatId: string;
  attachments?: string[];
}

interface IMessageChatData {
  id: string;
  participants: string[];
  lastMessage?: string;
  lastMessageDate?: Date;
}

export class IMessageSyncService {
  private userId: string;

  constructor(userId: string) {
    this.userId = userId;
  }

  async syncWithDesktop(messages: IMessageData[], chats: IMessageChatData[]): Promise<SyncResult> {
    const result: SyncResult = { synced: 0, errors: 0, conversations: 0 };

    try {
      // Get or create iMessage channel
      let channel = await prisma.channel.findFirst({
        where: {
          userId: this.userId,
          type: ChannelType.IMESSAGE,
          isActive: true,
        },
      });

      if (!channel) {
        // Create iMessage channel
        channel = await prisma.channel.create({
          data: {
            userId: this.userId,
            type: ChannelType.IMESSAGE,
            name: 'iMessage',
            accountId: 'local', // Using 'local' since iMessage is device-specific
            isActive: true,
          },
        });
      }

      // Sync conversations
      for (const chat of chats) {
        try {
          const displayName = this.getConversationDisplayName(chat);

          await prisma.conversation.upsert({
            where: {
              channelId_externalId: {
                channelId: channel.id,
                externalId: chat.id,
              },
            },
            update: {
              title: displayName,
              lastMessageAt: chat.lastMessageDate,
              metadata: {
                participants: chat.participants,
              },
            },
            create: {
              userId: this.userId,
              channelId: channel.id,
              externalId: chat.id,
              title: displayName,
              lastMessageAt: chat.lastMessageDate,
              metadata: {
                participants: chat.participants,
              },
            },
          });

          result.conversations++;
        } catch (error) {
          console.error(`Error syncing iMessage conversation ${chat.id}:`, error);
          result.errors++;
        }
      }

      // Map messages to conversations
      const conversationMap = new Map<string, string>();
      const conversations = await prisma.conversation.findMany({
        where: {
          channel: {
            userId: this.userId,
            type: ChannelType.IMESSAGE,
            isActive: true,
          },
        },
      });

      conversations.forEach(conv => {
        conversationMap.set(conv.externalId, conv.id);
      });

      // Sync messages
      for (const message of messages) {
        try {
          const conversationId = conversationMap.get(message.chatId);
          if (!conversationId) {
            console.warn(`Conversation not found for message chat ID: ${message.chatId}`);
            continue;
          }

          await this.saveMessage(message, channel.id, conversationId);
          result.synced++;
        } catch (error) {
          console.error(`Error saving iMessage ${message.id}:`, error);
          result.errors++;
        }
      }

      // Update last sync timestamp
      await prisma.channel.update({
        where: { id: channel.id },
        data: { lastSyncAt: new Date() },
      });
    } catch (error) {
      console.error('iMessage sync error:', error);
      throw error;
    }

    return result;
  }

  private getConversationDisplayName(chat: IMessageChatData): string {
    // Format phone numbers and create display names
    const formattedParticipants = chat.participants.map(p => {
      // Check if it's an email
      if (p.includes('@')) {
        return p;
      }
      // Format phone numbers
      return this.formatPhoneDisplay(p);
    });

    if (formattedParticipants.length === 0) {
      return 'Unknown';
    } else if (formattedParticipants.length === 1) {
      return formattedParticipants[0];
    } else {
      // Group chat
      return `Group: ${formattedParticipants.slice(0, 3).join(', ')}${
        formattedParticipants.length > 3 ? ` +${formattedParticipants.length - 3}` : ''
      }`;
    }
  }

  private formatPhoneDisplay(phone: string): string {
    // Remove country code for display
    const cleaned = phone.replace(/^\+1/, '').replace(/^\+/, '');

    // Format US phone numbers
    if (cleaned.length === 10 && /^\d+$/.test(cleaned)) {
      return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
    }

    return cleaned;
  }

  private async saveMessage(
    message: IMessageData,
    channelId: string,
    conversationId: string
  ): Promise<void> {
    // Check if message already exists
    const existingMessage = await prisma.message.findFirst({
      where: {
        channelId,
        externalId: message.id,
      },
    });

    const isInbound = !message.isFromMe;
    const messageData = {
      from: message.sender,
      content: message.text,
      direction: message.isFromMe ? MessageDirection.OUTBOUND : MessageDirection.INBOUND,
      isRead: !isInbound, // AppMeee read status - INBOUND starts unread, OUTBOUND is read
      platformIsRead: true, // iMessage doesn't provide read status in the database
      sentAt: message.date,
      metadata: {
        attachments: message.attachments,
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
          externalId: message.id,
          ...messageData,
        },
      });
    }
  }

  async sendMessage(
    conversationId: string,
    recipient: string,
    text: string
  ): Promise<{ success: boolean; error?: string }> {
    // This method would be called when sending messages through the desktop app
    // The actual sending happens via AppleScript in the desktop app

    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { channel: true },
    });

    if (!conversation) {
      return { success: false, error: 'Conversation not found' };
    }

    // Save the outbound message
    await prisma.message.create({
      data: {
        userId: this.userId,
        channelId: conversation.channelId,
        conversationId: conversation.id,
        externalId: `sent-${Date.now()}`, // Temporary ID until desktop confirms
        from: 'Me',
        content: text,
        direction: MessageDirection.OUTBOUND,
        isRead: true,
        sentAt: new Date(),
        metadata: {
          recipient,
          pending: true, // Mark as pending until desktop confirms
        },
      },
    });

    return { success: true };
  }

  async getDesktopConnectionStatus(): Promise<{
    connected: boolean;
    permissions?: {
      hasFullDiskAccess: boolean;
      hasAutomationPermission: boolean;
    };
  }> {
    // This would check if the desktop app is connected
    // For now, returning a placeholder
    return {
      connected: false,
    };
  }
}