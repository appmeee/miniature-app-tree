import { NextResponse } from 'next/server';
import { auth } from '@/auth';
import { OutlookSyncService } from '@/lib/integrations/outlook';

export async function POST() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const outlookSync = new OutlookSyncService(session.user.id);

    // Start sync
    const result = await outlookSync.syncMessages();

    // Start realtime sync in background
    outlookSync.startRealtimeSync().catch(console.error);

    return NextResponse.json({
      success: true,
      synced: result.synced,
      errors: result.errors,
    });
  } catch (error) {
    console.error('Outlook sync error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Sync failed' },
      { status: 500 }
    );
  }
}
