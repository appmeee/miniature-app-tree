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

vi.mock("@/lib/integrations/gmail/client", () => ({
  GmailClient: class {
    async getAuthUrl(state: string) {
      return `https://accounts.google.com/o/oauth2/v2/auth?state=${state}`;
    }
  },
}));

vi.mock("@/lib/integrations/gmail/sync", () => ({
  GmailSyncService: class {},
}));

vi.mock("googleapis", () => ({ google: {} }));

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

describe("GET /api/integrations/gmail/auth", () => {
  it("starts OAuth for a second Gmail account", async () => {
    countChannels(1, 4);

    const response = await GET(
      new NextRequest("http://localhost/api/integrations/gmail/auth"),
    );

    expect(response.status).toBe(307);
    const location = response.headers.get("location") ?? "";
    expect(location).toContain("https://accounts.google.com/o/oauth2/v2/auth");
    expect(location).not.toContain("limit_reached");
  });
});
