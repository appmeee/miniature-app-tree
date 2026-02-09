import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";

import { DiscordSyncService } from "@/lib/integrations/discord/sync";
import { z } from "zod";
import { rateLimiters, rateLimitResponse } from "@/lib/security/rate-limit";

const sendMessageSchema = z.object({
  conversationId: z.string(),
  text: z.string(),
  replyToMessageId: z.string().optional(),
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
    const { conversationId, text, replyToMessageId } =
      sendMessageSchema.parse(body);

    const discordSync = new DiscordSyncService(session.user.id);
    await discordSync.sendMessage(conversationId, text, replyToMessageId);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Discord send message error:", error);
    return NextResponse.json(
      {
        error: "Failed to send message",
      },
      { status: 500 },
    );
  }
}
