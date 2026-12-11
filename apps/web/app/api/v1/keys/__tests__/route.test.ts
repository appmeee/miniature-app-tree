// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { mockAuth, findUser, createKey } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  findUser: vi.fn(),
  createKey: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: mockAuth }));

vi.mock("@/lib/db/prisma", () => ({
  prisma: { user: { findUnique: findUser } },
}));

vi.mock("@/lib/monitoring/audit-logger", () => ({
  auditLogger: { log: vi.fn() },
}));

vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "user-agent": "example-agent" }),
}));

vi.mock("@/lib/api/api-keys", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api/api-keys")>()),
  createApiKey: createKey,
}));

import {
  tokenVersionCache,
  versionBumpTimestamps,
} from "@/lib/security/session-guard";
import { POST } from "../route";

function signedInAt(tokenVersion: number | undefined) {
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

function newKeyRequest(): NextRequest {
  return new NextRequest("http://localhost/api/v1/keys", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "user-agent": "example-agent",
    },
    body: JSON.stringify({ name: "Example", scopes: ["messages:read"] }),
  });
}

beforeEach(() => {
  mockAuth.mockReset();
  findUser.mockReset();
  findUser.mockResolvedValue({ tokenVersion: 2 });
  createKey.mockReset();
  createKey.mockResolvedValue({
    id: "key-1",
    rawKey: "example-raw-key",
    keyPrefix: "example",
    name: "Example",
    scopes: ["messages:read"],
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
    expiresAt: null,
  });
  tokenVersionCache.clear();
  versionBumpTimestamps.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("POST /api/v1/keys", () => {
  it("still creates a key for a current session", async () => {
    signedInAt(2);
    cacheSaysCurrent(2);

    const response = await POST(newKeyRequest());

    expect(response.status).toBe(201);
    expect(createKey).toHaveBeenCalledWith(
      "person-1",
      "Example",
      ["messages:read"],
      undefined,
    );
  });

  it("refuses a session one version behind even when the cache calls it current just after a bump", async () => {
    signedInAt(1);
    cacheSaysCurrent(1);

    const response = await POST(newKeyRequest());

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized" });
    expect(createKey).not.toHaveBeenCalled();
  });

  it("answers its own error when the stored version cannot be read, and creates no key", async () => {
    signedInAt(2);
    cacheSaysCurrent(2);
    findUser.mockRejectedValue(new Error("database unavailable"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const response = await POST(newKeyRequest());

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Failed to create API key",
    });
    expect(createKey).not.toHaveBeenCalled();
  });

  it("refuses a session with no version once the stored version is above 0", async () => {
    signedInAt(undefined);

    const response = await POST(newKeyRequest());

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized" });
    expect(createKey).not.toHaveBeenCalled();
  });

  it("still creates a key for a session with no version while the stored version is 0", async () => {
    signedInAt(undefined);
    findUser.mockResolvedValue({ tokenVersion: 0 });

    const response = await POST(newKeyRequest());

    expect(response.status).toBe(201);
    expect(createKey).toHaveBeenCalledTimes(1);
  });
});
