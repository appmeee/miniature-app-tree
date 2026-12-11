import { NextRequest } from "next/server";
import { getToken, type JWT } from "next-auth/jwt";
import { authConfig } from "@/auth.config";
import { validateTokenVersion } from "@/lib/security/session-guard";

export interface SessionCookieReading {
  name: string;
  secret: string | string[];
}

const signInBasePath = "/api/auth";
const actionsReadingTheSessionCookie = new Set([
  "callback",
  "webauthn-options",
]);
const providersNotReadingTheSessionCookie = new Set(["credentials"]);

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

function readsTheSessionCookie(request: NextRequest): boolean {
  const { pathname } = new URL(request.url);
  if (!pathname.startsWith(signInBasePath)) {
    return false;
  }
  const [action, providerId] = pathname
    .slice(signInBasePath.length)
    .split("/")
    .filter(Boolean);
  if (!actionsReadingTheSessionCookie.has(action)) {
    return false;
  }
  return !providersNotReadingTheSessionCookie.has(providerId);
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

async function sessionIsCurrent(session: JWT): Promise<boolean> {
  if (!session.sub) {
    return true;
  }
  const tokenVersion =
    typeof session.tokenVersion === "number" ? session.tokenVersion : 0;
  try {
    return await validateTokenVersion(session.sub, tokenVersion, {
      graceAfterBump: false,
    });
  } catch (error) {
    console.error("Session version check before sign-in failed:", error);
    return false;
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

export async function requestWithCurrentSessionOnly(
  request: NextRequest,
  reading: SessionCookieReading,
): Promise<NextRequest> {
  const cookieHeader = request.headers.get("cookie");
  if (!cookieHeader) {
    return request;
  }
  const pairs = cookieHeader.split(";");
  const otherPairs = pairs.filter(
    (pair) => !namesTheSessionCookie(pair, reading.name),
  );
  if (otherPairs.length === pairs.length) {
    return request;
  }
  const session = await decodedSession(cookieHeader, reading);
  if (!session || (await sessionIsCurrent(session))) {
    return request;
  }
  return withCookieHeader(request, otherPairs.join(";"));
}

export async function requestForSignInHandlers(
  request: NextRequest,
): Promise<NextRequest> {
  if (!readsTheSessionCookie(request)) {
    return request;
  }
  const reading = sessionCookieReading();
  if (!reading) {
    return request;
  }
  return requestWithCurrentSessionOnly(request, reading);
}
