/**
 * Auto-Archive Run API
 *
 * POST - Manually run auto-archive rules
 */

import { auth } from '@/auth';
import { NextResponse } from 'next/server';
import { runAutoArchiveRules } from '@/lib/email/auto-archive';

/**
 * POST /api/settings/auto-archive/run
 * Manually trigger auto-archive rules
 */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json().catch(() => ({}));
    const schedule = body.schedule || 'realtime';

    const result = await runAutoArchiveRules(session.user.id, schedule);

    return NextResponse.json({
      ...result,
      total: result.archived + result.deleted + result.markedRead,
      message: `Processed ${result.archived + result.deleted + result.markedRead} messages`,
    });
  } catch (error) {
    console.error('Failed to run auto-archive rules:', error);
    return NextResponse.json(
      { error: 'Failed to run rules' },
      { status: 500 }
    );
  }
}
