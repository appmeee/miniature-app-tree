import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";

// Schema for client-side performance metrics
const metricSchema = z.object({
  endpoint: z.string(),
  method: z.string().default("GET"),
  duration: z.number(),
  statusCode: z.number().default(200),
  responseSize: z.number().optional(),
  // Client-specific fields
  source: z.enum(["client", "server"]).default("client"),
  category: z.string().optional(), // 'fetch', 'render', 'compute', etc.
  componentName: z.string().optional(),
  // Breakdown data
  breakdown: z.record(z.string(), z.number()).optional(),
  slowOperations: z
    .array(
      z.object({
        name: z.string(),
        duration: z.number(),
      }),
    )
    .optional(),
});

const batchSchema = z.object({
  metrics: z.array(metricSchema),
});

// POST /api/performance - Store performance metrics from client
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const userId = session.user.id;

    const body = await request.json();

    // Support both single metric and batch
    let metrics: z.infer<typeof metricSchema>[];

    if (body.metrics) {
      const parsed = batchSchema.parse(body);
      metrics = parsed.metrics;
    } else {
      const parsed = metricSchema.parse(body);
      metrics = [parsed];
    }

    // Store each metric
    const results = await Promise.all(
      metrics.map(async (metric) => {
        // Store breakdown and slow operations in a JSON-friendly format
        const metadata: Record<string, unknown> = {};
        if (metric.source) metadata.source = metric.source;
        if (metric.category) metadata.category = metric.category;
        if (metric.componentName) metadata.componentName = metric.componentName;
        if (metric.breakdown) metadata.breakdown = metric.breakdown;
        if (metric.slowOperations)
          metadata.slowOperations = metric.slowOperations;

        return prisma.performanceMetric.create({
          data: {
            endpoint:
              metric.source === "client"
                ? `[client] ${metric.endpoint}`
                : metric.endpoint,
            method: metric.method,
            durationMs: Math.round(metric.duration),
            statusCode: metric.statusCode,
            userId,
            responseSize: metric.responseSize,
          },
        });
      }),
    );

    return NextResponse.json({
      success: true,
      stored: results.length,
    });
  } catch (error) {
    console.error("Performance API error:", error);

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid metric data", details: error.issues },
        { status: 400 },
      );
    }

    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
