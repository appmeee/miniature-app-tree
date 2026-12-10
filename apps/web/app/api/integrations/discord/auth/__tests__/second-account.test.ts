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

vi.mock("@/lib/integrations/discord/client", () => ({
  DiscordClient: class {
    getAuthUrl(state: string) {
      return `https://discord.com/oauth2/authorize?state=${state}`;
    }
  },
}));

vi.mock("@/lib/matrix/client", () => ({
  getMatrixAccessTokenFromCredentials: vi.fn(),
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

describe("GET /api/integrations/discord/auth", () => {
  it("starts OAuth for a second Discord account", async () => {
    countChannels(1, 4);

    const response = await GET(
      new NextRequest("http://localhost/api/integrations/discord/auth"),
    );

    expect(response.status).toBe(307);
    const location = response.headers.get("location") ?? "";
    expect(location).toContain("https://discord.com/oauth2/authorize");
    expect(location).not.toContain("limit_reached");
  });
});
