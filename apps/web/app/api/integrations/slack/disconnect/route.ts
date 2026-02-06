import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";

import { SlackClient } from "@/lib/integrations/slack/client";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const slackClient = new SlackClient(session.user.id);
    await slackClient.disconnect();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Slack disconnect error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Disconnect failed" },
      { status: 500 },
    );
  }
}
