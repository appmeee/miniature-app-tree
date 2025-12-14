import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';


import { DiscordSyncService } from '@/lib/integrations/discord/sync';

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const discordSync = new DiscordSyncService(session.user.id);

    // Start sync
    const result = await discordSync.syncMessages();

    // Start realtime sync in background
    discordSync.startRealtimeSync().catch(console.error);

    return NextResponse.json({
      success: true,
      synced: result.synced,
      errors: result.errors,
      channels: result.channels,
    });
  } catch (error) {
    console.error('Discord sync error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Sync failed' },
      { status: 500 }
    );
  }
}