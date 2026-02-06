import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db/prisma';
import { z } from 'zod';

const updateCommentSchema = z.object({
  content: z.string().min(1).max(10000),
});

/**
 * Extract @mentions from comment content.
 */
function extractMentions(content: string): string[] {
  const mentionRegex = /@([a-zA-Z0-9_]+|"[^"]+")(?:\s|$|[.,!?])/g;
  const matches = content.matchAll(mentionRegex);
  const mentions: string[] = [];

  for (const match of matches) {
    const mention = match[1].replace(/^"|"$/g, '');
    mentions.push(mention);
  }

  return mentions;
}

/**
 * PATCH /api/shared/[shareUrl]/comments/[commentId]
 *
 * Update a comment (only by the author).
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ shareUrl: string; commentId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { shareUrl, commentId } = await params;
    const body = await request.json();
    const result = updateCommentSchema.safeParse(body);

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

    // Find the comment
    const comment = await prisma.conversationComment.findFirst({
      where: {
        id: commentId,
        sharedConversationId: share.id,
      },
    });

    if (!comment) {
      return NextResponse.json(
        { error: 'Comment not found' },
        { status: 404 }
      );
    }

    // Check ownership
    if (comment.userId !== session.user.id) {
      return NextResponse.json(
        { error: 'You can only edit your own comments' },
        { status: 403 }
      );
    }

    const { content } = result.data;

    // Extract and resolve @mentions
    const mentionedNames = extractMentions(content);
    const mentionedUsers =
      mentionedNames.length > 0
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

    // Update the comment
    const updated = await prisma.conversationComment.update({
      where: { id: commentId },
      data: {
        content,
        mentions: mentionedIds,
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

    return NextResponse.json({
      id: updated.id,
      content: updated.content,
      author: updated.author,
      mentions: updated.mentions,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    });
  } catch (error) {
    console.error('[SharedConversation] Update comment error:', error);
    return NextResponse.json(
      { error: 'Failed to update comment' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/shared/[shareUrl]/comments/[commentId]
 *
 * Delete a comment (by author or share owner).
 */
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ shareUrl: string; commentId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { shareUrl, commentId } = await params;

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

    // Find the comment
    const comment = await prisma.conversationComment.findFirst({
      where: {
        id: commentId,
        sharedConversationId: share.id,
      },
    });

    if (!comment) {
      return NextResponse.json(
        { error: 'Comment not found' },
        { status: 404 }
      );
    }

    // Allow deletion by author or share owner
    const isAuthor = comment.userId === session.user.id;
    const isOwner = share.sharedById === session.user.id;

    if (!isAuthor && !isOwner) {
      return NextResponse.json(
        { error: 'You can only delete your own comments' },
        { status: 403 }
      );
    }

    // Delete comment and its replies (cascade via Prisma relation)
    await prisma.conversationComment.delete({
      where: { id: commentId },
    });

    console.log('[SharedConversation] Comment deleted:', {
      commentId,
      deletedBy: session.user.id,
      wasOwner: isOwner,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[SharedConversation] Delete comment error:', error);
    return NextResponse.json(
      { error: 'Failed to delete comment' },
      { status: 500 }
    );
  }
}
