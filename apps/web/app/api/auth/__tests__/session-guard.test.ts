import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// ── Mocks (must be before imports) ──────────────────────────────────────────

vi.mock("@/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
  },
}));

vi.mock("@/lib/monitoring/audit-logger", () => ({
  auditLogger: {
    log: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock("next/headers", () => ({
  headers: vi.fn().mockResolvedValue({
    get: vi.fn().mockReturnValue("Mozilla/5.0 Test Agent"),
  }),
}));

// ── Imports ─────────────────────────────────────────────────────────────────

import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import {
  validateTokenVersion,
  invalidateUserSessions,
  forgetSessionVersion,
  requireSecureSession,
  tokenVersionCache,
  versionBumpTimestamps,
} from "@/lib/security/session-guard";

// ── Typed mock references ───────────────────────────────────────────────────

const mockAuth = vi.mocked(auth);
const mockPrisma = prisma as unknown as {
  user: {
    findUnique: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
};

// ── Helpers ─────────────────────────────────────────────────────────────────

function makeRequest(ua = "Mozilla/5.0 Test Agent"): Request {
  return new Request("http://localhost:3000/api/test", {
    headers: { "user-agent": ua },
  });
}

// ── Tests ───────────────────────────────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks();
  tokenVersionCache.clear();
  versionBumpTimestamps.clear();
});

describe("validateTokenVersion", () => {
  it("returns true when token version matches DB", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ tokenVersion: 3 });

    const result = await validateTokenVersion("user-1", 3);
    expect(result).toBe(true);
  });

  it("returns false when token version is stale", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ tokenVersion: 4 });

    const result = await validateTokenVersion("user-1", 3);
    expect(result).toBe(false);
  });

  it("returns false when user not found", async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null);

    const result = await validateTokenVersion("nonexistent", 0);
    expect(result).toBe(false);
  });

  it("uses cached version on subsequent calls", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ tokenVersion: 1 });

    await validateTokenVersion("user-1", 1);
    await validateTokenVersion("user-1", 1);

    expect(mockPrisma.user.findUnique).toHaveBeenCalledTimes(1);
  });

  it("cache respects different user IDs", async () => {
    mockPrisma.user.findUnique
      .mockResolvedValueOnce({ tokenVersion: 1 })
      .mockResolvedValueOnce({ tokenVersion: 2 });

    await validateTokenVersion("user-1", 1);
    await validateTokenVersion("user-2", 2);

    expect(mockPrisma.user.findUnique).toHaveBeenCalledTimes(2);
  });

  it("allows previous version during grace period", async () => {
    // Simulate: version was just bumped from 1 to 2
    mockPrisma.user.findUnique.mockResolvedValue({ tokenVersion: 2 });
    versionBumpTimestamps.set("user-1", Date.now());

    // Old token with version 1 should still be accepted during grace period
    const result = await validateTokenVersion("user-1", 1);
    expect(result).toBe(true);
  });

  it("rejects previous version after grace period expires", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ tokenVersion: 2 });
    // Set bump 15 seconds ago (beyond 10-second grace)
    versionBumpTimestamps.set("user-1", Date.now() - 15_000);

    const result = await validateTokenVersion("user-1", 1);
    expect(result).toBe(false);
  });

  it("rejects the previous version just after a bump when asked for a fresh reading", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ tokenVersion: 2 });
    versionBumpTimestamps.set("user-1", Date.now());

    const result = await validateTokenVersion("user-1", 1, { fresh: true });

    expect(result).toBe(false);
  });

  it("reads the stored version instead of the cache when asked for a fresh reading", async () => {
    tokenVersionCache.set("user-1", {
      version: 2,
      expiresAt: Date.now() + 60_000,
    });
    mockPrisma.user.findUnique.mockResolvedValue({ tokenVersion: 2 });
    versionBumpTimestamps.set("user-1", Date.now());

    const result = await validateTokenVersion("user-1", 1, { fresh: true });

    expect(result).toBe(false);
    expect(mockPrisma.user.findUnique).toHaveBeenCalledTimes(1);
  });

  it("ends a token the cache still calls current once the stored version has moved on, when asked for a fresh reading", async () => {
    tokenVersionCache.set("user-1", {
      version: 1,
      expiresAt: Date.now() + 60_000,
    });
    mockPrisma.user.findUnique.mockResolvedValue({ tokenVersion: 2 });

    const result = await validateTokenVersion("user-1", 1, { fresh: true });

    expect(result).toBe(false);
    expect(tokenVersionCache.get("user-1")?.version).toBe(2);
  });

  it("accepts the current version and keeps it in the cache when asked for a fresh reading", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ tokenVersion: 2 });
    versionBumpTimestamps.set("user-1", Date.now());

    const result = await validateTokenVersion("user-1", 2, { fresh: true });

    expect(result).toBe(true);
    expect(tokenVersionCache.get("user-1")?.version).toBe(2);
  });

  it("still answers from the cache when no fresh reading is asked for", async () => {
    tokenVersionCache.set("user-1", {
      version: 1,
      expiresAt: Date.now() + 60_000,
    });
    mockPrisma.user.findUnique.mockResolvedValue({ tokenVersion: 2 });

    const result = await validateTokenVersion("user-1", 1);

    expect(result).toBe(true);
    expect(mockPrisma.user.findUnique).not.toHaveBeenCalled();
  });

  it("looks again when the token is newer than the cached version", async () => {
    tokenVersionCache.set("user-1", {
      version: 1,
      expiresAt: Date.now() + 60_000,
    });
    mockPrisma.user.findUnique.mockResolvedValue({ tokenVersion: 2 });

    const result = await validateTokenVersion("user-1", 2);

    expect(result).toBe(true);
    expect(mockPrisma.user.findUnique).toHaveBeenCalledTimes(1);
    expect(tokenVersionCache.get("user-1")?.version).toBe(2);
  });

  it("still rejects a token newer than the stored version", async () => {
    tokenVersionCache.set("user-1", {
      version: 1,
      expiresAt: Date.now() + 60_000,
    });
    mockPrisma.user.findUnique.mockResolvedValue({ tokenVersion: 1 });

    const result = await validateTokenVersion("user-1", 2);

    expect(result).toBe(false);
  });
});

