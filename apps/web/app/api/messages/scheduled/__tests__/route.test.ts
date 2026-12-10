import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockAuth = vi.hoisted(() => vi.fn());
const mockUserFindUnique = vi.hoisted(() => vi.fn());
const mockChannelFindFirst = vi.hoisted(() => vi.fn());
const mockScheduledCreate = vi.hoisted(() => vi.fn());
const mockScheduledFindMany = vi.hoisted(() => vi.fn());
const mockRateLimitCheck = vi.hoisted(() => vi.fn());

vi.mock("@/auth", () => ({ auth: mockAuth }));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    user: { findUnique: mockUserFindUnique },
    channel: { findFirst: mockChannelFindFirst },
    scheduledMessage: {
      create: mockScheduledCreate,
      findMany: mockScheduledFindMany,
    },
  },
}));

vi.mock("@/lib/security/rate-limit", () => ({
  rateLimiters: { apiWrite: { check: mockRateLimitCheck } },
  rateLimitResponse: () => new Response(null, { status: 429 }),
}));

import { GET, POST } from "../route";

beforeEach(() => {
  vi.clearAllMocks();
  mockAuth.mockResolvedValue({ user: { id: "user-1" } });
  mockUserFindUnique.mockResolvedValue({ planId: "free" });
  mockRateLimitCheck.mockResolvedValue({ allowed: true, resetAt: 0 });
});

describe("/api/messages/scheduled", () => {
  it("schedules a message for an account on the free plan", async () => {
    const scheduledAt = new Date(Date.now() + 2 * 60 * 60 * 1000);
    mockChannelFindFirst.mockResolvedValue({ id: "channel-1", type: "GMAIL" });
    mockScheduledCreate.mockImplementation(async ({ data }) => ({
      id: "scheduled-1",
      ...data,
    }));

    const response = await POST(
      new NextRequest("http://localhost/api/messages/scheduled", {
        method: "POST",
        body: JSON.stringify({
          channelId: "channel-1",
          to: ["someone@example.com"],
          body: "See you tomorrow",
          scheduledAt: scheduledAt.toISOString(),
        }),
      }),
    );

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.scheduledMessage.id).toBe("scheduled-1");
  });

  it("lists scheduled messages for an account on the free plan", async () => {
    mockScheduledFindMany.mockResolvedValue([]);

    const response = await GET(
      new NextRequest("http://localhost/api/messages/scheduled"),
    );

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.total).toBe(0);
  });
});
