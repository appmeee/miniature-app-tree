import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db/prisma';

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
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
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
          orderBy: { sentAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { snoozedUntil: 'asc' },
    });

    // Transform for response
    const conversations = snoozedConversations.map((conv) => {
      // Check if a reply was received after snooze (for NO_REPLY indicator)
      const snoozeStartTime = conv.snoozedAt ?? conv.snoozedUntil;
      const hasReplyAfterSnooze =
        conv.reminderType === 'NO_REPLY' &&
        conv.lastMessageAt &&
        snoozeStartTime &&
        conv.lastMessageAt > snoozeStartTime;

      return {
        id: conv.id,
        title: conv.title,
        snoozedUntil: conv.snoozedUntil,
        snoozedAt: conv.snoozedAt,
        reminderType: conv.reminderType,
        lastMessageAt: conv.lastMessageAt,
        hasReplyAfterSnooze, // UI can show indicator that snooze will be skipped
        channel: {
          type: conv.channel.type.toLowerCase(),
          name: conv.channel.name,
        },
        lastMessage: conv.messages[0]
          ? {
              id: conv.messages[0].id,
              content: conv.messages[0].content,
              from: conv.messages[0].from,
              sentAt: conv.messages[0].sentAt,
            }
          : null,
      };
    });

    // Group by time category for UI
    const now = new Date();
    const today = new Date(now);
    today.setHours(23, 59, 59, 999);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const thisWeek = new Date(today);
    thisWeek.setDate(thisWeek.getDate() + 7);

    const grouped = {
      overdue: conversations.filter(
        (c) => c.snoozedUntil && new Date(c.snoozedUntil) < now
      ),
      today: conversations.filter(
        (c) =>
          c.snoozedUntil &&
          new Date(c.snoozedUntil) >= now &&
          new Date(c.snoozedUntil) <= today
      ),
      tomorrow: conversations.filter(
        (c) =>
          c.snoozedUntil &&
          new Date(c.snoozedUntil) > today &&
          new Date(c.snoozedUntil) <= tomorrow
      ),
      thisWeek: conversations.filter(
        (c) =>
          c.snoozedUntil &&
          new Date(c.snoozedUntil) > tomorrow &&
          new Date(c.snoozedUntil) <= thisWeek
      ),
      later: conversations.filter(
        (c) => c.snoozedUntil && new Date(c.snoozedUntil) > thisWeek
      ),
    };

    return NextResponse.json({
      conversations,
      grouped,
      total: conversations.length,
    });
  } catch (error) {
    console.error('[Snoozed] List error:', error);
    return NextResponse.json(
      { error: 'Failed to list snoozed conversations' },
      { status: 500 }
    );
  }
}
