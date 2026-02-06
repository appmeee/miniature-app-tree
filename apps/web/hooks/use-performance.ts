"use client";

import { useCallback, useRef, useEffect } from "react";

export interface ClientPerfEntry {
  name: string;
  category: "fetch" | "render" | "matrix" | "compute";
  startTime: number;
  endTime?: number;
  duration?: number;
  metadata?: Record<string, unknown>;
}

export interface ClientPerfReport {
  componentName: string;
  totalDuration: number;
  entries: ClientPerfEntry[];
  breakdown: Record<string, number>;
}

// Threshold for "slow" operations in ms
const SLOW_THRESHOLDS = {
  fetch: 500,
  render: 100,
  matrix: 500,
  compute: 50,
};

/**
 * Hook for tracking client-side performance
 */
export function usePerformance(componentName: string) {
  const entriesRef = useRef<ClientPerfEntry[]>([]);
  const startTimeRef = useRef<number>(performance.now());
  const mountTimeRef = useRef<number | null>(null);

  // Track initial mount time
  useEffect(() => {
    mountTimeRef.current = performance.now() - startTimeRef.current;
    console.log(
      `%c[Perf] %c[MOUNT] %c${componentName}: %c${mountTimeRef.current.toFixed(2)}ms`,
      "color: gray",
      "color: magenta",
      "color: white",
      mountTimeRef.current > 100
        ? "color: red; font-weight: bold"
        : "color: green; font-weight: bold",
    );
  }, [componentName]);

  /**
   * Start timing an operation
   */
  const startTiming = useCallback(
    (
      name: string,
      category: ClientPerfEntry["category"],
      metadata?: Record<string, unknown>,
    ): (() => number) => {
      const entry: ClientPerfEntry = {
        name,
        category,
        startTime: performance.now(),
        metadata,
      };
      entriesRef.current.push(entry);

      return () => {
        entry.endTime = performance.now();
        entry.duration = entry.endTime - entry.startTime;

        const threshold = SLOW_THRESHOLDS[category];
        const isSlow = entry.duration > threshold;

        console.log(
          `%c[Perf] %c[${category.toUpperCase()}] %c${name}: %c${entry.duration.toFixed(2)}ms%c${isSlow ? " ⚠️ SLOW" : ""}`,
          "color: gray",
          category === "fetch"
            ? "color: cyan"
            : category === "render"
              ? "color: magenta"
              : category === "matrix"
                ? "color: green"
                : "color: yellow",
          "color: white",
          isSlow
            ? "color: red; font-weight: bold"
            : "color: green; font-weight: bold",
          "",
        );

        return entry.duration;
      };
    },
    [],
  );

  /**
   * Time an async operation
   */
  const timeAsync = useCallback(
    async <T>(
      name: string,
      category: ClientPerfEntry["category"],
      fn: () => Promise<T>,
      metadata?: Record<string, unknown>,
    ): Promise<T> => {
      const end = startTiming(name, category, metadata);
      try {
        return await fn();
      } finally {
        end();
      }
    },
    [startTiming],
  );

  /**
   * Print a performance report and optionally save to server
   */
  const printReport = useCallback(
    (saveToServer: boolean = true) => {
      const entries = entriesRef.current;
      const totalDuration = performance.now() - startTimeRef.current;

      // Single pass: compute breakdown and collect slow operations
      const breakdown: Record<string, number> = {};
      const slowOps: ClientPerfEntry[] = [];
      for (const entry of entries) {
        if (entry.duration) {
          breakdown[entry.category] =
            (breakdown[entry.category] || 0) + entry.duration;
          if (entry.duration > SLOW_THRESHOLDS[entry.category]) {
            slowOps.push(entry);
          }
        }
      }
      // Sort slow ops by duration descending
      slowOps.sort((a, b) => (b.duration || 0) - (a.duration || 0));

      console.log(
        "\n%c═══════════════════════════════════════════════════════════",
        "color: gray",
      );
      console.log(
        `%c📊 ${componentName} Performance Report`,
        "font-weight: bold; font-size: 14px",
      );
      console.log(
        "%c═══════════════════════════════════════════════════════════",
        "color: gray",
      );
      console.log(
        `Total Duration: %c${totalDuration.toFixed(2)}ms`,
        "font-weight: bold",
      );

      if (mountTimeRef.current) {
        console.log(
          `Initial Mount: %c${mountTimeRef.current.toFixed(2)}ms`,
          "font-weight: bold",
        );
      }

      console.log("\n%cBreakdown by Category:", "font-weight: bold");
      for (const [category, duration] of Object.entries(breakdown)) {
        const percentage = ((duration / totalDuration) * 100).toFixed(1);
        console.log(`  ${category}: ${duration.toFixed(2)}ms (${percentage}%)`);
      }

      if (slowOps.length > 0) {
        console.log("\n%c⚠️ Slow Operations:", "font-weight: bold; color: red");
        for (const entry of slowOps) {
          console.log(`  ● ${entry.name}: ${entry.duration?.toFixed(2)}ms`);
        }
      }

      console.log(
        "%c═══════════════════════════════════════════════════════════\n",
        "color: gray",
      );

      // Save to server if enabled
      if (saveToServer && entries.length > 0) {
        // Send metrics for each fetch operation
        const fetchMetrics = entries
          .filter((e) => e.category === "fetch" && e.duration)
          .map((e) => ({
            endpoint: e.name.replace("fetch ", ""),
            method: "GET",
            duration: e.duration!,
            statusCode: 200,
            source: "client" as const,
            category: e.category,
            componentName,
          }));

        if (fetchMetrics.length > 0) {
          // Fire and forget - don't await
          fetch("/api/performance", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              metrics: fetchMetrics,
            }),
          }).catch(() => {
            // Silently ignore errors
          });
        }
      }

      return { componentName, totalDuration, entries, breakdown };
    },
    [componentName],
  );

  /**
   * Reset tracking
   */
  const reset = useCallback(() => {
    entriesRef.current = [];
    startTimeRef.current = performance.now();
  }, []);

  /**
   * Get entries for display
   */
  const getEntries = useCallback(() => entriesRef.current, []);

  return {
    startTiming,
    timeAsync,
    printReport,
    reset,
    getEntries,
  };
}

/**
 * Simple timing function for one-off measurements
 */
export async function measureAsync<T>(
  name: string,
  category: ClientPerfEntry["category"],
  fn: () => Promise<T>,
): Promise<{ result: T; duration: number }> {
  const start = performance.now();
  const result = await fn();
  const duration = performance.now() - start;

  const threshold = SLOW_THRESHOLDS[category];
  const isSlow = duration > threshold;

  console.log(
    `%c[Perf] %c[${category.toUpperCase()}] %c${name}: %c${duration.toFixed(2)}ms%c${isSlow ? " ⚠️ SLOW" : ""}`,
    "color: gray",
    category === "fetch"
      ? "color: cyan"
      : category === "render"
        ? "color: magenta"
        : category === "matrix"
          ? "color: green"
          : "color: yellow",
    "color: white",
    isSlow
      ? "color: red; font-weight: bold"
      : "color: green; font-weight: bold",
    "",
  );

  return { result, duration };
}
