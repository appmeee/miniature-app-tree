import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";

/**
 * GET /api/tracking/batch
 *
 * Get tracking statistics for multiple messages at once.
 * Optimized for loading tracking data for message lists.
 * Requires authentication and message ownership verification.
 */

const querySchema = z.object({
  messageIds: z.array(z.string()).min(1).max(100),
});

export async function GET(request: NextRequest) {
  try {
    // Authenticate user
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Parse and validate query params
    const { searchParams } = new URL(request.url);
    const messageIds = searchParams.getAll("messageIds");

    const result = querySchema.safeParse({ messageIds });

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid parameters", details: z.flattenError(result.error) },
        { status: 400 },
      );
    }

    const { messageIds: validMessageIds } = result.data;

    // Verify user owns these messages (get only the ones they own)
    const ownedMessages = await prisma.message.findMany({
      where: {
        id: { in: validMessageIds },
        userId: session.user.id,
      },
      select: { id: true },
    });

    const ownedMessageIds = new Set(ownedMessages.map((m) => m.id));

    // Filter to only owned messages
    const filteredIds = validMessageIds.filter((id) => ownedMessageIds.has(id));

    if (filteredIds.length === 0) {
      return NextResponse.json([]);
    }

    // Get tracking records for all messages
    const trackingRecords = await prisma.emailTracking.findMany({
      where: { messageId: { in: filteredIds } },
    });

    // Get opens for unique count calculation
    const opens = await prisma.emailOpen.findMany({
      where: { messageId: { in: filteredIds } },
      select: { messageId: true, ipHash: true },
    });

    // Group opens by messageId
    const opensByMessage = new Map<string, string[]>();
    opens.forEach((o) => {
      const existing = opensByMessage.get(o.messageId) || [];
      existing.push(o.ipHash || "");
      opensByMessage.set(o.messageId, existing);
    });

    // Build response
    const stats = trackingRecords.map((tracking) => {
      const messageOpens = opensByMessage.get(tracking.messageId) || [];
      const uniqueIps = new Set(messageOpens.filter(Boolean));
      const uniqueOpens = uniqueIps.size || (messageOpens.length > 0 ? 1 : 0);

      return {
        messageId: tracking.messageId,
        trackingId: tracking.trackingId,
        openCount: tracking.openCount,
        uniqueOpens,
        firstOpenAt: tracking.firstOpenAt?.toISOString() || null,
        lastOpenAt: tracking.lastOpenAt?.toISOString() || null,
        isEnabled: tracking.isEnabled,
      };
    });

    return NextResponse.json(stats);
  } catch (error) {
    console.error("[TrackingBatch] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
