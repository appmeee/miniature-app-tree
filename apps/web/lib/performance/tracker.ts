/**
 * Performance Tracking Utility
 *
 * Tracks timing for API routes, database queries, and component renders.
 * Logs to console with color-coded output for easy identification.
 */

export interface PerformanceEntry {
  name: string;
  category: "api" | "db" | "render" | "network" | "matrix";
  startTime: number;
  endTime?: number;
  duration?: number;
  metadata?: Record<string, unknown>;
}

export interface PerformanceReport {
  totalDuration: number;
  entries: PerformanceEntry[];
  breakdown: Record<string, number>;
  slowestOperations: PerformanceEntry[];
}

// Color codes for console output
const COLORS = {
  api: "\x1b[36m", // Cyan
  db: "\x1b[33m", // Yellow
  render: "\x1b[35m", // Magenta
  network: "\x1b[34m", // Blue
  matrix: "\x1b[32m", // Green
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  dim: "\x1b[2m",
  red: "\x1b[31m",
  green: "\x1b[32m",
};

// Threshold for "slow" operations in ms
const SLOW_THRESHOLDS = {
  api: 500,
  db: 100,
  render: 100,
  network: 1000,
  matrix: 500,
};

export class PerformanceTracker {
  private traceId: string;
  private entries: PerformanceEntry[] = [];
  private startTime: number;

