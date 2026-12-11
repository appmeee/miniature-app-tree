import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { Resend } from "resend";
import { z } from "zod";
import { randomBytes } from "crypto";
import { verifyEmailTemplate } from "@/lib/emails/templates";
import {
  rateLimiters,
  getClientIP,
  rateLimitResponse,
} from "@/lib/security/rate-limit";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

// Request verification email
const requestSchema = z.object({
  email: z.string().max(254).email("Invalid email address"),
});

// Verify with code
const verifySchema = z.object({
  email: z.string().max(254).email("Invalid email address"),
  code: z.string().min(6).max(6),
});

// POST: Request a verification email
export async function POST(request: NextRequest) {
  // Rate limit by IP
  const ip = getClientIP(request);
  const rateLimit = await rateLimiters.emailVerification.check(ip);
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

    const emailLimit = await rateLimiters.verificationEmailByEmail.check(
      `verification-email:${email.trim().toLowerCase()}`,
    );
    if (!emailLimit.allowed) {
      return rateLimitResponse(emailLimit.resetAt);
    }

    // Check if user exists
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, emailVerified: true },
    });

    if (!user) {
      // Don't reveal if user exists
      return NextResponse.json({
        message: "If an account exists, a verification email has been sent.",
      });
    }

    if (user.emailVerified) {
      return NextResponse.json({
        message: "Email is already verified.",
      });
    }

    // Delete any existing verification tokens for this email
    await prisma.verificationToken.deleteMany({
      where: { email, type: "EMAIL_VERIFICATION" },
    });

    // Generate 6-digit code
    const code = randomBytes(3).toString("hex").toUpperCase().slice(0, 6);
    const expires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    // Store token
    await prisma.verificationToken.create({
      data: {
        email,
        token: code,
        type: "EMAIL_VERIFICATION",
        expires,
      },
    });

    // Generate verification link
    const baseUrl = process.env.NEXTAUTH_URL || "https://www.appmeee.com";
    const verifyLink = `${baseUrl}/auth/verify-email?email=${encodeURIComponent(email)}&code=${code}`;

    // Send verification email
    if (resend) {
      try {
        await resend.emails.send({
          from: "AppMeee <noreply@mail.appmeee.com>",
          to: email,
          subject: "Verify your email",
          html: verifyEmailTemplate(code, verifyLink),
        });
      } catch (emailError) {
        console.error("Failed to send verification email:", emailError);
        return NextResponse.json(
          { error: "Failed to send verification email" },
          { status: 500 },
        );
      }
    }

    return NextResponse.json({
      message: "Verification email sent. Check your inbox.",
    });
  } catch (error) {
    console.error("Verify email request error:", error);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 },
    );
  }
}

// PUT: Verify the email with code
export async function PUT(request: NextRequest) {
  // Rate limit by IP
  const ip = getClientIP(request);
  const rateLimit = await rateLimiters.emailVerification.check(ip);
  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit.resetAt);
  }

  try {
    const body = await request.json();
    const validation = verifySchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0].message },
        { status: 400 },
      );
    }

    const { email, code } = validation.data;

    const emailLimit = await rateLimiters.emailVerification.check(
      `verify-email:${email}`,
    );
    if (!emailLimit.allowed) {
      return rateLimitResponse(emailLimit.resetAt);
    }

    // Find the token
    const token = await prisma.verificationToken.findFirst({
      where: {
        email,
        token: code.toUpperCase(),
        type: "EMAIL_VERIFICATION",
        expires: { gt: new Date() },
      },
    });

    if (!token) {
      return NextResponse.json(
        { error: "Invalid or expired verification code" },
        { status: 400 },
      );
    }

    // Update user's emailVerified
    await prisma.user.update({
      where: { email },
      data: { emailVerified: new Date() },
    });

    // Delete the token
    await prisma.verificationToken.delete({
      where: { id: token.id },
    });

    return NextResponse.json({
      message: "Email verified successfully!",
    });
  } catch (error) {
    console.error("Email verification error:", error);
    return NextResponse.json(
      { error: "Something went wrong" },
      { status: 500 },
    );
  }
}
