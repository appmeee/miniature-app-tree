import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    conversation: {
      count: vi.fn(),
    },
  },
}));

import { GET } from "../route";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";

const mockAuth = auth as ReturnType<typeof vi.fn>;
const mockCount = prisma.conversation.count as ReturnType<typeof vi.fn>;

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
