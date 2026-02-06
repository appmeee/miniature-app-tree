import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { performanceMonitor } from "@/lib/monitoring/performance-monitor";
import { prisma } from "@/lib/db/prisma";

export async function GET(request: NextRequest) {
  try {
    // Check for monitoring header or admin authentication for detailed metrics
    const monitoringKey = request.headers.get("x-monitoring-key");
    const isValidMonitoringKey =
      monitoringKey === process.env.MONITORING_SECRET;
    const session = await auth();
    const isAuthenticated = isValidMonitoringKey || !!session?.user?.id;

    // Basic health check - always available (for status page)
    const healthChecks = {
      database: "unknown" as "connected" | "disconnected" | "unknown",
      system: false,
      timestamp: new Date().toISOString(),
    };

    // Check database connection
    try {
      await prisma.$queryRaw`SELECT 1`;
      healthChecks.database = "connected";
    } catch (error) {
      console.error("Database health check failed:", error);
      healthChecks.database = "disconnected";
    }

    // Get system health metrics (only for authenticated requests)
    let systemHealth = null;
    if (isAuthenticated) {
      systemHealth = await performanceMonitor.getSystemHealth();
    }
    healthChecks.system = true;

    const status =
      healthChecks.database === "connected" && healthChecks.system
        ? "healthy"
        : "unhealthy";

    // Return basic info for public, detailed metrics for authenticated
    const response: Record<string, unknown> = {
      status,
      database: healthChecks.database,
      timestamp: healthChecks.timestamp,
    };

    if (isAuthenticated && systemHealth) {
      response.checks = healthChecks;
      response.metrics = systemHealth;
    }

    return NextResponse.json(response);
  } catch (error) {
    console.error("Health check error:", error);
    return NextResponse.json(
      {
        status: "error",
        database: "unknown",
        error: error instanceof Error ? error.message : "Health check failed",
      },
      { status: 503 },
    );
  }
}
