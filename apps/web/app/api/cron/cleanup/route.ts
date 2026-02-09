import { NextRequest, NextResponse } from "next/server";
import { cleanupOldLogs, cleanupCriticalLogs } from "@/lib/monitoring/cleanup";
import { verifyCronSecret } from "@/lib/security/cron-auth";

export const dynamic = "force-dynamic"; // Prevent caching

/**
 * GET /api/cron/cleanup
 *
 * Vercel Cron handler - runs the cleanup tasks.
 */
export async function GET(request: NextRequest) {
  return runCleanup(request);
}

/**
 * POST /api/cron/cleanup
 *
 * Alternative trigger method (for backwards compatibility).
 */
export async function POST(request: NextRequest) {
  return runCleanup(request);
}

async function runCleanup(request: NextRequest) {
  // Verify this is from a trusted source (e.g., Vercel Cron, GitHub Actions)
  if (process.env.NODE_ENV !== "development") {
    const authHeader = request.headers.get("authorization");
    if (!process.env.CRON_SECRET) {
      console.error("[Cleanup] CRON_SECRET not configured");
      return NextResponse.json(
        { error: "Server misconfiguration" },
        { status: 500 },
      );
    }
    if (!verifyCronSecret(authHeader)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    // Run cleanup tasks
    await Promise.all([
      cleanupOldLogs(30), // Clean INFO/WARNING logs older than 30 days
      cleanupCriticalLogs(90), // Clean ERROR/SECURITY/CRITICAL logs older than 90 days
    ]);

    console.log("[Cleanup] Complete");
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Cron cleanup error:", error);
    return NextResponse.json(
      { error: "Cleanup failed" },
      { status: 500 },
    );
  }
}
