import { auth } from "@/auth";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const { threadId, channel } = body as {
    threadId?: string;
    channel?: string;
    recipientIds?: string[];
    worldState?: unknown;
  };

  if (!threadId || !channel) {
    return NextResponse.json(
      { error: "threadId and channel are required" },
      { status: 400 },
    );
  }

  // TODO: Integrate with OpenAI for real completion candidates
  // Return "none" mode to indicate no suggestions available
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