describe("the cached session version", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("is used for up to 30 seconds", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ tokenVersion: 3 });
    await validateTokenVersion("user-cached", 3);

    vi.advanceTimersByTime(29_000);
    await validateTokenVersion("user-cached", 3);

    expect(mockPrisma.user.findUnique).toHaveBeenCalledTimes(1);
  });

  it("is looked up again after 30 seconds, so a version moved on elsewhere ends the session", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ tokenVersion: 3 });
    await validateTokenVersion("user-cached", 3);
    mockPrisma.user.findUnique.mockResolvedValue({ tokenVersion: 4 });

    vi.advanceTimersByTime(31_000);

    expect(await validateTokenVersion("user-cached", 3)).toBe(false);
    expect(mockPrisma.user.findUnique).toHaveBeenCalledTimes(2);
  });

  function deferredLookup() {
    const lookup: { finish: (row: { tokenVersion: number }) => void } = {
      finish: () => undefined,
    };
    mockPrisma.user.findUnique.mockImplementationOnce(
      () =>
        new Promise<{ tokenVersion: number }>((resolve) => {
          lookup.finish = resolve;
        }),
    );
    return lookup;
  }

  it.each([
    ["an ordinary", false],
    ["a fresh", true],
  ])(
    "is not kept from %s read that began before a bump, so the old version is refused once the grace is over",
    async (_kind, fresh) => {
      const lookup = deferredLookup();

      const straddling = validateTokenVersion("user-cached", 3, { fresh });
      forgetSessionVersion("user-cached");
      lookup.finish({ tokenVersion: 3 });

      expect(await straddling).toBe(true);
      expect(tokenVersionCache.has("user-cached")).toBe(false);

      mockPrisma.user.findUnique.mockResolvedValue({ tokenVersion: 4 });
      vi.advanceTimersByTime(11_000);

      expect(await validateTokenVersion("user-cached", 3)).toBe(false);
      expect(mockPrisma.user.findUnique).toHaveBeenCalledTimes(2);
    },
  );

  it("is not kept from a read when a second bump lands in the same millisecond as the first", async () => {
    forgetSessionVersion("user-cached");
    const lookup = deferredLookup();

    const straddling = validateTokenVersion("user-cached", 4);
    forgetSessionVersion("user-cached");
    lookup.finish({ tokenVersion: 4 });
    await straddling;

    expect(tokenVersionCache.has("user-cached")).toBe(false);
  });

  it("is still kept from a read with no bump in between, so two calls need one lookup", async () => {
    const lookup = deferredLookup();

    const first = validateTokenVersion("user-cached", 3);
    lookup.finish({ tokenVersion: 3 });

    expect(await first).toBe(true);
    expect(await validateTokenVersion("user-cached", 3)).toBe(true);
    expect(mockPrisma.user.findUnique).toHaveBeenCalledTimes(1);
  });
});

