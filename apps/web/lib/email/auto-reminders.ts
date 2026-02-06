import { prisma } from "@/lib/db/prisma";
import type { AutoReminderStatus } from "@prisma/client";

/**
 * Auto Reminders Business Logic
 *
 * Manages follow-up reminders for sent emails that haven't received a reply.
 * When a user sends an email, they can set an auto-reminder. If no reply
 * is received by the reminder date, the conversation resurfaces in their inbox.
 */

// Preset reminder durations
export const REMINDER_PRESETS = {
  "2d": { label: "In 2 days", days: 2 },
  "1w": { label: "In 1 week", days: 7 },
  "2w": { label: "In 2 weeks", days: 14 },
  "1m": { label: "In 1 month", days: 30 },
} as const;

export type ReminderPreset = keyof typeof REMINDER_PRESETS;

/**
 * Calculate reminder date from a preset
 */
export function getReminderDateFromPreset(preset: ReminderPreset): Date {
  const { days } = REMINDER_PRESETS[preset];
  const date = new Date();
  date.setDate(date.getDate() + days);
  // Set to 9 AM for better UX
  date.setHours(9, 0, 0, 0);
  return date;
}

/**
 * Create an auto-reminder for a sent message
 */
export async function createAutoReminder(params: {
  userId: string;
  conversationId: string;
  messageId: string;
  remindAt: Date;
}): Promise<{ id: string; remindAt: Date }> {
  const { userId, conversationId, messageId, remindAt } = params;

  // Cancel any existing pending reminders for this conversation
  await prisma.autoReminder.updateMany({
    where: {
      userId,
      conversationId,
      status: "PENDING",
    },
    data: {
      status: "CANCELLED",
    },
  });

  // Create the new reminder
  const reminder = await prisma.autoReminder.create({
    data: {
      userId,
      conversationId,
      messageId,
      remindAt,
      status: "PENDING",
    },
    select: {
      id: true,
      remindAt: true,
    },
  });

  console.log("[AutoReminder] Created:", {
    id: reminder.id,
    conversationId,
    messageId,
    remindAt: remindAt.toISOString(),
  });

  return reminder;
}

/**
 * Cancel a specific auto-reminder
 */
export async function cancelAutoReminder(
  reminderId: string,
  userId: string,
): Promise<boolean> {
  const result = await prisma.autoReminder.updateMany({
    where: {
      id: reminderId,
      userId,
      status: "PENDING",
    },
    data: {
      status: "CANCELLED",
    },
  });

  if (result.count > 0) {
    console.log("[AutoReminder] Cancelled:", { reminderId });
    return true;
  }

  return false;
}

/**
 * Cancel all pending reminders for a conversation
 * Called when user manually clears reminders or conversation is deleted
 */
export async function cancelConversationReminders(
  conversationId: string,
  userId: string,
): Promise<number> {
  const result = await prisma.autoReminder.updateMany({
    where: {
      conversationId,
      userId,
      status: "PENDING",
    },
    data: {
      status: "CANCELLED",
    },
  });

  if (result.count > 0) {
    console.log("[AutoReminder] Cancelled all for conversation:", {
      conversationId,
      count: result.count,
    });
  }

  return result.count;
}

/**
 * Mark reminders as REPLY_RECEIVED when a reply comes in
 * Called by message sync when an inbound message is received
 */
export async function markReplyReceived(
  conversationId: string,
  userId: string,
): Promise<number> {
  const result = await prisma.autoReminder.updateMany({
    where: {
      conversationId,
      userId,
      status: "PENDING",
    },
    data: {
      status: "REPLY_RECEIVED",
    },
  });

  if (result.count > 0) {
    console.log("[AutoReminder] Reply received, cancelled reminders:", {
      conversationId,
      count: result.count,
    });
  }

  return result.count;
}

/**
 * Get pending reminders for a user
 */
export async function getPendingReminders(userId: string) {
  return prisma.autoReminder.findMany({
    where: {
      userId,
      status: "PENDING",
    },
    include: {
      conversation: {
        select: {
          id: true,
          title: true,
          lastMessageAt: true,
          channel: {
            select: {
              type: true,
              name: true,
            },
          },
        },
      },
    },
    orderBy: {
      remindAt: "asc",
    },
  });
}

/**
 * Get reminder for a specific conversation
 */
