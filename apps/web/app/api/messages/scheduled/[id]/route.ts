import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";
import { getUserPlanId } from "@/lib/billing/subscription";
import type { PlanId } from "@/lib/billing/plans";

/**
 * Check if user has Pro+ tier access (message scheduling feature)
 */
async function hasSchedulingAccess(userId: string): Promise<boolean> {
  const planId = await getUserPlanId(userId);
  const tierOrder: PlanId[] = ["free", "pro", "business", "enterprise"];
  const userTierIndex = tierOrder.indexOf(planId);
  const proTierIndex = tierOrder.indexOf("pro");
  return userTierIndex >= proTierIndex;
}

const updateScheduledMessageSchema = z.object({
  to: z.array(z.string().email()).min(1).optional(),
  cc: z.array(z.string().email()).optional(),
  bcc: z.array(z.string().email()).optional(),
  subject: z.string().optional(),
  body: z.string().min(1).optional(),
  htmlBody: z.string().optional().nullable(),
  scheduledAt: z
    .string()
    .transform((val) => new Date(val))
    .optional(),
});

/**
 * GET /api/messages/scheduled/[id]
 *
 * Get a single scheduled message.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check Pro+ subscription for message scheduling
    const hasAccess = await hasSchedulingAccess(session.user.id);
    if (!hasAccess) {
      return NextResponse.json(
        {
          error: "Message scheduling requires Pro or higher subscription",
          code: "UPGRADE_REQUIRED",
        },
        { status: 403 },
      );
    }

    const { id } = await params;

    const message = await prisma.scheduledMessage.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
      include: {
        channel: {
          select: {
            type: true,
            name: true,
          },
        },
      },
    });

    if (!message) {
      return NextResponse.json(
        { error: "Scheduled message not found" },
        { status: 404 },
      );
    }

    return NextResponse.json({ message });
  } catch (error) {
    console.error("[ScheduledMessage] Get error:", error);
    return NextResponse.json(
      { error: "Failed to get scheduled message" },
      { status: 500 },
    );
  }
}

/**
 * PATCH /api/messages/scheduled/[id]
 *
 * Update a scheduled message (only if still PENDING).
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check Pro+ subscription for message scheduling
    const hasAccess = await hasSchedulingAccess(session.user.id);
    if (!hasAccess) {
      return NextResponse.json(
        {
          error: "Message scheduling requires Pro or higher subscription",
          code: "UPGRADE_REQUIRED",
        },
        { status: 403 },
      );
    }

    const { id } = await params;
    const body = await request.json();
    const result = updateScheduledMessageSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: result.error.issues },
        { status: 400 },
      );
    }

    // Verify ownership and status
    const existing = await prisma.scheduledMessage.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Scheduled message not found" },
        { status: 404 },
      );
    }

    if (existing.status !== "PENDING") {
      return NextResponse.json(
        { error: `Cannot update message with status: ${existing.status}` },
        { status: 400 },
      );
    }

    // Validate new schedule time if provided
    if (result.data.scheduledAt) {
      const minScheduleTime = new Date(Date.now() + 60 * 1000);
      if (result.data.scheduledAt <= minScheduleTime) {
        return NextResponse.json(
          { error: "Schedule time must be at least 1 minute in the future" },
          { status: 400 },
        );
      }
    }

    const message = await prisma.scheduledMessage.update({
      where: { id },
      data: result.data,
      include: {
        channel: {
          select: {
            type: true,
            name: true,
          },
        },
      },
    });

    console.log("[ScheduledMessage] Updated:", {
      id: message.id,
      scheduledAt: message.scheduledAt,
    });

    return NextResponse.json({ message });
  } catch (error) {
    console.error("[ScheduledMessage] Update error:", error);
    return NextResponse.json(
      { error: "Failed to update scheduled message" },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/messages/scheduled/[id]
 *
 * Cancel a scheduled message (only if still PENDING).
 */
export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check Pro+ subscription for message scheduling
    const hasAccess = await hasSchedulingAccess(session.user.id);
    if (!hasAccess) {
      return NextResponse.json(
        {
          error: "Message scheduling requires Pro or higher subscription",
          code: "UPGRADE_REQUIRED",
        },
        { status: 403 },
      );
    }

    const { id } = await params;

    // Verify ownership and status
    const existing = await prisma.scheduledMessage.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Scheduled message not found" },
        { status: 404 },
      );
    }

    if (existing.status !== "PENDING") {
      return NextResponse.json(
        { error: `Cannot cancel message with status: ${existing.status}` },
        { status: 400 },
      );
    }

    // Mark as cancelled (don't delete - keep for history)
    await prisma.scheduledMessage.update({
      where: { id },
      data: { status: "CANCELLED" },
    });

    console.log("[ScheduledMessage] Cancelled:", { id });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[ScheduledMessage] Cancel error:", error);
    return NextResponse.json(
      { error: "Failed to cancel scheduled message" },
      { status: 500 },
    );
  }
}
