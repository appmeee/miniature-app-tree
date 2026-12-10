import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { startBridgeManager, getBridgeManager } = vi.hoisted(() => {
  const start = vi.fn().mockResolvedValue(undefined);
  return {
    startBridgeManager: start,
    getBridgeManager: vi.fn(() => ({ start })),
  };
});

vi.mock("@/lib/matrix/bridge-manager", () => ({
  BridgeManager: { getInstance: getBridgeManager },
}));

import { register } from "../instrumentation";

describe("instrumentation register", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "log").mockImplementation(() => undefined);
    getBridgeManager.mockClear();
    startBridgeManager.mockClear();
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("does not start the background sync without a database", async () => {
    vi.stubEnv("DATABASE_URL", undefined);
    await register();
    await vi.advanceTimersByTimeAsync(10000);
    expect(getBridgeManager).not.toHaveBeenCalled();
    expect(startBridgeManager).not.toHaveBeenCalled();
  });

  it("starts the background sync when a database is configured", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://app@db.example.test:5432/app");
    await register();
    await vi.advanceTimersByTimeAsync(10000);
    expect(startBridgeManager).toHaveBeenCalledTimes(1);
  });

  it("still skips the background sync on a serverless host", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://app@db.example.test:5432/app");
    vi.stubEnv("VERCEL", "1");
    await register();
    await vi.advanceTimersByTimeAsync(10000);
    expect(getBridgeManager).not.toHaveBeenCalled();
  });
});
