import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { summarizeConversation, Message } from "@/lib/ai/gemini-service";
import { z } from "zod";
import { aiConnectionFailureResponse } from "@/lib/ai/connection-failure-response";

const summarizeSchema = z.object({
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
    const { messages } = summarizeSchema.parse(body);

    const summary = await summarizeConversation(
      { userId: session.user.id },
      messages as Message[],
    );

    return NextResponse.json({ summary });
  } catch (error) {
    const connectionFailure = aiConnectionFailureResponse(error);
    if (connectionFailure) return connectionFailure;
    console.error("Summarization error:", error);
    return NextResponse.json(
      { error: "Summarization failed" },
      { status: 500 },
    );
  }
}
