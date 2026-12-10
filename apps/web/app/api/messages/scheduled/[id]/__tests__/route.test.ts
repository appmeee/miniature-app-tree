import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockAuth = vi.hoisted(() => vi.fn());
const mockUserFindUnique = vi.hoisted(() => vi.fn());
const mockScheduledFindFirst = vi.hoisted(() => vi.fn());
const mockScheduledUpdate = vi.hoisted(() => vi.fn());

vi.mock("@/auth", () => ({ auth: mockAuth }));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    user: { findUnique: mockUserFindUnique },
    scheduledMessage: {
      findFirst: mockScheduledFindFirst,
      update: mockScheduledUpdate,
    },
  },
}));

import { DELETE, GET, PATCH } from "../route";

const params = { params: Promise.resolve({ id: "scheduled-1" }) };
const url = "http://localhost/api/messages/scheduled/scheduled-1";
const pending = { id: "scheduled-1", userId: "user-1", status: "PENDING" };

beforeEach(() => {
  vi.clearAllMocks();
  mockAuth.mockResolvedValue({ user: { id: "user-1" } });
  mockUserFindUnique.mockResolvedValue({ planId: "free" });
  mockScheduledFindFirst.mockResolvedValue(pending);
  mockScheduledUpdate.mockImplementation(async ({ data }) => ({
    ...pending,
    ...data,
  }));
});

describe("/api/messages/scheduled/[id] for an account on the free plan", () => {
  it("returns the scheduled message", async () => {
    const response = await GET(new NextRequest(url), params);

    expect(response.status).toBe(200);
  });

  it("updates the scheduled message", async () => {
    const response = await PATCH(
      new NextRequest(url, {
        method: "PATCH",
        body: JSON.stringify({ body: "Moved to Friday" }),
      }),
      params,
    );

    expect(response.status).toBe(200);
  });

  it("cancels the scheduled message", async () => {
    const response = await DELETE(
      new NextRequest(url, { method: "DELETE" }),
      params,
    );

    expect(response.status).toBe(200);
  });
});
