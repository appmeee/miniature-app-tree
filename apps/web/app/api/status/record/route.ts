import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { ServiceStatusType } from "@prisma/client";

// This endpoint is called by a cron job to record service status
// It should be protected by a secret key in production

async function checkApiHealth(): Promise<{
  status: ServiceStatusType;
  responseTime: number;
  dbStatus: ServiceStatusType;
}> {
  const start = Date.now();
  try {
    // Check database directly since we're on the server
    await prisma.$queryRaw`SELECT 1`;
    const responseTime = Date.now() - start;
    return {
      status: "OPERATIONAL",
      responseTime,
      dbStatus: "OPERATIONAL",
    };
  } catch (error) {
    console.error("API health check failed:", error);
    return {
      status: "OUTAGE",
      responseTime: Date.now() - start,
      dbStatus: "OUTAGE",
    };
  }
}

async function checkMatrixHealth(): Promise<{
  status: ServiceStatusType;
  responseTime: number;
}> {
  const start = Date.now();
  try {
    // In production, this would check the actual Matrix homeserver
    // For now, we'll try to reach it locally
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(
      "http://localhost:8008/_matrix/client/versions",
      {
        signal: controller.signal,
      },
    ).catch(() => null);

    clearTimeout(timeout);
    const responseTime = Date.now() - start;

    if (response?.ok) {
      return { status: "OPERATIONAL", responseTime };
    }

    // If we can't reach it, mark as outage
    return { status: "OUTAGE", responseTime };
  } catch {
    return { status: "OUTAGE", responseTime: Date.now() - start };
  }
}

export async function POST(request: NextRequest) {
  try {
    // Verify the request is from an authorized source
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;

    // In production, validate the cron secret
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check services
    const apiHealth = await checkApiHealth();
    const matrixHealth = await checkMatrixHealth();

    // Determine bridge status based on Matrix status
    const bridgeStatus: ServiceStatusType =
      matrixHealth.status === "OPERATIONAL" ? "OPERATIONAL" : "OUTAGE";

    // Build status records
    const records = [
      {
        serviceName: "API Server",
        status: apiHealth.status,
        responseTime: apiHealth.responseTime,
      },
      {
        serviceName: "Database",
        status: apiHealth.dbStatus,
        responseTime: null,
      },
      {
        serviceName: "Authentication",
        status: apiHealth.status,
        responseTime: null,
      },
      {
        serviceName: "Matrix Homeserver",
        status: matrixHealth.status,
        responseTime: matrixHealth.responseTime,
      },
      // Bridges inherit Matrix status
      {
        serviceName: "WhatsApp Bridge",
        status: bridgeStatus,
        responseTime: null,
      },
      {
        serviceName: "Discord Bridge",
        status: bridgeStatus,
        responseTime: null,
      },
      { serviceName: "Slack Bridge", status: bridgeStatus, responseTime: null },
      {
        serviceName: "Signal Bridge",
        status: bridgeStatus,
        responseTime: null,
      },
      {
        serviceName: "iMessage Bridge",
        status: bridgeStatus,
        responseTime: null,
      },
      {
        serviceName: "Google Messages Bridge",
        status: bridgeStatus,
        responseTime: null,
      },
      {
        serviceName: "Google Voice Bridge",
        status: bridgeStatus,
        responseTime: null,
      },
      {
        serviceName: "LinkedIn Bridge",
        status: bridgeStatus,
        responseTime: null,
      },
    ];

    // Insert status records
    await prisma.serviceStatusHistory.createMany({
      data: records.map((r) => ({
        serviceName: r.serviceName,
        status: r.status,
        responseTime: r.responseTime,
      })),
    });

    // Clean up old records (older than 90 days)
    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);

    const deleted = await prisma.serviceStatusHistory.deleteMany({
      where: {
        checkedAt: { lt: ninetyDaysAgo },
      },
    });

    return NextResponse.json({
      success: true,
      recorded: records.length,
      cleaned: deleted.count,
      timestamp: new Date().toISOString(),
      summary: {
        api: apiHealth.status,
        database: apiHealth.dbStatus,
        matrix: matrixHealth.status,
        bridges: bridgeStatus,
      },
    });
  } catch (error) {
    console.error("Status recording error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to record status",
      },
      { status: 500 },
    );
  }
}

// Also support GET for manual triggering with query param
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const secret = searchParams.get("secret");
  const cronSecret = process.env.CRON_SECRET;

  // Allow manual triggering with secret
  if (cronSecret && secret !== cronSecret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Delegate to POST handler
  return POST(request);
}
