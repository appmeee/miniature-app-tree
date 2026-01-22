/**
 * Individual Shared Draft API
 *
 * GET - Get a specific shared draft
 * PATCH - Update draft content
 * DELETE - Delete a shared draft
 */

import { auth } from '@/auth';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getSharedDraft,
  updateSharedDraft,
  deleteSharedDraft,
} from '@/lib/email/shared-drafts';

// Schema for updating draft content
const updateDraftSchema = z.object({
  subject: z.string().max(500).optional(),
  body: z.string().min(1).optional(),
  to: z.array(z.string().email()).optional(),
  cc: z.array(z.string().email()).optional(),
  reviewers: z.array(z.string()).optional(),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/drafts/shared/[id]
 * Get a specific shared draft
 */
export async function GET(request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const draft = await getSharedDraft(session.user.id, id);

    if (!draft) {
      return NextResponse.json({ error: 'Draft not found' }, { status: 404 });
    }

    const isOwner = draft.userId === session.user.id;

    return NextResponse.json({
      draft,
      permission: isOwner ? 'owner' : 'reviewer',
    });
  } catch (error) {
    console.error('Failed to get shared draft:', error);
    return NextResponse.json(
      { error: 'Failed to get draft' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/drafts/shared/[id]
 * Update draft content
 */
export async function PATCH(request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const body = await request.json();
    const result = updateDraftSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: result.error.format() },
        { status: 400 }
      );
    }

    const draft = await updateSharedDraft(session.user.id, id, result.data);

    if (!draft) {
      return NextResponse.json(
        { error: 'Draft not found or no edit permission' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      draft,
      message: 'Draft updated successfully',
    });
  } catch (error) {
    console.error('Failed to update shared draft:', error);
    return NextResponse.json(
      { error: 'Failed to update draft' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/drafts/shared/[id]
 * Delete a shared draft
 */
export async function DELETE(request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const deleted = await deleteSharedDraft(session.user.id, id);

    if (!deleted) {
      return NextResponse.json(
        { error: 'Draft not found or not authorized to delete' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      message: 'Draft deleted successfully',
    });
  } catch (error) {
    console.error('Failed to delete shared draft:', error);
    return NextResponse.json(
      { error: 'Failed to delete draft' },
      { status: 500 }
    );
  }
}
