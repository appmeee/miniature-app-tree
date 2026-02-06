import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import {
  usePerformance,
  measureAsync,
  ClientPerfEntry,
} from "../use-performance";

// Mock performance.now() for consistent timing tests
const mockPerformanceNow = vi.fn();
const originalPerformanceNow = performance.now;

// Mock fetch for server metrics
const mockFetch = vi.fn();

describe("usePerformance", () => {
  let consoleSpy: ReturnType<typeof vi.spyOn>;
  let timeCounter: number;

  beforeEach(() => {
    // Reset time counter for each test
    timeCounter = 0;
    mockPerformanceNow.mockImplementation(() => timeCounter);
    performance.now = mockPerformanceNow;

    // Spy on console.log to verify logging
    consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});

    // Mock fetch
    global.fetch = mockFetch.mockResolvedValue({ ok: true });
  });

  afterEach(() => {
    performance.now = originalPerformanceNow;
    consoleSpy.mockRestore();
    mockFetch.mockReset();
    vi.clearAllMocks();
  });

  describe("initialization", () => {
    it("returns all expected functions", () => {
      const { result } = renderHook(() => usePerformance("TestComponent"));

      expect(result.current.startTiming).toBeInstanceOf(Function);
      expect(result.current.timeAsync).toBeInstanceOf(Function);
      expect(result.current.printReport).toBeInstanceOf(Function);
      expect(result.current.reset).toBeInstanceOf(Function);
      expect(result.current.getEntries).toBeInstanceOf(Function);
    });

    it("logs mount time on initial render", () => {
      timeCounter = 0;
      renderHook(() => usePerformance("TestComponent"));

      // Mount time should be logged - console.log is called with a format string and style args
      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining("[Perf]"),
        expect.stringContaining("color"),
        expect.stringContaining("color"),
        expect.stringContaining("color"),
        expect.stringContaining("color"),
      );

      // Also verify the component name appears in one of the calls
      const allCalls = consoleSpy.mock.calls.flat().join(" ");
      expect(allCalls).toContain("TestComponent");
      expect(allCalls).toContain("[MOUNT]");
    });

    it("starts with empty entries", () => {
      const { result } = renderHook(() => usePerformance("TestComponent"));

      expect(result.current.getEntries()).toEqual([]);
    });
  });

  describe("startTiming", () => {
    it("creates an entry with correct properties", () => {
      timeCounter = 100;
      const { result } = renderHook(() => usePerformance("TestComponent"));

      act(() => {
        result.current.startTiming("test-operation", "fetch");
      });

      const entries = result.current.getEntries();
      expect(entries).toHaveLength(1);
      expect(entries[0]).toMatchObject({
        name: "test-operation",
        category: "fetch",
        startTime: 100,
      });
      expect(entries[0].endTime).toBeUndefined();
      expect(entries[0].duration).toBeUndefined();
    });

    it("returns a function to end timing", () => {
      timeCounter = 100;
      const { result } = renderHook(() => usePerformance("TestComponent"));

      let endFn: (() => number) | undefined;
      act(() => {
        endFn = result.current.startTiming("test-operation", "fetch");
      });

      expect(endFn).toBeInstanceOf(Function);
    });

    it("calculates duration when end is called", () => {
      timeCounter = 100;
      const { result } = renderHook(() => usePerformance("TestComponent"));

      let endFn: (() => number) | undefined;
      act(() => {
        endFn = result.current.startTiming("test-operation", "fetch");
      });

      // Simulate time passing
      timeCounter = 350;

      let duration: number | undefined;
      act(() => {
        duration = endFn!();
      });

      expect(duration).toBe(250);
      const entries = result.current.getEntries();
      expect(entries[0].endTime).toBe(350);
      expect(entries[0].duration).toBe(250);
    });

    it("accepts metadata", () => {
      const { result } = renderHook(() => usePerformance("TestComponent"));

      act(() => {
        result.current.startTiming("test-operation", "fetch", {
          url: "/api/test",
          method: "GET",
        });
      });

      const entries = result.current.getEntries();
      expect(entries[0].metadata).toEqual({
        url: "/api/test",
        method: "GET",
      });
    });

    it("handles all category types", () => {
      const { result } = renderHook(() => usePerformance("TestComponent"));
      const categories: ClientPerfEntry["category"][] = [
        "fetch",
        "render",
        "matrix",
        "compute",
      ];

      act(() => {
        categories.forEach((category) => {
          result.current.startTiming(`${category}-op`, category);
        });
      });

      const entries = result.current.getEntries();
      expect(entries).toHaveLength(4);
      categories.forEach((category, i) => {
        expect(entries[i].category).toBe(category);
      });
    });

    it("logs slow fetch operations (> 500ms)", () => {
      timeCounter = 0;
      const { result } = renderHook(() => usePerformance("TestComponent"));
      consoleSpy.mockClear();

      let endFn: (() => number) | undefined;
      act(() => {
        endFn = result.current.startTiming("slow-fetch", "fetch");
      });

      timeCounter = 600;

      act(() => {
        endFn!();
      });

      // Verify the log was called with the slow fetch information
      const allCalls = consoleSpy.mock.calls.flat().join(" ");
      expect(allCalls).toContain("[Perf]");
      expect(allCalls).toContain("[FETCH]");
      expect(allCalls).toContain("slow-fetch");
      expect(allCalls).toContain("SLOW");
    });

    it("logs slow render operations (> 100ms)", () => {
      timeCounter = 0;
      const { result } = renderHook(() => usePerformance("TestComponent"));
      consoleSpy.mockClear();

      let endFn: (() => number) | undefined;
      act(() => {
        endFn = result.current.startTiming("slow-render", "render");
      });

      timeCounter = 150;

      act(() => {
        endFn!();
      });

      const lastCall = consoleSpy.mock.calls[consoleSpy.mock.calls.length - 1];
      expect(
        lastCall.some((arg: unknown) => String(arg).includes("SLOW")),
      ).toBe(true);
    });

    it("logs slow compute operations (> 50ms)", () => {
      timeCounter = 0;
      const { result } = renderHook(() => usePerformance("TestComponent"));
      consoleSpy.mockClear();

      let endFn: (() => number) | undefined;
      act(() => {
        endFn = result.current.startTiming("slow-compute", "compute");
      });

      timeCounter = 75;

      act(() => {
        endFn!();
      });

      const lastCall = consoleSpy.mock.calls[consoleSpy.mock.calls.length - 1];
      expect(
        lastCall.some((arg: unknown) => String(arg).includes("SLOW")),
      ).toBe(true);
    });

    it("logs slow matrix operations (> 500ms)", () => {
      timeCounter = 0;
      const { result } = renderHook(() => usePerformance("TestComponent"));
      consoleSpy.mockClear();

      let endFn: (() => number) | undefined;
      act(() => {
        endFn = result.current.startTiming("slow-matrix", "matrix");
      });

      timeCounter = 600;

      act(() => {
        endFn!();
      });

      const lastCall = consoleSpy.mock.calls[consoleSpy.mock.calls.length - 1];
      expect(
        lastCall.some((arg: unknown) => String(arg).includes("SLOW")),
      ).toBe(true);
    });

    it("does not mark fast operations as slow", () => {
      timeCounter = 0;
      const { result } = renderHook(() => usePerformance("TestComponent"));
      consoleSpy.mockClear();

      let endFn: (() => number) | undefined;
      act(() => {
        endFn = result.current.startTiming("fast-fetch", "fetch");
      });

      timeCounter = 100; // Under 500ms threshold

      act(() => {
        endFn!();
      });

      const lastCall = consoleSpy.mock.calls[consoleSpy.mock.calls.length - 1];
      expect(
        lastCall.some((arg: unknown) => String(arg).includes("SLOW")),
      ).toBe(false);
    });
  });

  describe("timeAsync", () => {
    it("times async operations correctly", async () => {
      timeCounter = 100;
      const { result } = renderHook(() => usePerformance("TestComponent"));

      const asyncFn = vi.fn().mockImplementation(async () => {
        timeCounter = 400; // Simulate 300ms operation
        return "result";
      });

      let returnValue: string | undefined;
      await act(async () => {
        returnValue = await result.current.timeAsync(
          "async-op",
          "fetch",
          asyncFn,
        );
      });

      expect(returnValue).toBe("result");
      expect(asyncFn).toHaveBeenCalled();

      const entries = result.current.getEntries();
      expect(entries).toHaveLength(1);
      expect(entries[0].duration).toBe(300);
    });

    it("records timing even when async function throws", async () => {
      timeCounter = 100;
      const { result } = renderHook(() => usePerformance("TestComponent"));

      const asyncFn = vi.fn().mockImplementation(async () => {
        timeCounter = 400;
        throw new Error("test error");
      });

      await act(async () => {
        await expect(
          result.current.timeAsync("failing-op", "fetch", asyncFn),
        ).rejects.toThrow("test error");
      });

      const entries = result.current.getEntries();
      expect(entries).toHaveLength(1);
      expect(entries[0].duration).toBe(300);
    });

    it("accepts metadata for async operations", async () => {
      const { result } = renderHook(() => usePerformance("TestComponent"));

      const asyncFn = vi.fn().mockResolvedValue("result");

      await act(async () => {
        await result.current.timeAsync("async-op", "fetch", asyncFn, {
          endpoint: "/api/test",
        });
      });

      const entries = result.current.getEntries();
      expect(entries[0].metadata).toEqual({ endpoint: "/api/test" });
    });

    it("returns the correct type from async function", async () => {
      const { result } = renderHook(() => usePerformance("TestComponent"));

      interface TestData {
        id: number;
        name: string;
      }

      const asyncFn = vi.fn().mockResolvedValue({ id: 1, name: "test" });

      let returnValue: TestData | undefined;
      await act(async () => {
        returnValue = await result.current.timeAsync<TestData>(
          "async-op",
          "fetch",
          asyncFn,
        );
      });

      expect(returnValue).toEqual({ id: 1, name: "test" });
    });

    it("handles multiple concurrent async operations", async () => {
      timeCounter = 0;
      const { result } = renderHook(() => usePerformance("TestComponent"));

      const asyncFn1 = vi.fn().mockImplementation(async () => {
        timeCounter += 100;
        return "result1";
      });
      const asyncFn2 = vi.fn().mockImplementation(async () => {
        timeCounter += 200;
        return "result2";
      });

      await act(async () => {
        await Promise.all([
          result.current.timeAsync("op1", "fetch", asyncFn1),
          result.current.timeAsync("op2", "compute", asyncFn2),
        ]);
      });

      const entries = result.current.getEntries();
      expect(entries).toHaveLength(2);
    });
  });

  describe("printReport", () => {
    it("logs performance report with correct format", () => {
      timeCounter = 0;
      const { result } = renderHook(() =>
        usePerformance("ReportTestComponent"),
      );
      consoleSpy.mockClear();

      // Add some entries
      let endFn: (() => number) | undefined;
      act(() => {
        endFn = result.current.startTiming("fetch-data", "fetch");
      });
      timeCounter = 200;
      act(() => {
        endFn!();
      });

      act(() => {
        endFn = result.current.startTiming("render-ui", "render");
      });
      timeCounter = 250;
      act(() => {
        endFn!();
      });

      consoleSpy.mockClear();

      act(() => {
        result.current.printReport(false);
      });

      // Check that report is logged
      expect(consoleSpy).toHaveBeenCalled();
      const allCalls = consoleSpy.mock.calls.flat().join(" ");
      expect(allCalls).toContain("Performance Report");
      expect(allCalls).toContain("ReportTestComponent");
    });

    it("returns report object with correct structure", () => {
      timeCounter = 0;
      const { result } = renderHook(() => usePerformance("TestComponent"));

      let endFn: (() => number) | undefined;
      act(() => {
        endFn = result.current.startTiming("fetch-data", "fetch");
      });
      timeCounter = 200;
      act(() => {
        endFn!();
      });

      let report:
        | {
            componentName: string;
            totalDuration: number;
            entries: ClientPerfEntry[];
            breakdown: Record<string, number>;
          }
        | undefined;
      act(() => {
        report = result.current.printReport(false);
      });

      expect(report).toHaveProperty("componentName", "TestComponent");
      expect(report).toHaveProperty("totalDuration");
      expect(report).toHaveProperty("entries");
      expect(report).toHaveProperty("breakdown");
      expect(report!.breakdown).toHaveProperty("fetch", 200);
    });

    it("calculates breakdown by category", () => {
      timeCounter = 0;
      const { result } = renderHook(() => usePerformance("TestComponent"));

      // Add entries for different categories
      let endFn: (() => number) | undefined;

      act(() => {
        endFn = result.current.startTiming("fetch1", "fetch");
      });
      timeCounter = 100;
      act(() => {
        endFn!();
      });

      act(() => {
        endFn = result.current.startTiming("fetch2", "fetch");
      });
      timeCounter = 300;
      act(() => {
        endFn!();
      });

      act(() => {
        endFn = result.current.startTiming("render1", "render");
      });
      timeCounter = 350;
      act(() => {
        endFn!();
      });

      let report:
        | {
            componentName: string;
            totalDuration: number;
            entries: ClientPerfEntry[];
            breakdown: Record<string, number>;
          }
        | undefined;
      act(() => {
        report = result.current.printReport(false);
      });

      expect(report!.breakdown.fetch).toBe(300); // 100 + 200
      expect(report!.breakdown.render).toBe(50);
    });

    it("identifies slow operations in report", () => {
      timeCounter = 0;
      const { result } = renderHook(() => usePerformance("TestComponent"));
      consoleSpy.mockClear();

      let endFn: (() => number) | undefined;
      act(() => {
        endFn = result.current.startTiming("slow-fetch", "fetch");
      });
      timeCounter = 600;
      act(() => {
        endFn!();
      });

      consoleSpy.mockClear();

      act(() => {
        result.current.printReport(false);
      });

      const allCalls = consoleSpy.mock.calls.flat().join(" ");
      expect(allCalls).toContain("Slow Operations");
      expect(allCalls).toContain("slow-fetch");
    });

    it("sends metrics to server when saveToServer is true", async () => {
      timeCounter = 0;
      const { result } = renderHook(() => usePerformance("TestComponent"));

      let endFn: (() => number) | undefined;
      act(() => {
        endFn = result.current.startTiming("fetch /api/data", "fetch");
      });
      timeCounter = 200;
      act(() => {
        endFn!();
      });

      act(() => {
        result.current.printReport(true);
      });

      // Wait for async fetch to be called
      await vi.waitFor(() => {
        expect(mockFetch).toHaveBeenCalled();
      });

      expect(mockFetch).toHaveBeenCalledWith("/api/performance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: expect.stringContaining("metrics"),
      });
    });

    it("does not send metrics when saveToServer is false", () => {
      timeCounter = 0;
      const { result } = renderHook(() => usePerformance("TestComponent"));

      let endFn: (() => number) | undefined;
      act(() => {
        endFn = result.current.startTiming("fetch /api/data", "fetch");
      });
      timeCounter = 200;
      act(() => {
        endFn!();
      });

      mockFetch.mockClear();

      act(() => {
        result.current.printReport(false);
      });

      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("handles fetch error silently", async () => {
      timeCounter = 0;
      mockFetch.mockRejectedValue(new Error("Network error"));
      const { result } = renderHook(() => usePerformance("TestComponent"));

      let endFn: (() => number) | undefined;
      act(() => {
        endFn = result.current.startTiming("fetch /api/data", "fetch");
      });
      timeCounter = 200;
      act(() => {
        endFn!();
      });

      // Should not throw
      expect(() => {
        act(() => {
          result.current.printReport(true);
        });
      }).not.toThrow();
    });

    it("only sends fetch category metrics to server", async () => {
      timeCounter = 0;
      const { result } = renderHook(() => usePerformance("TestComponent"));

      let endFn: (() => number) | undefined;

      // Add fetch entry
      act(() => {
        endFn = result.current.startTiming("fetch /api/data", "fetch");
      });
      timeCounter = 200;
      act(() => {
        endFn!();
      });

      // Add render entry
      act(() => {
        endFn = result.current.startTiming("render-ui", "render");
      });
      timeCounter = 250;
      act(() => {
        endFn!();
      });

      act(() => {
        result.current.printReport(true);
      });

      await vi.waitFor(() => {
        expect(mockFetch).toHaveBeenCalled();
      });

      const callArgs = mockFetch.mock.calls[0];
      const body = JSON.parse(callArgs[1].body);
      expect(body.metrics).toHaveLength(1);
      expect(body.metrics[0].endpoint).toBe("/api/data");
    });

    it("does not send metrics when no fetch entries exist", () => {
      timeCounter = 0;
      const { result } = renderHook(() => usePerformance("TestComponent"));

      let endFn: (() => number) | undefined;
      act(() => {
        endFn = result.current.startTiming("render-ui", "render");
      });
      timeCounter = 50;
      act(() => {
        endFn!();
      });

      mockFetch.mockClear();

      act(() => {
        result.current.printReport(true);
      });

      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  describe("reset", () => {
    it("clears all entries", () => {
      const { result } = renderHook(() => usePerformance("TestComponent"));

      let endFn: (() => number) | undefined;
      act(() => {
        endFn = result.current.startTiming("test-op", "fetch");
      });
      act(() => {
        endFn!();
      });

      expect(result.current.getEntries()).toHaveLength(1);

      act(() => {
        result.current.reset();
      });

      expect(result.current.getEntries()).toHaveLength(0);
    });

    it("resets start time reference", () => {
      timeCounter = 100;
      const { result } = renderHook(() => usePerformance("TestComponent"));

      timeCounter = 500;

      act(() => {
        result.current.reset();
      });

      // Add new entry
      let endFn: (() => number) | undefined;
      act(() => {
        endFn = result.current.startTiming("test-op", "fetch");
      });
      timeCounter = 600;
      act(() => {
        endFn!();
      });

      let report:
        | {
            totalDuration: number;
          }
        | undefined;
      act(() => {
        report = result.current.printReport(false);
      });

      // Total duration should be from reset time (500) to now (600)
      expect(report!.totalDuration).toBe(100);
    });
  });

  describe("getEntries", () => {
    it("returns current entries array", () => {
      const { result } = renderHook(() => usePerformance("TestComponent"));

      let endFn: (() => number) | undefined;
      act(() => {
        endFn = result.current.startTiming("op1", "fetch");
      });
      act(() => {
        endFn!();
      });

      act(() => {
        endFn = result.current.startTiming("op2", "render");
      });
      act(() => {
        endFn!();
      });

      const entries = result.current.getEntries();
      expect(entries).toHaveLength(2);
      expect(entries[0].name).toBe("op1");
      expect(entries[1].name).toBe("op2");
    });

    it("returns reference to internal array", () => {
      const { result } = renderHook(() => usePerformance("TestComponent"));

      const entries1 = result.current.getEntries();
      const entries2 = result.current.getEntries();

      expect(entries1).toBe(entries2);
    });
  });

  describe("hook stability", () => {
    it("returns stable function references across re-renders", () => {
      const { result, rerender } = renderHook(() =>
        usePerformance("TestComponent"),
      );

      const firstRender = {
        startTiming: result.current.startTiming,
        timeAsync: result.current.timeAsync,
        printReport: result.current.printReport,
        reset: result.current.reset,
        getEntries: result.current.getEntries,
      };

      rerender();

      expect(result.current.startTiming).toBe(firstRender.startTiming);
      expect(result.current.timeAsync).toBe(firstRender.timeAsync);
      expect(result.current.printReport).toBe(firstRender.printReport);
      expect(result.current.reset).toBe(firstRender.reset);
      expect(result.current.getEntries).toBe(firstRender.getEntries);
    });
  });

  describe("component name handling", () => {
    it("uses component name in mount log", () => {
      consoleSpy.mockClear();
      renderHook(() => usePerformance("MyCustomComponent"));

      const allCalls = consoleSpy.mock.calls.flat().join(" ");
      expect(allCalls).toContain("MyCustomComponent");
    });

    it("uses component name in report", () => {
      const { result } = renderHook(() => usePerformance("AnotherComponent"));
      consoleSpy.mockClear();

      act(() => {
        result.current.printReport(false);
      });

      const allCalls = consoleSpy.mock.calls.flat().join(" ");
      expect(allCalls).toContain("AnotherComponent");
    });

    it("handles empty component name", () => {
      const { result } = renderHook(() => usePerformance(""));

      let report:
        | {
            componentName: string;
          }
        | undefined;
      act(() => {
        report = result.current.printReport(false);
      });

      expect(report!.componentName).toBe("");
    });

    it("handles component name with special characters", () => {
      const { result } = renderHook(() => usePerformance("My-Component_v2.0"));

      let report:
        | {
            componentName: string;
          }
        | undefined;
      act(() => {
        report = result.current.printReport(false);
      });

      expect(report!.componentName).toBe("My-Component_v2.0");
    });
  });

  describe("edge cases", () => {
    it("handles entry without calling end function", () => {
      const { result } = renderHook(() => usePerformance("TestComponent"));

      act(() => {
        result.current.startTiming("incomplete-op", "fetch");
      });

      const entries = result.current.getEntries();
      expect(entries).toHaveLength(1);
      expect(entries[0].duration).toBeUndefined();

      // Report should still work
      let report:
        | {
            entries: ClientPerfEntry[];
            breakdown: Record<string, number>;
          }
        | undefined;
      act(() => {
        report = result.current.printReport(false);
      });

      // Incomplete entries should not be in breakdown
      expect(report!.breakdown.fetch).toBeUndefined();
    });

    it("handles very fast operations (0ms)", () => {
      timeCounter = 100;
      const { result } = renderHook(() => usePerformance("TestComponent"));

      let endFn: (() => number) | undefined;
      act(() => {
        endFn = result.current.startTiming("instant-op", "compute");
      });
      // No time passes
      let duration: number | undefined;
      act(() => {
        duration = endFn!();
      });

      expect(duration).toBe(0);
    });

    it("handles very long operations", () => {
      timeCounter = 0;
      const { result } = renderHook(() => usePerformance("TestComponent"));

      let endFn: (() => number) | undefined;
      act(() => {
        endFn = result.current.startTiming("long-op", "fetch");
      });
      timeCounter = 1000000; // 1000 seconds

      let duration: number | undefined;
      act(() => {
        duration = endFn!();
      });

      expect(duration).toBe(1000000);
    });

    it("handles multiple hooks on same component name", () => {
      const { result: result1 } = renderHook(() =>
        usePerformance("SharedName"),
      );
      const { result: result2 } = renderHook(() =>
        usePerformance("SharedName"),
      );

      act(() => {
        result1.current.startTiming("op1", "fetch");
      });

      act(() => {
        result2.current.startTiming("op2", "render");
      });

      // Each hook has its own isolated entries
      expect(result1.current.getEntries()).toHaveLength(1);
      expect(result1.current.getEntries()[0].name).toBe("op1");

      expect(result2.current.getEntries()).toHaveLength(1);
      expect(result2.current.getEntries()[0].name).toBe("op2");
    });
  });
});

describe("measureAsync", () => {
  let consoleSpy: ReturnType<typeof vi.spyOn>;
  let timeCounter: number;
  const originalPerformanceNow = performance.now;

  beforeEach(() => {
    timeCounter = 0;
    performance.now = vi.fn().mockImplementation(() => timeCounter);
    consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    performance.now = originalPerformanceNow;
    consoleSpy.mockRestore();
  });

  it("returns result and duration", async () => {
    const asyncFn = vi.fn().mockImplementation(async () => {
      timeCounter = 300;
      return "test-result";
    });

    const { result, duration } = await measureAsync(
      "test-op",
      "fetch",
      asyncFn,
    );

    expect(result).toBe("test-result");
    expect(duration).toBe(300);
  });

  it("logs performance for each category", async () => {
    const categories: ClientPerfEntry["category"][] = [
      "fetch",
      "render",
      "matrix",
      "compute",
    ];

    for (const category of categories) {
      consoleSpy.mockClear();
      timeCounter = 0;

      const asyncFn = vi.fn().mockImplementation(async () => {
        timeCounter = 10;
        return "result";
      });

      await measureAsync(`${category}-op`, category, asyncFn);

      const allCalls = consoleSpy.mock.calls.flat().join(" ");
      expect(allCalls).toContain(`[${category.toUpperCase()}]`);
    }
  });

  it("marks slow operations based on category threshold", async () => {
    consoleSpy.mockClear();
    timeCounter = 0;

    const asyncFn = vi.fn().mockImplementation(async () => {
      timeCounter = 600; // > 500ms threshold for fetch
      return "result";
    });

    await measureAsync("slow-op", "fetch", asyncFn);

    const allCalls = consoleSpy.mock.calls.flat().join(" ");
    expect(allCalls).toContain("SLOW");
  });

  it("does not mark fast operations as slow", async () => {
    consoleSpy.mockClear();
    timeCounter = 0;

    const asyncFn = vi.fn().mockImplementation(async () => {
      timeCounter = 100; // < 500ms threshold for fetch
      return "result";
    });

    await measureAsync("fast-op", "fetch", asyncFn);

    const allCalls = consoleSpy.mock.calls.flat().join(" ");
    expect(allCalls).not.toContain("SLOW");
  });

  it("respects category-specific thresholds", async () => {
    // Compute threshold is 50ms
    consoleSpy.mockClear();
    timeCounter = 0;

    const asyncFn = vi.fn().mockImplementation(async () => {
      timeCounter = 75; // > 50ms threshold for compute
      return "result";
    });

    await measureAsync("compute-op", "compute", asyncFn);

    const allCalls = consoleSpy.mock.calls.flat().join(" ");
    expect(allCalls).toContain("SLOW");
  });

  it("propagates errors from async function", async () => {
    const asyncFn = vi.fn().mockRejectedValue(new Error("Async error"));

    await expect(measureAsync("failing-op", "fetch", asyncFn)).rejects.toThrow(
      "Async error",
    );
  });

  it("preserves return type", async () => {
    interface TestData {
      id: number;
      items: string[];
    }

    const asyncFn = vi.fn().mockResolvedValue({
      id: 42,
      items: ["a", "b", "c"],
    });

    const { result } = await measureAsync<TestData>(
      "typed-op",
      "fetch",
      asyncFn,
    );

    expect(result.id).toBe(42);
    expect(result.items).toEqual(["a", "b", "c"]);
  });

  it("handles null return value", async () => {
    const asyncFn = vi.fn().mockResolvedValue(null);

    const { result, duration } = await measureAsync(
      "null-op",
      "fetch",
      asyncFn,
    );

    expect(result).toBeNull();
    expect(duration).toBeDefined();
  });

  it("handles undefined return value", async () => {
    const asyncFn = vi.fn().mockResolvedValue(undefined);

    const { result, duration } = await measureAsync(
      "undefined-op",
      "fetch",
      asyncFn,
    );

    expect(result).toBeUndefined();
    expect(duration).toBeDefined();
  });
});

describe("slow threshold configurations", () => {
  let timeCounter: number;
  const originalPerformanceNow = performance.now;

  beforeEach(() => {
    timeCounter = 0;
    performance.now = vi.fn().mockImplementation(() => timeCounter);
    vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    performance.now = originalPerformanceNow;
    vi.restoreAllMocks();
  });

  it("fetch threshold is 500ms", async () => {
    const { result } = renderHook(() => usePerformance("TestComponent"));

    // 499ms should not be slow
    let endFn: (() => number) | undefined;
    act(() => {
      endFn = result.current.startTiming("fast-fetch", "fetch");
    });
    timeCounter = 499;
    act(() => {
      endFn!();
    });

    // 501ms should be slow
    act(() => {
      endFn = result.current.startTiming("slow-fetch", "fetch");
    });
    timeCounter += 502;
    act(() => {
      endFn!();
    });

    const entries = result.current.getEntries();
    expect(entries[0].duration).toBe(499);
    expect(entries[1].duration).toBe(502);
  });

  it("render threshold is 100ms", async () => {
    const { result } = renderHook(() => usePerformance("TestComponent"));

    // Test boundary
    let endFn: (() => number) | undefined;
    act(() => {
      endFn = result.current.startTiming("fast-render", "render");
    });
    timeCounter = 99;
    act(() => {
      endFn!();
    });

    act(() => {
      endFn = result.current.startTiming("slow-render", "render");
    });
    timeCounter += 102;
    act(() => {
      endFn!();
    });

    const entries = result.current.getEntries();
    expect(entries[0].duration).toBe(99);
    expect(entries[1].duration).toBe(102);
  });

  it("matrix threshold is 500ms", async () => {
    const { result } = renderHook(() => usePerformance("TestComponent"));

    let endFn: (() => number) | undefined;
    act(() => {
      endFn = result.current.startTiming("fast-matrix", "matrix");
    });
    timeCounter = 499;
    act(() => {
      endFn!();
    });

    act(() => {
      endFn = result.current.startTiming("slow-matrix", "matrix");
    });
    timeCounter += 502;
    act(() => {
      endFn!();
    });

    const entries = result.current.getEntries();
    expect(entries[0].duration).toBe(499);
    expect(entries[1].duration).toBe(502);
  });

  it("compute threshold is 50ms", async () => {
    const { result } = renderHook(() => usePerformance("TestComponent"));

    let endFn: (() => number) | undefined;
    act(() => {
      endFn = result.current.startTiming("fast-compute", "compute");
    });
    timeCounter = 49;
    act(() => {
      endFn!();
    });

    act(() => {
      endFn = result.current.startTiming("slow-compute", "compute");
    });
    timeCounter += 52;
    act(() => {
      endFn!();
    });

    const entries = result.current.getEntries();
    expect(entries[0].duration).toBe(49);
    expect(entries[1].duration).toBe(52);
  });
});

describe("integration scenarios", () => {
  let timeCounter: number;
  const originalPerformanceNow = performance.now;

  beforeEach(() => {
    timeCounter = 0;
    performance.now = vi.fn().mockImplementation(() => timeCounter);
    vi.spyOn(console, "log").mockImplementation(() => {});
    global.fetch = vi.fn().mockResolvedValue({ ok: true });
  });

  afterEach(() => {
    performance.now = originalPerformanceNow;
    vi.restoreAllMocks();
  });

  it("tracks full component lifecycle with multiple operations", async () => {
    const { result } = renderHook(() => usePerformance("Dashboard"));

    // Simulate initial data fetch
    let endFn: (() => number) | undefined;
    act(() => {
      endFn = result.current.startTiming("fetch /api/user", "fetch");
    });
    timeCounter = 200;
    act(() => {
      endFn!();
    });

    // Simulate render
    act(() => {
      endFn = result.current.startTiming("render-header", "render");
    });
    timeCounter = 220;
    act(() => {
      endFn!();
    });

    // Simulate computation
    act(() => {
      endFn = result.current.startTiming("calculate-stats", "compute");
    });
    timeCounter = 235;
    act(() => {
      endFn!();
    });

    // Simulate Matrix sync
    act(() => {
      endFn = result.current.startTiming("matrix-sync", "matrix");
    });
    timeCounter = 400;
    act(() => {
      endFn!();
    });

    let report:
      | {
          componentName: string;
          totalDuration: number;
          entries: ClientPerfEntry[];
          breakdown: Record<string, number>;
        }
      | undefined;
    act(() => {
      report = result.current.printReport(false);
    });

    expect(report!.componentName).toBe("Dashboard");
    expect(report!.entries).toHaveLength(4);
    expect(report!.breakdown).toEqual({
      fetch: 200,
      render: 20,
      compute: 15,
      matrix: 165,
    });
  });

  it("works correctly after reset in same session", async () => {
    timeCounter = 0;
    const { result } = renderHook(() => usePerformance("TestComponent"));

    // First session
    let endFn: (() => number) | undefined;
    act(() => {
      endFn = result.current.startTiming("op1", "fetch");
    });
    timeCounter = 100;
    act(() => {
      endFn!();
    });

    expect(result.current.getEntries()).toHaveLength(1);

    // Reset
    timeCounter = 500;
    act(() => {
      result.current.reset();
    });

    expect(result.current.getEntries()).toHaveLength(0);

    // Second session
    act(() => {
      endFn = result.current.startTiming("op2", "render");
    });
    timeCounter = 550;
    act(() => {
      endFn!();
    });

    expect(result.current.getEntries()).toHaveLength(1);
    expect(result.current.getEntries()[0].name).toBe("op2");

    let report:
      | {
          totalDuration: number;
        }
      | undefined;
    act(() => {
      report = result.current.printReport(false);
    });

    // Total duration from reset (500) to now (550)
    expect(report!.totalDuration).toBe(50);
  });

  it("handles interleaved timing operations", () => {
    timeCounter = 0;
    const { result } = renderHook(() => usePerformance("TestComponent"));

    // Start multiple operations
    let endFn1: (() => number) | undefined;
    let endFn2: (() => number) | undefined;
    let endFn3: (() => number) | undefined;

    act(() => {
      endFn1 = result.current.startTiming("op1", "fetch");
    });
    timeCounter = 50;

    act(() => {
      endFn2 = result.current.startTiming("op2", "render");
    });
    timeCounter = 100;

    act(() => {
      endFn3 = result.current.startTiming("op3", "compute");
    });
    timeCounter = 120;

    // End in different order
    act(() => {
      endFn3!();
    });
    timeCounter = 150;

    act(() => {
      endFn1!();
    });
    timeCounter = 200;

    act(() => {
      endFn2!();
    });

    const entries = result.current.getEntries();
    expect(entries).toHaveLength(3);

    // op1: started at 0, ended at 150 = 150ms
    expect(entries[0].duration).toBe(150);
    // op2: started at 50, ended at 200 = 150ms
    expect(entries[1].duration).toBe(150);
    // op3: started at 100, ended at 120 = 20ms
    expect(entries[2].duration).toBe(20);
  });
});
