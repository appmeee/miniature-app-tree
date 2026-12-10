import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { GmailClient } from "@/lib/integrations/gmail/client";
import { applyAutoBccRules } from "@/lib/email/send-helpers";
import { z } from "zod";
import { rateLimiters, rateLimitResponse } from "@/lib/security/rate-limit";

const attachmentSchema = z.object({
  filename: z.string().min(1),
  mimeType: z.string().min(1),
  data: z.string().min(1),
});

// Schema for new email
const sendEmailSchema = z.object({
  to: z.string().email(),
  cc: z.string().email().optional(),
  bcc: z.string().email().optional(),
  subject: z.string().min(1),
  body: z.string().min(1),
  htmlBody: z.string().optional(),
  attachments: z.array(attachmentSchema).optional(),
});

// Schema for reply to thread
const replyToThreadSchema = z.object({
  threadId: z.string().min(1),
  body: z.string().min(1),
  htmlBody: z.string().optional(),
  attachments: z.array(attachmentSchema).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await rateLimiters.apiWrite.check(session.user.id);
    if (!rateLimit.allowed) {
      return rateLimitResponse(rateLimit.resetAt);
    }

    const body = await request.json();
    const gmailClient = new GmailClient(session.user.id);

    // Check if this is a reply or new email
    if (body.threadId) {
      // Reply to existing thread
      const parsed = replyToThreadSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Invalid request", details: parsed.error.issues },
          { status: 400 },
        );
      }

      const messageId = await gmailClient.replyToThread(
        parsed.data.threadId,
        parsed.data.body,
        {
          htmlBody: parsed.data.htmlBody,
          attachments: parsed.data.attachments,
        },
      );

      return NextResponse.json({
        success: true,
        messageId,
        type: "reply",
      });
    } else {
      // Send new email
      const parsed = sendEmailSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Invalid request", details: parsed.error.issues },
          { status: 400 },
        );
      }

      // Apply auto-BCC rules before sending
      const finalBcc = await applyAutoBccRules(
        session.user.id,
        {
          to: [parsed.data.to],
          cc: parsed.data.cc ? [parsed.data.cc] : [],
          subject: parsed.data.subject,
        },
        parsed.data.bcc ? [parsed.data.bcc] : [],
      );

      const messageId = await gmailClient.sendMessage(
        parsed.data.to,
        parsed.data.subject,
        parsed.data.body,
        {
          cc: parsed.data.cc,
          bcc: finalBcc.length > 0 ? finalBcc.join(", ") : undefined,
          htmlBody: parsed.data.htmlBody,
          attachments: parsed.data.attachments,
        },
      );

      return NextResponse.json({
        success: true,
        messageId,
        type: "new",
      });
    }
  } catch (error) {
    console.error("Gmail send error:", error);
    return NextResponse.json(
      {
        error: "Failed to send email",
      },
      { status: 500 },
    );
  }
}
