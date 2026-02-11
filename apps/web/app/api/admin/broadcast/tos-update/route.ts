import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { Resend } from "resend";
import { z } from "zod";
import { tosUpdateBroadcastEmail } from "@/lib/emails/templates";
import { prisma } from "@/lib/db/prisma";

const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

// Token for CI/CD authentication
const BROADCAST_API_TOKEN = process.env.BROADCAST_API_TOKEN;

// Resend Audience ID for all users (set in Resend dashboard)
const RESEND_AUDIENCE_ID = process.env.RESEND_AUDIENCE_ID;

const requestSchema = z.object({
  effectiveDate: z.string(),
  termsChanged: z.boolean().optional().default(true),
  privacyChanged: z.boolean().optional().default(true),
});

export async function POST(request: NextRequest) {
  try {
    // Fail-closed if token is not configured
    if (!BROADCAST_API_TOKEN) {
      return NextResponse.json(
        { error: "Service unavailable" },
        { status: 503 },
      );
    }

    // Authenticate via Bearer token (for CI/CD) using constant-time comparison
    const authHeader = request.headers.get("Authorization");
    const token = authHeader?.replace("Bearer ", "");

    if (
      !token ||
      token.length !== BROADCAST_API_TOKEN.length ||
      !timingSafeEqual(
        Buffer.from(token),
        Buffer.from(BROADCAST_API_TOKEN),
      )
    ) {
      console.error("[ToS Broadcast] Invalid or missing token");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Validate request body
    const body = await request.json();
    const result = requestSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error.errors[0]?.message || "Invalid input" },
        { status: 400 },
      );
    }

    const { effectiveDate, termsChanged, privacyChanged } = result.data;

    if (!resend) {
      return NextResponse.json(
        { error: "Email service not configured (RESEND_API_KEY missing)" },
        { status: 500 },
      );
    }

    // Log the broadcast event
    console.log("[ToS Broadcast] Triggering broadcast:", {
      effectiveDate,
      termsChanged,
      privacyChanged,
      timestamp: new Date().toISOString(),
    });

    // Option 1: Use Resend Broadcast (requires Audience setup in Resend dashboard)
    // 1. Create an Audience in Resend Dashboard → Audiences → Create
    // 2. Add contacts to the audience (or sync them)
    // 3. Set RESEND_AUDIENCE_ID env var with the audience ID
    if (RESEND_AUDIENCE_ID) {
      try {
        // Create the broadcast first
        const broadcast = await resend.broadcasts.create({
          audienceId: RESEND_AUDIENCE_ID,
          from: "AppMeee <updates@mail.appmeee.com>",
          subject:
            "Important: Our Terms of Service and Privacy Policy Have Been Updated",
          html: tosUpdateBroadcastEmail(effectiveDate),
        });

        if (!broadcast.data?.id) {
          throw new Error("Failed to create broadcast");
        }

        console.log("[ToS Broadcast] Broadcast created:", broadcast.data.id);

        // Send the broadcast immediately
        await resend.broadcasts.send(broadcast.data.id);

        console.log("[ToS Broadcast] Broadcast sent successfully");

        // Log to database for audit
        await prisma.auditLog.create({
          data: {
            action: "TOS_BROADCAST_SENT",
            level: "INFO",
            message: `ToS/Privacy broadcast sent via Resend Broadcast API`,
            metadata: {
              effectiveDate,
              termsChanged,
              privacyChanged,
              broadcastId: broadcast.data.id,
              method: "resend_broadcast",
            },
          },
        });

        return NextResponse.json({
          success: true,
          message: "Broadcast sent successfully",
          broadcastId: broadcast.data.id,
        });
      } catch (broadcastError) {
        console.error(
          "[ToS Broadcast] Resend Broadcast failed:",
          broadcastError,
        );
        // Fall through to Option 2 if broadcast fails
      }
    }

    // Option 2: Fallback - Send individual emails to all verified users
    console.log(
      "[ToS Broadcast] Using individual emails (no RESEND_AUDIENCE_ID or broadcast failed)",
    );

    const users = await prisma.user.findMany({
      where: {
        email: { not: null },
        emailVerified: { not: null },
      },
      select: {
        id: true,
        email: true,
        name: true,
      },
    });

    console.log(`[ToS Broadcast] Sending to ${users.length} users`);

    let successCount = 0;
    let failCount = 0;

    // Batch emails to avoid rate limits (Resend allows 100/second)
    const batchSize = 50;
    for (let i = 0; i < users.length; i += batchSize) {
      const batch = users.slice(i, i + batchSize);

      await Promise.allSettled(
        batch.map(async (user: { id: string; email: string | null; name: string | null }) => {
          if (!user.email) return;

          try {
            await resend.emails.send({
              from: "AppMeee <updates@mail.appmeee.com>",
              to: user.email,
              subject:
                "Important: Our Terms of Service and Privacy Policy Have Been Updated",
              html: tosUpdateBroadcastEmail(effectiveDate),
            });
            successCount++;
          } catch (err) {
            console.error(
              `[ToS Broadcast] Failed to send to ${user.email}:`,
              err,
            );
            failCount++;
          }
        }),
      );

      // Small delay between batches to respect rate limits
      if (i + batchSize < users.length) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }
    }

    // Log to database for audit
    await prisma.auditLog.create({
      data: {
        action: "TOS_BROADCAST_SENT",
        level: "INFO",
        message: `ToS/Privacy broadcast sent to ${successCount}/${users.length} users via individual emails`,
        metadata: {
          effectiveDate,
          termsChanged,
          privacyChanged,
          method: "individual_emails",
          totalUsers: users.length,
          successCount,
          failCount,
        },
      },
    });

    return NextResponse.json({
      success: true,
      message: "Broadcast completed",
      stats: {
        total: users.length,
        sent: successCount,
        failed: failCount,
      },
    });
  } catch (error) {
    console.error("[ToS Broadcast] Error:", error);
    return NextResponse.json(
      { error: "Failed to send broadcast" },
      { status: 500 },
    );
  }
}
