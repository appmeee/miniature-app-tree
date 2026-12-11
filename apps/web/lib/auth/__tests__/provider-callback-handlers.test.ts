// @vitest-environment node
import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import NextAuth, { customFetch } from "next-auth";
import type { Adapter, AdapterAccount, AdapterUser } from "next-auth/adapters";
import type { OAuthConfig } from "next-auth/providers";
import { encode } from "next-auth/jwt";

type SignInHandler = (request: NextRequest) => Promise<Response>;

const { findUser, handlersInUse } = vi.hoisted(() => {
  const holder: { GET?: SignInHandler; POST?: SignInHandler } = {};
  return { findUser: vi.fn(), handlersInUse: holder };
});

vi.mock("@/auth", () => ({
  auth: vi.fn(),
  handlers: {
    GET: (request: NextRequest) => {
      if (!handlersInUse.GET) {
        throw new Error("no sign-in handlers set up for this test");
      }
      return handlersInUse.GET(request);
    },
    POST: (request: NextRequest) => {
      if (!handlersInUse.POST) {
        throw new Error("no sign-in handlers set up for this test");
      }
      return handlersInUse.POST(request);
    },
  },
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
import { GET, POST } from "@/app/api/auth/[...nextauth]/route";

interface ExampleProfile {
  id: string;
  email: string;
  name: string;
}

const secret = randomBytes(32).toString("base64url");
const cookieName =
  authConfig.cookies?.sessionToken?.name ?? "authjs.session-token";
const newPersonId = "new-person-1";

const cookieOwner: AdapterUser = {
  id: "owner-1",
  email: "owner@example.test",
  name: "Cookie Owner",
  emailVerified: null,
};

const providerProfile: ExampleProfile = {
  id: "example-account-1",
  email: "someone@example.test",
  name: "Someone",
};

function requestedPath(input: RequestInfo | URL): string {
  return new URL(input instanceof Request ? input.url : input).pathname;
}

const answerProviderRequest: typeof fetch = async (input) => {
  switch (requestedPath(input)) {
    case "/token":
      return Response.json({
        access_token: "example-access-token",
        token_type: "bearer",
      });
    case "/userinfo":
      return Response.json(providerProfile);
    default:
      return new Response(null, { status: 404 });
  }
};

interface ProviderOptions {
  answersWithAFormPost?: boolean;
}

function exampleProvider({
  answersWithAFormPost = false,
}: ProviderOptions = {}): OAuthConfig<ExampleProfile> {
  return {
    id: "example",
    name: "Example",
    type: "oauth",
    clientId: "example-client",
    clientSecret: "example-client-secret",
    checks: ["none"],
    authorization: answersWithAFormPost
      ? "https://provider.example.test/authorize?response_mode=form_post"
      : "https://provider.example.test/authorize",
    token: "https://provider.example.test/token",
    userinfo: "https://provider.example.test/userinfo",
    profile: (profile) => ({
      id: profile.id,
      email: profile.email,
      name: profile.name,
    }),
    [customFetch]: answerProviderRequest,
  };
}

function recordingAdapter() {
  const getUser = vi.fn(async (id: string) =>
    id === cookieOwner.id ? cookieOwner : null,
  );
  const createUser = vi.fn(async (user: AdapterUser) => ({
    ...user,
    id: newPersonId,
  }));
  const linkAccount = vi.fn(async (account: AdapterAccount) => account);
  const adapter: Adapter = {
    createUser,
    getUser,
    getUserByEmail: async () => null,
    getUserByAccount: async () => null,
    updateUser: async (user) => ({ ...cookieOwner, ...user }),
    linkAccount,
  };
  return { adapter, getUser, createUser, linkAccount };
}

function signInHandlers(adapter: Adapter, providerOptions?: ProviderOptions) {
  return NextAuth({
    adapter,
    providers: [exampleProvider(providerOptions)],
    session: { strategy: "jwt" },
    cookies: authConfig.cookies,
    pages: authConfig.pages,
    trustHost: true,
  }).handlers;
}

function useHandlers(adapter: Adapter, providerOptions?: ProviderOptions) {
  const handlers = signInHandlers(adapter, providerOptions);
  handlersInUse.GET = handlers.GET;
  handlersInUse.POST = handlers.POST;
}

async function sessionCookie(tokenVersion: number): Promise<string> {
  const value = await encode({
    token: {
      sub: cookieOwner.id,
      id: cookieOwner.id,
      name: cookieOwner.name,
      email: cookieOwner.email,
      tokenVersion,
    },
    secret,
    salt: cookieName,
  });
  return `${cookieName}=${value}`;
}

async function providerCallback(tokenVersion: number): Promise<NextRequest> {
  return new NextRequest(
    "http://localhost/api/auth/callback/example?code=example-code",
    { headers: { cookie: await sessionCookie(tokenVersion) } },
  );
}

async function providerFormPostCallback(
  tokenVersion: number,
): Promise<NextRequest> {
  return new NextRequest("http://localhost/api/auth/callback/example", {
    method: "POST",
    headers: {
      cookie: await sessionCookie(tokenVersion),
      "content-type": "application/x-www-form-urlencoded",
    },
    body: "code=example-code",
  });
}

beforeEach(() => {
  vi.stubEnv("AUTH_SECRET", secret);
  vi.stubEnv("NEXTAUTH_SECRET", undefined);
  vi.stubEnv("AUTH_URL", undefined);
  vi.stubEnv("NEXTAUTH_URL", undefined);
  findUser.mockReset();
  findUser.mockResolvedValue({ tokenVersion: 2 });
  handlersInUse.GET = undefined;
  handlersInUse.POST = undefined;
  tokenVersionCache.clear();
  versionBumpTimestamps.clear();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("a provider callback through real Auth.js handlers", () => {
  it("control: the handler on its own links the account to the owner of an ended cookie", async () => {
    const { adapter, getUser, linkAccount } = recordingAdapter();

    const response = await signInHandlers(adapter).GET(
      await providerCallback(1),
    );

    expect(response.status).toBe(302);
    expect(getUser).toHaveBeenCalledWith(cookieOwner.id);
    expect(linkAccount).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "example",
        providerAccountId: providerProfile.id,
        userId: cookieOwner.id,
      }),
    );
  });

  it("gives the account to a new person, without looking up the owner, once the cookie's version has moved on", async () => {
    const { adapter, getUser, linkAccount } = recordingAdapter();
    useHandlers(adapter);

    const response = await GET(await providerCallback(1));

    expect(response.status).toBe(302);
    expect(getUser).not.toHaveBeenCalled();
    expect(linkAccount).toHaveBeenCalledTimes(1);
    expect(linkAccount).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "example", userId: newPersonId }),
    );
  });

  it("still links the account to the owner of a current session", async () => {
    const { adapter, getUser, linkAccount } = recordingAdapter();
    useHandlers(adapter);

    const response = await GET(await providerCallback(2));

    expect(response.status).toBe(302);
    expect(getUser).toHaveBeenCalledWith(cookieOwner.id);
    expect(linkAccount).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "example", userId: cookieOwner.id }),
    );
  });

  it("gives the account to a new person when the cache still holds the cookie's version but the stored one has moved on", async () => {
    const { adapter, getUser, linkAccount } = recordingAdapter();
    useHandlers(adapter);
    tokenVersionCache.set(cookieOwner.id, {
      version: 1,
      expiresAt: Date.now() + 60_000,
    });

    const response = await GET(await providerCallback(1));

    expect(response.status).toBe(302);
    expect(getUser).not.toHaveBeenCalled();
    expect(linkAccount).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "example", userId: newPersonId }),
    );
  });

  it("sends the person to the sign-in page and leaves Auth.js out when the stored version cannot be read", async () => {
    const { adapter, getUser, createUser, linkAccount } = recordingAdapter();
    useHandlers(adapter);
    findUser.mockRejectedValue(new Error("database unavailable"));

    const response = await GET(await providerCallback(2));

    expect(response.status).toBe(302);
    expect(response.headers.get("location")).toBe(
      "http://localhost/auth/signin?error=Configuration",
    );
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(getUser).not.toHaveBeenCalled();
    expect(createUser).not.toHaveBeenCalled();
    expect(linkAccount).not.toHaveBeenCalled();
  });

  it("gives the account from a form post callback to a new person, without looking up the owner, once the cookie's version has moved on", async () => {
    const { adapter, getUser, linkAccount } = recordingAdapter();
    useHandlers(adapter, { answersWithAFormPost: true });

    const response = await POST(await providerFormPostCallback(1));

    expect(response.status).toBe(302);
    expect(getUser).not.toHaveBeenCalled();
    expect(linkAccount).toHaveBeenCalledTimes(1);
    expect(linkAccount).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "example", userId: newPersonId }),
    );
  });

  it("still links the account from a form post callback to the owner of a current session", async () => {
    const { adapter, getUser, linkAccount } = recordingAdapter();
    useHandlers(adapter, { answersWithAFormPost: true });

    const response = await POST(await providerFormPostCallback(2));

    expect(response.status).toBe(302);
    expect(getUser).toHaveBeenCalledWith(cookieOwner.id);
    expect(linkAccount).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "example", userId: cookieOwner.id }),
    );
  });
});
