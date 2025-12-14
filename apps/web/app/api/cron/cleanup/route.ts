import { NextRequest, NextResponse } from 'next/server';
import { cleanupOldLogs, cleanupCriticalLogs } from '@/lib/monitoring/cleanup';

export async function POST(request: NextRequest) {
  // Verify this is from a trusted source (e.g., Vercel Cron, GitHub Actions)
  const authHeader = request.headers.get('authorization');
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    // Run cleanup tasks
    await Promise.all([
      cleanupOldLogs(30),       // Clean INFO/WARNING logs older than 30 days
      cleanupCriticalLogs(90),  // Clean ERROR/SECURITY/CRITICAL logs older than 90 days
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Cron cleanup error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Cleanup failed' },
      { status: 500 }
    );
  }
}