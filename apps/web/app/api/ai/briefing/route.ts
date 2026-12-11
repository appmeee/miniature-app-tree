import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { complete } from "@/lib/ai/provider";
import { z } from "zod";
import { aiConnectionFailureResponse } from "@/lib/ai/connection-failure-response";

const briefingSchema = z.object({
  messages: z.array(
    z.object({
      id: z.string(),
      platform: z.string(),
      from: z.string(),
      subject: z.string().optional(),
      preview: z.string(),
      timestamp: z.string(),
    }),
  ).min(1).max(50),
});

export interface BriefingItem {
  messageId: string;
  summary: string;
  priority: "action_required" | "important" | "fyi";
}

export interface BriefingResponse {
  greeting: string;
  items: BriefingItem[];
  actionCount: number;
}

/**
 * Attempt to repair common LLM JSON errors:
 * - Trailing commas before ] or }
 * - Unescaped newlines in strings
 */
function repairJSON(raw: string): string {
  return raw
    .replace(/,\s*([}\]])/g, "$1") // trailing commas
    .replace(/([^\\])\n/g, "$1\\n"); // unescaped newlines in strings
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { messages } = briefingSchema.parse(body);

    const prompt = `You are a personal assistant briefing a user on messages they missed. Analyze these unread messages and create a concise briefing.

Messages:
${messages
  .map(
    (m, i) => `[${i + 1}] Platform: ${m.platform} | From: ${m.from}${m.subject ? ` | Subject: ${m.subject}` : ""}
Preview: ${m.preview.substring(0, 300)}
Time: ${m.timestamp}`,
  )
  .join("\n\n")}

Create a briefing with:
1. A short greeting (e.g., "You have ${messages.length} unread messages")
2. For each message, classify as: action_required (needs response/action), important (worth reading soon), or fyi (informational)
3. A one-line summary per message highlighting what matters

Respond with JSON:
{
  "greeting": "Brief greeting mentioning message count and key highlights",
  "items": [
    {
      "index": 1,
      "summary": "One-line summary of what this message is about and why it matters",
      "priority": "action_required|important|fyi"
    }
  ],
  "actionCount": 0
}

actionCount = number of action_required items. Return only valid JSON.`;

    let response = await complete({ userId: session.user.id }, prompt, {
      maxTokens: 4096,
      jsonMode: true,
    });

    response = response
      .replace(/```json\n?/gi, "")
      .replace(/```\n?/g, "")
      .trim();

    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      return NextResponse.json(
        { error: "Failed to parse AI response" },
        { status: 500 },
      );
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(jsonMatch[0]);
    } catch {
      // Attempt repair for common LLM JSON errors (trailing commas, etc.)
      parsed = JSON.parse(repairJSON(jsonMatch[0]));
    }

    const items: BriefingItem[] = (
      (parsed.items as Array<{ index: number; summary: string; priority: string }>) || []
    )
      .filter(
        (item) =>
          item.index >= 1 && item.index <= messages.length,
      )
      .map((item) => ({
        messageId: messages[item.index - 1].id,
        summary: item.summary,
        priority: item.priority as BriefingItem["priority"],
      }));

    const result: BriefingResponse = {
      greeting: (parsed.greeting as string) || `You have ${messages.length} unread messages`,
      items,
      actionCount: (parsed.actionCount as number) || items.filter((i) => i.priority === "action_required").length,
    };

    return NextResponse.json(result);
  } catch (error) {
    const connectionFailure = aiConnectionFailureResponse(error);
    if (connectionFailure) return connectionFailure;
    console.error("Briefing error:", error);
    return NextResponse.json(
      { error: "Briefing generation failed" },
      { status: 500 },
    );
  }
}
