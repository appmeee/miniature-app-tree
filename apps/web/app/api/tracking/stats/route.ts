import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db/prisma';
import { z } from 'zod';

/**
 * GET /api/tracking/stats
 *
 * Get tracking statistics for a specific message.
 * Requires authentication and message ownership verification.
 */

const querySchema = z.object({
  messageId: z.string().min(1, 'messageId is required'),
});

export async function GET(request: NextRequest) {
  try {
    // Authenticate user
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Parse and validate query params
    const { searchParams } = new URL(request.url);
    const result = querySchema.safeParse({
      messageId: searchParams.get('messageId'),
    });

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid parameters', details: result.error.flatten() },
        { status: 400 }
      );
    }

    const { messageId } = result.data;

    // Verify user owns this message
    const message = await prisma.message.findFirst({
      where: {
        id: messageId,
        userId: session.user.id,
      },
      select: { id: true },
    });

    if (!message) {
      return NextResponse.json(
        { error: 'Message not found' },
        { status: 404 }
      );
    }

    // Get tracking stats
    const tracking = await prisma.emailTracking.findUnique({
      where: { messageId },
    });

    if (!tracking) {
      return NextResponse.json(
        { error: 'No tracking data for this message' },
        { status: 404 }
      );
    }

    // Get opens for unique count
    const opens = await prisma.emailOpen.findMany({
      where: { messageId },
      select: { ipHash: true },
    });

    // Calculate unique opens by IP hash
    const uniqueIps = new Set(opens.map((o) => o.ipHash).filter(Boolean));
    const uniqueOpens = uniqueIps.size || (opens.length > 0 ? 1 : 0);

    return NextResponse.json({
      messageId: tracking.messageId,
      trackingId: tracking.trackingId,
      openCount: tracking.openCount,
      uniqueOpens,
      firstOpenAt: tracking.firstOpenAt?.toISOString() || null,
      lastOpenAt: tracking.lastOpenAt?.toISOString() || null,
      isEnabled: tracking.isEnabled,
    });
  } catch (error) {
    console.error('[TrackingStats] Error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
