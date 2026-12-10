import { describe, it, expect, vi, beforeEach } from "vitest";

const mockAuth = vi.hoisted(() => vi.fn());
const mockUserFindUnique = vi.hoisted(() => vi.fn());

vi.mock("@/auth", () => ({ auth: mockAuth }));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    user: { findUnique: mockUserFindUnique },
  },
}));

import { GET } from "../route";
import { FULL_ACCESS_LIMITS } from "@/lib/billing/plans";

beforeEach(() => {
  vi.clearAllMocks();
  mockAuth.mockResolvedValue({ user: { id: "user-1" } });
  mockUserFindUnique.mockResolvedValue({ planId: "free" });
});

describe("GET /api/billing/subscription", () => {
  it("reports full access for an account stored on the free plan", async () => {
    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      planId: "free",
      plan: {
        id: "free",
        name: "Free",
        description: expect.any(String),
      },
      isPro: true,
      isBusiness: true,
      isEnterprise: true,
      desktop: FULL_ACCESS_LIMITS.desktop,
      discordGuildsAllowed: -1,
    });
  });

  it("still requires a signed-in user", async () => {
    mockAuth.mockResolvedValue(null);

    const response = await GET();

    expect(response.status).toBe(401);
  });
});
