// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

interface UserQuery {
  where: { id: string };
  select: { tokenVersion?: boolean };
}

const { mockAuth, storedVersion, findUser, cookieJar, generateOptions } =
  vi.hoisted(() => {
    const stored = { version: 2 };
    return {
      mockAuth: vi.fn(),
      storedVersion: stored,
      findUser: vi.fn(async (query: UserQuery) =>
        query.select.tokenVersion
          ? { tokenVersion: stored.version }
          : {
              id: query.where.id,
              email: "person@example.test",
              name: "Person",
            },
      ),
      cookieJar: new Map<string, string>(),
      generateOptions: vi.fn(async () => ({ challenge: "example-challenge" })),
    };
  });

vi.mock("@/auth", () => ({ auth: mockAuth }));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    user: { findUnique: findUser },
    authenticator: { findMany: async () => [] },
  },
}));

vi.mock("@/lib/monitoring/audit-logger", () => ({
  auditLogger: { log: vi.fn() },
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    set: (name: string, value: string) => {
      cookieJar.set(name, value);
    },
  }),
  headers: async () => new Headers(),
}));

vi.mock("@/lib/auth/webauthn", () => ({
  generatePasskeyRegistrationOptions: generateOptions,
  parseTransports: () => [],
}));

import {
  tokenVersionCache,
  versionBumpTimestamps,
} from "@/lib/security/session-guard";
import { POST } from "../route";

function signedInAt(tokenVersion: number) {
  mockAuth.mockResolvedValue({
    user: { id: "person-1" },
    tokenVersion,
    expires: new Date(Date.now() + 3_600_000).toISOString(),
  });
}

function cacheSaysCurrent(version: number) {
  tokenVersionCache.set("person-1", {
    version,
    expiresAt: Date.now() + 60_000,
  });
  versionBumpTimestamps.set("person-1", Date.now());
}

beforeEach(() => {
  mockAuth.mockReset();
  findUser.mockClear();
  generateOptions.mockClear();
  cookieJar.clear();
  storedVersion.version = 2;
  tokenVersionCache.clear();
  versionBumpTimestamps.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("POST /api/auth/webauthn/register/options", () => {
  it("still gives a current session its registration options", async () => {
    signedInAt(2);
    cacheSaysCurrent(2);

    const response = await POST();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ challenge: "example-challenge" });
    expect(cookieJar.get("webauthn-challenge")).toBe("example-challenge");
  });

  it("refuses a session one version behind even when the cache calls it current just after a bump", async () => {
    signedInAt(1);
    cacheSaysCurrent(1);

    const response = await POST();

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized" });
    expect(generateOptions).not.toHaveBeenCalled();
    expect(cookieJar.has("webauthn-challenge")).toBe(false);
  });
});
