import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { OutlookClient } from "@/lib/integrations/outlook/client";

export async function POST() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const outlookClient = new OutlookClient(session.user.id);
    await outlookClient.disconnect();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Outlook disconnect error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Disconnect failed" },
      { status: 500 },
    );
  }
}
