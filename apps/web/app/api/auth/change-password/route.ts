import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { Resend } from "resend";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { passwordChangedEmail } from "@/lib/emails/templates";
import {
  rateLimiters,
  getClientIP,
  rateLimitResponse,
} from "@/lib/security/rate-limit";
import {
  invalidateUserSessions,
  requireSecureSession,
} from "@/lib/security/session-guard";
import { auditLogger } from "@/lib/monitoring/audit-logger";
import { AuditLogAction } from "@prisma/client";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(8, "New password must be at least 8 characters"),
});

// POST: Change password for logged-in user
export async function POST(request: NextRequest) {
  // Rate limit by IP
  const ip = getClientIP(request);
  const rateLimit = await rateLimiters.auth.check(ip);
  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit.resetAt);
  }

  try {
    const guard = await requireSecureSession(request);
    if (!guard.valid) return guard.response;

    const body = await request.json();
    const validation = changePasswordSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.errors[0].message },
        { status: 400 },
      );
    }

    const { currentPassword, newPassword } = validation.data;

    // Get user with password
    const user = await prisma.user.findUnique({
      where: { id: guard.userId },
      select: { id: true, email: true, password: true },
    });

    if (!user || !user.password) {
      return NextResponse.json(
        { error: "Cannot change password for OAuth accounts" },
        { status: 400 },
      );
    }

    // Verify current password
    const isValid = await bcrypt.compare(currentPassword, user.password);
    if (!isValid) {
      return NextResponse.json(
        { error: "Current password is incorrect" },
        { status: 400 },
      );
    }

    // Check new password is different
    const isSame = await bcrypt.compare(newPassword, user.password);
    if (isSame) {
      return NextResponse.json(
        { error: "New password must be different from current password" },
        { status: 400 },
      );
    }

    // Hash and update password
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { password: hashedPassword },
    });

    // Invalidate all existing sessions (forces re-login everywhere)
    await invalidateUserSessions(user.id);
    await auditLogger.log({
      userId: user.id,
      action: AuditLogAction.SESSION_REVOKED,
      level: "SECURITY",
      message: "All sessions revoked after password change",
    });

    // Send confirmation email
    if (resend && user.email) {
      try {
        await resend.emails.send({
          from: "AppMeee <noreply@mail.appmeee.com>",
          to: user.email,
          subject: "Your password has been changed",
          html: passwordChangedEmail(),
        });
      } catch (emailError) {
        // Don't fail the request if email fails
        console.error("Failed to send password changed email:", emailError);
      }
    }

    return NextResponse.json({
      message: "Password changed successfully",
    });
  } catch (error) {
    console.error("Change password error:", error);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 },
    );
  }
}
