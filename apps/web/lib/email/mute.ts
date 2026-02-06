/**
 * Mute Conversations - Silence specific conversations or senders
 *
 * Features:
 * - Mute a conversation permanently or until a specific date
 * - Mute all conversations from a specific sender
 * - Muted conversations hidden from main inbox
 * - Muted conversations don't trigger notifications
 */

import { prisma } from "@/lib/db/prisma";
import type { MuteType } from "@prisma/client";

export interface MuteOptions {
  conversationId: string;
  userId: string;
  muteType: MuteType;
  mutedUntil?: Date | null; // null = permanent mute
  senderEmail?: string; // Required for SENDER mute type
  senderHandle?: string; // For non-email platforms
  senderPlatform?: string;
  reason?: string;
}

export interface MuteResult {
  success: boolean;
  conversationId: string;
  muteType: MuteType;
  mutedUntil: Date | null;
  affectedConversations?: number; // For sender mutes
}

/**
 * Mute a conversation (thread or sender)
 */
export async function muteConversation(
  options: MuteOptions,
): Promise<MuteResult> {
  const {
    conversationId,
    userId,
    muteType,
    mutedUntil,
    senderEmail,
    senderHandle,
    senderPlatform,
    reason,
  } = options;

  const now = new Date();

  // Update the conversation
  await prisma.conversation.update({
    where: {
      id: conversationId,
      userId,
    },
    data: {
      mutedUntil: mutedUntil ?? new Date("9999-12-31"), // Far future for permanent mute
      mutedType: muteType,
      mutedAt: now,
    },
  });

  let affectedConversations = 1;

  // If muting sender, also create/update the MutedSender record and mute all their conversations
  if (muteType === "SENDER" && (senderEmail || senderHandle)) {
    // Create or update MutedSender record
    if (senderEmail) {
      await prisma.mutedSender.upsert({
        where: {
          userId_senderEmail: {
            userId,
            senderEmail,
          },
        },
        create: {
          userId,
          senderEmail,
          senderPlatform,
          mutedUntil: mutedUntil ?? null,
          reason,
        },
        update: {
          mutedUntil: mutedUntil ?? null,
          reason,
          updatedAt: now,
        },
      });

      // Mute all conversations from this sender
      const result = await muteConversationsFromSender(
        userId,
        senderEmail,
        mutedUntil,
      );
      affectedConversations = result.count;
    } else if (senderHandle && senderPlatform) {
      await prisma.mutedSender.upsert({
        where: {
          userId_senderHandle_senderPlatform: {
            userId,
            senderHandle,
            senderPlatform,
          },
        },
        create: {
          userId,
          senderHandle,
          senderPlatform,
          mutedUntil: mutedUntil ?? null,
          reason,
        },
        update: {
          mutedUntil: mutedUntil ?? null,
          reason,
          updatedAt: now,
        },
      });
    }
  }

  return {
    success: true,
    conversationId,
    muteType,
    mutedUntil: mutedUntil ?? null,
    affectedConversations,
  };
}

/**
 * Unmute a conversation
 */
export async function unmuteConversation(
  conversationId: string,
  userId: string,
): Promise<{ success: boolean; conversationId: string }> {
  await prisma.conversation.update({
    where: {
      id: conversationId,
      userId,
    },
    data: {
      mutedUntil: null,
      mutedType: null,
      mutedAt: null,
    },
  });

  return {
    success: true,
    conversationId,
  };
}

/**
 * Unmute a sender (removes MutedSender record and unmutes all their conversations)
 */
export async function unmuteSender(
  userId: string,
  senderEmail?: string,
  senderHandle?: string,
  senderPlatform?: string,
): Promise<{ success: boolean; unmuteCount: number }> {
  let unmuteCount = 0;

  if (senderEmail) {
    // Delete MutedSender record
    await prisma.mutedSender.deleteMany({
      where: {
        userId,
        senderEmail,
      },
    });

    // Unmute all conversations from this sender that were muted as SENDER type
    const result = await prisma.conversation.updateMany({
      where: {
        userId,
        mutedType: "SENDER",
        messages: {
          some: {
            from: {
              contains: senderEmail,
            },
          },
        },
      },
      data: {
        mutedUntil: null,
        mutedType: null,
        mutedAt: null,
      },
    });
    unmuteCount = result.count;
  } else if (senderHandle && senderPlatform) {
    await prisma.mutedSender.deleteMany({
      where: {
        userId,
        senderHandle,
        senderPlatform,
      },
    });
  }

  return {
    success: true,
    unmuteCount,
  };
}

/**
 * Mute all conversations from a specific sender
 */
async function muteConversationsFromSender(
  userId: string,
  senderEmail: string,
  mutedUntil?: Date | null,
): Promise<{ count: number }> {
  // Find all conversations that have messages from this sender
  const conversations = await prisma.conversation.findMany({
    where: {
      userId,
      messages: {
        some: {
          from: {
            contains: senderEmail,
          },
        },
      },
    },
    select: { id: true },
  });

  if (conversations.length === 0) {
    return { count: 0 };
  }

  const result = await prisma.conversation.updateMany({
    where: {
      id: { in: conversations.map((c) => c.id) },
    },
    data: {
      mutedUntil: mutedUntil ?? new Date("9999-12-31"),
      mutedType: "SENDER",
      mutedAt: new Date(),
    },
  });

  return { count: result.count };
}

