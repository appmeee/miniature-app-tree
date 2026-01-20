/**
 * Draft Comments API
 *
 * POST - Add a comment to a draft
 */

import { auth } from '@/auth';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { addDraftComment } from '@/lib/email/shared-drafts';

// Schema for adding a comment
const addCommentSchema = z.object({
  content: z.string().min(1).max(2000),
  lineNumber: z.number().optional(),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * POST /api/drafts/shared/[id]/comments
 * Add a comment to a draft
 */
export async function POST(request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const body = await request.json();
    const result = addCommentSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: result.error.format() },
        { status: 400 }
      );
    }

    const comment = await addDraftComment(
      session.user.id,
      id,
      result.data.content,
      result.data.lineNumber
    );

    if (!comment) {
      return NextResponse.json(
        { error: 'Draft not found or no access' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      comment,
      message: 'Comment added successfully',
    });
  } catch (error) {
    console.error('Failed to add comment:', error);
    return NextResponse.json(
      { error: 'Failed to add comment' },
      { status: 500 }
    );
  }
}
