// @vitest-environment node
import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { encode, getToken } from "next-auth/jwt";

type SignInHandler = (request: NextRequest) => Promise<Response>;

const { findUser, handleGet } = vi.hoisted(() => ({
  findUser: vi.fn(),
  handleGet: vi.fn<SignInHandler>(),
}));

vi.mock("@/auth", () => ({
  auth: vi.fn(),
  handlers: { GET: handleGet, POST: vi.fn<SignInHandler>() },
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
import { GET } from "@/app/api/auth/[...nextauth]/route";

const secret = randomBytes(32).toString("base64url");
const cookieName =
  authConfig.cookies?.sessionToken?.name ?? "authjs.session-token";

const linkStepSession = (request: NextRequest) =>
  getToken({ req: request, cookieName, salt: cookieName, secret });

async function providerCallback(tokenVersion: number): Promise<NextRequest> {
  const value = await encode({
    token: { sub: "owner-1", id: "owner-1", tokenVersion },
    secret,
    salt: cookieName,
  });
  return new NextRequest(
    "http://localhost/api/auth/callback/google?code=example-code&state=example-state",
    { headers: { cookie: `${cookieName}=${value}` } },
  );
}

async function requestReachingAuthJs(request: NextRequest) {
  await GET(request);
  const [handedOn] = handleGet.mock.calls[0];
  return handedOn;
}

beforeEach(() => {
  vi.stubEnv("AUTH_SECRET", secret);
  findUser.mockReset();
  findUser.mockResolvedValue({ tokenVersion: 2 });
  handleGet.mockReset();
  handleGet.mockImplementation(async () => new Response(null, { status: 302 }));
  tokenVersionCache.clear();
  versionBumpTimestamps.clear();
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("the session Auth.js reads for a provider callback's link step", () => {
  it("control: without the wrapper, Auth.js' reader finds the cookie's owner", async () => {
    const request = await providerCallback(1);

    expect(await linkStepSession(request)).toMatchObject({ sub: "owner-1" });
  });

  it("names no one once the cookie's version has moved on", async () => {
    const handedOn = await requestReachingAuthJs(await providerCallback(1));

    expect(await linkStepSession(handedOn)).toBeNull();
  });

  it("still names the owner of a current session", async () => {
    const handedOn = await requestReachingAuthJs(await providerCallback(2));

    expect(await linkStepSession(handedOn)).toMatchObject({ sub: "owner-1" });
  });
});
