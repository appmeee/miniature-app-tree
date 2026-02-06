import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useDebounce } from "../use-debounce";

describe("useDebounce", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("initial value", () => {
    it("returns the initial value immediately", () => {
      const { result } = renderHook(() => useDebounce("initial", 500));
      expect(result.current).toBe("initial");
    });

    it("works with number values", () => {
      const { result } = renderHook(() => useDebounce(42, 500));
      expect(result.current).toBe(42);
    });

    it("works with object values", () => {
      const obj = { foo: "bar", count: 1 };
      const { result } = renderHook(() => useDebounce(obj, 500));
      expect(result.current).toEqual({ foo: "bar", count: 1 });
    });

    it("works with null values", () => {
      const { result } = renderHook(() => useDebounce(null, 500));
      expect(result.current).toBeNull();
    });

    it("works with undefined values", () => {
      const { result } = renderHook(() => useDebounce(undefined, 500));
      expect(result.current).toBeUndefined();
    });

    it("works with array values", () => {
      const arr = [1, 2, 3];
      const { result } = renderHook(() => useDebounce(arr, 500));
      expect(result.current).toEqual([1, 2, 3]);
    });

    it("works with boolean values", () => {
      const { result } = renderHook(() => useDebounce(true, 500));
      expect(result.current).toBe(true);
    });
  });

  describe("debounce timing", () => {
    it("does not update value before delay has passed", () => {
      const { result, rerender } = renderHook(
        ({ value, delay }) => useDebounce(value, delay),
        { initialProps: { value: "initial", delay: 500 } },
      );

      rerender({ value: "updated", delay: 500 });

      // Value should still be initial before timeout
      expect(result.current).toBe("initial");

      // Advance time but not enough
      act(() => {
        vi.advanceTimersByTime(499);
      });
      expect(result.current).toBe("initial");
    });

    it("updates value after delay has passed", () => {
      const { result, rerender } = renderHook(
        ({ value, delay }) => useDebounce(value, delay),
        { initialProps: { value: "initial", delay: 500 } },
      );

      rerender({ value: "updated", delay: 500 });

      act(() => {
        vi.advanceTimersByTime(500);
      });

      expect(result.current).toBe("updated");
    });

    it("works with zero delay", () => {
      const { result, rerender } = renderHook(
        ({ value, delay }) => useDebounce(value, delay),
        { initialProps: { value: "initial", delay: 0 } },
      );

      rerender({ value: "updated", delay: 0 });

      act(() => {
        vi.advanceTimersByTime(0);
      });

      expect(result.current).toBe("updated");
    });

    it("works with very long delay", () => {
      const { result, rerender } = renderHook(
        ({ value, delay }) => useDebounce(value, delay),
        { initialProps: { value: "initial", delay: 10000 } },
      );

      rerender({ value: "updated", delay: 10000 });

      // Not enough time
      act(() => {
        vi.advanceTimersByTime(9999);
      });
      expect(result.current).toBe("initial");

      // Now enough time
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(result.current).toBe("updated");
    });
  });

  describe("rapid value changes", () => {
    it("only updates to the latest value when multiple changes occur within delay", () => {
      const { result, rerender } = renderHook(
        ({ value, delay }) => useDebounce(value, delay),
        { initialProps: { value: "initial", delay: 500 } },
      );

      // Multiple rapid changes
      rerender({ value: "first", delay: 500 });
      act(() => {
        vi.advanceTimersByTime(100);
      });

      rerender({ value: "second", delay: 500 });
      act(() => {
        vi.advanceTimersByTime(100);
      });

      rerender({ value: "third", delay: 500 });
      act(() => {
        vi.advanceTimersByTime(100);
      });

      rerender({ value: "final", delay: 500 });

      // Should still be initial
      expect(result.current).toBe("initial");

      // Wait for full delay from last change
      act(() => {
        vi.advanceTimersByTime(500);
      });

      // Should now be the final value
      expect(result.current).toBe("final");
    });

    it("resets timer on each value change", () => {
      const { result, rerender } = renderHook(
        ({ value, delay }) => useDebounce(value, delay),
        { initialProps: { value: "initial", delay: 500 } },
      );

      rerender({ value: "first", delay: 500 });

      // Advance most of the way
      act(() => {
        vi.advanceTimersByTime(450);
      });

      // Change value again, resetting timer
      rerender({ value: "second", delay: 500 });

      // Advance past what would have been first timeout
      act(() => {
        vi.advanceTimersByTime(100);
      });

      // Should still be initial because timer was reset
      expect(result.current).toBe("initial");

      // Complete the new delay
      act(() => {
        vi.advanceTimersByTime(400);
      });

      expect(result.current).toBe("second");
    });
  });

  describe("delay changes", () => {
    it("uses new delay when delay changes", () => {
      const { result, rerender } = renderHook(
        ({ value, delay }) => useDebounce(value, delay),
        { initialProps: { value: "initial", delay: 500 } },
      );

      // Change both value and delay
      rerender({ value: "updated", delay: 1000 });

      // Old delay would have triggered
      act(() => {
        vi.advanceTimersByTime(500);
      });
      expect(result.current).toBe("initial");

      // New delay triggers
      act(() => {
        vi.advanceTimersByTime(500);
      });
      expect(result.current).toBe("updated");
    });

    it("handles delay decreasing", () => {
      const { result, rerender } = renderHook(
        ({ value, delay }) => useDebounce(value, delay),
        { initialProps: { value: "initial", delay: 1000 } },
      );

      rerender({ value: "updated", delay: 200 });

      act(() => {
        vi.advanceTimersByTime(200);
      });

      expect(result.current).toBe("updated");
    });
  });

  describe("cleanup", () => {
    it("clears timeout on unmount", () => {
      const clearTimeoutSpy = vi.spyOn(global, "clearTimeout");

      const { rerender, unmount } = renderHook(
        ({ value, delay }) => useDebounce(value, delay),
        { initialProps: { value: "initial", delay: 500 } },
      );

      rerender({ value: "updated", delay: 500 });

      // Unmount before delay completes
      unmount();

      // clearTimeout should have been called
      expect(clearTimeoutSpy).toHaveBeenCalled();

      clearTimeoutSpy.mockRestore();
    });

    it("clears previous timeout when value changes", () => {
      const clearTimeoutSpy = vi.spyOn(global, "clearTimeout");

      const { rerender } = renderHook(
        ({ value, delay }) => useDebounce(value, delay),
        { initialProps: { value: "initial", delay: 500 } },
      );

      const initialCallCount = clearTimeoutSpy.mock.calls.length;

      rerender({ value: "first", delay: 500 });
      rerender({ value: "second", delay: 500 });
      rerender({ value: "third", delay: 500 });

      // Should have cleared timeout multiple times (once per value change after initial)
      expect(clearTimeoutSpy.mock.calls.length).toBeGreaterThan(
        initialCallCount,
      );

      clearTimeoutSpy.mockRestore();
    });

    it("does not update state after unmount", () => {
      const consoleErrorSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});

      const { result, rerender, unmount } = renderHook(
        ({ value, delay }) => useDebounce(value, delay),
        { initialProps: { value: "initial", delay: 500 } },
      );

      rerender({ value: "updated", delay: 500 });

      // Unmount before delay
      unmount();

      // Try to advance timers
      act(() => {
        vi.advanceTimersByTime(500);
      });

      // Value should remain initial (no update after unmount)
      expect(result.current).toBe("initial");

      // No React warnings about updating unmounted components
      expect(consoleErrorSpy).not.toHaveBeenCalledWith(
        expect.stringMatching(
          /Can't perform a React state update on an unmounted component/,
        ),
      );

      consoleErrorSpy.mockRestore();
    });
  });

  describe("type safety", () => {
    it("preserves generic type for string", () => {
      const { result } = renderHook(() => useDebounce<string>("test", 500));
      const value: string = result.current;
      expect(typeof value).toBe("string");
    });

    it("preserves generic type for number", () => {
      const { result } = renderHook(() => useDebounce<number>(123, 500));
      const value: number = result.current;
      expect(typeof value).toBe("number");
    });

    it("preserves generic type for complex objects", () => {
      interface TestObject {
        id: number;
        name: string;
        nested: { data: string[] };
      }

      const testObj: TestObject = {
        id: 1,
        name: "test",
        nested: { data: ["a", "b"] },
      };

      const { result } = renderHook(() =>
        useDebounce<TestObject>(testObj, 500),
      );
      const value: TestObject = result.current;
      expect(value.id).toBe(1);
      expect(value.name).toBe("test");
      expect(value.nested.data).toEqual(["a", "b"]);
    });

    it("handles union types", () => {
      const { result, rerender } = renderHook(
        ({ value, delay }) => useDebounce<string | null>(value, delay),
        { initialProps: { value: "initial" as string | null, delay: 500 } },
      );

      expect(result.current).toBe("initial");

      rerender({ value: null, delay: 500 });

      act(() => {
        vi.advanceTimersByTime(500);
      });

      expect(result.current).toBeNull();
    });
  });

  describe("edge cases", () => {
    it("handles same value being set multiple times", () => {
      const { result, rerender } = renderHook(
        ({ value, delay }) => useDebounce(value, delay),
        { initialProps: { value: "same", delay: 500 } },
      );

      rerender({ value: "same", delay: 500 });
      rerender({ value: "same", delay: 500 });
      rerender({ value: "same", delay: 500 });

      act(() => {
        vi.advanceTimersByTime(500);
      });

      expect(result.current).toBe("same");
    });

    it("handles empty string", () => {
      const { result, rerender } = renderHook(
        ({ value, delay }) => useDebounce(value, delay),
        { initialProps: { value: "initial", delay: 500 } },
      );

      rerender({ value: "", delay: 500 });

      act(() => {
        vi.advanceTimersByTime(500);
      });

      expect(result.current).toBe("");
    });

    it("handles negative delay by treating as immediate", () => {
      const { result, rerender } = renderHook(
        ({ value, delay }) => useDebounce(value, delay),
        { initialProps: { value: "initial", delay: -100 } },
      );

      rerender({ value: "updated", delay: -100 });

      // setTimeout with negative value typically fires immediately or at 0
      act(() => {
        vi.advanceTimersByTime(0);
      });

      expect(result.current).toBe("updated");
    });

    it("handles NaN as value", () => {
      const { result, rerender } = renderHook(
        ({ value, delay }) => useDebounce(value, delay),
        { initialProps: { value: 0, delay: 500 } },
      );

      rerender({ value: NaN, delay: 500 });

      act(() => {
        vi.advanceTimersByTime(500);
      });

      expect(result.current).toBeNaN();
    });

    it("handles Infinity as value", () => {
      const { result, rerender } = renderHook(
        ({ value, delay }) => useDebounce(value, delay),
        { initialProps: { value: 0, delay: 500 } },
      );

      rerender({ value: Infinity, delay: 500 });

      act(() => {
        vi.advanceTimersByTime(500);
      });

      expect(result.current).toBe(Infinity);
    });

    it("handles function as value by wrapping in object", () => {
      // Note: React useState invokes functions during initialization (lazy init),
      // so to store a function as a value, wrap it in an object
      const fn1 = { fn: () => "first" };
      const fn2 = { fn: () => "second" };

      const { result, rerender } = renderHook(
        ({ value, delay }) => useDebounce(value, delay),
        { initialProps: { value: fn1, delay: 500 } },
      );

      expect(result.current).toBe(fn1);
      expect(result.current.fn()).toBe("first");

      rerender({ value: fn2, delay: 500 });

      act(() => {
        vi.advanceTimersByTime(500);
      });

      expect(result.current).toBe(fn2);
      expect(result.current.fn()).toBe("second");
    });
  });

  describe("common use cases", () => {
    it("search input debouncing pattern", () => {
      const onSearch = vi.fn();
      const { result, rerender } = renderHook(
        ({ value, delay }) => {
          const debounced = useDebounce(value, delay);
          if (debounced !== "initial") {
            onSearch(debounced);
          }
          return debounced;
        },
        { initialProps: { value: "initial", delay: 300 } },
      );

      // Simulate typing
      rerender({ value: "h", delay: 300 });
      rerender({ value: "he", delay: 300 });
      rerender({ value: "hel", delay: 300 });
      rerender({ value: "hell", delay: 300 });
      rerender({ value: "hello", delay: 300 });

      // No search yet
      expect(onSearch).not.toHaveBeenCalled();

      // Wait for debounce
      act(() => {
        vi.advanceTimersByTime(300);
      });

      // Only one search call with final value
      expect(onSearch).toHaveBeenCalledTimes(1);
      expect(onSearch).toHaveBeenCalledWith("hello");
      expect(result.current).toBe("hello");
    });

    it("form validation debouncing pattern", () => {
      const validateEmail = vi.fn();
      const { result, rerender } = renderHook(
        ({ value, delay }) => {
          const debounced = useDebounce(value, delay);
          validateEmail(debounced);
          return debounced;
        },
        { initialProps: { value: "", delay: 400 } },
      );

      // Initial call
      expect(validateEmail).toHaveBeenCalledTimes(1);
      expect(validateEmail).toHaveBeenLastCalledWith("");

      // Type email
      rerender({ value: "user@", delay: 400 });
      rerender({ value: "user@example", delay: 400 });
      rerender({ value: "user@example.com", delay: 400 });

      act(() => {
        vi.advanceTimersByTime(400);
      });

      // Should validate only the final email
      expect(result.current).toBe("user@example.com");
    });

    it("window resize debouncing pattern", () => {
      interface Size {
        width: number;
        height: number;
      }

      const { result, rerender } = renderHook(
        ({ value, delay }) => useDebounce<Size>(value, delay),
        { initialProps: { value: { width: 1024, height: 768 }, delay: 150 } },
      );

      // Simulate window resizing
      rerender({ value: { width: 1000, height: 750 }, delay: 150 });
      rerender({ value: { width: 900, height: 700 }, delay: 150 });
      rerender({ value: { width: 800, height: 600 }, delay: 150 });

      expect(result.current).toEqual({ width: 1024, height: 768 });

      act(() => {
        vi.advanceTimersByTime(150);
      });

      expect(result.current).toEqual({ width: 800, height: 600 });
    });
  });

  describe("runAllTimers behavior", () => {
    it("handles runAllTimers correctly", () => {
      const { result, rerender } = renderHook(
        ({ value, delay }) => useDebounce(value, delay),
        { initialProps: { value: "initial", delay: 500 } },
      );

      rerender({ value: "updated", delay: 500 });

      act(() => {
        vi.runAllTimers();
      });

      expect(result.current).toBe("updated");
    });

    it("handles runOnlyPendingTimers correctly", () => {
      const { result, rerender } = renderHook(
        ({ value, delay }) => useDebounce(value, delay),
        { initialProps: { value: "initial", delay: 500 } },
      );

      rerender({ value: "first", delay: 500 });

      act(() => {
        vi.runOnlyPendingTimers();
      });

      expect(result.current).toBe("first");
    });
  });
});
