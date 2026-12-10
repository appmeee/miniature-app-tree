import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const mockAuth = vi.hoisted(() => vi.fn());
const mockChannelCount = vi.hoisted(() => vi.fn());
const mockUserFindUnique = vi.hoisted(() => vi.fn());

vi.mock("@/auth", () => ({ auth: mockAuth }));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    channel: { count: mockChannelCount },
    user: { findUnique: mockUserFindUnique },
  },
}));

vi.mock("@/lib/integrations/teams", () => ({
  TeamsClient: class {
    getAuthUrl(state: string) {
      return `https://login.microsoftonline.com/common/oauth2/v2.0/authorize?state=${state}`;
    }
  },
  TeamsSyncService: class {},
}));

import { GET } from "../route";

function countChannels(perIntegration: number, total: number) {
  mockChannelCount.mockImplementation(
    async ({ where }: { where: { type: unknown } }) =>
      typeof where.type === "string" ? perIntegration : total,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mockAuth.mockResolvedValue({ user: { id: "user-1" } });
  mockUserFindUnique.mockResolvedValue({ planId: "free" });
});

describe("GET /api/integrations/teams/auth", () => {
  it("starts OAuth for a first Teams connection", async () => {
    countChannels(0, 4);

    const response = await GET(
      new NextRequest("http://localhost/api/integrations/teams/auth"),
    );

    expect(response.status).toBe(307);
    const location = response.headers.get("location") ?? "";
    expect(location).toContain(
      "https://login.microsoftonline.com/common/oauth2/v2.0/authorize",
    );
    expect(location).not.toContain("limit_reached");
  });
});
