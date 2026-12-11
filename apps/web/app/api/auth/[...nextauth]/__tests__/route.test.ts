// @vitest-environment node
import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { encode, type JWT } from "next-auth/jwt";

type SignInHandler = (request: NextRequest) => Promise<Response>;

const { findUser, handleGet, handlePost } = vi.hoisted(() => ({
  findUser: vi.fn(),
  handleGet: vi.fn<SignInHandler>(),
  handlePost: vi.fn<SignInHandler>(),
}));

vi.mock("@/auth", () => ({
  auth: vi.fn(),
  handlers: { GET: handleGet, POST: handlePost },
}));

vi.mock("@/lib/db/prisma", () => ({
  prisma: { user: { findUnique: findUser, update: vi.fn() } },
}));

vi.mock("@/lib/monitoring/audit-logger", () => ({
  auditLogger: { log: vi.fn() },
}));

import { authConfig } from "@/auth.config";
import {
  tokenVersionCache,
  versionBumpTimestamps,
} from "@/lib/security/session-guard";
import { GET, POST } from "../route";

const secret = randomBytes(32).toString("base64url");
const cookieName =
  authConfig.cookies?.sessionToken?.name ?? "authjs.session-token";

const sessionCookie = async (token: JWT) =>
  `${cookieName}=${await encode({ token, secret, salt: cookieName })}`;

const endedCookie = () =>
  sessionCookie({ sub: "person-1", id: "person-1", tokenVersion: 1 });

const currentCookie = () =>
  sessionCookie({ sub: "person-1", id: "person-1", tokenVersion: 2 });

const cookieSealedWithAnotherSecret = async () =>
  `${cookieName}=${await encode({
    token: { sub: "person-1", id: "person-1", tokenVersion: 2 },
    secret: randomBytes(32).toString("base64url"),
    salt: cookieName,
  })}`;

const expiredCookie = async () =>
  `${cookieName}=${await encode({
    token: { sub: "person-1", id: "person-1", tokenVersion: 2 },
    secret,
    salt: cookieName,
    maxAge: -120,
  })}`;

const undecodableCookies: [string, () => Promise<string>][] = [
  ["a value that is not a token", async () => `${cookieName}=not-a-token`],
  ["a token sealed with another secret", cookieSealedWithAnotherSecret],
  ["an expired token", expiredCookie],
];

function signInRequest(
  method: "GET" | "POST",
  path: string,
  cookie: string,
): NextRequest {
  return new NextRequest(`http://localhost/api/auth/${path}`, {
    method,
    headers: {
      cookie,
      ...(method === "POST" && {
        "content-type": "application/x-www-form-urlencoded",
      }),
    },
    body: method === "POST" ? "csrfToken=example-csrf" : undefined,
  });
}

async function handedOnFor(request: NextRequest): Promise<NextRequest> {
  const handle = request.method === "POST" ? handlePost : handleGet;
  const route = request.method === "POST" ? POST : GET;
  await route(request);
  expect(handle).toHaveBeenCalledTimes(1);
  const [handedOn] = handle.mock.calls[0];
  return handedOn;
}

