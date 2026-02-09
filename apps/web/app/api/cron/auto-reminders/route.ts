import { NextRequest, NextResponse } from "next/server";
import { processDueReminders } from "@/lib/email/auto-reminders";
import { verifyCronSecret } from "@/lib/security/cron-auth";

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
  if (process.env.NODE_ENV !== "development") {
    const authHeader = request.headers.get("authorization");
    if (!process.env.CRON_SECRET) {
      console.error("[AutoReminders] CRON_SECRET not configured");
      return NextResponse.json(
        { error: "Server misconfiguration" },
        { status: 500 },
      );
    }
    if (!verifyCronSecret(authHeader)) {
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
        error: "Processing failed",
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

  // If valid auth header, run the processor
  if (verifyCronSecret(authHeader)) {
    return POST(request);
  }

  // In development without auth, also run processor
  if (process.env.NODE_ENV === "development") {
    return POST(request);
  }

  // Unauthenticated requests get only a generic status
  return NextResponse.json({ status: "ok" });
}
