import { prisma } from "@/lib/db/prisma";
import { MessageDirection, ChannelType } from "@prisma/client";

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

  async syncWithDesktop(
    messages: IMessageData[],
    chats: IMessageChatData[],
  ): Promise<SyncResult> {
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
            name: "iMessage",
            accountId: "local", // Using 'local' since iMessage is device-specific
            isActive: true,
          },
        });
      }

      // Batch sync conversations (was: N upserts, now: 1 query + 1 transaction)
      if (chats.length > 0) {
        const chatExternalIds = chats.map((c) => c.id);
        const existingConversations = await prisma.conversation.findMany({
          where: {
            channelId: channel.id,
            externalId: { in: chatExternalIds },
          },
          select: { id: true, externalId: true },
        });

        const existingByExternalId = new Map(
          existingConversations.map((c) => [c.externalId, c.id]),
        );

        const toCreate: Array<{
          userId: string;
          channelId: string;
          externalId: string;
          title: string;
          lastMessageAt: Date | null;
          metadata: object;
        }> = [];

        const toUpdate: Array<{
          id: string;
          title: string;
          lastMessageAt: Date | null;
          metadata: object;
        }> = [];

        for (const chat of chats) {
          const displayName = this.getConversationDisplayName(chat);
          const conversationData = {
            title: displayName,
            lastMessageAt: chat.lastMessageDate || null,
            metadata: { participants: chat.participants },
          };

          const existingId = existingByExternalId.get(chat.id);
          if (existingId) {
            toUpdate.push({ id: existingId, ...conversationData });
          } else {
            toCreate.push({
              userId: this.userId,
              channelId: channel.id,
              externalId: chat.id,
              ...conversationData,
            });
          }
        }

        // Execute batch operations
        await prisma.$transaction(async (tx) => {
          if (toCreate.length > 0) {
            await tx.conversation.createMany({
              data: toCreate,
              skipDuplicates: true,
            });
          }

          // Execute updates in parallel for better performance
          await Promise.all(
            toUpdate.map((update) =>
              tx.conversation.update({
                where: { id: update.id },
                data: {
                  title: update.title,
                  lastMessageAt: update.lastMessageAt,
                  metadata: update.metadata,
                },
              }),
            ),
          );
        });

        result.conversations = chats.length;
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

      conversations.forEach((conv) => {
        conversationMap.set(conv.externalId, conv.id);
      });

      // Batch sync messages (was: 2 queries per message, now: 1 query + 1 transaction)
      if (messages.length > 0) {
        const messagesToSave: Array<{
          message: IMessageData;
          channelId: string;
          conversationId: string;
        }> = [];

        for (const message of messages) {
          const conversationId = conversationMap.get(message.chatId);
          if (!conversationId) {
            console.warn(
              "Conversation not found for message chat ID:",
              message.chatId,
            );
            continue;
          }
          messagesToSave.push({
            message,
            channelId: channel.id,
            conversationId,
          });
        }

        const saveResult = await this.batchSaveMessages(messagesToSave);
        result.synced = saveResult.synced;
        result.errors += saveResult.errors;
      }

      // Update last sync timestamp
      await prisma.channel.update({
        where: { id: channel.id },
        data: { lastSyncAt: new Date() },
      });
    } catch (error) {
      console.error("iMessage sync error:", error);
      throw error;
    }

    return result;
  }

  private getConversationDisplayName(chat: IMessageChatData): string {
    // Format phone numbers and create display names
    const formattedParticipants = chat.participants.map((p) => {
      // Check if it's an email
      if (p.includes("@")) {
        return p;
      }
      // Format phone numbers
      return this.formatPhoneDisplay(p);
    });

    if (formattedParticipants.length === 0) {
      return "Unknown";
    } else if (formattedParticipants.length === 1) {
      return formattedParticipants[0];
    } else {
      // Group chat
      return `Group: ${formattedParticipants.slice(0, 3).join(", ")}${
        formattedParticipants.length > 3
          ? ` +${formattedParticipants.length - 3}`
          : ""
      }`;
    }
  }

  private formatPhoneDisplay(phone: string): string {
    // Remove country code for display
    const cleaned = phone.replace(/^\+1/, "").replace(/^\+/, "");

    // Format US phone numbers
    if (cleaned.length === 10 && /^\d+$/.test(cleaned)) {
      return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6)}`;
    }

    return cleaned;
  }

  /**
   * Batch save messages to avoid N+1 queries
   * Was: 2 queries per message (findFirst + update/create)
   * Now: 1 batch query + 1 transaction for all messages
   */
  private async batchSaveMessages(
    messagesToSave: Array<{
      message: IMessageData;
      channelId: string;
      conversationId: string;
    }>,
  ): Promise<{ synced: number; errors: number }> {
    const result = { synced: 0, errors: 0 };

    if (messagesToSave.length === 0) {
      return result;
    }

    try {
      // Step 1: Batch query for existing messages
      const externalIds = messagesToSave.map((m) => m.message.id);
      const channelIds = [...new Set(messagesToSave.map((m) => m.channelId))];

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

      // Step 2: Separate into creates and updates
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

      for (const { message, channelId, conversationId } of messagesToSave) {
        const isInbound = !message.isFromMe;
        const messageData = {
          from: message.sender,
          content: message.text,
          direction: message.isFromMe
            ? MessageDirection.OUTBOUND
            : MessageDirection.INBOUND,
          isRead: !isInbound, // AppMeee read status - INBOUND starts unread, OUTBOUND is read
          platformIsRead: true, // iMessage doesn't provide read status in the database
          sentAt: message.date,
          metadata: {
            attachments: message.attachments,
          },
        };

        const existingId = existingMap.get(`${channelId}-${message.id}`);
        if (existingId) {
          toUpdate.push({ id: existingId, ...messageData });
        } else {
          toCreate.push({
            userId: this.userId,
            channelId,
            conversationId,
            externalId: message.id,
            ...messageData,
          });
        }
      }

      // Step 3: Execute batch operations in a transaction
      await prisma.$transaction(async (tx) => {
        if (toCreate.length > 0) {
          await tx.message.createMany({
            data: toCreate,
            skipDuplicates: true,
          });
        }

        // Execute updates in parallel for better performance
        await Promise.all(
          toUpdate.map((update) =>
            tx.message.update({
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
            }),
          ),
        );
      });

      result.synced = messagesToSave.length;
    } catch (error) {
      console.error("Error batch saving iMessage messages:", error);
      result.errors = messagesToSave.length;
    }

    return result;
  }

  async sendMessage(
    conversationId: string,
    recipient: string,
    text: string,
  ): Promise<{ success: boolean; error?: string }> {
    // This method would be called when sending messages through the desktop app
    // The actual sending happens via AppleScript in the desktop app

    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { channel: true },
    });

    if (!conversation) {
      return { success: false, error: "Conversation not found" };
    }

    // Save the outbound message
    await prisma.message.create({
      data: {
        userId: this.userId,
        channelId: conversation.channelId,
        conversationId: conversation.id,
        externalId: `sent-${Date.now()}`, // Temporary ID until desktop confirms
        from: "Me",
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
