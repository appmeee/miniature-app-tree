import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { Resend } from "resend";
import { z } from "zod";
import { createHash, randomBytes, timingSafeEqual } from "crypto";
import bcrypt from "bcryptjs";
import {
  passwordResetEmail,
  passwordChangedEmail,
} from "@/lib/emails/templates";
import {
  rateLimiters,
  getClientIP,
  rateLimitResponse,
} from "@/lib/security/rate-limit";
import { forgetSessionVersion } from "@/lib/security/session-guard";
import { signInEmailKey } from "@/lib/security/sign-in-limit";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

function hashResetToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

// Request password reset
const requestSchema = z.object({
  email: z.string().max(254).email("Invalid email address"),
});

// Reset password with token
const resetSchema = z.object({
  email: z.string().max(254).email("Invalid email address"),
  token: z.string().min(32),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

// POST: Request a password reset email
export async function POST(request: NextRequest) {
  // Rate limit by IP
  const ip = getClientIP(request);
  const rateLimit = await rateLimiters.passwordReset.check(ip);
  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit.resetAt);
  }

  try {
    const body = await request.json();
    const validation = requestSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0].message },
        { status: 400 },
      );
    }

    const { email } = validation.data;

    const emailLimit = await rateLimiters.passwordResetByEmail.check(
      `password-reset:${email.trim().toLowerCase()}`,
    );
    if (!emailLimit.allowed) {
      return rateLimitResponse(emailLimit.resetAt);
    }

    // Check if user exists
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, password: true },
    });

    // Always return success to prevent email enumeration
    if (!user || !user.password) {
      // User doesn't exist or uses OAuth only
      return NextResponse.json({
        message: "If an account exists, a password reset email has been sent.",
      });
    }

    // Delete any existing reset tokens for this email
    await prisma.verificationToken.deleteMany({
      where: { email, type: "PASSWORD_RESET" },
    });

    // Generate secure token (32 bytes = 64 hex chars)
    const token = randomBytes(32).toString("hex");
    const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    // Store token
    await prisma.verificationToken.create({
      data: {
        email,
        token: hashResetToken(token),
        type: "PASSWORD_RESET",
        expires,
      },
    });

    // Generate reset link
    const baseUrl = process.env.NEXTAUTH_URL || "https://www.appmeee.com";
    const resetLink = `${baseUrl}/auth/reset-password?email=${encodeURIComponent(email)}&token=${token}`;

    // Send reset email
    if (resend) {
      try {
        await resend.emails.send({
          from: "AppMeee <noreply@mail.appmeee.com>",
          to: email,
          subject: "Reset your password",
          html: passwordResetEmail(resetLink),
        });
      } catch (emailError) {
        console.error("Failed to send password reset email:", emailError);
        return NextResponse.json(
          { error: "Failed to send reset email" },
          { status: 500 },
        );
      }
    }

    return NextResponse.json({
      message: "If an account exists, a password reset email has been sent.",
    });
  } catch (error) {
    console.error("Password reset request error:", error);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 },
    );
  }
}

// PUT: Reset password with token
export async function PUT(request: NextRequest) {
  // Rate limit by IP
  const ip = getClientIP(request);
  const rateLimit = await rateLimiters.passwordReset.check(ip);
  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit.resetAt);
  }

  try {
    const body = await request.json();
    const validation = resetSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0].message },
        { status: 400 },
      );
    }

    const { email, token, password } = validation.data;

    // Find the token by email and type, then verify token value with constant-time comparison
    const resetToken = await prisma.verificationToken.findFirst({
      where: {
        email,
        type: "PASSWORD_RESET",
        expires: { gt: new Date() },
      },
    });

    const tokenHash = hashResetToken(token);
    if (
      !resetToken ||
      tokenHash.length !== resetToken.token.length ||
      !timingSafeEqual(
        Buffer.from(tokenHash),
        Buffer.from(resetToken.token),
      )
    ) {
      return NextResponse.json(
        { error: "Invalid or expired reset link" },
        { status: 400 },
      );
    }

    // Look up user by the verified token's email, then update by ID
    const user = await prisma.user.findUnique({
      where: { email: resetToken.email },
      select: { id: true },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Invalid or expired reset link" },
        { status: 400 },
      );
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Update user's password by ID (not by user-supplied email)
    const linkUsedUp = await prisma.$transaction(async (transaction) => {
      const usedLink = await transaction.verificationToken.deleteMany({
        where: {
          id: resetToken.id,
          token: resetToken.token,
          expires: { gt: new Date() },
        },
      });
      if (usedLink.count !== 1) {
        return false;
      }
      await transaction.user.update({
        where: { id: user.id },
        data: { password: hashedPassword, tokenVersion: { increment: 1 } },
      });
      return true;
    });

    if (!linkUsedUp) {
      return NextResponse.json(
        { error: "Invalid or expired reset link" },
        { status: 400 },
      );
    }

    forgetSessionVersion(user.id);
    rateLimiters.auth.clear(signInEmailKey(resetToken.email));

    // Send confirmation email
    if (resend) {
      try {
        await resend.emails.send({
          from: "AppMeee <noreply@mail.appmeee.com>",
          to: email,
          subject: "Your password has been changed",
          html: passwordChangedEmail(),
        });
      } catch (emailError) {
        // Don't fail the request if confirmation email fails
        console.error("Failed to send password changed email:", emailError);
      }
    }

    return NextResponse.json({
      message: "Password reset successfully. You can now sign in.",
    });
  } catch (error) {
    console.error("Password reset error:", error);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 },
    );
  }
}
