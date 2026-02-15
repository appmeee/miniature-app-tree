/**
 * Delete Account API - GDPR Right to Erasure
 *
 * Security measures:
 * - 15-day grace period before permanent deletion
 * - Rate limited to 1 request per hour per user
 * - Requires confirmation text
 * - User can cancel during grace period
 * - Audit logging of all deletion events
 */

import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { auditLogger } from "@/lib/monitoring/audit-logger";
import { requireSecureSession } from "@/lib/security/session-guard";
import { z } from "zod";

const deleteAccountSchema = z.object({
  confirmation: z.string(),
});

const DELETION_GRACE_PERIOD_DAYS = 15;
const RATE_LIMIT_HOURS = 1;

/**
 * POST - Schedule account for deletion (15-day grace period)
 */
export async function POST(request: Request) {
  const guard = await requireSecureSession(request);
  if (!guard.valid) return guard.response;

  const userId = guard.userId;

  try {
    // Parse and validate request
    const body = await request.json();
    const parsed = deleteAccountSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request" },
        { status: 400 },
      );
    }

    const { confirmation } = parsed.data;

    if (confirmation !== "DELETE MY ACCOUNT") {
      return NextResponse.json(
        { error: "Invalid confirmation text" },
        { status: 400 },
      );
    }

    // Get current user state
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        deletionRequestedAt: true,
        deletionScheduledAt: true,
        email: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Check if deletion already scheduled
    if (user.deletionScheduledAt) {
      return NextResponse.json(
        {
          error: "Account deletion already scheduled",
          scheduledAt: user.deletionScheduledAt,
          message: `Your account is scheduled for deletion on ${user.deletionScheduledAt.toLocaleDateString()}`,
        },
        { status: 409 },
      );
    }

    // Rate limit: Check if recently requested (within last hour)
    if (user.deletionRequestedAt) {
      const hoursSinceRequest =
        (Date.now() - user.deletionRequestedAt.getTime()) / (1000 * 60 * 60);
      if (hoursSinceRequest < RATE_LIMIT_HOURS) {
        return NextResponse.json(
          {
            error: "Please wait before requesting deletion again",
            retryAfter:
              Math.ceil(RATE_LIMIT_HOURS - hoursSinceRequest) * 60 * 60,
          },
          { status: 429 },
        );
      }
    }

    // Calculate scheduled deletion date
    const now = new Date();
    const scheduledDeletionDate = new Date(now);
    scheduledDeletionDate.setDate(
      scheduledDeletionDate.getDate() + DELETION_GRACE_PERIOD_DAYS,
    );

    // Schedule deletion
    await prisma.user.update({
      where: { id: userId },
      data: {
        deletionRequestedAt: now,
        deletionScheduledAt: scheduledDeletionDate,
      },
    });

    // Log the deletion request
    await auditLogger.log({
      userId,
      action: "USER_DELETION_SCHEDULED",
      level: "SECURITY",
      message: `Account deletion scheduled for ${scheduledDeletionDate.toISOString()}`,
    });

    return NextResponse.json({
      success: true,
      message: `Your account has been scheduled for deletion. You have ${DELETION_GRACE_PERIOD_DAYS} days to cancel this request.`,
      scheduledAt: scheduledDeletionDate,
      gracePeriodDays: DELETION_GRACE_PERIOD_DAYS,
    });
  } catch (error) {
    console.error("Failed to schedule account deletion:", error);

    await auditLogger.log({
      userId,
      action: "SUSPICIOUS_ACTIVITY",
      level: "ERROR",
      message: "Account deletion scheduling failed",
    });

    return NextResponse.json(
      { error: "Failed to schedule account deletion. Please try again." },
      { status: 500 },
    );
  }
}

/**
 * DELETE - Cancel scheduled account deletion
 */
export async function DELETE() {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  try {
    // Get current user state
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        deletionScheduledAt: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (!user.deletionScheduledAt) {
      return NextResponse.json(
        {
          error: "No deletion scheduled",
          message: "Your account is not scheduled for deletion.",
        },
        { status: 400 },
      );
    }

    // Cancel the deletion
    await prisma.user.update({
      where: { id: userId },
      data: {
        deletionRequestedAt: null,
        deletionScheduledAt: null,
      },
    });

    // Log the cancellation
    await auditLogger.log({
      userId,
      action: "USER_DELETION_CANCELLED",
      level: "INFO",
      message: "User cancelled scheduled account deletion",
    });

    return NextResponse.json({
      success: true,
      message: "Account deletion has been cancelled. Your account is safe.",
    });
  } catch (error) {
    console.error("Failed to cancel account deletion:", error);

    await auditLogger.log({
      userId,
      action: "SUSPICIOUS_ACTIVITY",
      level: "ERROR",
      message: "Account deletion cancellation failed",
    });

    return NextResponse.json(
      { error: "Failed to cancel deletion. Please contact support." },
      { status: 500 },
    );
  }
}

/**
 * GET - Check deletion status
 */
export async function GET() {
  const session = await auth();

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const userId = session.user.id;

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        deletionScheduledAt: true,
        deletionRequestedAt: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const isScheduled = !!user.deletionScheduledAt;
    const daysRemaining = isScheduled
      ? Math.ceil(
          (user.deletionScheduledAt!.getTime() - Date.now()) /
            (1000 * 60 * 60 * 24),
        )
      : null;

    return NextResponse.json({
      scheduled: isScheduled,
      scheduledAt: user.deletionScheduledAt,
      requestedAt: user.deletionRequestedAt,
      daysRemaining,
      gracePeriodDays: DELETION_GRACE_PERIOD_DAYS,
    });
  } catch (error) {
    console.error("Failed to check deletion status:", error);
    return NextResponse.json(
      { error: "Failed to check deletion status" },
      { status: 500 },
    );
  }
}
