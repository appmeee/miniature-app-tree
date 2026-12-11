import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";
import { Resend } from "resend";
import { welcomeEmail } from "@/lib/emails/templates";
import {
  rateLimiters,
  getClientIP,
  rateLimitResponse,
  refusalWithoutAddress,
} from "@/lib/security/rate-limit";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

// Validation schema
const signUpSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().max(254).email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export async function POST(request: NextRequest) {
  // Rate limit by IP
  const ip = getClientIP(request);
  const rateLimit = await rateLimiters.auth.check(ip);
  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit.resetAt);
  }

  try {
    const body = await request.json();

    // Validate input
    const validation = signUpSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.issues[0].message },
        { status: 400 },
      );
    }

    const { name, email, password } = validation.data;

    const emailLimit = await rateLimiters.signupByEmail.check(
      `signup:${email.trim().toLowerCase()}`,
    );
    if (!emailLimit.allowed) {
      return rateLimitResponse(emailLimit.resetAt);
    }

    const sharedRefusal = await refusalWithoutAddress(
      ip,
      rateLimiters.signupWithoutAddress,
      "signup:address-not-available",
    );
    if (sharedRefusal) {
      return sharedRefusal;
    }

    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 },
      );
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const user = await prisma.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
      },
    });

    // Send welcome email (skip for test/e2e accounts to prevent bounces)
    const isTestEmail =
      email.startsWith("e2e-") ||
      email.endsWith("@appmeee.com") ||
      email.includes("+test@");

    if (resend && !isTestEmail) {
      try {
        await resend.emails.send({
          from: "AppMeee <welcome@mail.appmeee.com>",
          to: email,
          subject: "Welcome to AppMeee!",
          html: welcomeEmail(name),
        });
      } catch (emailError) {
        console.error("Failed to send welcome email:", emailError);
      }
    }

    return NextResponse.json({
      message: "Account created successfully",
      userId: user.id,
    });
  } catch (error) {
    console.error("Signup error:", error);
    return NextResponse.json(
      { error: "Failed to create account" },
      { status: 500 },
    );
  }
}
