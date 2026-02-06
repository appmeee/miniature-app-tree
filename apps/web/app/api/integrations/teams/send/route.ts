import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { TeamsSyncService } from "@/lib/integrations/teams";
import { z } from "zod";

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

    const body = await request.json();
    const { conversationId, text } = sendMessageSchema.parse(body);

    const teamsSync = new TeamsSyncService(session.user.id);
    await teamsSync.sendMessage(conversationId, text);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Teams send message error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to send message",
      },
      { status: 500 },
    );
  }
}
