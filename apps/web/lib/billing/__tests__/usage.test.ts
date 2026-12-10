import { describe, it, expect, vi, beforeEach } from "vitest";

const mockUsageCount = vi.hoisted(() => vi.fn());
const mockUsageCreate = vi.hoisted(() => vi.fn());
const mockUsageFindMany = vi.hoisted(() => vi.fn());
const mockUserFindUnique = vi.hoisted(() => vi.fn());

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    aiUsageRecord: {
      count: mockUsageCount,
      create: mockUsageCreate,
      findMany: mockUsageFindMany,
    },
    user: { findUnique: mockUserFindUnique },
  },
}));

import {
  checkQuota,
  checkQuotaByChannel,
  getTodayUsageSummary,
  getUsageStats,
  recordAiUsageByChannel,
} from "../usage";

beforeEach(() => {
  vi.clearAllMocks();
  mockUserFindUnique.mockResolvedValue({ planId: "free" });
});

describe("checkQuota", () => {
  it("allows a messaging analysis past the old daily cap of 100", async () => {
    mockUsageCount.mockResolvedValue(250);

    const result = await checkQuota("user-1", "messaging");

    expect(result).toEqual({
      allowed: true,
      used: 250,
      limit: -1,
      remaining: -1,
      category: "messaging",
    });
  });

  it("allows an email analysis past the old hourly cap of 5", async () => {
    mockUsageCount.mockResolvedValue(40);

    const result = await checkQuotaByChannel("user-1", "GMAIL");

    expect(result.allowed).toBe(true);
    expect(result.category).toBe("email");
  });
});

describe("usage reporting", () => {
  it("still records each analysis", async () => {
    mockUsageCreate.mockResolvedValue({});

    await recordAiUsageByChannel("user-1", "SLACK", "summarize", 120);

    expect(mockUsageCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: "user-1",
        category: "messaging",
        operation: "summarize",
        tokensUsed: 120,
      }),
    });
  });

  it("reports today's use with no limit", async () => {
    mockUsageCount.mockResolvedValue(7);

    const summary = await getTodayUsageSummary("user-1");

    expect(summary).toEqual({
      email: { used: 7, limit: -1, remaining: -1 },
      messaging: { used: 7, limit: -1, remaining: -1 },
    });
  });

  it("still totals usage by category and day", async () => {
    mockUsageFindMany.mockResolvedValue([
      { category: "email", date: new Date("2026-12-01T00:00:00Z") },
      { category: "messaging", date: new Date("2026-12-01T00:00:00Z") },
      { category: "messaging", date: new Date("2026-12-02T00:00:00Z") },
    ]);

    const stats = await getUsageStats("user-1", 30);

    expect(stats).toEqual({
      email: 1,
      messaging: 2,
      totalOperations: 3,
      byDay: {
        "2026-12-01": { email: 1, messaging: 1 },
        "2026-12-02": { email: 0, messaging: 1 },
      },
    });
  });
});
