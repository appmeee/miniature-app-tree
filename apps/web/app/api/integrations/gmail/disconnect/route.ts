import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";

import { GmailClient } from "@/lib/integrations/gmail";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const gmailClient = new GmailClient(session.user.id);
    await gmailClient.disconnect();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Gmail disconnect error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Disconnect failed" },
      { status: 500 },
    );
  }
}
