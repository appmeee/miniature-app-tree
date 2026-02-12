import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    conversation: {
      count: vi.fn(),
      findMany: vi.fn(),
      updateMany: vi.fn(),
    },
  },
}));

import { GET, POST } from "../route";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";

const mockAuth = auth as ReturnType<typeof vi.fn>;
const mockCount = prisma.conversation.count as ReturnType<typeof vi.fn>;
const mockFindMany = prisma.conversation.findMany as ReturnType<typeof vi.fn>;
const mockUpdateMany = prisma.conversation.updateMany as ReturnType<typeof vi.fn>;

describe("GET /api/inbox/stats", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when not authenticated", async () => {
    mockAuth.mockResolvedValue(null);

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body).toEqual({ error: "Unauthorized" });
  });

  it("returns 401 when session has no user id", async () => {
    mockAuth.mockResolvedValue({ user: {} });

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body).toEqual({ error: "Unauthorized" });
  });

  it("returns correct stats with valid session", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    mockCount
      .mockResolvedValueOnce(25) // totalMessages
      .mockResolvedValueOnce(8) // unreadCount
      .mockResolvedValueOnce(3); // archivedToday

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({
      totalMessages: 25,
      unreadCount: 8,
      archivedToday: 3,
    });
  });

  it("returns zeros when no conversations exist", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    mockCount
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(0);

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual({
      totalMessages: 0,
      unreadCount: 0,
      archivedToday: 0,
    });
  });

  it("queries with the correct userId filter", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-42" } });
    mockCount.mockResolvedValue(0);

    await GET();

    expect(mockCount).toHaveBeenCalledTimes(3);

    // totalMessages query
    expect(mockCount).toHaveBeenNthCalledWith(1, {
      where: { userId: "user-42", isArchived: false },
    });

    // unreadCount query
    expect(mockCount).toHaveBeenNthCalledWith(2, {
      where: { userId: "user-42", isArchived: false, isRead: false },
    });

    // archivedToday query
    expect(mockCount).toHaveBeenNthCalledWith(3, {
      where: {
        userId: "user-42",
        isArchived: true,
        updatedAt: { gte: expect.any(Date) },
      },
    });
  });

  it("uses today's midnight as the archivedToday cutoff", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    mockCount.mockResolvedValue(0);

    await GET();

    const archivedCall = mockCount.mock.calls[2][0];
    const cutoffDate = archivedCall.where.updatedAt.gte as Date;

    expect(cutoffDate.getHours()).toBe(0);
    expect(cutoffDate.getMinutes()).toBe(0);
    expect(cutoffDate.getSeconds()).toBe(0);
    expect(cutoffDate.getMilliseconds()).toBe(0);
  });
});

describe("POST /api/inbox/stats (recalculate)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  function makeRequest() {
    return new NextRequest("http://localhost/api/inbox/stats", { method: "POST" });
  }

  it("returns 401 when not authenticated", async () => {
    mockAuth.mockResolvedValue(null);

    const response = await POST(makeRequest());
    expect(response.status).toBe(401);
  });

  it("fixes stale unread conversations with old messages", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });

    const oldDate = new Date(Date.now() - 48 * 60 * 60 * 1000); // 48h ago
    mockFindMany.mockResolvedValue([
      { id: "conv-1", messages: [{ sentAt: oldDate }] },
      { id: "conv-2", messages: [] }, // no unread inbound messages
    ]);
    mockUpdateMany.mockResolvedValue({ count: 2 });

    const response = await POST(makeRequest());
    const body = await response.json();

    expect(body.fixed).toBe(2);
    expect(body.remaining).toBe(0);
    expect(mockUpdateMany).toHaveBeenCalledWith({
      where: { id: { in: ["conv-1", "conv-2"] } },
      data: { isRead: true },
    });
  });

  it("keeps genuinely unread conversations unread", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });

    const recentDate = new Date(); // just now
    mockFindMany.mockResolvedValue([
      { id: "conv-1", messages: [{ sentAt: recentDate }] },
    ]);

    const response = await POST(makeRequest());
    const body = await response.json();

    expect(body.fixed).toBe(0);
    expect(body.remaining).toBe(1);
    expect(mockUpdateMany).not.toHaveBeenCalled();
  });

  it("handles no unread conversations", async () => {
    mockAuth.mockResolvedValue({ user: { id: "user-1" } });
    mockFindMany.mockResolvedValue([]);

    const response = await POST(makeRequest());
    const body = await response.json();

    expect(body.fixed).toBe(0);
    expect(body.remaining).toBe(0);
  });
});
