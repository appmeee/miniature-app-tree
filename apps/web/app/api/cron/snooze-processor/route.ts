import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";

/**
 * POST /api/cron/snooze-processor
 *
 * Background job to process snoozed conversations that are due to resurface.
 * Runs every 5 minutes via Vercel Cron.
 *
 * Logic:
 * - REGARDLESS: Always resurface when time arrives
 * - NO_REPLY: Only resurface if no new messages since snooze was set
 *
 * The NO_REPLY logic uses `snoozedAt` (when snooze was set) to compare against
 * `lastMessageAt`. If a new inbound message arrived after the snooze was set,
 * we skip the reminder since the user already got a response.
 */
export async function POST(request: NextRequest) {
  // Verify cron secret (skip in development for testing)
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (process.env.NODE_ENV !== "development") {
    if (!cronSecret) {
      console.error("[SnoozeProcessor] CRON_SECRET not configured");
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
    const now = new Date();
    const stats = {
      processed: 0,
      resurfaced: 0,
      skippedNoReply: 0,
      errors: 0,
    };

    // Find all conversations with expired snooze
    // Use a transaction for atomicity
    const expiredSnoozes = await prisma.conversation.findMany({
      where: {
        snoozedUntil: {
          lte: now,
          not: null, // Explicitly ensure snoozedUntil is set
        },
      },
      select: {
        id: true,
        userId: true,
        title: true,
        snoozedUntil: true,
        snoozedAt: true, // When snooze was initiated
        reminderType: true,
        lastMessageAt: true,
      },
    });

    console.log(
      `[SnoozeProcessor] Found ${expiredSnoozes.length} expired snoozes to process`,
    );

    // Process each conversation
    for (const conversation of expiredSnoozes) {
      stats.processed++;

      try {
        // Check NO_REPLY condition: skip if new message arrived since snooze was SET
        // We compare lastMessageAt against snoozedAt (not snoozedUntil)
        if (conversation.reminderType === "NO_REPLY") {
          const snoozeStartTime =
            conversation.snoozedAt ?? conversation.snoozedUntil;

          // If there's a message newer than when we SET the snooze, don't remind
          if (
            conversation.lastMessageAt &&
            snoozeStartTime &&
            conversation.lastMessageAt > snoozeStartTime
          ) {
            // New message received after snooze was set - clear snooze silently
            await prisma.conversation.update({
              where: { id: conversation.id },
              data: {
                snoozedUntil: null,
                snoozedAt: null,
                reminderType: null,
                // Keep archived state - user already got their response
                // They can manually unarchive if needed
              },
            });

            stats.skippedNoReply++;
            console.log(
              `[SnoozeProcessor] Skipped ${conversation.id} (NO_REPLY) - ` +
                `received reply at ${conversation.lastMessageAt.toISOString()} ` +
                `after snooze at ${snoozeStartTime.toISOString()}`,
            );
            continue;
          }
        }

        // Resurface the conversation
        await prisma.conversation.update({
          where: { id: conversation.id },
          data: {
            snoozedUntil: null,
            snoozedAt: null,
            reminderType: null,
            isArchived: false, // Move back to inbox
            isRead: false, // Mark as unread so user notices it
          },
        });

        stats.resurfaced++;
        console.log(
          `[SnoozeProcessor] Resurfaced conversation ${conversation.id}: ` +
            `"${conversation.title ?? "Untitled"}" for user ${conversation.userId}`,
        );

        // TODO: Send push notification to user
        // This could be implemented via:
        // 1. Web Push API (requires service worker setup)
        // 2. Email notification
        // 3. In-app notification badge
        // await notifyUser(conversation.userId, {
        //   type: 'SNOOZE_REMINDER',
        //   title: 'Snoozed conversation resurfaced',
        //   body: `Time to follow up on: ${conversation.title}`,
        //   data: { conversationId: conversation.id },
        // });
      } catch (convError) {
        stats.errors++;
        console.error(
          `[SnoozeProcessor] Error processing conversation ${conversation.id}:`,
          convError,
        );
        // Continue processing other conversations
      }
    }

    const duration = Date.now() - startTime;
    console.log("[SnoozeProcessor] Complete:", {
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
    console.error("[SnoozeProcessor] Fatal error:", error);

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
 * GET /api/cron/snooze-processor
 *
 * Vercel Cron handler - runs the snooze processor.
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
    const pendingCount = await prisma.conversation.count({
      where: {
        snoozedUntil: {
          lte: now,
          not: null,
        },
      },
    });

    const upcomingCount = await prisma.conversation.count({
      where: {
        snoozedUntil: {
          gt: now,
          not: null,
        },
      },
    });

    return NextResponse.json({
      status: "healthy",
      pending: pendingCount,
      upcoming: upcomingCount,
      timestamp: now.toISOString(),
    });
  } catch (error) {
    console.error("[SnoozeProcessor] Health check error:", error);
    return NextResponse.json(
      {
        status: "error",
        error: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
