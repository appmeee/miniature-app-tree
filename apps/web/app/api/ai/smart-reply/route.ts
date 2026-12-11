import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { SmartReplyService } from "@/lib/ai/smart-reply";
import { z } from "zod";
import { aiConnectionFailureResponse } from "@/lib/ai/connection-failure-response";

const generateReplySchema = z.object({
  messageId: z.string().optional(),
  // Support direct message content for Matrix/client-side messages
  messageContent: z.string().optional(),
  senderName: z.string().optional(),
  conversationContext: z
    .array(
      z.object({
        content: z.string(),
        sender: z.string(),
        isFromMe: z.boolean().optional(),
      }),
    )
    .optional(),
  options: z
    .object({
      tone: z.enum(["professional", "friendly", "casual", "formal"]).optional(),
      length: z.enum(["short", "medium", "long"]).optional(),
      includeContext: z.boolean().optional(),
      language: z.string().optional(),
    })
    .optional(),
});

const feedbackSchema = z.object({
  replyId: z.string(),
  feedback: z.enum(["helpful", "not_helpful"]),
  improvedVersion: z.string().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();

    // Handle feedback
    if ("feedback" in body) {
      const { replyId, feedback, improvedVersion } = feedbackSchema.parse(body);

      const smartReplyService = new SmartReplyService();
      await smartReplyService.trainFromFeedback(
        replyId,
        session.user.id,
        feedback,
        improvedVersion,
      );

      return NextResponse.json({ success: true });
    }

    // Handle generation
    const {
      messageId,
      messageContent,
      senderName,
      conversationContext,
      options,
    } = generateReplySchema.parse(body);

    console.log("[Smart Reply API] Received:", {
      hasMessageContent: !!messageContent,
      hasMessageId: !!messageId,
      messageContentLength: messageContent?.length,
      senderName,
    });

    const smartReplyService = new SmartReplyService();

    // If messageContent is provided (Matrix/client-side), use direct generation
    if (messageContent && messageContent.trim().length > 0) {
      const replies = await smartReplyService.generateRepliesFromContent(
        { userId: session.user.id },
        messageContent,
        senderName || "Unknown",
        conversationContext || [],
        options,
      );
      return NextResponse.json({ replies });
    }

    // Otherwise, use database lookup (for stored messages)
    if (!messageId) {
      return NextResponse.json(
        { error: "Either messageId or messageContent is required" },
        { status: 400 },
      );
    }

    const replies = await smartReplyService.generateReplies(
      messageId,
      session.user.id,
      options,
    );

    return NextResponse.json({ replies });
  } catch (error) {
    const connectionFailure = aiConnectionFailureResponse(error);
    if (connectionFailure) return connectionFailure;
    console.error("Smart reply error:", error);
    return NextResponse.json(
      { error: "Generation failed" },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { replyId } = await request.json();

    const smartReplyService = new SmartReplyService();
    await smartReplyService.markReplyAsUsed(replyId, session.user.id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Mark reply as used error:", error);
    return NextResponse.json(
      { error: "Update failed" },
      { status: 500 },
    );
  }
}
