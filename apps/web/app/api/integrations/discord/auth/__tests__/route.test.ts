import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";
import { NextRequest } from "next/server";

// ── Mocks (must be before imports) ──────────────────────────────────────────

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    channel: {
      count: vi.fn(),
      findFirst: vi.fn(),
    },
  },
}));

vi.mock("@/lib/billing/subscription", () => ({
  canAddIntegrationAccount: vi.fn(),
  canAddAnyIntegration: vi.fn(),
}));

vi.mock("@/lib/matrix/client", () => ({
  getMatrixAccessTokenFromCredentials: vi.fn(),
}));

vi.mock("@/lib/integrations/discord/client", () => ({
  DiscordClient: vi.fn().mockImplementation(function (this: Record<string, unknown>) {
    this.getAuthUrl = vi.fn().mockReturnValue("https://discord.com/oauth2/authorize");
    this.handleCallback = vi.fn().mockResolvedValue({
      accessToken: "discord-access-token",
      guildName: "Test Guild",
      username: "testuser",
    });
  }),
}));

// ── Imports ─────────────────────────────────────────────────────────────────

import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import {
  canAddIntegrationAccount,
  canAddAnyIntegration,
} from "@/lib/billing/subscription";
import { getMatrixAccessTokenFromCredentials } from "@/lib/matrix/client";
import { GET } from "../route";

// ── Typed mock references ───────────────────────────────────────────────────

const mockAuth = vi.mocked(auth);
const mockPrisma = prisma as unknown as {
  channel: {
    count: ReturnType<typeof vi.fn>;
    findFirst: ReturnType<typeof vi.fn>;
  };
};
const mockCanAddIntegration = vi.mocked(canAddIntegrationAccount);
const mockCanAddAny = vi.mocked(canAddAnyIntegration);
const mockGetMatrixToken = vi.mocked(getMatrixAccessTokenFromCredentials);

// ── Helpers ─────────────────────────────────────────────────────────────────

const originalFetch = global.fetch;

function makeRequest(params: Record<string, string> = {}): NextRequest {
  const url = new URL("http://localhost:3000/api/integrations/discord/auth");
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  return new NextRequest(url.toString(), { method: "GET" });
}

function getFetchBody(callIndex: number): Record<string, unknown> {
  const calls = vi.mocked(global.fetch).mock.calls;
  if (callIndex >= calls.length) {
    throw new Error(
      `Expected fetch call at index ${callIndex}, only ${calls.length} calls made`,
    );
  }
  const body = calls[callIndex][1]?.body;
  return JSON.parse(body as string);
}

function getFetchUrl(callIndex: number): string {
  const calls = vi.mocked(global.fetch).mock.calls;
  return calls[callIndex][0] as string;
}

function stubSession(userId = "test-user-123") {
  mockAuth.mockResolvedValue({
    user: { id: userId },
    expires: new Date(Date.now() + 86400000).toISOString(),
  } as never);
}

function stubBillingAllowed() {
  mockCanAddIntegration.mockResolvedValue({
    allowed: true,
    currentCount: 0,
    limit: 3,
  } as never);
  mockCanAddAny.mockResolvedValue({
    allowed: true,
    currentCount: 0,
    limit: 10,
  } as never);
}

function stubMatrixChannel(
  accessToken: string | null = "matrix-access-token",
) {
  mockPrisma.channel.findFirst.mockResolvedValue({
    matrixUserId: "@appmeee_abc123:appmeee.local",
    matrixHomeserver: "https://matrix.test.local",
    credentials: "encrypted-blob",
  });
  mockGetMatrixToken.mockResolvedValue(accessToken);
}

function makeOAuthState(userId = "test-user-123", returnUrl = "/app") {
  return Buffer.from(JSON.stringify({ userId, returnUrl })).toString("base64");
}

// ── Setup / teardown ────────────────────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks();
  global.fetch = vi.fn();
  mockPrisma.channel.count.mockResolvedValue(0);
});

afterAll(() => {
  global.fetch = originalFetch;
});

// ── Tests ───────────────────────────────────────────────────────────────────

