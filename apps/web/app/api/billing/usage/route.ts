/**
 * AI Usage Stats API
 *
 * GET /api/billing/usage - Returns current usage stats for the authenticated user
 *
 * Response:
 * {
 *   today: {
 *     email: { used: number, limit: number, remaining: number },
 *     messaging: { used: number, limit: number, remaining: number }
 *   },
 *   history: { [date: string]: { email: number, messaging: number } }
 * }
 */

import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { getUsageStats, getTodayUsageSummary } from "@/lib/billing/usage";
import { getUserLimits } from "@/lib/billing/subscription";

export async function GET(request: Request) {
  try {
    // Auth check
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;

    // Parse query parameters
    const { searchParams } = new URL(request.url);
    const days = Math.min(
      Math.max(parseInt(searchParams.get("days") || "30", 10), 1),
      90, // Max 90 days
    );

    // Get current limits and usage in parallel
    const [limits, todaySummary, usageStats] = await Promise.all([
      getUserLimits(userId),
      getTodayUsageSummary(userId),
      getUsageStats(userId, days),
    ]);

    return NextResponse.json({
      today: {
        email: {
          used: todaySummary.email.used,
          limit: todaySummary.email.limit,
          remaining: todaySummary.email.remaining,
          hourlyLimit: limits.emailAiAnalysesPerHour,
        },
        messaging: {
          used: todaySummary.messaging.used,
          limit: todaySummary.messaging.limit,
          remaining: todaySummary.messaging.remaining,
          hourlyLimit: limits.messageAiAnalysesPerHour,
        },
      },
      history: usageStats.byDay,
      totals: {
        email: usageStats.email,
        messaging: usageStats.messaging,
        total: usageStats.totalOperations,
        period: `${days} days`,
      },
      features: {
        email: {
          summarizationEnabled: limits.emailSummarizationEnabled,
        },
        messaging: {
          prioritizationEnabled: limits.messagePrioritizationEnabled,
          summarizationEnabled: limits.messageSummarizationEnabled,
        },
      },
    });
  } catch (error) {
    console.error("[API] Error fetching usage stats:", error);
    return NextResponse.json(
      { error: "Failed to fetch usage statistics" },
      { status: 500 },
    );
  }
}
