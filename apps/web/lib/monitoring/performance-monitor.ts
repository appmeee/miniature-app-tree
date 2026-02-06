import { prisma } from "@/lib/db/prisma";
import os from "os";

interface PerformanceContext {
  endpoint: string;
  method: string;
  startTime: number;
  userId?: string;
}

export class PerformanceMonitor {
  private static instance: PerformanceMonitor;

  private constructor() {}

  static getInstance(): PerformanceMonitor {
    if (!PerformanceMonitor.instance) {
      PerformanceMonitor.instance = new PerformanceMonitor();
    }
    return PerformanceMonitor.instance;
  }

  startTracking(
    endpoint: string,
    method: string,
    userId?: string,
  ): PerformanceContext {
    return {
      endpoint,
      method,
      startTime: Date.now(),
      userId,
    };
  }

  async endTracking(
    context: PerformanceContext,
    statusCode: number,
    responseSize?: number,
  ) {
    const duration = Date.now() - context.startTime;
    const cpuUsage = process.cpuUsage();
    const memoryUsage = process.memoryUsage();

    // Calculate CPU usage percentage
    const cpuPercent = (cpuUsage.user + cpuUsage.system) / 1000000; // Convert to seconds

    // Calculate memory usage in MB
    const memoryMB = memoryUsage.heapUsed / 1024 / 1024;

    try {
      await prisma.performanceMetric.create({
        data: {
          endpoint: context.endpoint,
          method: context.method,
          durationMs: duration,
          statusCode,
          userId: context.userId,
          cpuUsage: cpuPercent,
          memoryUsage: memoryMB,
          responseSize,
        },
      });
    } catch (error) {
      console.error("Failed to record performance metric:", error);
    }
  }

  // Aggregate metrics
  async getEndpointMetrics(endpoint: string, hours = 24) {
    const since = new Date();
    since.setHours(since.getHours() - hours);

    const metrics = await prisma.performanceMetric.findMany({
      where: {
        endpoint,
        timestamp: { gte: since },
      },
    });

    if (metrics.length === 0) {
      return null;
    }

    const durations = metrics.map((m) => m.durationMs);
    const successCount = metrics.filter(
      (m) => m.statusCode >= 200 && m.statusCode < 300,
    ).length;
    const errorCount = metrics.filter((m) => m.statusCode >= 400).length;

    return {
      endpoint,
      totalRequests: metrics.length,
      successRate: (successCount / metrics.length) * 100,
      errorRate: (errorCount / metrics.length) * 100,
      avgDuration: durations.reduce((a, b) => a + b, 0) / durations.length,
      minDuration: Math.min(...durations),
      maxDuration: Math.max(...durations),
      p50Duration: this.percentile(durations, 50),
      p95Duration: this.percentile(durations, 95),
      p99Duration: this.percentile(durations, 99),
    };
  }

  async getSlowEndpoints(limit = 10, hours = 24) {
    const since = new Date();
    since.setHours(since.getHours() - hours);

    const result = await prisma.performanceMetric.groupBy({
      by: ["endpoint", "method"],
      where: {
        timestamp: { gte: since },
      },
      _avg: {
        durationMs: true,
      },
      _count: true,
      orderBy: {
        _avg: {
          durationMs: "desc",
        },
      },
      take: limit,
    });

    return result.map((item) => ({
      endpoint: item.endpoint,
      method: item.method,
      avgDuration: item._avg.durationMs,
      requestCount: item._count,
    }));
  }

  async getErrorProneEndpoints(limit = 10, hours = 24) {
    const since = new Date();
    since.setHours(since.getHours() - hours);

    const metrics = await prisma.performanceMetric.findMany({
      where: {
        timestamp: { gte: since },
        statusCode: { gte: 400 },
      },
    });

    const errorsByEndpoint = metrics.reduce(
      (acc, metric) => {
        const key = `${metric.method} ${metric.endpoint}`;
        if (!acc[key]) {
          acc[key] = {
            count: 0,
            endpoint: metric.endpoint,
            method: metric.method,
          };
        }
        acc[key].count++;
        return acc;
      },
      {} as Record<string, { count: number; endpoint: string; method: string }>,
    );

    return Object.values(errorsByEndpoint)
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  }

  async getSystemHealth() {
    const cpuCount = os.cpus().length;
    const totalMemory = os.totalmem();
    const freeMemory = os.freemem();
    const usedMemory = totalMemory - freeMemory;
    const memoryUsagePercent = (usedMemory / totalMemory) * 100;

    // Get recent performance metrics
    const recentMetrics = await prisma.performanceMetric.findMany({
      where: {
        timestamp: {
          gte: new Date(Date.now() - 5 * 60 * 1000), // Last 5 minutes
        },
      },
      orderBy: {
        timestamp: "desc",
      },
      take: 100,
    });

    const avgResponseTime =
      recentMetrics.length > 0
        ? recentMetrics.reduce((sum, m) => sum + m.durationMs, 0) /
          recentMetrics.length
        : 0;

    const errorRate =
      recentMetrics.length > 0
        ? (recentMetrics.filter((m) => m.statusCode >= 500).length /
            recentMetrics.length) *
          100
        : 0;

    return {
      system: {
        cpuCount,
        memoryTotal: Math.round((totalMemory / 1024 / 1024 / 1024) * 100) / 100, // GB
        memoryUsed: Math.round((usedMemory / 1024 / 1024 / 1024) * 100) / 100, // GB
        memoryUsagePercent: Math.round(memoryUsagePercent * 100) / 100,
        loadAverage: os.loadavg(),
        uptime: os.uptime(),
      },
      application: {
        avgResponseTime: Math.round(avgResponseTime),
        errorRate: Math.round(errorRate * 100) / 100,
        requestsPerMinute: recentMetrics.length / 5,
      },
      status: this.calculateHealthStatus(
        memoryUsagePercent,
        errorRate,
        avgResponseTime,
      ),
    };
  }

  private percentile(values: number[], percentile: number): number {
    const sorted = values.sort((a, b) => a - b);
    const index = Math.ceil((percentile / 100) * sorted.length) - 1;
    return sorted[index];
  }

  private calculateHealthStatus(
    memoryUsage: number,
    errorRate: number,
    avgResponseTime: number,
  ): "healthy" | "warning" | "critical" {
    if (memoryUsage > 90 || errorRate > 10 || avgResponseTime > 5000) {
      return "critical";
    }
    if (memoryUsage > 75 || errorRate > 5 || avgResponseTime > 2000) {
      return "warning";
    }
    return "healthy";
  }

  // Cleanup old metrics
  async cleanupOldMetrics(daysToKeep = 30) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    const result = await prisma.performanceMetric.deleteMany({
      where: {
        timestamp: { lt: cutoffDate },
      },
    });

    return result.count;
  }
}

export const performanceMonitor = PerformanceMonitor.getInstance();
