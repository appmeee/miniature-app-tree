import { NextRequest, NextResponse } from "next/server";
import { getToken, type JWT } from "next-auth/jwt";
import { authConfig } from "@/auth.config";
import { validateTokenVersion } from "@/lib/security/session-guard";

export interface SessionCookieReading {
  name: string;
  secret: string | string[];
}

export type SessionCookieCheck =
  | { kind: "hand-on"; request: NextRequest }
  | { kind: "version-unreadable" };

type SignInHandler = (request: NextRequest) => Promise<Response>;
type SessionReadingAction = "callback" | "webauthn-options";
type SessionVersionState = "current" | "ended" | "unreadable";

const signInBasePath = "/api/auth";
const providersNotReadingTheSessionCookie = new Set(["credentials"]);
const signInPageErrorCode = "Configuration";

function signInSecret(): string | string[] | null {
  const secret =
    authConfig.secret ?? process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET;
  if (secret?.length) {
    return secret;
  }
  const secrets = [
    process.env.AUTH_SECRET_3,
    process.env.AUTH_SECRET_2,
    process.env.AUTH_SECRET_1,
    process.env.AUTH_SECRET,
  ].filter((value): value is string => Boolean(value));
  return secrets.length > 0 ? secrets : null;
}

export function sessionCookieReading(): SessionCookieReading | null {
  const name = authConfig.cookies?.sessionToken?.name;
  const secret = signInSecret();
  if (!name || !secret) {
    return null;
  }
  return { name, secret };
}

function sessionReadingAction(
  request: NextRequest,
): SessionReadingAction | null {
  const { pathname } = new URL(request.url);
  if (!pathname.startsWith(signInBasePath)) {
    return null;
  }
  const [action, providerId] = pathname
    .slice(signInBasePath.length)
    .split("/")
    .filter(Boolean);
  if (action === "webauthn-options") {
    return action;
  }
  if (
    action === "callback" &&
    !providersNotReadingTheSessionCookie.has(providerId)
  ) {
    return action;
  }
  return null;
}

function namesTheSessionCookie(pair: string, name: string): boolean {
  const separator = pair.indexOf("=");
  return separator !== -1 && pair.slice(0, separator).trim().startsWith(name);
}

async function decodedSession(
  cookieHeader: string,
  reading: SessionCookieReading,
): Promise<JWT | null> {
  try {
    return await getToken({
      req: { headers: { cookie: cookieHeader } },
      cookieName: reading.name,
      salt: reading.name,
      secret: reading.secret,
    });
  } catch {
    return null;
  }
}

async function sessionVersionState(
  personId: string,
  session: JWT,
): Promise<SessionVersionState> {
  const tokenVersion =
    typeof session.tokenVersion === "number" ? session.tokenVersion : 0;
  try {
    const current = await validateTokenVersion(personId, tokenVersion, {
      fresh: true,
    });
    return current ? "current" : "ended";
  } catch (error) {
    console.error("Session version check before sign-in failed:", error);
    return "unreadable";
  }
}

function withCookieHeader(
  request: NextRequest,
  cookieHeader: string,
): NextRequest {
  const headers = new Headers(request.headers);
  if (cookieHeader.trim()) {
    headers.set("cookie", cookieHeader);
  } else {
    headers.delete("cookie");
  }
  return new NextRequest(request.url, {
    method: request.method,
    headers,
    body: request.body,
    signal: request.signal,
  });
}

export async function checkSessionCookie(
  request: NextRequest,
  reading: SessionCookieReading,
): Promise<SessionCookieCheck> {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) {
    return { kind: "hand-on", request };
  }
  const pairs = cookieHeader.split(";");
  const otherPairs = pairs.filter(
    (pair) => !namesTheSessionCookie(pair, reading.name),
  );
  if (otherPairs.length === pairs.length) {
    return { kind: "hand-on", request };
  }
  const withoutSessionCookie = () =>
    withCookieHeader(request, otherPairs.join(";"));
  const session = await decodedSession(cookieHeader, reading);
  if (!session?.sub) {
    return { kind: "hand-on", request: withoutSessionCookie() };
  }
  const state = await sessionVersionState(session.sub, session);
  if (state === "unreadable") {
    return { kind: "version-unreadable" };
  }
  return {
    kind: "hand-on",
    request: state === "current" ? request : withoutSessionCookie(),
  };
}

function siteAddress(request: NextRequest): string {
  const configured = process.env.AUTH_URL ?? process.env.NEXTAUTH_URL;
  return configured && URL.canParse(configured) ? configured : request.url;
}

function signInPageWithError(request: NextRequest): Response {
  const location = new URL(
    authConfig.pages?.error ?? "/auth/signin",
    siteAddress(request),
  );
  location.searchParams.set("error", signInPageErrorCode);
  return NextResponse.redirect(location, 302);
}

function sessionCheckUnavailable(): Response {
  return NextResponse.json(
    { error: "The session could not be checked. Please try again." },
    { status: 503 },
  );
}

export async function answerWithCurrentSessionOnly(
  request: NextRequest,
  handle: SignInHandler,
): Promise<Response> {
  const action = sessionReadingAction(request);
  const reading = action ? sessionCookieReading() : null;
  if (!action || !reading) {
    return handle(request);
  }
  const check = await checkSessionCookie(request, reading);
  if (check.kind === "hand-on") {
    return handle(check.request);
  }
  return action === "callback"
    ? signInPageWithError(request)
    : sessionCheckUnavailable();
}
