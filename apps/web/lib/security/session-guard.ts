import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { auditLogger } from "@/lib/monitoring/audit-logger";
import { AuditLogAction } from "@prisma/client";

// In-memory cache for tokenVersion lookups (avoids DB hit on every request)
const tokenVersionCache = new Map<
  string,
  { version: number; expiresAt: number }
>();
const CACHE_TTL_MS = 30 * 1000; // 30 seconds

// Grace period: after tokenVersion is incremented, allow inflight requests
// a short window to complete before rejecting them (prevents race conditions
// where a legit request is mid-flight during password change)
const VERSION_GRACE_MS = 10 * 1000; // 10 seconds

// Track when each user's version was last incremented (for grace period)
const versionBumpTimestamps = new Map<string, number>();

/**
 * Check if a JWT's tokenVersion matches the current DB value.
 * Uses a 30-second in-memory cache to reduce database load.
 * Includes a 10-second grace period after version bumps for inflight requests.
 */
export async function validateTokenVersion(
  userId: string,
  tokenVersion: number,
  { fresh = false }: { fresh?: boolean } = {},
): Promise<boolean> {
  const cached = fresh ? undefined : tokenVersionCache.get(userId);
  if (
    cached &&
    Date.now() < cached.expiresAt &&
    tokenVersion <= cached.version
  ) {
    if (cached.version === tokenVersion) return true;

    // Version mismatch — check if within grace period
    const bumpTime = versionBumpTimestamps.get(userId);
    if (bumpTime && Date.now() - bumpTime < VERSION_GRACE_MS) {
      return cached.version - 1 === tokenVersion;
    }
    return false;
  }

  const bumpBeforeRead = versionBumpTimestamps.get(userId);
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { tokenVersion: true },
  });

  if (!user) return false;

  if (versionBumpTimestamps.get(userId) === bumpBeforeRead) {
    tokenVersionCache.set(userId, {
      version: user.tokenVersion,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
  }

  if (user.tokenVersion === tokenVersion) return true;

  // Check grace period for DB-fetched version too
  const bumpTime = versionBumpTimestamps.get(userId);
  if (!fresh && bumpTime && Date.now() - bumpTime < VERSION_GRACE_MS) {
    return user.tokenVersion - 1 === tokenVersion;
  }
  return false;
}

/**
 * Increment tokenVersion in DB, invalidating all existing JWT sessions.
 * Also busts the local cache so same-process validation fails immediately
 * (after the 10-second grace period for inflight requests).
 */
export async function invalidateUserSessions(userId: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: { tokenVersion: { increment: 1 } },
  });

  forgetSessionVersion(userId);
}

export function forgetSessionVersion(userId: string): void {
  // Record bump timestamp for grace period
  const previousBump = versionBumpTimestamps.get(userId) ?? 0;
  versionBumpTimestamps.set(userId, Math.max(Date.now(), previousBump + 1));

  // Bust cache so this process picks up the new version on next check
  tokenVersionCache.delete(userId);
}

type SecureSessionResult =
  | { valid: true; userId: string; tokenVersion: number }
  | { valid: false; response: NextResponse };

/**
 * Full session validation for critical routes:
 * 1. Verify auth session exists
 * 2. Check tokenVersion against DB (cached, with grace period)
 * 3. Log suspicious user-agent patterns
 *
 * Returns the userId if valid, or a NextResponse to return if invalid.
 */
export async function requireSecureSession(
  request: Request,
): Promise<SecureSessionResult> {
  const session = await auth();
  if (!session?.user?.id) {
    return {
      valid: false,
      response: NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 },
      ),
    };
  }

  const userId = session.user.id;

  // Check tokenVersion (stale tokens from before password change / manual revoke)
  if (session.tokenVersion !== undefined) {
    const versionValid = await validateTokenVersion(
      userId,
      session.tokenVersion,
    );
    if (!versionValid) {
      await auditLogger.log({
        userId,
        action: AuditLogAction.SUSPICIOUS_SESSION_DETECTED,
        level: "SECURITY",
        message: "Stale token version detected — possible session hijacking",
      });
      return {
        valid: false,
        response: NextResponse.json(
          { error: "Session expired. Please sign in again." },
          { status: 401 },
        ),
      };
    }
  }

  // User-agent binding: log if UA is missing (automated tools / bots)
  try {
    const headersList = await headers();
    const currentUA = headersList.get("user-agent") || "";

    if (!currentUA) {
      await auditLogger.log({
        userId,
        action: AuditLogAction.SUSPICIOUS_SESSION_DETECTED,
        level: "WARNING",
        message: "Request with missing user-agent header",
      });
    }
  } catch {
    // Headers not available — skip UA check
  }

  return { valid: true, userId, tokenVersion: session.tokenVersion ?? 0 };
}

// Export for testing
export { tokenVersionCache, CACHE_TTL_MS, versionBumpTimestamps };
