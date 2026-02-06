/**
 * Message Service with At-Rest Encryption
 *
 * This service wraps Prisma message operations to automatically
 * encrypt content before storage and decrypt on retrieval.
 *
 * Security: All message content is encrypted using AES-256-GCM
 * with the server's ENCRYPTION_KEY before being stored in PostgreSQL.
 */

import { prisma } from "./prisma";
import { Prisma, Message, MessageDirection } from "@prisma/client";
import {
  encryptMessageContent,
  encryptMessage,
  decryptMessage,
} from "../security/encryption";

// Type for message with decrypted content
export type DecryptedMessage = Message & {
  _decrypted?: boolean;
};

/**
 * Create a message with encrypted content
 */
export async function createMessage(
  data: Omit<Prisma.MessageCreateInput, "content" | "htmlContent"> & {
    content: string;
    htmlContent?: string | null;
  },
): Promise<Message> {
  const encrypted = await encryptMessage({
    content: data.content,
    htmlContent: data.htmlContent,
  });

  return prisma.message.create({
    data: {
      ...data,
      content: encrypted.content,
      htmlContent: encrypted.htmlContent,
    },
  });
}

/**
 * Create many messages with encrypted content
 */
export async function createManyMessages(
  messages: Array<{
    userId: string;
    channelId: string;
    conversationId: string;
    externalId: string;
    from: string;
    content: string;
    htmlContent?: string | null;
    attachments?: Prisma.InputJsonValue;
    direction?: MessageDirection;
    isRead?: boolean;
    sentAt: Date;
    metadata?: Prisma.InputJsonValue;
    isEncrypted?: boolean;
  }>,
): Promise<Prisma.BatchPayload> {
  const encryptedMessages = await Promise.all(
    messages.map(async (msg) => {
      const encrypted = await encryptMessage({
        content: msg.content,
        htmlContent: msg.htmlContent,
      });
      return {
        ...msg,
        content: encrypted.content,
        htmlContent: encrypted.htmlContent,
      };
    }),
  );

  return prisma.message.createMany({
    data: encryptedMessages,
    skipDuplicates: true,
  });
}

/**
 * Find a message by ID and decrypt content
 */
export async function findMessage(
  id: string,
  include?: Prisma.MessageInclude,
): Promise<DecryptedMessage | null> {
  const message = await prisma.message.findUnique({
    where: { id },
    include,
  });

  if (!message) return null;

  const decrypted = await decryptMessage({
    content: message.content,
    htmlContent: message.htmlContent,
  });

  return {
    ...message,
    content: decrypted.content,
    htmlContent: decrypted.htmlContent,
    _decrypted: true,
  };
}

/**
 * Find many messages and decrypt content
 */
export async function findMessages(
  args: Prisma.MessageFindManyArgs,
): Promise<DecryptedMessage[]> {
  const messages = await prisma.message.findMany(args);

  return Promise.all(
    messages.map(async (message) => {
      const decrypted = await decryptMessage({
        content: message.content,
        htmlContent: message.htmlContent,
      });

      return {
        ...message,
        content: decrypted.content,
        htmlContent: decrypted.htmlContent,
        _decrypted: true,
      };
    }),
  );
}

/**
 * Update a message with encrypted content
 */
export async function updateMessage(
  id: string,
  data: Partial<{
    content: string;
    htmlContent: string | null;
    isRead: boolean;
    metadata: Prisma.InputJsonValue;
  }>,
): Promise<Message> {
  const updateData: Prisma.MessageUpdateInput = {};

  if (data.content !== undefined) {
    updateData.content = await encryptMessageContent(data.content);
  }
  if (data.htmlContent !== undefined) {
    updateData.htmlContent = data.htmlContent
      ? await encryptMessageContent(data.htmlContent)
      : null;
  }
  if (data.isRead !== undefined) {
    updateData.isRead = data.isRead;
  }
  if (data.metadata !== undefined) {
    updateData.metadata = data.metadata;
  }

  return prisma.message.update({
    where: { id },
    data: updateData,
  });
}

/**
 * Delete a message
 */
export async function deleteMessage(id: string): Promise<Message> {
  return prisma.message.delete({
    where: { id },
  });
}

/**
 * Delete many messages (for retention policy)
 */
export async function deleteMessagesOlderThan(
  days: number,
  userId?: string,
): Promise<Prisma.BatchPayload> {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - days);

  return prisma.message.deleteMany({
    where: {
      sentAt: { lt: cutoffDate },
      ...(userId && { userId }),
    },
  });
}

/**
 * Count messages for a conversation
 */
export async function countMessages(
  conversationId: string,
  unreadOnly = false,
): Promise<number> {
  return prisma.message.count({
    where: {
      conversationId,
      ...(unreadOnly && { isRead: false }),
    },
  });
}

/**
 * Mark messages as read
 */
export async function markMessagesAsRead(
  conversationId: string,
  userId: string,
): Promise<Prisma.BatchPayload> {
  return prisma.message.updateMany({
    where: {
      conversationId,
      userId,
      isRead: false,
    },
    data: { isRead: true },
  });
}

/**
 * Search messages (searches encrypted content - requires decryption)
 * Note: This is inefficient for large datasets. Consider using
 * a search index for production use.
 */
export async function searchMessages(
  userId: string,
  query: string,
  limit = 50,
): Promise<DecryptedMessage[]> {
  // Get all messages for user (paginated in production)
  const messages = await prisma.message.findMany({
    where: { userId },
    orderBy: { sentAt: "desc" },
    take: 1000, // Limit for performance
  });

  // Decrypt and filter
  const results: DecryptedMessage[] = [];
  const queryLower = query.toLowerCase();

  for (const message of messages) {
    if (results.length >= limit) break;

    const decrypted = await decryptMessage({
      content: message.content,
      htmlContent: message.htmlContent,
    });

    if (
      decrypted.content.toLowerCase().includes(queryLower) ||
      decrypted.htmlContent?.toLowerCase().includes(queryLower)
    ) {
      results.push({
        ...message,
        content: decrypted.content,
        htmlContent: decrypted.htmlContent,
        _decrypted: true,
      });
    }
  }

  return results;
}

/**
 * Migrate unencrypted messages to encrypted format
 * Run this as a background job to encrypt existing messages
 */
export async function migrateUnencryptedMessages(
  batchSize = 100,
): Promise<{ migrated: number; errors: number }> {
  let migrated = 0;
  let errors = 0;
  let hasMore = true;

  while (hasMore) {
    // Find unencrypted messages (don't start with encryption prefix)
    const messages = await prisma.message.findMany({
      where: {
        NOT: {
          content: { startsWith: "enc:v1:" },
        },
      },
      take: batchSize,
    });

    if (messages.length === 0) {
      hasMore = false;
      break;
    }

    for (const message of messages) {
      try {
        const encrypted = await encryptMessage({
          content: message.content,
          htmlContent: message.htmlContent,
        });

        await prisma.message.update({
          where: { id: message.id },
          data: {
            content: encrypted.content,
            htmlContent: encrypted.htmlContent,
          },
        });

        migrated++;
      } catch (error) {
        console.error(`Failed to migrate message ${message.id}:`, error);
        errors++;
      }
    }

    console.log(`Migrated ${migrated} messages, ${errors} errors`);
  }

  return { migrated, errors };
}
