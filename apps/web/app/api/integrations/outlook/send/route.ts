import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { OutlookClient } from "@/lib/integrations/outlook/client";
import { z } from "zod";
import { rateLimiters, rateLimitResponse } from "@/lib/security/rate-limit";

// Schema for new email
const sendEmailSchema = z.object({
  to: z.union([z.string().email(), z.array(z.string().email())]),
  subject: z.string().min(1),
  body: z.string().min(1),
  isHtml: z.boolean().optional().default(false),
});

// Schema for reply
const replySchema = z.object({
  messageId: z.string().min(1),
  body: z.string().min(1),
  replyAll: z.boolean().optional().default(false),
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
    const outlookClient = new OutlookClient(session.user.id);

    // Check if this is a reply or new email
    if (body.messageId) {
      // Reply to existing message
      const parsed = replySchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Invalid request", details: parsed.error.issues },
          { status: 400 },
        );
      }

      await outlookClient.replyToMessage(
        parsed.data.messageId,
        parsed.data.body,
        parsed.data.replyAll,
      );

      return NextResponse.json({
        success: true,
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

      const to = Array.isArray(parsed.data.to)
        ? parsed.data.to
        : [parsed.data.to];

      await outlookClient.sendMessage(
        to,
        parsed.data.subject,
        parsed.data.body,
        parsed.data.isHtml,
      );

      return NextResponse.json({
        success: true,
        type: "new",
      });
    }
  } catch (error) {
    console.error("Outlook send error:", error);
    return NextResponse.json(
      {
        error: "Failed to send email",
      },
      { status: 500 },
    );
  }
}
