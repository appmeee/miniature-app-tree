import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { performanceMonitor } from '@/lib/monitoring/performance-monitor';
import { prisma } from '@/lib/db/prisma';

export async function GET(request: NextRequest) {
  try {
    // Check for monitoring header or admin authentication
    const monitoringKey = request.headers.get('x-monitoring-key');
    const isValidMonitoringKey = monitoringKey === process.env.MONITORING_SECRET;

    // Allow access with valid monitoring key or authenticated session
    if (!isValidMonitoringKey) {
      const session = await auth();
      if (!session?.user?.id) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    // Basic health check
    const healthChecks = {
      database: false,
      system: false,
      timestamp: new Date().toISOString(),
    };

    // Check database connection
    try {
      await prisma.$queryRaw`SELECT 1`;
      healthChecks.database = true;
    } catch (error) {
      console.error('Database health check failed:', error);
    }

    // Get system health metrics
    const systemHealth = await performanceMonitor.getSystemHealth();
    healthChecks.system = true;

    const status = healthChecks.database && healthChecks.system ? 'healthy' : 'unhealthy';

    return NextResponse.json({
      status,
      checks: healthChecks,
      metrics: systemHealth,
    });
  } catch (error) {
    console.error('Health check error:', error);
    return NextResponse.json(
      {
        status: 'error',
        error: error instanceof Error ? error.message : 'Health check failed',
      },
      { status: 503 }
    );
  }
}