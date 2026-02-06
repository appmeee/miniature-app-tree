import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { getSmartSendTimeService } from "@/lib/ai/smart-send-time";
import { z } from "zod";

const smartSendTimeSchema = z.object({
  recipientEmails: z.array(z.string().email()).min(1).max(50),
});

/**
 * POST /api/ai/smart-send-time
 *
 * Analyzes recipient activity patterns and returns optimal send times.
 *
 * Request body:
 * {
 *   recipientEmails: string[]  // Array of recipient email addresses
 * }
 *
 * Response:
 * {
 *   suggestedTime: string      // ISO timestamp of optimal send time
 *   confidence: number         // 0-1 confidence score
 *   reasoning: string          // Human-readable explanation
 *   formattedTime: string      // Human-readable time format
 *   alternativeTimes?: string[] // ISO timestamps of alternative times
 *   recipientBreakdown?: Array<{
 *     email: string
 *     optimalTime: string
 *     confidence: number
 *   }>
 *   metrics?: {
 *     predictedOpenRate: number
 *     predictedResponseRate: number
 *     recipientActiveHours: string
 *   }
 * }
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const validation = smartSendTimeSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "Invalid request", details: validation.error.flatten() },
        { status: 400 },
      );
    }

    const { recipientEmails } = validation.data;
    const service = getSmartSendTimeService();

    // For single recipient, use detailed prediction
    if (recipientEmails.length === 1) {
      const prediction = await service.predictOptimalTime(
        recipientEmails[0],
        session.user.id,
      );

      return NextResponse.json({
        suggestedTime: prediction.suggestedTime.toISOString(),
        confidence: prediction.confidence,
        reasoning: prediction.reasoning,
        formattedTime: formatTime(prediction.suggestedTime),
        alternativeTimes: prediction.alternativeTimes.map((t) =>
          t.toISOString(),
        ),
        metrics: prediction.metrics,
      });
    }

    // For multiple recipients, use aggregated prediction
    const aggregated = await service.getOptimalTimeForMultiple(
      recipientEmails,
      session.user.id,
    );

    return NextResponse.json({
      suggestedTime: aggregated.suggestedTime.toISOString(),
      confidence: aggregated.confidence,
      reasoning: aggregated.reasoning,
      formattedTime: formatTime(aggregated.suggestedTime),
      recipientBreakdown: aggregated.recipientBreakdown.map((r) => ({
        email: r.email,
        optimalTime: r.optimalTime.toISOString(),
        confidence: r.confidence,
      })),
    });
  } catch (error) {
    console.error("Smart send time error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Analysis failed" },
      { status: 500 },
    );
  }
}

/**
 * GET /api/ai/smart-send-time
 *
 * Get activity analysis for a single recipient.
 *
 * Query params:
 * - email: string  // Recipient email address
 *
 * Response: RecipientActivity data
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const email = searchParams.get("email");

    if (!email) {
      return NextResponse.json(
        { error: "Missing email parameter" },
        { status: 400 },
      );
    }

    // Validate email format
    const emailSchema = z.string().email();
    const emailValidation = emailSchema.safeParse(email);

    if (!emailValidation.success) {
      return NextResponse.json(
        { error: "Invalid email format" },
        { status: 400 },
      );
    }

    const service = getSmartSendTimeService();
    const activity = await service.analyzeRecipientActivity(
      email,
      session.user.id,
    );

    return NextResponse.json({
      ...activity,
      lastInteraction: activity.lastInteraction?.toISOString() || null,
    });
  } catch (error) {
    console.error("Activity analysis error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Analysis failed" },
      { status: 500 },
    );
  }
}

/**
 * Format a date to a human-readable string
 */
function formatTime(date: Date): string {
  const days = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  const day = days[date.getDay()];

  const hours = date.getHours();
  const minutes = date.getMinutes();
  const ampm = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 || 12;
  const minuteStr = minutes.toString().padStart(2, "0");

  return `${day} ${hour12}:${minuteStr} ${ampm}`;
}
