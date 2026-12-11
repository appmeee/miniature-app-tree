// @vitest-environment node
import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { encode, getToken, type JWT } from "next-auth/jwt";

const { findUser } = vi.hoisted(() => ({ findUser: vi.fn() }));

vi.mock("@/auth", () => ({ auth: vi.fn() }));

vi.mock("@/lib/db/prisma", () => ({
  prisma: { user: { findUnique: findUser, update: vi.fn() } },
}));

vi.mock("@/lib/monitoring/audit-logger", () => ({
  auditLogger: { log: vi.fn() },
}));

import { authConfig } from "@/auth.config";
import {
  answerWithCurrentSessionOnly,
  checkSessionCookie,
  sessionCookieReading,
  type SessionCookieReading,
} from "@/lib/auth/current-session-cookie";
import {
  tokenVersionCache,
  versionBumpTimestamps,
} from "@/lib/security/session-guard";

const cookieName = "authjs.session-token";
const prefixedCookieName = "__Secure-authjs.session-token";
const secret = randomBytes(32).toString("base64url");
const otherSecret = randomBytes(32).toString("base64url");
const reading: SessionCookieReading = { name: cookieName, secret };
const callbackUrl =
  "http://localhost/api/auth/callback/google?code=example-code&state=example-state";

interface SealOptions {
  name?: string;
  sealedWith?: string;
  maxAge?: number;
}

const sessionValue = (token: JWT, options: SealOptions = {}) =>
  encode({
    token,
    secret: options.sealedWith ?? secret,
    salt: options.name ?? cookieName,
    maxAge: options.maxAge,
  });

const endedToken: JWT = { sub: "person-1", id: "person-1", tokenVersion: 1 };
const currentToken: JWT = { sub: "person-1", id: "person-1", tokenVersion: 2 };

interface RequestOptions {
  method?: string;
  body?: string;
  headers?: Record<string, string>;
}

function callbackRequest(
  cookie: string | null,
  options: RequestOptions = {},
): NextRequest {
  const headers = new Headers(options.headers);
  if (cookie !== null) {
    headers.set("cookie", cookie);
  }
  return new NextRequest(callbackUrl, {
    method: options.method,
    body: options.body,
    headers,
  });
}

const sessionSeenByAuthJs = (request: NextRequest, name = cookieName) =>
  getToken({ req: request, cookieName: name, salt: name, secret });

async function requestWithCurrentSessionOnly(
  request: NextRequest,
  withReading: SessionCookieReading,
): Promise<NextRequest> {
  const check = await checkSessionCookie(request, withReading);
  if (check.kind !== "hand-on") {
    throw new Error(`expected the request to be handed on, got ${check.kind}`);
  }
  return check.request;
}

