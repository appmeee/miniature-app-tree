import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";

import { DiscordClient } from "@/lib/integrations/discord/client";

export async function POST(_request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const discordClient = new DiscordClient(session.user.id);
    await discordClient.disconnect();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Discord disconnect error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Disconnect failed" },
      { status: 500 },
    );
  }
}