beforeEach(() => {
  vi.stubEnv("AUTH_SECRET", secret);
  findUser.mockReset();
  findUser.mockResolvedValue({ tokenVersion: 2 });
  handleGet.mockReset();
  handlePost.mockReset();
  handleGet.mockImplementation(async () => new Response(null, { status: 204 }));
  handlePost.mockImplementation(
    async () => new Response(null, { status: 204 }),
  );
  tokenVersionCache.clear();
  versionBumpTimestamps.clear();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("the sign-in route", () => {
  it.each([
    ["GET", "callback/google?code=example-code&state=example-state"],
    ["GET", "callback/discord?code=example-code&state=example-state"],
    ["POST", "callback/google"],
    ["GET", "webauthn-options/passkey"],
  ] as const)(
    "hands %s %s on without a session cookie whose version has moved on",
    async (method, path) => {
      const request = signInRequest(
        method,
        path,
        `first=1; ${await endedCookie()}; second=2`,
      );

      const handedOn = await handedOnFor(request);

      expect(handedOn).not.toBe(request);
      expect(handedOn.url).toBe(request.url);
      expect(handedOn.method).toBe(method);
      expect(handedOn.headers.get("cookie")).toBe("first=1; second=2");
    },
  );

  it("hands a provider callback with a current session on unchanged", async () => {
    const request = signInRequest(
      "GET",
      "callback/google?code=example-code&state=example-state",
      await currentCookie(),
    );

    expect(await handedOnFor(request)).toBe(request);
  });

  it("reads the stored version even when the cache still holds the cookie's version", async () => {
    tokenVersionCache.set("person-1", {
      version: 1,
      expiresAt: Date.now() + 60_000,
    });
    const request = signInRequest(
      "GET",
      "callback/google?code=example-code&state=example-state",
      `first=1; ${await endedCookie()}`,
    );

    const handedOn = await handedOnFor(request);

    expect(findUser).toHaveBeenCalledTimes(1);
    expect(handedOn.headers.get("cookie")).toBe("first=1");
  });

  it.each(undecodableCookies)(
    "hands a provider callback on without a session cookie holding %s",
    async (_kind, undecodableCookie) => {
      const request = signInRequest(
        "GET",
        "callback/google?code=example-code&state=example-state",
        `first=1; ${await undecodableCookie()}; second=2`,
      );

      const handedOn = await handedOnFor(request);

      expect(handedOn.headers.get("cookie")).toBe("first=1; second=2");
      expect(findUser).not.toHaveBeenCalled();
    },
  );

  it("removes a session cookie that does not decode without looking anything up, even with the database down", async () => {
    findUser.mockRejectedValue(new Error("database unavailable"));
    const request = signInRequest(
      "GET",
      "webauthn-options/passkey",
      `${cookieName}=not-a-token`,
    );

    const handedOn = await handedOnFor(request);

    expect(handedOn.headers.get("cookie")).toBeNull();
    expect(findUser).not.toHaveBeenCalled();
  });

  it("hands a provider callback on without a session that names no person", async () => {
    const request = signInRequest(
      "GET",
      "callback/google?code=example-code&state=example-state",
      `first=1; ${await sessionCookie({ name: "Someone" })}`,
    );

    const handedOn = await handedOnFor(request);

    expect(handedOn.headers.get("cookie")).toBe("first=1");
    expect(findUser).not.toHaveBeenCalled();
  });

  it("hands a provider callback with no session cookie on untouched", async () => {
    const request = signInRequest(
      "GET",
      "callback/google?code=example-code&state=example-state",
      "first=1; second=2",
    );

    expect(await handedOnFor(request)).toBe(request);
    expect(findUser).not.toHaveBeenCalled();
  });

  it.each([
    ["GET", "session"],
    ["POST", "session"],
    ["POST", "signout"],
    ["GET", "signout"],
    ["GET", "signin"],
    ["POST", "signin/google"],
    ["GET", "csrf"],
    ["GET", "providers"],
    ["GET", "error"],
    ["POST", "callback/credentials"],
  ] as const)(
    "hands %s %s on unchanged, even with a session whose version has moved on",
    async (method, path) => {
      const request = signInRequest(method, path, await endedCookie());

      expect(await handedOnFor(request)).toBe(request);
      expect(findUser).not.toHaveBeenCalled();
    },
  );

  it("answers with what the sign-in handler answers", async () => {
    handleGet.mockImplementation(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: "http://localhost/auth/signin?error=Example" },
        }),
    );
    const request = signInRequest(
      "GET",
      "callback/google?code=example-code&state=example-state",
      await endedCookie(),
    );

    const response = await GET(request);

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "http://localhost/auth/signin?error=Example",
    );
  });
});

describe("the sign-in route when the stored session version cannot be read", () => {
  beforeEach(() => {
    findUser.mockRejectedValue(new Error("database unavailable"));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it.each([
    ["GET", "callback/google?code=example-code&state=example-state"],
    ["POST", "callback/google"],
  ] as const)(
    "answers %s %s with the sign-in page's general error and hands nothing on",
    async (method, path) => {
      const request = signInRequest(method, path, await currentCookie());

      const response = await (method === "POST" ? POST : GET)(request);

      expect(response.status).toBe(302);
      expect(response.headers.get("location")).toBe(
        "http://localhost/auth/signin?error=Configuration",
      );
      expect(response.headers.get("set-cookie")).toBeNull();
      expect(handleGet).not.toHaveBeenCalled();
      expect(handlePost).not.toHaveBeenCalled();
    },
  );

  it("sends the person to the sign-in page on the configured site address", async () => {
    vi.stubEnv("AUTH_URL", "http://app.example.test:3119");
    const request = signInRequest(
      "GET",
      "callback/google?code=example-code&state=example-state",
      await currentCookie(),
    );

    const response = await GET(request);

    expect(response.headers.get("location")).toBe(
      "http://app.example.test:3119/auth/signin?error=Configuration",
    );
  });

  it("answers passkey options with 503 and hands nothing on", async () => {
    const request = signInRequest(
      "GET",
      "webauthn-options/passkey",
      await currentCookie(),
    );

    const response = await GET(request);

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: expect.any(String) });
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(handleGet).not.toHaveBeenCalled();
  });

  it("still hands on a provider callback with no session cookie", async () => {
    const request = signInRequest(
      "GET",
      "callback/google?code=example-code&state=example-state",
      "first=1",
    );

    expect(await handedOnFor(request)).toBe(request);
  });
});
