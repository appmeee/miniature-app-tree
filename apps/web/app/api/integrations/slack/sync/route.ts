import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';


import { SlackSyncService } from '@/lib/integrations/slack/sync';

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const slackSync = new SlackSyncService(session.user.id);

    // Start sync
    const result = await slackSync.syncMessages();

    // Start realtime sync in background
    slackSync.startRealtimeSync().catch(console.error);

    return NextResponse.json({
      success: true,
      synced: result.synced,
      errors: result.errors,
      channels: result.channels,
    });
  } catch (error) {
    console.error('Slack sync error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Sync failed' },
      { status: 500 }
    );
  }
}