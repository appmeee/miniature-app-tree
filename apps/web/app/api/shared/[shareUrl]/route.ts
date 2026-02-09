import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";

/**
 * GET /api/shared/[shareUrl]
 *
 * View a shared conversation.
 * Authentication required but doesn't need to be the owner.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ shareUrl: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { shareUrl } = await params;

    // Find the shared conversation
    const share = await prisma.sharedConversation.findUnique({
      where: { shareUrl },
      include: {
        sharedBy: {
          select: {
            id: true,
            name: true,
            image: true,
          },
        },
        comments: {
          include: {
            author: {
              select: {
                id: true,
                name: true,
                image: true,
              },
            },
            replies: {
              include: {
                author: {
                  select: {
                    id: true,
                    name: true,
                    image: true,
                  },
                },
              },
              orderBy: { createdAt: "asc" },
            },
          },
          where: {
            parentId: null, // Only top-level comments
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!share) {
      return NextResponse.json(
        { error: "Shared conversation not found" },
        { status: 404 },
      );
    }

    // Check if expired
    if (share.expiresAt && share.expiresAt < new Date()) {
      return NextResponse.json(
        { error: "This share link has expired" },
        { status: 410 },
      );
    }

    // Deny access to team-restricted shares until team membership verification is built
    if (share.teamId) {
      return NextResponse.json(
        { error: "Team-restricted shares require team membership" },
        { status: 403 },
      );
    }

    // Get the original conversation
    const conversation = await prisma.conversation.findUnique({
      where: { id: share.conversationId },
      include: {
        channel: {
          select: {
            type: true,
            name: true,
          },
        },
        messages: {
          orderBy: { sentAt: "asc" },
          select: {
            id: true,
            content: true,
            from: true,
            sentAt: true,
            direction: true,
            metadata: true,
          },
        },
      },
    });

    if (!conversation) {
      return NextResponse.json(
        { error: "Original conversation no longer exists" },
        { status: 404 },
      );
    }

    return NextResponse.json({
      share: {
        id: share.id,
        shareUrl: share.shareUrl,
        sharedBy: share.sharedBy,
        allowComments: share.allowComments,
        allowEdits: share.allowEdits,
        createdAt: share.createdAt.toISOString(),
        expiresAt: share.expiresAt?.toISOString() || null,
      },
      conversation: {
        id: conversation.id,
        title: conversation.title,
        platform: conversation.channel.type.toLowerCase(),
        channelName: conversation.channel.name,
        messages: conversation.messages.map((m) => ({
          id: m.id,
          content: m.content,
          from: m.from,
          sentAt: m.sentAt?.toISOString() || null,
          direction: m.direction,
          hasAttachments:
            (m.metadata as { hasAttachments?: boolean })?.hasAttachments ||
            false,
        })),
      },
      comments: share.comments.map((c) => ({
        id: c.id,
        content: c.content,
        author: c.author,
        mentions: c.mentions,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
        replies: c.replies.map((r) => ({
          id: r.id,
          content: r.content,
          author: r.author,
          mentions: r.mentions,
          createdAt: r.createdAt.toISOString(),
        })),
      })),
      isOwner: share.sharedById === session.user.id,
      currentUserId: session.user.id,
    });
  } catch (error) {
    console.error("[SharedConversation] View error:", error);
    return NextResponse.json(
      { error: "Failed to load shared conversation" },
      { status: 500 },
    );
  }
}
