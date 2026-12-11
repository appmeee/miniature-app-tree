import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { z } from "zod";
import { generateTemplate } from "@/lib/ai/template-generator";
import { aiConnectionFailureResponse } from "@/lib/ai/connection-failure-response";

const schema = z.object({
  description: z.string().min(5).max(1000),
  type: z.enum(["email", "snippet"]),
  tone: z.enum(["professional", "friendly", "casual", "formal"]).optional(),
  category: z.string().max(50).optional(),
  refinementFeedback: z.string().max(1000).optional(),
  previousTemplate: z
    .object({
      name: z.string().optional(),
      subject: z.string().optional(),
      body: z.string().optional(),
      content: z.string().optional(),
    })
    .optional(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.message },
        { status: 400 },
      );
    }

    const template = await generateTemplate(
      { userId: session.user.id },
      parsed.data,
    );
    return NextResponse.json({ template });
  } catch (error) {
    const connectionFailure = aiConnectionFailureResponse(error);
    if (connectionFailure) return connectionFailure;
    console.error("[AI] Template generation failed:", error);
    const message =
      error instanceof Error ? error.message : "Failed to generate template";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