describe("invalidateUserSessions", () => {
  it("increments tokenVersion in DB", async () => {
    mockPrisma.user.update.mockResolvedValue({ tokenVersion: 2 });

    await invalidateUserSessions("user-1");

    expect(mockPrisma.user.update).toHaveBeenCalledWith({
      where: { id: "user-1" },
      data: { tokenVersion: { increment: 1 } },
    });
  });

  it("busts the token version cache for that user", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ tokenVersion: 1 });
    await validateTokenVersion("user-1", 1);
    expect(tokenVersionCache.has("user-1")).toBe(true);

    mockPrisma.user.update.mockResolvedValue({ tokenVersion: 2 });
    await invalidateUserSessions("user-1");

    expect(tokenVersionCache.has("user-1")).toBe(false);
  });

  it("records bump timestamp for grace period", async () => {
    mockPrisma.user.update.mockResolvedValue({ tokenVersion: 2 });

    await invalidateUserSessions("user-1");

    expect(versionBumpTimestamps.has("user-1")).toBe(true);
    const bumpTime = versionBumpTimestamps.get("user-1")!;
    expect(Date.now() - bumpTime).toBeLessThan(1000);
  });

  it("does not bust cache for other users", async () => {
    mockPrisma.user.findUnique.mockResolvedValue({ tokenVersion: 1 });
    await validateTokenVersion("user-1", 1);
    await validateTokenVersion("user-2", 1);

    mockPrisma.user.update.mockResolvedValue({ tokenVersion: 2 });
    await invalidateUserSessions("user-1");

    expect(tokenVersionCache.has("user-1")).toBe(false);
    expect(tokenVersionCache.has("user-2")).toBe(true);
  });
});

describe("requireSecureSession", () => {
  it("returns 401 when no session exists", async () => {
    mockAuth.mockResolvedValue(null as never);

    const result = await requireSecureSession(makeRequest());

    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.response.status).toBe(401);
    }
  });

  it("returns valid when session and token version match", async () => {
    mockAuth.mockResolvedValue({
      user: { id: "user-1" },
      tokenVersion: 0,
      expires: new Date(Date.now() + 3600000).toISOString(),
    } as never);
    mockPrisma.user.findUnique.mockResolvedValue({ tokenVersion: 0 });

    const result = await requireSecureSession(makeRequest());

    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.userId).toBe("user-1");
    }
  });

  it("returns 401 when token version is stale", async () => {
    mockAuth.mockResolvedValue({
      user: { id: "user-1" },
      tokenVersion: 0,
      expires: new Date(Date.now() + 3600000).toISOString(),
    } as never);
    mockPrisma.user.findUnique.mockResolvedValue({ tokenVersion: 1 });

    const result = await requireSecureSession(makeRequest());

    expect(result.valid).toBe(false);
    if (!result.valid) {
      expect(result.response.status).toBe(401);
      const body = await result.response.json();
      expect(body.error).toContain("Session expired");
    }
  });

  it("passes when tokenVersion is undefined (legacy sessions)", async () => {
    mockAuth.mockResolvedValue({
      user: { id: "user-1" },
      expires: new Date(Date.now() + 3600000).toISOString(),
    } as never);

    const result = await requireSecureSession(makeRequest());

    expect(result.valid).toBe(true);
  });
});
