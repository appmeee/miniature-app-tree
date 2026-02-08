import { NextResponse } from "next/server";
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