  constructor(traceId?: string) {
    this.traceId =
      traceId || `perf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    this.startTime = performance.now();
  }

  /**
   * Start timing an operation
   */
  start(
    name: string,
    category: PerformanceEntry["category"],
    metadata?: Record<string, unknown>,
  ): () => void {
    const entry: PerformanceEntry = {
      name,
      category,
      startTime: performance.now(),
      metadata,
    };

    this.entries.push(entry);

    // Return a function to end the timing
    return () => this.end(name);
  }

  /**
   * End timing an operation
   */
  end(name: string): number {
    const entry = this.entries.find((e) => e.name === name && !e.endTime);
    if (!entry) {
      console.warn(`[Perf] No active entry found for: ${name}`);
      return 0;
    }

    entry.endTime = performance.now();
    entry.duration = entry.endTime - entry.startTime;

    this.logEntry(entry);

    return entry.duration;
  }

  /**
   * Time an async operation
   */
  async timeAsync<T>(
    name: string,
    category: PerformanceEntry["category"],
    fn: () => Promise<T>,
    metadata?: Record<string, unknown>,
  ): Promise<T> {
    const end = this.start(name, category, metadata);
    try {
      return await fn();
    } finally {
      end();
    }
  }

  /**
   * Log a single entry to console
   */
  private logEntry(entry: PerformanceEntry): void {
    const color = COLORS[entry.category];
    const threshold = SLOW_THRESHOLDS[entry.category];
    const isSlow = (entry.duration || 0) > threshold;

    const durationColor = isSlow ? COLORS.red : COLORS.green;
    const durationStr = `${(entry.duration || 0).toFixed(2)}ms`;
    const slowIndicator = isSlow ? " ⚠️ SLOW" : "";

    console.log(
      `${COLORS.dim}[Perf]${COLORS.reset} ` +
        `${color}[${entry.category.toUpperCase()}]${COLORS.reset} ` +
        `${entry.name}: ` +
        `${durationColor}${COLORS.bold}${durationStr}${COLORS.reset}` +
        `${slowIndicator}`,
    );

    if (entry.metadata && Object.keys(entry.metadata).length > 0) {
      console.log(
        `       ${COLORS.dim}└─ ${JSON.stringify(entry.metadata)}${COLORS.reset}`,
      );
    }
  }

  /**
   * Generate a performance report
   */
  getReport(): PerformanceReport {
    const totalDuration = performance.now() - this.startTime;

    const breakdown: Record<string, number> = {};
    for (const entry of this.entries) {
      if (entry.duration) {
        breakdown[entry.category] =
          (breakdown[entry.category] || 0) + entry.duration;
      }
    }

    const slowestOperations = [...this.entries]
      .filter((e) => e.duration)
      .sort((a, b) => (b.duration || 0) - (a.duration || 0))
      .slice(0, 5);

    return {
      totalDuration,
      entries: this.entries,
      breakdown,
      slowestOperations,
    };
  }

  /**
   * Print a summary report to console
   */
  printReport(label: string = "Performance Report"): void {
    const report = this.getReport();

    console.log(
      `\n${COLORS.bold}═══════════════════════════════════════════════════════════${COLORS.reset}`,
    );
    console.log(`${COLORS.bold}📊 ${label}${COLORS.reset}`);
    console.log(
      `${COLORS.bold}═══════════════════════════════════════════════════════════${COLORS.reset}`,
    );
    console.log(`${COLORS.dim}Trace ID: ${this.traceId}${COLORS.reset}`);
    console.log(
      `Total Duration: ${COLORS.bold}${report.totalDuration.toFixed(2)}ms${COLORS.reset}`,
    );

    console.log(`\n${COLORS.bold}Breakdown by Category:${COLORS.reset}`);
    for (const [category, duration] of Object.entries(report.breakdown)) {
      const color = COLORS[category as keyof typeof COLORS] || COLORS.reset;
      const percentage = ((duration / report.totalDuration) * 100).toFixed(1);
      console.log(
        `  ${color}${category}${COLORS.reset}: ${duration.toFixed(2)}ms (${percentage}%)`,
      );
    }

    if (report.slowestOperations.length > 0) {
      console.log(`\n${COLORS.bold}Slowest Operations:${COLORS.reset}`);
      for (const entry of report.slowestOperations) {
        const color = COLORS[entry.category];
        console.log(
          `  ${color}●${COLORS.reset} ${entry.name}: ${COLORS.red}${entry.duration?.toFixed(2)}ms${COLORS.reset}`,
        );
      }
    }

    console.log(
      `${COLORS.bold}═══════════════════════════════════════════════════════════${COLORS.reset}\n`,
    );
  }

  /**
   * Get trace ID for linking related operations
   */
  getTraceId(): string {
    return this.traceId;
  }
}

/**
 * Create a new performance tracker
 */
export function createTracker(traceId?: string): PerformanceTracker {
  return new PerformanceTracker(traceId);
}

/**
 * Simple timing function for one-off measurements
 */
export async function timeOperation<T>(
  name: string,
  category: PerformanceEntry["category"],
  fn: () => Promise<T>,
  metadata?: Record<string, unknown>,
): Promise<{ result: T; duration: number }> {
  const start = performance.now();
  const result = await fn();
  const duration = performance.now() - start;

  const color = COLORS[category];
  const threshold = SLOW_THRESHOLDS[category];
  const isSlow = duration > threshold;
  const durationColor = isSlow ? COLORS.red : COLORS.green;

  console.log(
    `${COLORS.dim}[Perf]${COLORS.reset} ` +
      `${color}[${category.toUpperCase()}]${COLORS.reset} ` +
      `${name}: ` +
      `${durationColor}${COLORS.bold}${duration.toFixed(2)}ms${COLORS.reset}` +
      `${isSlow ? " ⚠️ SLOW" : ""}`,
  );

  return { result, duration };
}

/**
 * Performance headers for API responses
 */
export function getPerformanceHeaders(
  tracker: PerformanceTracker,
): Record<string, string> {
  const report = tracker.getReport();
  return {
    "Server-Timing": Object.entries(report.breakdown)
      .map(([name, dur]) => `${name};dur=${dur.toFixed(2)}`)
      .join(", "),
    "X-Trace-Id": tracker.getTraceId(),
    "X-Total-Duration": `${report.totalDuration.toFixed(2)}ms`,
  };
}

/**
 * Save performance metric to database
 * Call this at the end of API routes to persist metrics
 */
export async function savePerformanceMetric(options: {
  endpoint: string;
  method: string;
  duration: number;
  statusCode: number;
  userId?: string | null;
  responseSize?: number;
}): Promise<void> {
  try {
    // Dynamic import to avoid circular dependencies
    const { prisma } = await import("@/lib/db/prisma");

    await prisma.performanceMetric.create({
      data: {
        endpoint: options.endpoint,
        method: options.method,
        durationMs: Math.round(options.duration),
        statusCode: options.statusCode,
        userId: options.userId || null,
        responseSize: options.responseSize,
      },
    });
  } catch (error) {
    // Don't let metric saving fail the request
    console.error("[Perf] Failed to save metric:", error);
  }
}

/**
 * Helper to save metrics from a tracker
 */
export async function saveTrackerMetrics(
  tracker: PerformanceTracker,
  options: {
    endpoint: string;
    method: string;
    statusCode: number;
    userId?: string | null;
    responseSize?: number;
  },
): Promise<void> {
  const report = tracker.getReport();
  await savePerformanceMetric({
    ...options,
    duration: report.totalDuration,
  });
}
