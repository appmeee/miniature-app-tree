import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";

const querySchema = z.object({
  service: z.string().default("all"),
  days: z.coerce.number().min(1).max(90).default(90),
});

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const result = querySchema.safeParse({
      service: searchParams.get("service") || "all",
      days: searchParams.get("days") || 90,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error.message },
        { status: 400 },
      );
    }

    const { service, days } = result.data;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    // Build query conditions
    const where = {
      checkedAt: { gte: startDate },
      ...(service !== "all" && { serviceName: service }),
    };

    // Get raw status history
    const history = await prisma.serviceStatusHistory.findMany({
      where,
      orderBy: { checkedAt: "asc" },
      select: {
        serviceName: true,
        status: true,
        responseTime: true,
        checkedAt: true,
      },
    });

    // Calculate uptime percentages per service
    const serviceStats = new Map<
      string,
      {
        total: number;
        operational: number;
        degraded: number;
        outage: number;
        avgResponseTime: number;
        responseTimes: number[];
      }
    >();

    for (const entry of history) {
      const stats = serviceStats.get(entry.serviceName) || {
        total: 0,
        operational: 0,
        degraded: 0,
        outage: 0,
        avgResponseTime: 0,
        responseTimes: [],
      };

      stats.total++;
      if (entry.status === "OPERATIONAL") stats.operational++;
      else if (entry.status === "DEGRADED") stats.degraded++;
      else if (entry.status === "OUTAGE") stats.outage++;

      if (entry.responseTime !== null) {
        stats.responseTimes.push(entry.responseTime);
      }

      serviceStats.set(entry.serviceName, stats);
    }

    // Build response with uptime percentages and aggregated daily data
    const services: Record<
      string,
      {
        uptimePercent: number;
        avgResponseTime: number | null;
        p50ResponseTime: number | null;
        p95ResponseTime: number | null;
        p99ResponseTime: number | null;
        dailyHistory: Array<{
          date: string;
          status: "operational" | "degraded" | "outage";
          outageMinutes: number;
        }>;
      }
    > = {};

    for (const [serviceName, stats] of serviceStats) {
      // Calculate percentiles for response times
      const sortedResponseTimes = [...stats.responseTimes].sort(
        (a, b) => a - b,
      );
      const p50 =
        sortedResponseTimes.length > 0
          ? sortedResponseTimes[Math.floor(sortedResponseTimes.length * 0.5)]
          : null;
      const p95 =
        sortedResponseTimes.length > 0
          ? sortedResponseTimes[Math.floor(sortedResponseTimes.length * 0.95)]
          : null;
      const p99 =
        sortedResponseTimes.length > 0
          ? sortedResponseTimes[Math.floor(sortedResponseTimes.length * 0.99)]
          : null;
      const avg =
        sortedResponseTimes.length > 0
          ? sortedResponseTimes.reduce((a, b) => a + b, 0) /
            sortedResponseTimes.length
          : null;

      // Aggregate by day
      const dailyData = new Map<
        string,
        { operational: number; degraded: number; outage: number }
      >();
      for (const entry of history.filter(
        (h) => h.serviceName === serviceName,
      )) {
        const dateKey = entry.checkedAt.toISOString().split("T")[0];
        const dayStats = dailyData.get(dateKey) || {
          operational: 0,
          degraded: 0,
          outage: 0,
        };
        if (entry.status === "OPERATIONAL") dayStats.operational++;
        else if (entry.status === "DEGRADED") dayStats.degraded++;
        else if (entry.status === "OUTAGE") dayStats.outage++;
        dailyData.set(dateKey, dayStats);
      }

      const dailyHistory = Array.from(dailyData.entries()).map(
        ([date, dayStats]) => {
          const total =
            dayStats.operational + dayStats.degraded + dayStats.outage;
          const outageMinutes = dayStats.outage; // Each check represents ~1 minute
          let status: "operational" | "degraded" | "outage" = "operational";
          if (dayStats.outage > total * 0.1) status = "outage";
          else if (dayStats.degraded > total * 0.1) status = "degraded";
          return { date, status, outageMinutes };
        },
      );

      services[serviceName] = {
        uptimePercent:
          stats.total > 0
            ? Math.round((stats.operational / stats.total) * 10000) / 100
            : 100,
        avgResponseTime: avg !== null ? Math.round(avg) : null,
        p50ResponseTime: p50 !== null ? Math.round(p50) : null,
        p95ResponseTime: p95 !== null ? Math.round(p95) : null,
        p99ResponseTime: p99 !== null ? Math.round(p99) : null,
        dailyHistory,
      };
    }

    return NextResponse.json({
      services,
      period: { days, startDate: startDate.toISOString() },
    });
  } catch (error) {
    console.error("Status history error:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Failed to fetch status history",
      },
      { status: 500 },
    );
  }
}
