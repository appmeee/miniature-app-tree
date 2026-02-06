import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prioritizeMessages, Message } from "@/lib/ai/gemini-service";
import { z } from "zod";

const prioritizeSchema = z.object({
  messages: z.array(
    z.object({
      id: z.string(),
      content: z.string(),
      sender: z.string(),
      senderName: z.string().optional(),
      timestamp: z.string().transform((s) => new Date(s)),
      channel: z.string(),
      isFromMe: z.boolean().optional(),
    }),
  ),
});

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { messages } = prioritizeSchema.parse(body);

    const priorities = await prioritizeMessages(messages as Message[]);

    return NextResponse.json({ priorities });
  } catch (error) {
    console.error("Prioritization error:", error);
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Prioritization failed",
      },
      { status: 500 },
    );
  }
}
