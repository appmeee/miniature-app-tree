/**
 * Draft Status API
 *
 * PATCH - Update draft status (submit for review, approve)
 */

import { auth } from '@/auth';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { submitForReview, approveDraft, markDraftSent } from '@/lib/email/shared-drafts';

// Schema for updating status
const updateStatusSchema = z.object({
  action: z.enum(['submit_review', 'approve', 'mark_sent']),
});

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * PATCH /api/drafts/shared/[id]/status
 * Update draft status
 */
export async function PATCH(request: Request, context: RouteContext) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { id } = await context.params;

  try {
    const body = await request.json();
    const result = updateStatusSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: result.error.format() },
        { status: 400 }
      );
    }

    const { action } = result.data;

    switch (action) {
      case 'submit_review': {
        const draft = await submitForReview(session.user.id, id);
        if (!draft) {
          return NextResponse.json(
            { error: 'Draft not found or not authorized' },
            { status: 404 }
          );
        }
        return NextResponse.json({
          draft,
          message: 'Draft submitted for review',
        });
      }

      case 'approve': {
        const draft = await approveDraft(session.user.id, id);
        if (!draft) {
          return NextResponse.json(
            { error: 'Draft not found or no permission to approve' },
            { status: 404 }
          );
        }
        return NextResponse.json({
          draft,
          message: 'Draft approved',
        });
      }

      case 'mark_sent': {
        const draft = await markDraftSent(session.user.id, id);
        if (!draft) {
          return NextResponse.json(
            { error: 'Draft not found or not authorized' },
            { status: 404 }
          );
        }
        return NextResponse.json({
          draft,
          message: 'Draft marked as sent',
        });
      }

      default:
        return NextResponse.json(
          { error: 'Unknown action' },
          { status: 400 }
        );
    }
  } catch (error) {
    console.error('Failed to update draft status:', error);
    return NextResponse.json(
      { error: 'Failed to update status' },
      { status: 500 }
    );
  }
}
