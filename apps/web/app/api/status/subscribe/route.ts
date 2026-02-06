import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";
import crypto from "crypto";

const subscribeSchema = z
  .object({
    email: z.string().email().optional(),
    webhook: z.string().url().optional(),
    services: z.array(z.string()).default([]),
  })
  .refine((data) => data.email || data.webhook, {
    message: "Either email or webhook URL is required",
  });

const verifySchema = z.object({
  token: z.string().min(1),
});

// POST /api/status/subscribe - Subscribe to status updates
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const result = subscribeSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error.message },
        { status: 400 },
      );
    }

    const { email, webhook, services } = result.data;

    // Check for existing subscription
    if (email) {
      const existing = await prisma.statusSubscription.findFirst({
        where: { email },
      });

      if (existing) {
        // Update existing subscription
        await prisma.statusSubscription.update({
          where: { id: existing.id },
          data: { services, webhook },
        });

        return NextResponse.json({
          message: "Subscription updated",
          verified: existing.verified,
        });
      }
    }

    // Generate verification token for email subscriptions
    const verifyToken = email ? crypto.randomBytes(32).toString("hex") : null;

    // Create new subscription
    const subscription = await prisma.statusSubscription.create({
      data: {
        email,
        webhook,
        services,
        verified: !email, // Webhooks are auto-verified, emails need verification
        verifyToken,
      },
    });

    // TODO: Send verification email if email subscription
    if (email && verifyToken) {
      // In production, send email with verification link
      // For now, log the token for testing
      console.log(
        `Status subscription verification token for ${email}: ${verifyToken}`,
      );
    }

    return NextResponse.json(
      {
        message: email
          ? "Subscription created. Please check your email to verify."
          : "Webhook subscription created.",
        id: subscription.id,
        verified: subscription.verified,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Subscription error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to create subscription",
      },
      { status: 500 },
    );
  }
}

// GET /api/status/subscribe?token=xxx - Verify email subscription
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const token = searchParams.get("token");

    if (!token) {
      return NextResponse.json(
        { error: "Verification token required" },
        { status: 400 },
      );
    }

    const result = verifySchema.safeParse({ token });
    if (!result.success) {
      return NextResponse.json(
        { error: result.error.message },
        { status: 400 },
      );
    }

    const subscription = await prisma.statusSubscription.findFirst({
      where: { verifyToken: token },
    });

    if (!subscription) {
      return NextResponse.json(
        { error: "Invalid or expired verification token" },
        { status: 404 },
      );
    }

    if (subscription.verified) {
      return NextResponse.json({ message: "Email already verified" });
    }

    await prisma.statusSubscription.update({
      where: { id: subscription.id },
      data: {
        verified: true,
        verifyToken: null,
      },
    });

    return NextResponse.json({
      message:
        "Email verified successfully. You will now receive status updates.",
    });
  } catch (error) {
    console.error("Verification error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to verify subscription",
      },
      { status: 500 },
    );
  }
}

// DELETE /api/status/subscribe - Unsubscribe
export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const email = searchParams.get("email");
    const id = searchParams.get("id");

    if (!email && !id) {
      return NextResponse.json(
        { error: "Email or subscription ID required" },
        { status: 400 },
      );
    }

    const where = id ? { id } : { email: email! };
    const subscription = await prisma.statusSubscription.findFirst({ where });

    if (!subscription) {
      return NextResponse.json(
        { error: "Subscription not found" },
        { status: 404 },
      );
    }

    await prisma.statusSubscription.delete({
      where: { id: subscription.id },
    });

    return NextResponse.json({ message: "Unsubscribed successfully" });
  } catch (error) {
    console.error("Unsubscribe error:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to unsubscribe",
      },
      { status: 500 },
    );
  }
}
