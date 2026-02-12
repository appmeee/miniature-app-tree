import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { complete } from "@/lib/ai/provider";
import { z } from "zod";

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

    let response = await complete(prompt, { maxTokens: 4096 });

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

    const parsed = JSON.parse(jsonMatch[0]);

    const items: BriefingItem[] = (parsed.items || [])
      .filter(
        (item: { index: number }) =>
          item.index >= 1 && item.index <= messages.length,
      )
      .map((item: { index: number; summary: string; priority: string }) => ({
        messageId: messages[item.index - 1].id,
        summary: item.summary,
        priority: item.priority as BriefingItem["priority"],
      }));

    const result: BriefingResponse = {
      greeting: parsed.greeting || `You have ${messages.length} unread messages`,
      items,
      actionCount: parsed.actionCount || items.filter((i) => i.priority === "action_required").length,
    };

    return NextResponse.json(result);
  } catch (error) {
    console.error("Briefing error:", error);
    return NextResponse.json(
      { error: "Briefing generation failed" },
      { status: 500 },
    );
  }
}
