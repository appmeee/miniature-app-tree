import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { TeamsSyncService } from '@/lib/integrations/teams';

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const teamsSync = new TeamsSyncService(session.user.id);

    // Start sync
    const result = await teamsSync.syncMessages();

    // Start realtime sync in background (polling)
    teamsSync.startRealtimeSync().catch(console.error);

    return NextResponse.json({
      success: true,
      synced: result.synced,
      errors: result.errors,
      teams: result.teams,
      channels: result.channels,
    });
  } catch (error) {
    console.error('Teams sync error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Sync failed' },
      { status: 500 }
    );
  }
}
