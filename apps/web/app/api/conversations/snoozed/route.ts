import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { decryptField } from "@/lib/integrations/gmail/gmail-encryption";

/**
 * GET /api/conversations/snoozed
 *
 * List all snoozed conversations for the current user.
 * Returns conversations sorted by snooze time (soonest first).
 */
export async function GET(_request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const snoozedConversations = await prisma.conversation.findMany({
      where: {
        userId: session.user.id,
        snoozedUntil: { not: null },
      },
      select: {
        id: true,
        title: true,
        snoozedUntil: true,
        snoozedAt: true,
        reminderType: true,
        lastMessageAt: true,
        channel: {
          select: {
            type: true,
            name: true,
          },
        },
        messages: {
          select: {
            id: true,
            content: true,
            from: true,
            sentAt: true,
          },
          orderBy: { sentAt: "desc" },
          take: 1,
        },
      },
      orderBy: { snoozedUntil: "asc" },
    });

    // Transform for response (decrypt Gmail fields)
    const conversations = await Promise.all(
      snoozedConversations.map(async (conv) => {
        const isGmail = conv.channel.type === "GMAIL";
        const snoozeStartTime = conv.snoozedAt ?? conv.snoozedUntil;
        const hasReplyAfterSnooze =
          conv.reminderType === "NO_REPLY" &&
          conv.lastMessageAt &&
          snoozeStartTime &&
          conv.lastMessageAt > snoozeStartTime;

        return {
          id: conv.id,
          title: isGmail ? await decryptField(conv.title) : conv.title,
          snoozedUntil: conv.snoozedUntil,
          snoozedAt: conv.snoozedAt,
          reminderType: conv.reminderType,
          lastMessageAt: conv.lastMessageAt,
          hasReplyAfterSnooze,
          channel: {
            type: conv.channel.type.toLowerCase(),
            name: conv.channel.name,
          },
          lastMessage: conv.messages[0]
            ? {
                id: conv.messages[0].id,
                content: conv.messages[0].content,
                from: isGmail
                  ? await decryptField(conv.messages[0].from)
                  : conv.messages[0].from,
                sentAt: conv.messages[0].sentAt,
              }
            : null,
        };
      }),
    );

    // Group by time category for UI (single pass)
    const now = new Date();
    const todayEnd = new Date(now);
    todayEnd.setHours(23, 59, 59, 999);
    const tomorrowEnd = new Date(todayEnd);
    tomorrowEnd.setDate(tomorrowEnd.getDate() + 1);
    const weekEnd = new Date(todayEnd);
    weekEnd.setDate(weekEnd.getDate() + 7);

    const grouped = {
      overdue: [] as typeof conversations,
      today: [] as typeof conversations,
      tomorrow: [] as typeof conversations,
      thisWeek: [] as typeof conversations,
      later: [] as typeof conversations,
    };

    for (const c of conversations) {
      if (!c.snoozedUntil) continue;
      const snoozedDate = new Date(c.snoozedUntil);

      if (snoozedDate < now) {
        grouped.overdue.push(c);
      } else if (snoozedDate <= todayEnd) {
        grouped.today.push(c);
      } else if (snoozedDate <= tomorrowEnd) {
        grouped.tomorrow.push(c);
      } else if (snoozedDate <= weekEnd) {
        grouped.thisWeek.push(c);
      } else {
        grouped.later.push(c);
      }
    }

    return NextResponse.json({
      conversations,
      grouped,
      total: conversations.length,
    });
  } catch (error) {
    console.error("[Snoozed] List error:", error);
    return NextResponse.json(
      { error: "Failed to list snoozed conversations" },
      { status: 500 },
    );
  }
}
