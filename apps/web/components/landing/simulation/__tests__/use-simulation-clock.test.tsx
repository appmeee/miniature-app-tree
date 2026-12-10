import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { useSimulationClock } from "../use-simulation-clock";

type ObserverCallback = (entries: { isIntersecting: boolean }[]) => void;

const observers: ObserverCallback[] = [];

class FakeIntersectionObserver {
  constructor(callback: ObserverCallback) {
    observers.push(callback);
  }
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

let visibility: DocumentVisibilityState = "visible";

const setVisibility = (next: DocumentVisibilityState) => {
  visibility = next;
  document.dispatchEvent(new Event("visibilitychange"));
};

const stubReducedMotion = (reduce: boolean) => {
  vi.stubGlobal(
    "matchMedia",
    (query: string) => ({
      matches: reduce && query.includes("prefers-reduced-motion"),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  );
};

const advance = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

describe("useSimulationClock", () => {
  beforeEach(() => {
    observers.length = 0;
    visibility = "visible";
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => visibility,
    });
    vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
    stubReducedMotion(false);
    vi.useFakeTimers({
      toFake: ["requestAnimationFrame", "cancelAnimationFrame", "setTimeout", "clearTimeout", "performance"],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("plays on its own and advances with animation frames", () => {
    const { result } = renderHook(() => useSimulationClock({ durationMs: 10000 }));
    expect(result.current.playing).toBe(true);
    advance(1000);
    expect(result.current.elapsedMs).toBeGreaterThan(900);
    expect(result.current.elapsedMs).toBeLessThanOrEqual(1000);
  });

  it("pauses and plays", () => {
    const { result } = renderHook(() => useSimulationClock({ durationMs: 10000 }));
    advance(500);
    act(() => result.current.pause());
    const paused = result.current.elapsedMs;
    expect(result.current.playing).toBe(false);
    advance(2000);
    expect(result.current.elapsedMs).toBe(paused);
    act(() => result.current.play());
    advance(500);
    expect(result.current.playing).toBe(true);
    expect(result.current.elapsedMs).toBeGreaterThan(paused + 400);
  });

  it("toggles between playing and paused", () => {
    const { result } = renderHook(() => useSimulationClock({ durationMs: 10000 }));
    act(() => result.current.toggle());
    expect(result.current.playing).toBe(false);
    act(() => result.current.toggle());
    expect(result.current.playing).toBe(true);
  });

  it("seeks to a time and carries on from there", () => {
    const { result } = renderHook(() => useSimulationClock({ durationMs: 10000 }));
    act(() => result.current.seek(6000));
    expect(result.current.elapsedMs).toBe(6000);
    advance(500);
    expect(result.current.elapsedMs).toBeGreaterThan(6400);
  });

  it("clamps a seek into the loop", () => {
    const { result } = renderHook(() => useSimulationClock({ durationMs: 10000 }));
    act(() => result.current.pause());
    act(() => result.current.seek(-50));
    expect(result.current.elapsedMs).toBe(0);
    act(() => result.current.seek(25000));
    expect(result.current.elapsedMs).toBeLessThan(10000);
  });

  it("loops back to the start after the last frame", () => {
    const { result } = renderHook(() => useSimulationClock({ durationMs: 1000 }));
    act(() => result.current.seek(900));
    advance(300);
    expect(result.current.elapsedMs).toBeLessThan(400);
  });

  it("stops while the tab is hidden and resumes when it is shown", () => {
    const { result } = renderHook(() => useSimulationClock({ durationMs: 10000 }));
    advance(300);
    act(() => setVisibility("hidden"));
    const hiddenAt = result.current.elapsedMs;
    advance(3000);
    expect(result.current.elapsedMs).toBe(hiddenAt);
    expect(result.current.playing).toBe(true);
    act(() => setVisibility("visible"));
    advance(500);
    expect(result.current.elapsedMs).toBeGreaterThan(hiddenAt + 300);
    expect(result.current.elapsedMs).toBeLessThan(hiddenAt + 600);
  });

  it("stops while its element is scrolled out of view and resumes after", () => {
    const element = document.createElement("div");
    const { result } = renderHook(() =>
      useSimulationClock({ durationMs: 10000, targetRef: { current: element } }),
    );
    expect(observers).toHaveLength(1);
    advance(300);
    act(() => observers[0]([{ isIntersecting: false }]));
    const outAt = result.current.elapsedMs;
    advance(3000);
    expect(result.current.elapsedMs).toBe(outAt);
    act(() => observers[0]([{ isIntersecting: true }]));
    advance(500);
    expect(result.current.elapsedMs).toBeGreaterThan(outAt + 300);
  });

  it("does not advance while inactive", () => {
    const { result, rerender } = renderHook(
      ({ active }) => useSimulationClock({ durationMs: 10000, active }),
      { initialProps: { active: false } },
    );
    advance(2000);
    expect(result.current.elapsedMs).toBe(0);
    rerender({ active: true });
    advance(500);
    expect(result.current.elapsedMs).toBeGreaterThan(400);
  });

  it("does not autoplay under reduced motion", () => {
    stubReducedMotion(true);
    const { result } = renderHook(() => useSimulationClock({ durationMs: 10000 }));
    expect(result.current.reducedMotion).toBe(true);
    expect(result.current.playing).toBe(false);
    advance(2000);
    expect(result.current.elapsedMs).toBe(0);
  });

  it("still steps through time under reduced motion", () => {
    stubReducedMotion(true);
    const { result } = renderHook(() => useSimulationClock({ durationMs: 10000 }));
    act(() => result.current.seek(7000));
    expect(result.current.elapsedMs).toBe(7000);
    expect(result.current.playing).toBe(false);
  });

  it("does not autoplay when autoplay is off", () => {
    const { result } = renderHook(() =>
      useSimulationClock({ durationMs: 10000, autoplay: false }),
    );
    advance(1000);
    expect(result.current.playing).toBe(false);
    expect(result.current.elapsedMs).toBe(0);
  });
});
