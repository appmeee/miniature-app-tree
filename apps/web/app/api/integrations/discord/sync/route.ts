import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { DiscordSyncService } from "@/lib/integrations/discord/sync";

export async function POST() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const discordSync = new DiscordSyncService(session.user.id);

    // Sync messages from guilds where user has enabled sync (syncEnabled: true)
    // Users must explicitly enable guilds via the guild selection UI
    const syncResult = await discordSync.syncMessages();

    // NOTE: Removed startRealtimeSync() - serverless functions shouldn't run intervals
    // NOTE: Removed autoBridgeGuilds() - users must explicitly choose which guilds to sync

    return NextResponse.json({
      success: true,
      synced: syncResult.synced,
      errors: syncResult.errors,
      channels: syncResult.channels,
    });
  } catch (error) {
    console.error("Discord sync error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Sync failed" },
      { status: 500 },
    );
  }
}
