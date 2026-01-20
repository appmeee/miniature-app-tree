import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db/prisma';
import { z } from 'zod';
import { generateTrackingId, getTrackingPixelUrl } from '@/lib/email/tracking';

const createTrackingSchema = z.object({
  messageId: z.string(),
});

/**
 * POST /api/tracking
 *
 * Create a tracking record for an email message.
 * Returns the tracking ID and pixel URL to embed in the email.
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const result = createTrackingSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: result.error.errors },
        { status: 400 }
      );
    }

    const { messageId } = result.data;

    // Verify the message belongs to this user
    const message = await prisma.message.findFirst({
      where: {
        id: messageId,
        conversation: {
          userId: session.user.id,
        },
      },
    });

    if (!message) {
      return NextResponse.json(
        { error: 'Message not found' },
        { status: 404 }
      );
    }

    // Check if tracking already exists
    const existing = await prisma.emailTracking.findUnique({
      where: { messageId },
    });

    if (existing) {
      return NextResponse.json({
        trackingId: existing.trackingId,
        pixelUrl: getTrackingPixelUrl(existing.trackingId),
        isEnabled: existing.isEnabled,
        openCount: existing.openCount,
        firstOpenAt: existing.firstOpenAt?.toISOString() || null,
        lastOpenAt: existing.lastOpenAt?.toISOString() || null,
      });
    }

    // Create new tracking record
    const trackingId = generateTrackingId();
    const tracking = await prisma.emailTracking.create({
      data: {
        messageId,
        trackingId,
        isEnabled: true,
      },
    });

    console.log('[ReadTracking] Created tracking:', { messageId, trackingId });

    return NextResponse.json({
      trackingId: tracking.trackingId,
      pixelUrl: getTrackingPixelUrl(tracking.trackingId),
      isEnabled: tracking.isEnabled,
      openCount: 0,
      firstOpenAt: null,
      lastOpenAt: null,
    });
  } catch (error) {
    console.error('[ReadTracking] Create error:', error);
    return NextResponse.json(
      { error: 'Failed to create tracking' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/tracking
 *
 * Get recent email opens for the current user.
 *
 * Query params:
 * - limit: Max results (default 50)
 * - cursor: Pagination cursor (open ID)
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 100);
    const cursor = searchParams.get('cursor');

    // First get user's messages that have tracking with opens
    // Since EmailTracking doesn't have a direct relation, we need to join manually
    const userMessages = await prisma.message.findMany({
      where: {
        conversation: {
          userId: session.user.id,
        },
        direction: 'OUTBOUND', // Only track outbound messages
      },
      select: {
        id: true,
        content: true,
        sentAt: true,
        conversation: {
          select: {
            id: true,
            title: true,
          },
        },
      },
    });

    const messageIds = userMessages.map((m) => m.id);
    const messageMap = new Map(userMessages.map((m) => [m.id, m]));

    // Get tracking records for user's messages
    const trackingRecords = await prisma.emailTracking.findMany({
      where: {
        messageId: { in: messageIds },
        openCount: { gt: 0 }, // Only show emails that have been opened
      },
      orderBy: { lastOpenAt: 'desc' },
      take: limit,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });

    // Get detailed opens for the most recent
    const recentOpens = await prisma.emailOpen.findMany({
      where: {
        trackingId: {
          in: trackingRecords.slice(0, 10).map((t) => t.trackingId),
        },
      },
      orderBy: { openedAt: 'desc' },
      take: 50,
    });

    const nextCursor =
      trackingRecords.length === limit
        ? trackingRecords[trackingRecords.length - 1].id
        : null;

    return NextResponse.json({
      tracking: trackingRecords.map((t) => {
        const msg = messageMap.get(t.messageId);
        return {
          id: t.id,
          messageId: t.messageId,
          subject: msg?.conversation?.title || 'No Subject',
          preview: msg?.content?.substring(0, 100) || '',
          sentAt: msg?.sentAt?.toISOString() || null,
          openCount: t.openCount,
          firstOpenAt: t.firstOpenAt?.toISOString() || null,
          lastOpenAt: t.lastOpenAt?.toISOString() || null,
          conversationId: msg?.conversation?.id || null,
        };
      }),
      recentOpens: recentOpens.map((o) => ({
        id: o.id,
        trackingId: o.trackingId,
        openedAt: o.openedAt.toISOString(),
        device: o.device,
        country: o.country,
        region: o.region,
      })),
      nextCursor,
    });
  } catch (error) {
    console.error('[ReadTracking] List error:', error);
    return NextResponse.json(
      { error: 'Failed to get tracking data' },
      { status: 500 }
    );
  }
}
