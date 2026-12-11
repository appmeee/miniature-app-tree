import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import type { JWT } from "next-auth/jwt";

type SessionTokenCallback = (params: { token: JWT }) => Promise<JWT | null>;

const { captured, encodedTokens, cookieJar, prismaMock, logAudit } = vi.hoisted(() => {
  const callbacks: { jwt?: SessionTokenCallback } = {};
  const tokens: JWT[] = [];
  const jar = new Map<string, string>();
  return {
    captured: callbacks,
    encodedTokens: tokens,
    cookieJar: jar,
    prismaMock: {
      authenticator: { findFirst: vi.fn(), update: vi.fn() },
      user: { findUnique: vi.fn() },
    },
    logAudit: vi.fn(),
  };
});

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = cookieJar.get(name);
      return value === undefined ? undefined : { name, value };
    },
    set: (name: string, value: string) => {
      cookieJar.set(name, value);
    },
    delete: (name: string) => {
      cookieJar.delete(name);
    },
  }),
  headers: async () => new Headers(),
}));

vi.mock("@/lib/db/prisma", () => ({ prisma: prismaMock }));

vi.mock("next-auth/jwt", () => ({
  encode: async (params: { token?: JWT }) => {
    if (params.token) {
      encodedTokens.push(params.token);
    }
    return "encoded-session-token";
  },
}));

vi.mock("@/lib/auth/webauthn", () => ({
  base64urlToBuffer: () => new ArrayBuffer(4),
  verifyPasskeyAuthentication: async () => ({
    verified: true,
    authenticationInfo: { newCounter: 2 },
  }),
}));

vi.mock("next-auth", () => ({
  CredentialsSignin: class CredentialsSignin extends Error {
    code = "credentials";
  },
  default: (config: { callbacks: { jwt: SessionTokenCallback } }) => {
    captured.jwt = config.callbacks.jwt;
    return { handlers: {}, auth: vi.fn(), signIn: vi.fn(), signOut: vi.fn() };
  },
}));

vi.mock("@auth/prisma-adapter", () => ({ PrismaAdapter: () => ({}) }));

vi.mock("@/lib/monitoring/audit-logger", () => ({
  auditLogger: { log: logAudit },
}));

const sessionCookieName = "authjs.session-token";

const passkeySignIn = async () => {
  const { POST } = await import("../route");
  return POST(
    new NextRequest("http://localhost/api/auth/webauthn/authenticate/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        response: {
          id: "credential-1",
          rawId: "credential-1",
          response: { clientDataJSON: "e30", authenticatorData: "AA" },
          type: "public-key",
        },
      }),
    }),
  );
};

const passkeySessionToken = () => {
  const token = encodedTokens.at(-1);
  if (!token || cookieJar.get(sessionCookieName) !== "encoded-session-token") {
    throw new Error("the passkey sign-in set no session cookie");
  }
  return token;
};

const refreshToken = async (token: JWT) => {
  await import("@/auth");
  if (!captured.jwt) {
    throw new Error("auth.ts set up no jwt callback");
  }
  return captured.jwt({ token });
};

describe("POST /api/auth/webauthn/authenticate/verify", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    cookieJar.clear();
    encodedTokens.length = 0;
    cookieJar.set("webauthn-challenge", "challenge-1");
    captured.jwt = undefined;
    vi.stubEnv("NEXTAUTH_SECRET", "test-secret-for-passkey-sessions");
    vi.stubEnv("NEXTAUTH_URL", undefined);
    vi.stubEnv("DATABASE_URL", "postgresql://app@db.example.test:5432/app");
    prismaMock.authenticator.findFirst.mockResolvedValue({
      id: "authenticator-1",
      userId: "user-1",
      credentialID: new Uint8Array([1, 2, 3, 4]),
      credentialPublicKey: new Uint8Array([5, 6, 7, 8]),
      counter: BigInt(1),
    });
    prismaMock.authenticator.update.mockResolvedValue({});
    prismaMock.user.findUnique.mockResolvedValue({
      id: "user-1",
      email: "person@example.test",
      name: "Person",
      tokenVersion: 3,
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("writes the person's session version into the passkey session", async () => {
    const response = await passkeySignIn();

    expect(response.status).toBe(200);
    expect(passkeySessionToken()).toMatchObject({
      id: "user-1",
      tokenVersion: 3,
    });
  });

  it("ends the passkey session once the stored version moves on", async () => {
    await passkeySignIn();
    const token = passkeySessionToken();
    prismaMock.user.findUnique.mockResolvedValue({ tokenVersion: 4 });

    expect(await refreshToken(token)).toBeNull();
  });
});
