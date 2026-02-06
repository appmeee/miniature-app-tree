import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";

/**
 * GET /api/shared
 *
 * List conversations shared by the current user.
 *
 * Query params:
 * - limit: Max results (default 20)
 * - cursor: Pagination cursor
 * - includeExpired: Include expired shares (default false)
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const limit = Math.min(parseInt(searchParams.get("limit") || "20"), 100);
    const cursor = searchParams.get("cursor");
    const includeExpired = searchParams.get("includeExpired") === "true";

    const now = new Date();

    const shares = await prisma.sharedConversation.findMany({
      where: {
        sharedById: session.user.id,
        ...(includeExpired
          ? {}
          : {
              OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
            }),
      },
      include: {
        _count: {
          select: { comments: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: limit,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });

    // Get conversation details
    const conversationIds = shares.map((s) => s.conversationId);
    const conversations = await prisma.conversation.findMany({
      where: { id: { in: conversationIds } },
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
    });

    const conversationMap = new Map(conversations.map((c) => [c.id, c]));

    const nextCursor =
      shares.length === limit ? shares[shares.length - 1].id : null;

    return NextResponse.json({
      shares: shares.map((s) => {
        const conv = conversationMap.get(s.conversationId);
        return {
          id: s.id,
          shareUrl: s.shareUrl,
          conversationId: s.conversationId,
          title: conv?.title || "Unknown",
          platform: conv?.channel.type.toLowerCase() || "unknown",
          channelName: conv?.channel.name || "Unknown",
          allowComments: s.allowComments,
          allowEdits: s.allowEdits,
          commentCount: s._count.comments,
          expiresAt: s.expiresAt?.toISOString() || null,
          isExpired: s.expiresAt ? s.expiresAt < now : false,
          createdAt: s.createdAt.toISOString(),
        };
      }),
      nextCursor,
    });
  } catch (error) {
    console.error("[SharedConversation] List error:", error);
    return NextResponse.json(
      { error: "Failed to list shared conversations" },
      { status: 500 },
    );
  }
}
