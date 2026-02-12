import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [totalMessages, unreadCount, archivedToday] = await Promise.all([
      prisma.conversation.count({
        where: { userId, isArchived: false },
      }),
      prisma.conversation.count({
        where: { userId, isArchived: false, isRead: false },
      }),
      prisma.conversation.count({
        where: {
          userId,
          isArchived: true,
          updatedAt: { gte: todayStart },
        },
      }),
    ]);

    return NextResponse.json({ totalMessages, unreadCount, archivedToday });
  } catch (error) {
    console.error("[InboxStats] Error:", error);
    return NextResponse.json(
      { error: "Failed to fetch inbox stats" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/inbox/stats
 *
 * Recalculate conversation read status from actual message data.
 * Fixes stale isRead flags caused by historical sync marking everything unread.
 *
 * A conversation is unread only if it has an INBOUND message from the last 24h
 * that hasn't been individually marked as read.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;

    // Find conversations that are currently marked unread
    const unreadConversations = await prisma.conversation.findMany({
      where: { userId, isRead: false, isArchived: false },
      select: {
        id: true,
        messages: {
          where: {
            direction: "INBOUND",
            isRead: false,
          },
          select: { sentAt: true },
          orderBy: { sentAt: "desc" },
          take: 1,
        },
      },
    });

    // A conversation should stay unread only if it has a recent unread inbound message
    const recentThreshold = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const shouldBeRead: string[] = [];

    for (const conv of unreadConversations) {
      const latestUnread = conv.messages[0];
      if (!latestUnread || latestUnread.sentAt < recentThreshold) {
        shouldBeRead.push(conv.id);
      }
    }

    // Bulk update stale conversations to read
    let fixed = 0;
    if (shouldBeRead.length > 0) {
      const result = await prisma.conversation.updateMany({
        where: { id: { in: shouldBeRead } },
        data: { isRead: true },
      });
      fixed = result.count;
    }

    const remaining = unreadConversations.length - fixed;

    return NextResponse.json({
      fixed,
      remaining,
      total: unreadConversations.length,
    });
  } catch (error) {
    console.error("[InboxStats] Recalculate error:", error);
    return NextResponse.json(
      { error: "Failed to recalculate stats" },
      { status: 500 },
    );
  }
}
