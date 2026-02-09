import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { TeamsSyncService } from "@/lib/integrations/teams";
import { z } from "zod";
import { rateLimiters, rateLimitResponse } from "@/lib/security/rate-limit";

const sendMessageSchema = z.object({
  conversationId: z.string(),
  text: z.string(),
});

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const rateLimit = await rateLimiters.apiWrite.check(session.user.id);
    if (!rateLimit.allowed) {
      return rateLimitResponse(rateLimit.resetAt);
    }

    const body = await request.json();
    const { conversationId, text } = sendMessageSchema.parse(body);

    const teamsSync = new TeamsSyncService(session.user.id);
    await teamsSync.sendMessage(conversationId, text);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Teams send message error:", error);
    return NextResponse.json(
      {
        error: "Failed to send message",
      },
      { status: 500 },
    );
  }
}