describe("GET /api/integrations/discord/auth", () => {
  describe("authentication", () => {
    it("returns 401 when no session", async () => {
      mockAuth.mockResolvedValue(null as never);

      const response = await GET(makeRequest());

      expect(response.status).toBe(401);
    });
  });

  describe("OAuth error handling", () => {
    it("redirects on OAuth error", async () => {
      stubSession();

      const response = await GET(makeRequest({ error: "access_denied" }));

      expect(response.status).toBe(307);
      const location = response.headers.get("location");
      expect(location).toContain("error=discord_access_denied");
    });
  });

  describe("sendTokenToMatrixBridge - room creation payload", () => {
    it("creates DM room with is_direct, invite, and preset fields", async () => {
      stubSession();
      stubBillingAllowed();
      stubMatrixChannel();

      vi.mocked(global.fetch)
        // joined_rooms — empty, so we create a room
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ joined_rooms: [] }),
        } as Response)
        // createRoom
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ room_id: "!new-room:test.local" }),
        } as Response)
        // send message
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ event_id: "$evt1" }),
        } as Response);

      await GET(
        makeRequest({
          code: "discord-code-123",
          state: makeOAuthState(),
        }),
      );

      // Second fetch is createRoom
      const createRoomUrl = getFetchUrl(1);
      expect(createRoomUrl).toBe(
        "https://matrix.test.local/_matrix/client/v3/createRoom",
      );

      const createRoomBody = getFetchBody(1);
      expect(createRoomBody).toEqual({
        is_direct: true,
        invite: [expect.stringContaining("discordbot")],
        preset: "trusted_private_chat",
      });
    });

    it("invites the correct bridge bot ID", async () => {
      stubSession();
      stubBillingAllowed();
      stubMatrixChannel();

      vi.mocked(global.fetch)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ joined_rooms: [] }),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ room_id: "!r:test.local" }),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ event_id: "$e" }),
        } as Response);

      await GET(
        makeRequest({
          code: "code",
          state: makeOAuthState(),
        }),
      );

      const roomBody = getFetchBody(1);
      expect(roomBody.invite).toEqual(
        expect.arrayContaining([expect.stringMatching(/@discordbot:.+/)]),
      );
    });
  });

  describe("sendTokenToMatrixBridge - bridge message payload", () => {
    it("sends m.text message with login-token user {token} format", async () => {
      stubSession();
      stubBillingAllowed();
      stubMatrixChannel();

      vi.mocked(global.fetch)
        // joined_rooms with existing room
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ joined_rooms: ["!existing-room:test.local"] }),
        } as Response)
        // members — includes discord bot
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            chunk: [
              { state_key: "@appmeee_abc123:appmeee.local" },
              { state_key: "@discordbot:appmeee.local" },
            ],
          }),
        } as Response)
        // send message
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ event_id: "$evt" }),
        } as Response);

      await GET(
        makeRequest({
          code: "discord-code-456",
          state: makeOAuthState(),
        }),
      );

      // Third fetch is the send message call
      const sendUrl = getFetchUrl(2);
      expect(sendUrl).toContain("/send/m.room.message/");

      const sendBody = getFetchBody(2);
      expect(sendBody).toEqual({
        msgtype: "m.text",
        body: expect.stringMatching(/^login-token user .+/),
      });

      expect(sendBody.body).toBe("login-token user discord-access-token");
    });

    it("sends message via PUT to the correct room endpoint", async () => {
      stubSession();
      stubBillingAllowed();
      stubMatrixChannel();

      vi.mocked(global.fetch)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ joined_rooms: [] }),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ room_id: "!dm:test.local" }),
        } as Response)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ event_id: "$e" }),
        } as Response);

      await GET(
        makeRequest({
          code: "code",
          state: makeOAuthState(),
        }),
      );

      const sendCall = vi.mocked(global.fetch).mock.calls[2];
      expect(sendCall[1]?.method).toBe("PUT");

      const sendUrl = getFetchUrl(2);
      expect(sendUrl).toContain(encodeURIComponent("!dm:test.local"));
    });
  });

  describe("bridge token skipped when Matrix not provisioned", () => {
    it("still redirects successfully when Matrix is not set up", async () => {
      stubSession();
      stubBillingAllowed();
      mockPrisma.channel.findFirst.mockResolvedValue(null);
      mockGetMatrixToken.mockResolvedValue(null);

      const response = await GET(
        makeRequest({
          code: "code",
          state: makeOAuthState(),
        }),
      );

      expect(response.status).toBe(307);
      const location = response.headers.get("location");
      expect(location).toContain("success=discord");

      // No fetch calls to Matrix server
      expect(global.fetch).not.toHaveBeenCalled();
    });
  });
});
