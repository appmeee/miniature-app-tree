import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";
import { NextRequest } from "next/server";

const mockAuth = vi.hoisted(() => vi.fn());
const mockGuildCount = vi.hoisted(() => vi.fn());
const mockGuildFindUnique = vi.hoisted(() => vi.fn());
const mockGuildUpsert = vi.hoisted(() => vi.fn());
const mockChannelFindFirst = vi.hoisted(() => vi.fn());
const mockUserFindUnique = vi.hoisted(() => vi.fn());
const mockGetMatrixToken = vi.hoisted(() => vi.fn());

vi.mock("@/auth", () => ({ auth: mockAuth }));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    discordGuild: {
      count: mockGuildCount,
      findUnique: mockGuildFindUnique,
      upsert: mockGuildUpsert,
    },
    channel: { findFirst: mockChannelFindFirst },
    user: { findUnique: mockUserFindUnique },
  },
}));

vi.mock("@/lib/matrix/client", () => ({
  MATRIX_CONFIG: { homeserverUrl: "https://matrix.test.local" },
  BRIDGE_BOTS: { discord: "@discordbot:appmeee.com" },
  getCfAccessHeaders: () => ({}),
  getMatrixAccessTokenFromCredentials: mockGetMatrixToken,
}));

import { PATCH } from "../route";

const originalFetch = global.fetch;

beforeEach(() => {
  vi.clearAllMocks();
  mockAuth.mockResolvedValue({ user: { id: "user-1" } });
  mockUserFindUnique.mockResolvedValue({ planId: "free" });
  mockChannelFindFirst.mockResolvedValue({
    credentials: "encrypted",
    matrixHomeserver: "https://matrix.test.local",
  });
  mockGetMatrixToken.mockResolvedValue("matrix-token");
  mockGuildFindUnique.mockResolvedValue(null);
  mockGuildUpsert.mockImplementation(async ({ create }) => create);
  global.fetch = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ joined_rooms: ["!bridge:test.local"] })),
    )
    .mockResolvedValueOnce(
      new Response(
        JSON.stringify({ chunk: [{ state_key: "@discordbot:appmeee.com" }] }),
      ),
    )
    .mockResolvedValue(new Response("{}", { status: 502 }));
});

afterAll(() => {
  global.fetch = originalFetch;
});

describe("PATCH /api/integrations/discord/guilds", () => {
  it("turns sync on for a fourth Discord server", async () => {
    mockGuildCount.mockResolvedValue(3);

    const response = await PATCH(
      new NextRequest("http://localhost/api/integrations/discord/guilds", {
        method: "PATCH",
        body: JSON.stringify({
          guildId: "123456789",
          syncEnabled: true,
          name: "Fourth Server",
        }),
      }),
    );

    expect(response.status).toBe(200);
    expect(mockGuildUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({
          guildId: "123456789",
          syncEnabled: true,
        }),
      }),
    );
  });
});