function readableOnly(request: NextRequest): NextRequest {
  return new Proxy(request, {
    get(target, property) {
      const value: unknown = Reflect.get(target, property, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  });
}

beforeEach(() => {
  findUser.mockReset();
  findUser.mockResolvedValue({ tokenVersion: 2 });
  tokenVersionCache.clear();
  versionBumpTimestamps.clear();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("checkSessionCookie", () => {
  it("hands on a current session cookie untouched", async () => {
    const request = callbackRequest(
      `${cookieName}=${await sessionValue(currentToken)}`,
    );

    const handedOn = await requestWithCurrentSessionOnly(request, reading);

    expect(handedOn).toBe(request);
    expect(findUser).toHaveBeenCalledWith({
      where: { id: "person-1" },
      select: { tokenVersion: true },
    });
  });

  it("removes a session cookie whose version has moved on", async () => {
    const request = callbackRequest(
      `${cookieName}=${await sessionValue(endedToken)}`,
    );
    expect(await sessionSeenByAuthJs(request)).toMatchObject({
      sub: "person-1",
    });

    const handedOn = await requestWithCurrentSessionOnly(request, reading);

    expect(handedOn.headers.get("cookie")).toBeNull();
    expect(await sessionSeenByAuthJs(handedOn)).toBeNull();
  });

  it("removes a session cookie the cache still calls current once the stored version has moved on", async () => {
    tokenVersionCache.set("person-1", {
      version: 1,
      expiresAt: Date.now() + 60_000,
    });
    const request = callbackRequest(
      `${cookieName}=${await sessionValue(endedToken)}`,
    );

    const handedOn = await requestWithCurrentSessionOnly(request, reading);

    expect(handedOn.headers.get("cookie")).toBeNull();
    expect(findUser).toHaveBeenCalledTimes(1);
  });

  it("hands on a current session cookie sealed with an earlier secret of several, as Auth.js reads it", async () => {
    const request = callbackRequest(
      `${cookieName}=${await sessionValue(currentToken)}`,
    );

    const handedOn = await requestWithCurrentSessionOnly(request, {
      name: cookieName,
      secret: [otherSecret, secret],
    });

    expect(handedOn).toBe(request);
    expect(findUser).toHaveBeenCalledTimes(1);
  });

  it("removes a cookie with no version once the stored version is above 0", async () => {
    findUser.mockResolvedValue({ tokenVersion: 1 });
    const request = callbackRequest(
      `${cookieName}=${await sessionValue({ sub: "person-1", id: "person-1" })}`,
    );

    const handedOn = await requestWithCurrentSessionOnly(request, reading);

    expect(handedOn.headers.get("cookie")).toBeNull();
  });

  it("keeps a cookie with no version while the stored version is 0", async () => {
    findUser.mockResolvedValue({ tokenVersion: 0 });
    const request = callbackRequest(
      `${cookieName}=${await sessionValue({ sub: "person-1", id: "person-1" })}`,
    );

    const handedOn = await requestWithCurrentSessionOnly(request, reading);

    expect(handedOn).toBe(request);
  });

  it("removes every chunk of a chunked session cookie together", async () => {
    const value = await sessionValue(endedToken);
    const middle = Math.floor(value.length / 2);
    const request = callbackRequest(
      [
        `${cookieName}.0=${value.slice(0, middle)}`,
        `other=kept`,
        `${cookieName}.1=${value.slice(middle)}`,
      ].join("; "),
    );
    expect(await sessionSeenByAuthJs(request)).toMatchObject({
      sub: "person-1",
    });

    const handedOn = await requestWithCurrentSessionOnly(request, reading);

    expect(handedOn.headers.get("cookie")).toBe("other=kept");
  });

  it("keeps every other cookie, in the same order", async () => {
    const request = callbackRequest(
      [
        "first=1",
        `${cookieName}=${await sessionValue(endedToken)}`,
        "second=two",
        "authjs.csrf-token=example-csrf",
        "third=3",
      ].join("; "),
    );

    const handedOn = await requestWithCurrentSessionOnly(request, reading);

    expect(handedOn.headers.get("cookie")).toBe(
      "first=1; second=two; authjs.csrf-token=example-csrf; third=3",
    );
  });

  it("removes a session cookie that does not decode", async () => {
    const request = callbackRequest(`${cookieName}=not-a-session-token`);

    const handedOn = await requestWithCurrentSessionOnly(request, reading);

    expect(handedOn.headers.get("cookie")).toBeNull();
    expect(findUser).not.toHaveBeenCalled();
  });

  it("removes a session cookie sealed with another secret", async () => {
    const request = callbackRequest(
      `${cookieName}=${await sessionValue(endedToken, { sealedWith: otherSecret })}`,
    );

    const handedOn = await requestWithCurrentSessionOnly(request, reading);

    expect(handedOn.headers.get("cookie")).toBeNull();
    expect(findUser).not.toHaveBeenCalled();
  });

  it("removes an expired session cookie", async () => {
    const request = callbackRequest(
      `${cookieName}=${await sessionValue(endedToken, { maxAge: -120 })}`,
    );

    const handedOn = await requestWithCurrentSessionOnly(request, reading);

    expect(handedOn.headers.get("cookie")).toBeNull();
    expect(findUser).not.toHaveBeenCalled();
  });

  it("hands on a request with no session cookie untouched", async () => {
    const withOtherCookies = callbackRequest("first=1; second=2");
    const withNoCookies = callbackRequest(null);

    expect(await requestWithCurrentSessionOnly(withOtherCookies, reading)).toBe(
      withOtherCookies,
    );
    expect(await requestWithCurrentSessionOnly(withNoCookies, reading)).toBe(
      withNoCookies,
    );
    expect(findUser).not.toHaveBeenCalled();
  });

  it("removes a session that names no person", async () => {
    const request = callbackRequest(
      `${cookieName}=${await sessionValue({ name: "Someone" })}`,
    );

    const handedOn = await requestWithCurrentSessionOnly(request, reading);

    expect(handedOn.headers.get("cookie")).toBeNull();
    expect(findUser).not.toHaveBeenCalled();
  });

  it("says the stored version could not be read when the lookup fails", async () => {
    findUser.mockRejectedValue(new Error("database unavailable"));
    const request = callbackRequest(
      `${cookieName}=${await sessionValue(currentToken)}`,
    );

    expect(await checkSessionCookie(request, reading)).toEqual({
      kind: "version-unreadable",
    });
  });

  it("removes the session cookie of a person who no longer exists", async () => {
    findUser.mockResolvedValue(null);
    const request = callbackRequest(
      `${cookieName}=${await sessionValue(currentToken)}`,
    );

    const handedOn = await requestWithCurrentSessionOnly(request, reading);

    expect(handedOn.headers.get("cookie")).toBeNull();
  });

  it("removes the previous version even just after the version moved on", async () => {
    versionBumpTimestamps.set("person-1", Date.now());
    const request = callbackRequest(
      `${cookieName}=${await sessionValue(endedToken)}`,
    );

    const handedOn = await requestWithCurrentSessionOnly(request, reading);

    expect(handedOn.headers.get("cookie")).toBeNull();
  });

  it("keeps the method, body, address and other headers of a POST", async () => {
    const body = "code=example-code&state=example-state";
    const request = callbackRequest(
      `first=1; ${cookieName}=${await sessionValue(endedToken)}`,
      {
        method: "POST",
        body,
        headers: {
          "content-type": "application/x-www-form-urlencoded",
          "user-agent": "Example Agent",
        },
      },
    );

    const handedOn = await requestWithCurrentSessionOnly(request, reading);

    expect(handedOn).not.toBe(request);
    expect(handedOn.method).toBe("POST");
    expect(handedOn.url).toBe(callbackUrl);
    expect(handedOn.headers.get("content-type")).toBe(
      "application/x-www-form-urlencoded",
    );
    expect(handedOn.headers.get("user-agent")).toBe("Example Agent");
    expect(handedOn.headers.get("cookie")).toBe("first=1");
    expect(await handedOn.text()).toBe(body);
  });

  it("removes the cookie from a request it can read but not build on, as the Next server hands them over", async () => {
    const request = readableOnly(
      callbackRequest(
        `first=1; ${cookieName}=${await sessionValue(endedToken)}`,
      ),
    );

    const handedOn = await requestWithCurrentSessionOnly(request, reading);

    expect(handedOn.url).toBe(callbackUrl);
    expect(handedOn.method).toBe("GET");
    expect(handedOn.headers.get("cookie")).toBe("first=1");
  });

  it("keeps the body of a POST it can read but not build on", async () => {
    const body = "code=example-code&state=example-state";
    const request = readableOnly(
      callbackRequest(`${cookieName}=${await sessionValue(endedToken)}`, {
        method: "POST",
        body,
        headers: { "content-type": "application/x-www-form-urlencoded" },
      }),
    );

    const handedOn = await requestWithCurrentSessionOnly(request, reading);

    expect(handedOn.method).toBe("POST");
    expect(handedOn.headers.get("cookie")).toBeNull();
    expect(handedOn.headers.get("content-type")).toBe(
      "application/x-www-form-urlencoded",
    );
    expect(await handedOn.text()).toBe(body);
  });

  it.each([
    ["the ended cookie comes first", true],
    ["a cookie that does not decode comes first", false],
  ])(
    "leaves Auth.js no session to read when %s among duplicates",
    async (_order, endedFirst) => {
      const ended = `${cookieName}=${await sessionValue(endedToken)}`;
      const garbage = `${cookieName}=not-a-session-token`;
      const request = callbackRequest(
        (endedFirst ? [ended, garbage] : [garbage, ended]).join("; "),
      );

      const handedOn = await requestWithCurrentSessionOnly(request, reading);

      expect(handedOn.headers.get("cookie")).toBeNull();
      expect(await sessionSeenByAuthJs(handedOn)).toBeNull();
    },
  );

  it("reads the prefixed cookie name used on HTTPS deployments", async () => {
    const request = callbackRequest(
      `${prefixedCookieName}=${await sessionValue(endedToken, { name: prefixedCookieName })}; other=kept`,
    );

    const handedOn = await requestWithCurrentSessionOnly(request, {
      name: prefixedCookieName,
      secret,
    });

    expect(handedOn.headers.get("cookie")).toBe("other=kept");
  });
});

describe("sessionCookieReading", () => {
  beforeEach(() => {
    vi.stubEnv("AUTH_SECRET", undefined);
    vi.stubEnv("NEXTAUTH_SECRET", undefined);
    vi.stubEnv("AUTH_SECRET_1", undefined);
    vi.stubEnv("AUTH_SECRET_2", undefined);
    vi.stubEnv("AUTH_SECRET_3", undefined);
  });

  it("takes the cookie name the sign-in config gives the session cookie", () => {
    vi.stubEnv("AUTH_SECRET", secret);

    expect(authConfig.cookies?.sessionToken?.name).toEqual(expect.any(String));
    expect(sessionCookieReading()).toEqual({
      name: authConfig.cookies?.sessionToken?.name,
      secret,
    });
  });

  it("prefers AUTH_SECRET over NEXTAUTH_SECRET, as Auth.js does", () => {
    vi.stubEnv("AUTH_SECRET", secret);
    vi.stubEnv("NEXTAUTH_SECRET", otherSecret);

    expect(sessionCookieReading()?.secret).toBe(secret);
  });

  it("falls back to NEXTAUTH_SECRET, as Auth.js does", () => {
    vi.stubEnv("NEXTAUTH_SECRET", otherSecret);

    expect(sessionCookieReading()?.secret).toBe(otherSecret);
  });

  it("uses the numbered secrets when neither is set, as Auth.js does", () => {
    vi.stubEnv("AUTH_SECRET_1", secret);
    vi.stubEnv("AUTH_SECRET_2", otherSecret);

    expect(sessionCookieReading()?.secret).toEqual([otherSecret, secret]);
  });

  it("has nothing to read with when no secret is set", () => {
    expect(sessionCookieReading()).toBeNull();
  });
});

describe("answerWithCurrentSessionOnly", () => {
  const handle = vi.fn<(request: NextRequest) => Promise<Response>>();

  beforeEach(() => {
    vi.stubEnv("AUTH_SECRET", undefined);
    vi.stubEnv("NEXTAUTH_SECRET", undefined);
    vi.stubEnv("AUTH_SECRET_1", undefined);
    vi.stubEnv("AUTH_SECRET_2", undefined);
    vi.stubEnv("AUTH_SECRET_3", undefined);
    handle.mockReset();
    handle.mockImplementation(async () => new Response(null, { status: 204 }));
  });

  const handedOnRequest = () => {
    expect(handle).toHaveBeenCalledTimes(1);
    const [handedOn] = handle.mock.calls[0];
    return handedOn;
  };

  it("checks a provider callback's session with the secret Auth.js reads", async () => {
    vi.stubEnv("AUTH_SECRET", secret);
    const name = authConfig.cookies?.sessionToken?.name ?? cookieName;
    const request = callbackRequest(
      `${name}=${await sessionValue(endedToken, { name })}`,
    );

    await answerWithCurrentSessionOnly(request, handle);

    expect(handedOnRequest().headers.get("cookie")).toBeNull();
  });

  it("hands requests on untouched when no secret is set", async () => {
    const request = callbackRequest(
      `${cookieName}=${await sessionValue(endedToken)}`,
    );

    await answerWithCurrentSessionOnly(request, handle);

    expect(handedOnRequest()).toBe(request);
    expect(findUser).not.toHaveBeenCalled();
  });

  it("answers with what the handler answers", async () => {
    vi.stubEnv("AUTH_SECRET", secret);
    handle.mockImplementation(async () => new Response("handled"));

    const response = await answerWithCurrentSessionOnly(
      callbackRequest(null),
      handle,
    );

    expect(await response.text()).toBe("handled");
  });
});
