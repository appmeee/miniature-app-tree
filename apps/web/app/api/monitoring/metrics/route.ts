import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { performanceMonitor } from "@/lib/monitoring/performance-monitor";
import { z } from "zod";

const querySchema = z.object({
  endpoint: z.string().optional(),
  hours: z
    .string()
    .transform(Number)
    .pipe(z.number().min(1).max(168))
    .optional(),
  type: z.enum(["slow", "errors", "endpoint"]).optional(),
  limit: z
    .string()
    .transform(Number)
    .pipe(z.number().min(1).max(100))
    .optional(),
});

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = Object.fromEntries(request.nextUrl.searchParams);
    const params = querySchema.parse(searchParams);

    let metrics;

    switch (params.type) {
      case "slow":
        metrics = await performanceMonitor.getSlowEndpoints(
          params.limit || 10,
          params.hours || 24,
        );
        break;

      case "errors":
        metrics = await performanceMonitor.getErrorProneEndpoints(
          params.limit || 10,
          params.hours || 24,
        );
        break;

      case "endpoint":
        if (!params.endpoint) {
          return NextResponse.json(
            { error: "Endpoint parameter required" },
            { status: 400 },
          );
        }
        metrics = await performanceMonitor.getEndpointMetrics(
          params.endpoint,
          params.hours || 24,
        );
        break;

      default:
        // Return overall system health if no specific type requested
        const health = await performanceMonitor.getSystemHealth();
        const slowEndpoints = await performanceMonitor.getSlowEndpoints(5, 24);
        const errorEndpoints = await performanceMonitor.getErrorProneEndpoints(
          5,
          24,
        );

        metrics = {
          health,
          slowEndpoints,
          errorEndpoints,
        };
    }

    return NextResponse.json({ metrics });
  } catch (error) {
    console.error("Error fetching metrics:", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Failed to fetch metrics",
      },
      { status: 500 },
    );
  }
}
