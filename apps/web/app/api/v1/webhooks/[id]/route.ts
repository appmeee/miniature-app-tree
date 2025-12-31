/**
 * Individual Webhook Subscription API
 *
 * DELETE /api/v1/webhooks/[id] - Delete a subscription
 * PATCH  /api/v1/webhooks/[id] - Toggle active state
 *
 * Authentication: Session (user must be logged in)
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/auth';
import {
  deleteWebhookSubscription,
  toggleWebhookSubscription,
} from '@/lib/api/webhook-dispatcher';

interface RouteContext {
  params: Promise<{ id: string }>;
}

const patchSchema = z.object({
  isActive: z.boolean(),
});

/**
 * DELETE /api/v1/webhooks/[id]
 * Delete a webhook subscription
 */
export async function DELETE(
  _request: NextRequest,
  routeContext: RouteContext
): Promise<NextResponse> {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json(
      { error: 'Authentication required' },
      { status: 401 }
    );
  }

  const { id } = await routeContext.params;

  try {
    const deleted = await deleteWebhookSubscription(id, session.user.id);

    if (!deleted) {
      return NextResponse.json(
        { error: 'Webhook not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[API] Delete webhook error:', error);
    return NextResponse.json(
      { error: 'Failed to delete webhook' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/v1/webhooks/[id]
 * Toggle webhook active state
 */
export async function PATCH(
  request: NextRequest,
  routeContext: RouteContext
): Promise<NextResponse> {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json(
      { error: 'Authentication required' },
      { status: 401 }
    );
  }

  const { id } = await routeContext.params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON body' },
      { status: 400 }
    );
  }

  const parseResult = patchSchema.safeParse(body);
  if (!parseResult.success) {
    return NextResponse.json(
      { error: 'Invalid request', details: parseResult.error.flatten() },
      { status: 400 }
    );
  }

  const { isActive } = parseResult.data;

  try {
    const updated = await toggleWebhookSubscription(id, session.user.id, isActive);

    if (!updated) {
      return NextResponse.json(
        { error: 'Webhook not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, isActive });
  } catch (error) {
    console.error('[API] Toggle webhook error:', error);
    return NextResponse.json(
      { error: 'Failed to update webhook' },
      { status: 500 }
    );
  }
}
