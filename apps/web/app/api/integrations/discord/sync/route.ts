import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { DiscordSyncService } from '@/lib/integrations/discord/sync';
import { getUserLimits } from '@/lib/billing/subscription';

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Get user's plan limits for Discord
    const limits = await getUserLimits(session.user.id);
    const guildLimit = limits.discordGuildsAllowed; // -1 for unlimited

    const discordSync = new DiscordSyncService(session.user.id);

    // First, auto-bridge unbridged guilds up to user's plan limit
    const bridgeResult = await discordSync.autoBridgeGuilds(guildLimit);

    // Then sync messages from all bridged guilds
    const syncResult = await discordSync.syncMessages();

    // Start realtime sync in background
    discordSync.startRealtimeSync().catch(console.error);

    return NextResponse.json({
      success: true,
      synced: syncResult.synced,
      errors: syncResult.errors,
      channels: syncResult.channels,
      bridged: bridgeResult.bridged,
      skippedBridging: bridgeResult.skipped,
      guildLimit: guildLimit === -1 ? 'unlimited' : guildLimit,
    });
  } catch (error) {
    console.error('Discord sync error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Sync failed' },
      { status: 500 }
    );
  }
}