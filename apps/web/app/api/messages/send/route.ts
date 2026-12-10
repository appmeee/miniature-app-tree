import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { applyAutoBccRules } from "@/lib/email/send-helpers";
import { z } from "zod";
import {
  rateLimiters,
  getClientIP,
  rateLimitResponse,
} from "@/lib/security/rate-limit";

const sendMessageSchema = z.object({
  channelId: z.string(),
  to: z.array(z.string().email()).min(1),
  cc: z.array(z.string().email()).default([]),
  bcc: z.array(z.string().email()).default([]),
  subject: z.string().optional(),
  body: z.string().min(1),
  htmlBody: z.string().optional(),
  // Undo send delay in seconds (0 = send immediately, 5-30 = undo window)
  undoDelay: z.number().int().min(0).max(30).default(5),
});

/**
 * POST /api/messages/send
 *
 * Send a message with optional undo window.
 *
 * By default, messages are held for 5 seconds before sending,
 * allowing the user to cancel (undo) during this window.
 *
 * Set undoDelay: 0 to send immediately without undo capability.
 */
export async function POST(request: NextRequest) {
  const ip = getClientIP(request);
  const rateLimit = await rateLimiters.apiWrite.check(ip);
  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit.resetAt);
  }

  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const result = sendMessageSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: result.error.issues },
        { status: 400 },
      );
    }

    const {
      channelId,
      to,
      cc,
      bcc: userBcc,
      subject,
      body: messageBody,
      htmlBody,
      undoDelay,
    } = result.data;

    // Apply auto-BCC rules
    const bcc = await applyAutoBccRules(
      session.user.id,
      { to, cc, subject: subject ?? undefined },
      userBcc,
    );

    // Verify channel ownership
    const channel = await prisma.channel.findFirst({
      where: {
        id: channelId,
        userId: session.user.id,
        type: { in: ["GMAIL", "OUTLOOK"] },
      },
    });

    if (!channel) {
      return NextResponse.json(
        { error: "Channel not found or not an email channel" },
        { status: 404 },
      );
    }

    // If undoDelay is 0, send immediately
    if (undoDelay === 0) {
      // TODO: Actually send the message immediately
      // For now, we'll still use the scheduled message system but mark as SENT
      const message = await prisma.scheduledMessage.create({
        data: {
          userId: session.user.id,
          channelId,
          to,
          cc,
          bcc,
          subject,
          body: messageBody,
          htmlBody,
          scheduledAt: new Date(),
          status: "PENDING",
          // Mark for immediate processing
        },
      });

      return NextResponse.json({
        messageId: message.id,
        status: "sending",
        undoAvailable: false,
      });
    }

    // Schedule with undo delay
    const scheduledAt = new Date(Date.now() + undoDelay * 1000);

    const message = await prisma.scheduledMessage.create({
      data: {
        userId: session.user.id,
        channelId,
        to,
        cc,
        bcc,
        subject,
        body: messageBody,
        htmlBody,
        scheduledAt,
        status: "PENDING",
      },
    });

    console.log("[UndoSend] Message queued:", {
      id: message.id,
      undoDelay,
      scheduledAt,
    });

    return NextResponse.json({
      messageId: message.id,
      status: "pending",
      undoAvailable: true,
      undoExpiresAt: scheduledAt.toISOString(),
      undoSecondsRemaining: undoDelay,
    });
  } catch (error) {
    console.error("[Send] Error:", error);
    return NextResponse.json(
      { error: "Failed to send message" },
      { status: 500 },
    );
  }
}
