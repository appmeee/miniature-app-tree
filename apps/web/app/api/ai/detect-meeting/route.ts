import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import {
  detectMeeting,
  mightContainMeeting,
} from "@/lib/agent/capabilities/meeting-detector";
import { z } from "zod";
import type { ChannelType } from "@prisma/client";
import { aiConnectionFailureResponse } from "@/lib/ai/connection-failure-response";

const detectMeetingSchema = z.object({
  messageId: z.string(),
  messageContent: z.string().min(1),
  senderName: z.string(),
  senderEmail: z.string().email().optional(),
  platform: z.enum([
    "GMAIL",
    "SLACK",
    "DISCORD",
    "IMESSAGE",
    "WHATSAPP",
    "TELEGRAM",
    "SIGNAL",
    "MATRIX",
    "TEAMS",
    "OUTLOOK",
    "TWITTER",
    "LINKEDIN",
    "GOOGLEMESSAGES",
    "GOOGLEVOICE",
  ]),
  conversationId: z.string(),
  conversationTitle: z.string().optional(),
  conversationParticipants: z.array(z.string()).optional(),
  userTimezone: z.string().optional(),
});

/**
 * POST /api/ai/detect-meeting
 *
 * Analyzes a message for meeting/scheduling intent.
 * Returns detected meeting details if found.
 *
 * Example:
 * {
 *   "messageContent": "Let's meet Friday at 3pm to discuss the project",
 *   "senderName": "John Smith",
 *   "platform": "SLACK",
 *   "conversationId": "conv123",
 *   "messageId": "msg456"
 * }
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const input = detectMeetingSchema.parse(body);

    // Quick filter: skip AI call if message clearly doesn't contain meeting
    if (!mightContainMeeting(input.messageContent)) {
      return NextResponse.json({
        isMeetingRequest: false,
        confidence: 0,
        reason: "No meeting indicators found",
      });
    }

    console.log("[Detect Meeting] Analyzing message:", {
      platform: input.platform,
      messageLength: input.messageContent.length,
      sender: input.senderName,
    });

    const result = await detectMeeting({
      ...input,
      platform: input.platform as ChannelType,
      userId: session.user.id,
    });

    // Only return if we detected a meeting with reasonable confidence
    if (result.isMeetingRequest && result.confidence >= 0.6) {
      return NextResponse.json({
        isMeetingRequest: true,
        confidence: result.confidence,
        meeting: {
          title: result.title,
          proposedDateTime: result.proposedDateTime,
          duration: result.duration,
          location: result.location,
          isVirtual: result.isVirtual,
          meetingLink: result.meetingLink,
          attendees: result.attendees,
        },
        context: {
          messageId: result.messageId,
          conversationId: result.conversationId,
          platform: result.platform,
          senderName: result.senderName,
        },
      });
    }

    return NextResponse.json({
      isMeetingRequest: false,
      confidence: result.confidence,
      reason:
        result.confidence < 0.6 ? "Low confidence" : "Not a meeting request",
    });
  } catch (error) {
    const connectionFailure = aiConnectionFailureResponse(error);
    if (connectionFailure) return connectionFailure;
    console.error("[Detect Meeting] Error:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request", details: error.issues },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { error: "Detection failed" },
      { status: 500 },
    );
  }
}

/**
 * GET /api/ai/detect-meeting/quick-check?content=...
 *
 * Quick check without AI - just pattern matching.
 * Use this before the full POST to avoid unnecessary AI calls.
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const content = searchParams.get("content");

    if (!content) {
      return NextResponse.json(
        { error: "content parameter required" },
        { status: 400 },
      );
    }

    const mightBeMeeting = mightContainMeeting(content);

    return NextResponse.json({
      mightContainMeeting: mightBeMeeting,
      shouldAnalyze: mightBeMeeting,
    });
  } catch (error) {
    console.error("[Detect Meeting Quick Check] Error:", error);
    return NextResponse.json({ error: "Check failed" }, { status: 500 });
  }
}
