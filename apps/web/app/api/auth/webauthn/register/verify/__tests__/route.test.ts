// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const {
  mockAuth,
  findUser,
  createAuthenticator,
  cookieJar,
  verifyRegistration,
} = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  findUser: vi.fn(),
  createAuthenticator: vi.fn(),
  cookieJar: new Map<string, string>(),
  verifyRegistration: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: mockAuth }));

vi.mock("@/lib/db/prisma", () => ({
  prisma: {
    user: { findUnique: findUser },
    authenticator: { create: createAuthenticator },
  },
}));

vi.mock("@/lib/monitoring/audit-logger", () => ({
  auditLogger: { log: vi.fn() },
}));

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = cookieJar.get(name);
      return value === undefined ? undefined : { name, value };
    },
    delete: (name: string) => {
      cookieJar.delete(name);
    },
  }),
  headers: async () => new Headers(),
}));

vi.mock("@/lib/auth/webauthn", () => ({
  verifyPasskeyRegistration: verifyRegistration,
  serializeTransports: () => "internal",
  getDeviceTypeLabel: () => "Passkey",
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

function registrationRequest(): NextRequest {
  return new NextRequest("http://localhost/api/auth/webauthn/register/verify", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: "Laptop",
      response: {
        id: "example-credential",
        rawId: "example-credential",
        type: "public-key",
        response: { transports: ["internal"] },
      },
    }),
  });
}

beforeEach(() => {
  mockAuth.mockReset();
  findUser.mockReset();
  findUser.mockResolvedValue({ tokenVersion: 2 });
  createAuthenticator.mockReset();
  createAuthenticator.mockResolvedValue({
    id: "authenticator-1",
    name: "Laptop",
    credentialDeviceType: "singleDevice",
    credentialBackedUp: false,
    createdAt: new Date("2026-01-01T00:00:00.000Z"),
  });
  verifyRegistration.mockReset();
  verifyRegistration.mockResolvedValue({
    verified: true,
    registrationInfo: {
      credential: {
        id: "ZXhhbXBsZQ",
        publicKey: new Uint8Array([1, 2, 3]),
        counter: 0,
      },
      credentialDeviceType: "singleDevice",
      credentialBackedUp: false,
    },
  });
  cookieJar.clear();
  cookieJar.set("webauthn-challenge", "example-challenge");
  tokenVersionCache.clear();
  versionBumpTimestamps.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("POST /api/auth/webauthn/register/verify", () => {
  it("still stores a passkey for a current session", async () => {
    signedInAt(2);
    cacheSaysCurrent(2);

    const response = await POST(registrationRequest());

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      success: true,
      authenticator: { id: "authenticator-1", name: "Laptop" },
    });
    expect(createAuthenticator).toHaveBeenCalledTimes(1);
  });

  it("refuses a session one version behind even when the cache calls it current just after a bump", async () => {
    signedInAt(1);
    cacheSaysCurrent(1);

    const response = await POST(registrationRequest());

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized" });
    expect(verifyRegistration).not.toHaveBeenCalled();
    expect(createAuthenticator).not.toHaveBeenCalled();
  });
});
