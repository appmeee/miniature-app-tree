import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import {
  rateLimiters,
  getClientIP,
  rateLimitResponse,
} from "@/lib/security/rate-limit";
import { invalidateUserSessions } from "@/lib/security/session-guard";
import { auditLogger } from "@/lib/monitoring/audit-logger";
import { AuditLogAction } from "@prisma/client";

export async function POST(request: NextRequest) {
  const ip = getClientIP(request);
  const rateLimit = await rateLimiters.auth.check(ip);
  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit.resetAt);
  }

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await invalidateUserSessions(session.user.id);
  await auditLogger.log({
    userId: session.user.id,
    action: AuditLogAction.SESSION_REVOKED,
    level: "SECURITY",
    message: "All sessions revoked by user request",
  });

  return NextResponse.json({
    message: "All sessions revoked. Please sign in again.",
  });
}
