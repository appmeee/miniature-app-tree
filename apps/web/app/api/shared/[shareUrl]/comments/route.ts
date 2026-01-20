import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db/prisma';
import { z } from 'zod';

const createCommentSchema = z.object({
  content: z.string().min(1).max(10000),
  parentId: z.string().optional(), // For threaded replies
});

/**
 * Extract @mentions from comment content.
 * Supports:
 * - @username
 * - @"Full Name"
 * - Direct user IDs in a mentions array
 */
function extractMentions(content: string): string[] {
  const mentionRegex = /@([a-zA-Z0-9_]+|"[^"]+")(?:\s|$|[.,!?])/g;
  const matches = content.matchAll(mentionRegex);
  const mentions: string[] = [];

  for (const match of matches) {
    // Remove quotes if present
    const mention = match[1].replace(/^"|"$/g, '');
    mentions.push(mention);
  }

  return mentions;
}

/**
 * POST /api/shared/[shareUrl]/comments
 *
 * Add a comment to a shared conversation.
 * Supports @mentions that will trigger notifications.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ shareUrl: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { shareUrl } = await params;
    const body = await request.json();
    const result = createCommentSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: result.error.errors },
        { status: 400 }
      );
    }

    // Find the shared conversation
    const share = await prisma.sharedConversation.findUnique({
      where: { shareUrl },
    });

    if (!share) {
      return NextResponse.json(
        { error: 'Shared conversation not found' },
        { status: 404 }
      );
    }

    // Check if comments are allowed
    if (!share.allowComments) {
      return NextResponse.json(
        { error: 'Comments are disabled for this share' },
        { status: 403 }
      );
    }

    // Check if expired
    if (share.expiresAt && share.expiresAt < new Date()) {
      return NextResponse.json(
        { error: 'This share link has expired' },
        { status: 410 }
      );
    }

    const { content, parentId } = result.data;

    // Validate parent comment exists if provided
    if (parentId) {
      const parent = await prisma.conversationComment.findFirst({
        where: {
          id: parentId,
          sharedConversationId: share.id,
        },
      });

      if (!parent) {
        return NextResponse.json(
          { error: 'Parent comment not found' },
          { status: 404 }
        );
      }
    }

    // Extract @mentions
    const mentionedNames = extractMentions(content);

    // Resolve mention names to user IDs
    const mentionedUsers = mentionedNames.length > 0
      ? await prisma.user.findMany({
          where: {
            OR: [
              { name: { in: mentionedNames } },
              { id: { in: mentionedNames } },
            ],
          },
          select: { id: true },
        })
      : [];

    const mentionedIds = mentionedUsers.map((u) => u.id);

    // Create the comment
    const comment = await prisma.conversationComment.create({
      data: {
        sharedConversationId: share.id,
        userId: session.user.id,
        content,
        mentions: mentionedIds,
        parentId,
      },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            image: true,
          },
        },
      },
    });

    console.log('[SharedConversation] Comment added:', {
      shareUrl,
      commentId: comment.id,
      userId: session.user.id,
      mentions: mentionedIds,
    });

    // TODO: Send notifications to mentioned users and share owner
    // This would integrate with your notification system

    return NextResponse.json({
      id: comment.id,
      content: comment.content,
      author: comment.author,
      mentions: comment.mentions,
      parentId: comment.parentId,
      createdAt: comment.createdAt.toISOString(),
      updatedAt: comment.updatedAt.toISOString(),
    });
  } catch (error) {
    console.error('[SharedConversation] Add comment error:', error);
    return NextResponse.json(
      { error: 'Failed to add comment' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/shared/[shareUrl]/comments
 *
 * Get all comments for a shared conversation.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ shareUrl: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { shareUrl } = await params;
    const { searchParams } = new URL(request.url);
    const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 100);

    // Find the shared conversation
    const share = await prisma.sharedConversation.findUnique({
      where: { shareUrl },
    });

    if (!share) {
      return NextResponse.json(
        { error: 'Shared conversation not found' },
        { status: 404 }
      );
    }

    // Get comments with threading
    const comments = await prisma.conversationComment.findMany({
      where: {
        sharedConversationId: share.id,
        parentId: null, // Only top-level
      },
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
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });

    return NextResponse.json({
      comments: comments.map((c) => ({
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
    });
  } catch (error) {
    console.error('[SharedConversation] Get comments error:', error);
    return NextResponse.json(
      { error: 'Failed to get comments' },
      { status: 500 }
    );
  }
}
