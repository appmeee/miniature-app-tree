import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { processDueReminders } from "@/lib/email/auto-reminders";

/**
 * POST /api/cron/auto-reminders
 *
 * Background job to process auto-reminders that are due.
 * Runs every 5 minutes via Vercel Cron.
 *
 * Logic:
 * - Find all PENDING reminders where remindAt <= now
 * - Check if a reply was received after the reminder was created
 * - If reply received: mark as REPLY_RECEIVED, don't trigger
 * - If no reply: mark as TRIGGERED, resurface conversation in inbox
 */
export async function POST(request: NextRequest) {
  // Verify cron secret (skip in development for testing)
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (process.env.NODE_ENV !== "development") {
    if (!cronSecret) {
      console.error("[AutoReminders] CRON_SECRET not configured");
      return NextResponse.json(
        { error: "Server misconfiguration" },
        { status: 500 },
      );
    }
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const startTime = Date.now();

  try {
    const stats = await processDueReminders();

    const duration = Date.now() - startTime;
    console.log("[AutoReminders] Processing complete:", {
      ...stats,
      durationMs: duration,
    });

    return NextResponse.json({
      success: true,
      stats,
      durationMs: duration,
    });
  } catch (error) {
    const duration = Date.now() - startTime;
    console.error("[AutoReminders] Fatal error:", error);

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Processing failed",
        durationMs: duration,
      },
      { status: 500 },
    );
  }
}

/**
 * GET /api/cron/auto-reminders
 *
 * Vercel Cron handler - runs the auto-reminders processor.
 * With auth: runs the processor
 * Without auth: returns health info for monitoring
 */
export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  // If valid auth header, run the processor
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return POST(request);
  }

  // In development without auth, also run processor
  if (process.env.NODE_ENV === "development") {
    return POST(request);
  }

  // Otherwise return health info
  try {
    const now = new Date();

    const [pendingCount, dueCount, triggeredTodayCount] = await Promise.all([
      // Total pending reminders
      prisma.autoReminder.count({
        where: {
          status: "PENDING",
        },
      }),
      // Due reminders (should be processed)
      prisma.autoReminder.count({
        where: {
          status: "PENDING",
          remindAt: {
            lte: now,
          },
        },
      }),
      // Reminders triggered today
      prisma.autoReminder.count({
        where: {
          status: "TRIGGERED",
          remindAt: {
            gte: new Date(now.getFullYear(), now.getMonth(), now.getDate()),
          },
        },
      }),
    ]);

    return NextResponse.json({
      status: "healthy",
      pending: pendingCount,
      due: dueCount,
      triggeredToday: triggeredTodayCount,
      timestamp: now.toISOString(),
    });
  } catch (error) {
    console.error("[AutoReminders] Health check error:", error);
    return NextResponse.json(
      {
        status: "error",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
