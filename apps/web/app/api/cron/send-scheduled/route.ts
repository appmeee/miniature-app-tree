import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { GmailClient } from "@/lib/integrations/gmail/client";
import { applyAutoBccRules } from "@/lib/email/send-helpers";
import { verifyCronSecret } from "@/lib/security/cron-auth";

export const dynamic = "force-dynamic"; // Prevent caching

/**
 * Send a scheduled message via Gmail
 */
async function sendViaGmail(message: {
  id: string;
  to: string[];
  cc: string[];
  bcc: string[];
  subject: string | null;
  body: string;
  htmlBody: string | null;
  userId: string;
}): Promise<void> {
  // Create Gmail client - it will load credentials from the user's active Gmail channel
  const gmailClient = new GmailClient(message.userId);

  // Send to each recipient
  // Gmail API handles multiple recipients, so we join them
  const to = message.to.join(", ");
  const cc = message.cc.length > 0 ? message.cc.join(", ") : undefined;
  const bcc = message.bcc.length > 0 ? message.bcc.join(", ") : undefined;

  await gmailClient.sendMessage(
    to,
    message.subject || "(No Subject)",
    message.body,
    {
      cc,
      bcc,
      htmlBody: message.htmlBody ?? undefined,
    },
  );
}

/**
 * GET /api/cron/send-scheduled
 *
 * Vercel Cron handler - runs the scheduled message processor.
 * Also supports manual trigger in development.
 */
export async function GET(request: NextRequest) {
  // Verify cron secret (Vercel sends Authorization header for crons)
  if (process.env.NODE_ENV !== "development") {
    const authHeader = request.headers.get("authorization");
    if (!process.env.CRON_SECRET) {
      console.error("[SendScheduled] CRON_SECRET not configured");
      return NextResponse.json(
        { error: "Server misconfiguration" },
        { status: 500 },
      );
    }
    if (!verifyCronSecret(authHeader)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  // Run the processor
  return runSendScheduled();
}

/**
 * POST /api/cron/send-scheduled
 *
 * Alternative trigger method (for backwards compatibility).
 */
export async function POST(request: NextRequest) {
  // Verify cron secret
  const authHeader = request.headers.get("authorization");

  if (!process.env.CRON_SECRET) {
    console.error("[SendScheduled] CRON_SECRET not configured");
    return NextResponse.json(
      { error: "Server misconfiguration" },
      { status: 500 },
    );
  }
  if (!verifyCronSecret(authHeader)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  return runSendScheduled();
}

/**
 * Core processor logic
 */
async function runSendScheduled() {
  try {
    const now = new Date();
    const stats = {
      processed: 0,
      sent: 0,
      failed: 0,
    };

    // Find all pending messages that are due
    const dueMessages = await prisma.scheduledMessage.findMany({
      where: {
        status: "PENDING",
        scheduledAt: { lte: now },
      },
      include: {
        channel: true,
        user: {
          select: {
            id: true,
            email: true,
          },
        },
      },
      // Process max 10 at a time to avoid timeouts
      take: 10,
    });

    console.log(`[SendScheduled] Found ${dueMessages.length} messages to send`);

    for (const message of dueMessages) {
      stats.processed++;

      try {
        // Re-evaluate auto-BCC rules at send time (rules may have changed since scheduling)
        const finalBcc = await applyAutoBccRules(
          message.userId,
          {
            to: message.to,
            cc: message.cc,
            subject: message.subject ?? undefined,
          },
          message.bcc,
        );

        // Get the appropriate email client based on channel type
        if (message.channel.type === "GMAIL") {
          await sendViaGmail({
            id: message.id,
            to: message.to,
            cc: message.cc,
            bcc: finalBcc,
            subject: message.subject,
            body: message.body,
            htmlBody: message.htmlBody,
            userId: message.userId,
          });
        } else if (message.channel.type === "OUTLOOK") {
          // TODO: Implement Outlook sending
          throw new Error("Outlook scheduled send not yet implemented");
        } else {
          throw new Error(`Unsupported channel type: ${message.channel.type}`);
        }

        // Mark as sent
        await prisma.scheduledMessage.update({
          where: { id: message.id },
          data: {
            status: "SENT",
            sentAt: new Date(),
          },
        });

        stats.sent++;
        console.log(
          `[SendScheduled] Sent message ${message.id} to ${message.to.join(", ")}`,
        );
      } catch (error) {
        // Mark as failed
        await prisma.scheduledMessage.update({
          where: { id: message.id },
          data: {
            status: "FAILED",
            errorMessage:
              error instanceof Error ? error.message : "Unknown error",
          },
        });

        stats.failed++;
        console.error(`[SendScheduled] Failed to send ${message.id}:`, error);
      }
    }

    console.log("[SendScheduled] Complete:", stats);

    return NextResponse.json({
      success: true,
      stats,
    });
  } catch (error) {
    console.error("[SendScheduled] Error:", error);
    return NextResponse.json(
      { error: "Processing failed" },
      { status: 500 },
    );
  }
}
