/**
 * Smart Send API
 *
 * GET - Get quick send time suggestion
 * POST - Get personalized send time suggestions based on recipient analysis
 */

import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getSmartSendSuggestions,
  getQuickSendSuggestion,
} from "@/lib/email/smart-send";

// Schema for POST request
const smartSendSchema = z.object({
  recipients: z.array(z.string().email()).min(1).max(20),
  urgency: z.enum(["normal", "urgent", "low"]).optional(),
  avoidWeekends: z.boolean().optional(),
  timezone: z.string().optional(),
});

/**
 * GET /api/email/smart-send
 * Quick suggestion without recipient analysis
 */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const suggestion = getQuickSendSuggestion();

    return NextResponse.json({
      suggestion: {
        suggestedTime: suggestion.suggestedTime.toISOString(),
        confidence: suggestion.confidence,
        reason: suggestion.reason,
        engagementScore: suggestion.engagementScore,
      },
    });
  } catch (error) {
    console.error("Smart send error:", error);
    return NextResponse.json(
      { error: "Failed to get suggestion" },
      { status: 500 },
    );
  }
}

/**
 * POST /api/email/smart-send
 * Personalized suggestion based on recipient engagement history
 */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const result = smartSendSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: "Invalid request", details: z.formatError(result.error) },
        { status: 400 },
      );
    }

    const { recipients, urgency, avoidWeekends, timezone } = result.data;

    const suggestion = await getSmartSendSuggestions(
      session.user.id,
      recipients,
      {
        urgency,
        avoidWeekends,
        preferredTimezone: timezone,
      },
    );

    return NextResponse.json({
      suggestion: {
        suggestedTime: suggestion.suggestedTime.toISOString(),
        confidence: suggestion.confidence,
        reason: suggestion.reason,
        engagementScore: suggestion.engagementScore,
        alternativeTimes: suggestion.alternativeTimes.map((t) =>
          t.toISOString(),
        ),
      },
      recipients: recipients.length,
    });
  } catch (error) {
    console.error("Smart send error:", error);
    return NextResponse.json(
      { error: "Failed to analyze recipients" },
      { status: 500 },
    );
  }
}
