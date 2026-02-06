/**
 * Webhook Subscriptions API
 *
 * GET  /api/v1/webhooks - List webhook subscriptions
 * POST /api/v1/webhooks - Create a new subscription
 *
 * Authentication: Session (user must be logged in)
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auth } from '@/auth';
import {
  createWebhookSubscription,
  listWebhookSubscriptions,
  WEBHOOK_EVENTS,
  type WebhookEvent,
} from '@/lib/api/webhook-dispatcher';

const createSchema = z.object({
  name: z.string().min(1).max(100),
  url: z.string().url(),
  events: z
    .array(z.string())
    .min(1)
    .refine(
      (events) => events.every((e) => e in WEBHOOK_EVENTS),
      { message: 'Invalid event type' }
    ),
});

/**
 * GET /api/v1/webhooks
 * List all webhook subscriptions for the authenticated user
 */
export async function GET(): Promise<NextResponse> {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json(
      { error: 'Authentication required' },
      { status: 401 }
    );
  }

  try {
    const webhooks = await listWebhookSubscriptions(session.user.id);
    return NextResponse.json({ webhooks });
  } catch (error) {
    console.error('[API] List webhooks error:', error);
    return NextResponse.json(
      { error: 'Failed to list webhooks' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/v1/webhooks
 * Create a new webhook subscription
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json(
      { error: 'Authentication required' },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Invalid JSON body' },
      { status: 400 }
    );
  }

  const parseResult = createSchema.safeParse(body);
  if (!parseResult.success) {
    return NextResponse.json(
      { error: 'Invalid request', details: parseResult.error.flatten() },
      { status: 400 }
    );
  }

  const { name, url, events } = parseResult.data;

  try {
    const subscription = await createWebhookSubscription(
      session.user.id,
      name,
      url,
      events as WebhookEvent[]
    );

    return NextResponse.json(subscription, { status: 201 });
  } catch (error) {
    console.error('[API] Create webhook error:', error);
    return NextResponse.json(
      { error: 'Failed to create webhook' },
      { status: 500 }
    );
  }
}