export async function getConversationReminder(
  conversationId: string,
  userId: string,
) {
  return prisma.autoReminder.findFirst({
    where: {
      conversationId,
      userId,
      status: "PENDING",
    },
    select: {
      id: true,
      remindAt: true,
      messageId: true,
      createdAt: true,
    },
  });
}

/**
 * Process due reminders - called by cron job
 * Returns stats about processed reminders
 */
export async function processDueReminders(): Promise<{
  processed: number;
  triggered: number;
  alreadyReplied: number;
  errors: number;
}> {
  const stats = {
    processed: 0,
    triggered: 0,
    alreadyReplied: 0,
    errors: 0,
  };

  const now = new Date();

  // Find all due reminders
  const dueReminders = await prisma.autoReminder.findMany({
    where: {
      status: "PENDING",
      remindAt: {
        lte: now,
      },
    },
    include: {
      conversation: {
        select: {
          id: true,
          title: true,
          userId: true,
          lastMessageAt: true,
          messages: {
            where: {
              direction: "INBOUND",
            },
            orderBy: {
              sentAt: "desc",
            },
            take: 1,
            select: {
              sentAt: true,
            },
          },
        },
      },
    },
  });

  console.log(`[AutoReminder] Found ${dueReminders.length} due reminders`);

  for (const reminder of dueReminders) {
    stats.processed++;

    try {
      const { conversation } = reminder;

      // Check if a reply was received after the reminder was created
      const lastInboundMessage = conversation.messages[0];
      const hasReply =
        lastInboundMessage && lastInboundMessage.sentAt > reminder.createdAt;

      if (hasReply) {
        // Reply received - mark as such and don't trigger
        await prisma.autoReminder.update({
          where: { id: reminder.id },
          data: { status: "REPLY_RECEIVED" },
        });
        stats.alreadyReplied++;
        console.log(
          `[AutoReminder] Reply already received for ${reminder.id}, skipping`,
        );
        continue;
      }

      // No reply - trigger the reminder
      await prisma.$transaction([
        // Update reminder status
        prisma.autoReminder.update({
          where: { id: reminder.id },
          data: { status: "TRIGGERED" },
        }),
        // Resurface the conversation
        prisma.conversation.update({
          where: { id: conversation.id },
          data: {
            isArchived: false,
            isRead: false, // Mark unread so user sees it
          },
        }),
      ]);

      stats.triggered++;
      console.log("[AutoReminder] Triggered:", {
        reminderId: reminder.id,
        conversationId: conversation.id,
        title: conversation.title,
      });

      // TODO: Send push notification / email notification
      // await notifyUser(conversation.userId, {
      //   type: 'AUTO_REMINDER',
      //   title: 'Follow-up reminder',
      //   body: `No reply received for: ${conversation.title}`,
      //   data: { conversationId: conversation.id },
      // });
    } catch (error) {
      stats.errors++;
      console.error("[AutoReminder] Error processing reminder:", {
        reminderId: reminder.id,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  return stats;
}

/**
 * Get reminder history for a user (for analytics/settings)
 */
export async function getReminderHistory(
  userId: string,
  options: {
    status?: AutoReminderStatus;
    limit?: number;
    offset?: number;
  } = {},
) {
  const { status, limit = 50, offset = 0 } = options;

  const [reminders, total] = await Promise.all([
    prisma.autoReminder.findMany({
      where: {
        userId,
        ...(status && { status }),
      },
      include: {
        conversation: {
          select: {
            id: true,
            title: true,
            channel: {
              select: {
                type: true,
                name: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      take: limit,
      skip: offset,
    }),
    prisma.autoReminder.count({
      where: {
        userId,
        ...(status && { status }),
      },
    }),
  ]);

  return { reminders, total };
}

/**
 * Update an existing reminder's time
 */
export async function updateReminderTime(
  reminderId: string,
  userId: string,
  newRemindAt: Date,
): Promise<boolean> {
  const result = await prisma.autoReminder.updateMany({
    where: {
      id: reminderId,
      userId,
      status: "PENDING",
    },
    data: {
      remindAt: newRemindAt,
    },
  });

  if (result.count > 0) {
    console.log("[AutoReminder] Updated time:", {
      reminderId,
      newRemindAt: newRemindAt.toISOString(),
    });
    return true;
  }

  return false;
}
