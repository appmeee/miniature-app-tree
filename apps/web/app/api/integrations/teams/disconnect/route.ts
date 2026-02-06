import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { TeamsClient } from "@/lib/integrations/teams";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const teamsClient = new TeamsClient(session.user.id);
    await teamsClient.disconnect();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Teams disconnect error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Disconnect failed" },
      { status: 500 },
    );
  }
}
