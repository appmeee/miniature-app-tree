import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { runAutoArchiveRules } from "@/lib/email/auto-archive";
import { verifyCronSecret } from "@/lib/security/cron-auth";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return POST(request);
}

export async function POST(request: NextRequest) {
  if (process.env.NODE_ENV !== "development") {
    const authHeader = request.headers.get("authorization");
    if (!process.env.CRON_SECRET) {
      console.error("[AutoArchive] CRON_SECRET not configured");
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
  const totals = { archived: 0, deleted: 0, markedRead: 0 };
  let errors = 0;

  try {
    const usersWithRules = await prisma.autoArchiveRule.findMany({
      where: { isEnabled: true },
      select: { userId: true },
      distinct: ["userId"],
    });

    for (const { userId } of usersWithRules) {
      try {
        const result = await runAutoArchiveRules(userId, "daily");
        totals.archived += result.archived;
        totals.deleted += result.deleted;
        totals.markedRead += result.markedRead;
      } catch (error) {
        errors++;
        console.error(`[AutoArchive] Error for user ${userId}:`, error);
      }
    }

    const durationMs = Date.now() - startTime;
    console.log("[AutoArchive] Complete:", { ...totals, errors, durationMs });

    return NextResponse.json({
      success: true,
      totals,
      errors,
      usersProcessed: usersWithRules.length,
      durationMs,
    });
  } catch (error) {
    console.error("[AutoArchive] Fatal error:", error);
    return NextResponse.json(
      { error: "Processing failed" },
      { status: 500 },
    );
  }
}
