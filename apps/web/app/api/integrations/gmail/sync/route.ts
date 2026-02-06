import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";

import { GmailSyncService } from "@/lib/integrations/gmail";

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const gmailSync = new GmailSyncService(session.user.id);

    // Start sync
    const result = await gmailSync.syncMessages();

    // NOTE: Removed startRealtimeSync() - serverless functions shouldn't run intervals
    // Background sync is handled by frontend polling (useBackgroundSync hook)

    return NextResponse.json({
      success: true,
      synced: result.synced,
      errors: result.errors,
    });
  } catch (error) {
    console.error("Gmail sync error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Sync failed" },
      { status: 500 },
    );
  }
}
