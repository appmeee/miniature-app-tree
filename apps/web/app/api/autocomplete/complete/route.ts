import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const completeAutocompleteSchema = z.object({
  threadId: z.string(),
  channel: z.string(),
  recipientIds: z.array(z.string()).optional(),
  worldState: z.unknown().optional(),
});

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = completeAutocompleteSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.message },
      { status: 400 },
    );
  }

  // TODO: Integrate with OpenAI for real completion candidates
  return NextResponse.json({
    result: {
      mode: { mode: "none" },
      diagnostics: {
        reason: "not_implemented",
        latencyMs: 0,
      },
    },
  });
}
