import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { z } from "zod";
import { suggestVariableValues } from "@/lib/ai/template-generator";
import { aiConnectionFailureResponse } from "@/lib/ai/connection-failure-response";

const schema = z.object({
  variables: z.array(z.string()).min(1).max(20),
  conversationContext: z.array(z.string()).max(20),
  contactInfo: z
    .object({
      name: z.string().optional(),
      email: z.string().optional(),
      company: z.string().optional(),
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

    const suggestions = await suggestVariableValues(
      { userId: session.user.id },
      parsed.data,
    );
    return NextResponse.json({ suggestions });
  } catch (error) {
    const connectionFailure = aiConnectionFailureResponse(error);
    if (connectionFailure) return connectionFailure;
    console.error("[AI] Variable suggestion failed:", error);
    return NextResponse.json({ suggestions: [] });
  }
}