/**
 * Check if a conversation is muted
 */
export async function isConversationMuted(
  conversationId: string,
  userId: string,
): Promise<{
  isMuted: boolean;
  mutedUntil: Date | null;
  mutedType: MuteType | null;
  isPermanent: boolean;
}> {
  const conversation = await prisma.conversation.findFirst({
    where: {
      id: conversationId,
      userId,
    },
    select: {
      mutedUntil: true,
      mutedType: true,
    },
  });

  if (!conversation || !conversation.mutedUntil) {
    return {
      isMuted: false,
      mutedUntil: null,
      mutedType: null,
      isPermanent: false,
    };
  }

  const now = new Date();
  const isMuted = conversation.mutedUntil > now;
  const isPermanent =
    conversation.mutedUntil.getFullYear() >= 9999 ||
    conversation.mutedUntil > new Date("2099-12-31");

  return {
    isMuted,
    mutedUntil: isPermanent ? null : conversation.mutedUntil,
    mutedType: conversation.mutedType,
    isPermanent,
  };
}

/**
 * Check if a sender is muted (for new incoming messages)
 */
export async function isSenderMuted(
  userId: string,
  senderEmail?: string,
  senderHandle?: string,
  senderPlatform?: string,
): Promise<{
  isMuted: boolean;
  mutedUntil: Date | null;
  isPermanent: boolean;
}> {
  let mutedSender = null;

  if (senderEmail) {
    mutedSender = await prisma.mutedSender.findUnique({
      where: {
        userId_senderEmail: {
          userId,
          senderEmail,
        },
      },
    });
  } else if (senderHandle && senderPlatform) {
    mutedSender = await prisma.mutedSender.findUnique({
      where: {
        userId_senderHandle_senderPlatform: {
          userId,
          senderHandle,
          senderPlatform,
        },
      },
    });
  }

  if (!mutedSender) {
    return {
      isMuted: false,
      mutedUntil: null,
      isPermanent: false,
    };
  }

  // null mutedUntil means permanent mute
  if (mutedSender.mutedUntil === null) {
    return {
      isMuted: true,
      mutedUntil: null,
      isPermanent: true,
    };
  }

  const now = new Date();
  const isMuted = mutedSender.mutedUntil > now;

  return {
    isMuted,
    mutedUntil: mutedSender.mutedUntil,
    isPermanent: false,
  };
}

/**
 * Get all muted senders for a user
 */
export async function getMutedSenders(userId: string) {
  const mutedSenders = await prisma.mutedSender.findMany({
    where: {
      userId,
      OR: [{ mutedUntil: null }, { mutedUntil: { gt: new Date() } }],
    },
    orderBy: { createdAt: "desc" },
  });

  return mutedSenders.map((sender) => ({
    id: sender.id,
    senderEmail: sender.senderEmail,
    senderHandle: sender.senderHandle,
    senderPlatform: sender.senderPlatform,
    mutedUntil: sender.mutedUntil,
    isPermanent: sender.mutedUntil === null,
    reason: sender.reason,
    createdAt: sender.createdAt,
  }));
}

/**
 * Process expired mutes (run periodically via cron)
 * Automatically unmutes conversations where mutedUntil has passed
 */
export async function processExpiredMutes(): Promise<{
  conversationsUnmuted: number;
  sendersUnmuted: number;
}> {
  const now = new Date();

  // Unmute expired conversations
  const conversationResult = await prisma.conversation.updateMany({
    where: {
      mutedUntil: {
        lte: now,
        not: null,
      },
    },
    data: {
      mutedUntil: null,
      mutedType: null,
      mutedAt: null,
    },
  });

  // Remove expired sender mutes
  const senderResult = await prisma.mutedSender.deleteMany({
    where: {
      mutedUntil: {
        lte: now,
        not: null,
      },
    },
  });

  return {
    conversationsUnmuted: conversationResult.count,
    sendersUnmuted: senderResult.count,
  };
}

/**
 * Extract sender email from message "from" field
 * Handles formats like "Name <email@domain.com>" or just "email@domain.com"
 */
export function extractSenderEmail(from: string): string | null {
  // Match "Name <email@domain>" format
  const match = from.match(/<([^>]+)>/);
  if (match) {
    return match[1].toLowerCase();
  }

  // Check if it's just an email address
  if (from.includes("@") && !from.includes("<")) {
    return from.toLowerCase().trim();
  }

  return null;
}

/**
 * Mute duration presets
 */
export const MUTE_PRESETS = {
  "1h": () => new Date(Date.now() + 60 * 60 * 1000),
  "8h": () => new Date(Date.now() + 8 * 60 * 60 * 1000),
  "24h": () => new Date(Date.now() + 24 * 60 * 60 * 1000),
  "1w": () => {
    const date = new Date();
    date.setDate(date.getDate() + 7);
    return date;
  },
  "1m": () => {
    const date = new Date();
    date.setMonth(date.getMonth() + 1);
    return date;
  },
  forever: () => null as Date | null,
} as const;

export type MutePreset = keyof typeof MUTE_PRESETS;
