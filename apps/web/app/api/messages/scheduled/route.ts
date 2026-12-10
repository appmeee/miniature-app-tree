import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";
import { getUserPlanId } from "@/lib/billing/subscription";
import type { PlanId } from "@/lib/billing/plans";
import { rateLimiters, rateLimitResponse } from "@/lib/security/rate-limit";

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

const createScheduledMessageSchema = z.object({
  channelId: z.string(),
  to: z.array(z.string().email()).min(1),
  cc: z.array(z.string().email()).default([]),
  bcc: z.array(z.string().email()).default([]),
  subject: z.string().optional(),
  body: z.string().min(1),
  htmlBody: z.string().optional(),
  scheduledAt: z.string().transform((val) => new Date(val)),
  timezone: z.string().optional(),
});

// Preset schedule helpers
const SCHEDULE_PRESETS = {
  "1h": () => new Date(Date.now() + 60 * 60 * 1000),
  "2h": () => new Date(Date.now() + 2 * 60 * 60 * 1000),
  tomorrow_8am: () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(8, 0, 0, 0);
    return tomorrow;
  },
  tomorrow_9am: () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(9, 0, 0, 0);
    return tomorrow;
  },
  monday_9am: () => {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const daysUntilMonday =
      dayOfWeek === 0 ? 1 : dayOfWeek === 1 ? 7 : 8 - dayOfWeek;
    const monday = new Date(now);
    monday.setDate(monday.getDate() + daysUntilMonday);
    monday.setHours(9, 0, 0, 0);
    return monday;
  },
} as const;

const presetSchema = z.object({
  channelId: z.string(),
  to: z.array(z.string().email()).min(1),
  cc: z.array(z.string().email()).default([]),
  bcc: z.array(z.string().email()).default([]),
  subject: z.string().optional(),
  body: z.string().min(1),
  htmlBody: z.string().optional(),
  preset: z.enum(["1h", "2h", "tomorrow_8am", "tomorrow_9am", "monday_9am"]),
  timezone: z.string().optional(),
});

/**
 * POST /api/messages/scheduled
 *
 * Schedule a message to be sent later.
 *
 * Supports custom time or presets:
 * - Custom: { scheduledAt: "2024-01-20T15:00:00Z", ... }
 * - Preset: { preset: "tomorrow_9am", ... }
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await rateLimiters.apiWrite.check(session.user.id);
    if (!rateLimit.allowed) {
      return rateLimitResponse(rateLimit.resetAt);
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

    const body = await request.json();

    // Try parsing as preset first, then as custom time
    let scheduledAt: Date;
    let messageData: {
      channelId: string;
      to: string[];
      cc: string[];
      bcc: string[];
      subject?: string;
      body: string;
      htmlBody?: string;
      timezone?: string;
    };

    const presetResult = presetSchema.safeParse(body);
    if (presetResult.success) {
      scheduledAt = SCHEDULE_PRESETS[presetResult.data.preset]();
      messageData = presetResult.data;
    } else {
      const customResult = createScheduledMessageSchema.safeParse(body);
      if (!customResult.success) {
        return NextResponse.json(
          { error: "Invalid request", details: customResult.error.issues },
          { status: 400 },
        );
      }
      scheduledAt = customResult.data.scheduledAt;
      messageData = customResult.data;
    }

    // Validate schedule time is in the future (at least 1 minute)
    const minScheduleTime = new Date(Date.now() + 60 * 1000);
    if (scheduledAt <= minScheduleTime) {
      return NextResponse.json(
        { error: "Schedule time must be at least 1 minute in the future" },
        { status: 400 },
      );
    }

    // Verify channel ownership
    const channel = await prisma.channel.findFirst({
      where: {
        id: messageData.channelId,
        userId: session.user.id,
        type: { in: ["GMAIL", "OUTLOOK"] }, // Only email channels support scheduling
      },
    });

    if (!channel) {
      return NextResponse.json(
        { error: "Channel not found or not an email channel" },
        { status: 404 },
      );
    }

    const scheduledMessage = await prisma.scheduledMessage.create({
      data: {
        userId: session.user.id,
        channelId: messageData.channelId,
        to: messageData.to,
        cc: messageData.cc,
        bcc: messageData.bcc,
        subject: messageData.subject,
        body: messageData.body,
        htmlBody: messageData.htmlBody,
        scheduledAt,
        timezone: messageData.timezone,
        status: "PENDING",
      },
    });

    console.log("[ScheduledMessage] Created:", {
      id: scheduledMessage.id,
      scheduledAt,
      to: messageData.to,
    });

    return NextResponse.json({
      scheduledMessage: {
        id: scheduledMessage.id,
        to: scheduledMessage.to,
        subject: scheduledMessage.subject,
        scheduledAt: scheduledMessage.scheduledAt,
        status: scheduledMessage.status,
      },
    });
  } catch (error) {
    console.error("[ScheduledMessage] Create error:", error);
    return NextResponse.json(
      { error: "Failed to schedule message" },
      { status: 500 },
    );
  }
}

/**
 * GET /api/messages/scheduled
 *
 * List all scheduled messages for the current user.
 * Query params:
 * - status: Filter by status (PENDING, SENT, CANCELLED, FAILED)
 */
export async function GET(request: NextRequest) {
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

    const { searchParams } = new URL(request.url);
    const statusParam = searchParams.get("status");
    const status =
      statusParam &&
      ["PENDING", "SENT", "CANCELLED", "FAILED"].includes(statusParam)
        ? (statusParam as "PENDING" | "SENT" | "CANCELLED" | "FAILED")
        : undefined;

    const messages = await prisma.scheduledMessage.findMany({
      where: {
        userId: session.user.id,
        ...(status && { status }),
      },
      include: {
        channel: {
          select: {
            type: true,
            name: true,
          },
        },
      },
      orderBy: { scheduledAt: "asc" },
    });

    // Group by status for UI
    const grouped = {
      pending: messages.filter((m) => m.status === "PENDING"),
      sent: messages.filter((m) => m.status === "SENT"),
      cancelled: messages.filter((m) => m.status === "CANCELLED"),
      failed: messages.filter((m) => m.status === "FAILED"),
    };

    return NextResponse.json({
      messages,
      grouped,
      total: messages.length,
    });
  } catch (error) {
    console.error("[ScheduledMessage] List error:", error);
    return NextResponse.json(
      { error: "Failed to list scheduled messages" },
      { status: 500 },
    );
  }
}
