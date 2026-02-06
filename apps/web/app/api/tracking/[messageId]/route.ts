import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db/prisma';
import { z } from 'zod';
import { getTrackingPixelUrl } from '@/lib/email/tracking';

const updateTrackingSchema = z.object({
  isEnabled: z.boolean(),
});

/**
 * GET /api/tracking/[messageId]
 *
 * Get tracking details for a specific message.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ messageId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { messageId } = await params;

    // Verify ownership
    const message = await prisma.message.findFirst({
      where: {
        id: messageId,
        conversation: {
          userId: session.user.id,
        },
      },
      include: {
        conversation: {
          select: {
            id: true,
            title: true,
          },
        },
      },
    });

    if (!message) {
      return NextResponse.json(
        { error: 'Message not found' },
        { status: 404 }
      );
    }

    // Get tracking record
    const tracking = await prisma.emailTracking.findUnique({
      where: { messageId },
    });

    if (!tracking) {
      return NextResponse.json({
        messageId,
        hasTracking: false,
        isEnabled: false,
        openCount: 0,
        opens: [],
      });
    }

    // Get all opens
    const opens = await prisma.emailOpen.findMany({
      where: { trackingId: tracking.trackingId },
      orderBy: { openedAt: 'desc' },
      take: 100,
    });

    return NextResponse.json({
      messageId,
      hasTracking: true,
      trackingId: tracking.trackingId,
      pixelUrl: getTrackingPixelUrl(tracking.trackingId),
      isEnabled: tracking.isEnabled,
      openCount: tracking.openCount,
      firstOpenAt: tracking.firstOpenAt?.toISOString() || null,
      lastOpenAt: tracking.lastOpenAt?.toISOString() || null,
      subject: message.conversation?.title || 'No Subject',
      sentAt: message.sentAt?.toISOString() || null,
      opens: opens.map((o) => ({
        id: o.id,
        openedAt: o.openedAt.toISOString(),
        device: o.device,
        userAgent: o.userAgent,
        country: o.country,
        region: o.region,
      })),
    });
  } catch (error) {
    console.error('[ReadTracking] Get error:', error);
    return NextResponse.json(
      { error: 'Failed to get tracking details' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/tracking/[messageId]
 *
 * Update tracking settings (enable/disable).
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ messageId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { messageId } = await params;
    const body = await request.json();
    const result = updateTrackingSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: 'Invalid request', details: result.error.errors },
        { status: 400 }
      );
    }

    // Verify ownership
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

    // Update or create tracking record
    const tracking = await prisma.emailTracking.upsert({
      where: { messageId },
      update: { isEnabled: result.data.isEnabled },
      create: {
        messageId,
        trackingId: require('crypto').randomBytes(16).toString('hex'),
        isEnabled: result.data.isEnabled,
      },
    });

    return NextResponse.json({
      messageId,
      trackingId: tracking.trackingId,
      isEnabled: tracking.isEnabled,
      openCount: tracking.openCount,
    });
  } catch (error) {
    console.error('[ReadTracking] Update error:', error);
    return NextResponse.json(
      { error: 'Failed to update tracking' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/tracking/[messageId]
 *
 * Delete tracking data for a message.
 */
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ messageId: string }> }
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { messageId } = await params;

    // Verify ownership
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

    // Find and delete tracking
    const tracking = await prisma.emailTracking.findUnique({
      where: { messageId },
    });

    if (!tracking) {
      return NextResponse.json({ success: true, deleted: false });
    }

    // Delete opens first (due to implicit relation via trackingId)
    await prisma.emailOpen.deleteMany({
      where: { trackingId: tracking.trackingId },
    });

    // Then delete tracking record
    await prisma.emailTracking.delete({
      where: { id: tracking.id },
    });

    console.log('[ReadTracking] Deleted tracking:', { messageId });

    return NextResponse.json({ success: true, deleted: true });
  } catch (error) {
    console.error('[ReadTracking] Delete error:', error);
    return NextResponse.json(
      { error: 'Failed to delete tracking' },
      { status: 500 }
    );
  }
}
