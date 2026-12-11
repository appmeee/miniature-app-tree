import { afterEach, describe, expect, it, vi } from "vitest";
import { isDatabaseConfigured } from "../database-configured";

describe("isDatabaseConfigured", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is false when DATABASE_URL is not set", () => {
    vi.stubEnv("DATABASE_URL", undefined);
    expect(isDatabaseConfigured()).toBe(false);
  });

  it("is false when DATABASE_URL is empty", () => {
    vi.stubEnv("DATABASE_URL", "");
    expect(isDatabaseConfigured()).toBe(false);
  });

  it("is true when DATABASE_URL holds an address", () => {
    vi.stubEnv("DATABASE_URL", "postgresql://app@db.example.test:5432/app");
    expect(isDatabaseConfigured()).toBe(true);
  });

  it("reads the variable on every call, not once at import", () => {
    vi.stubEnv("DATABASE_URL", undefined);
    expect(isDatabaseConfigured()).toBe(false);
    vi.stubEnv("DATABASE_URL", "postgresql://app@db.example.test:5432/app");
    expect(isDatabaseConfigured()).toBe(true);
  });
});
