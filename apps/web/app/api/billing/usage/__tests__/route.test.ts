import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockAuth = vi.hoisted(() => vi.fn());
const mockUserFindUnique = vi.hoisted(() => vi.fn());
const mockUsageCount = vi.hoisted(() => vi.fn());
const mockUsageFindMany = vi.hoisted(() => vi.fn());

vi.mock("@/auth", () => ({ auth: mockAuth }));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    user: { findUnique: mockUserFindUnique },
    aiUsageRecord: { count: mockUsageCount, findMany: mockUsageFindMany },
  },
}));

import { GET } from "../route";

beforeEach(() => {
  vi.clearAllMocks();
  mockAuth.mockResolvedValue({ user: { id: "user-1" } });
  mockUserFindUnique.mockResolvedValue({ planId: "free" });
  mockUsageCount.mockResolvedValue(120);
  mockUsageFindMany.mockResolvedValue([
    { category: "messaging", date: new Date("2026-12-09T00:00:00Z") },
  ]);
});

describe("GET /api/billing/usage", () => {
  it("reports usage with summarisation on and no quota", async () => {
    const response = await GET(
      new NextRequest("http://localhost/api/billing/usage?days=7"),
    );

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.today).toEqual({
      email: { used: 120, limit: -1, remaining: -1, hourlyLimit: -1 },
      messaging: { used: 120, limit: -1, remaining: -1, hourlyLimit: -1 },
    });
    expect(data.features).toEqual({
      email: { summarizationEnabled: true },
      messaging: { prioritizationEnabled: true, summarizationEnabled: true },
    });
    expect(data.totals).toEqual({
      email: 0,
      messaging: 1,
      total: 1,
      period: "7 days",
    });
  });
});
