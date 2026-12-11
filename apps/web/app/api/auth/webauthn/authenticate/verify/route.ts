import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { encode } from "next-auth/jwt";
import { prisma } from "@/lib/db/prisma";
import {
  verifyPasskeyAuthentication,
  base64urlToBuffer,
} from "@/lib/auth/webauthn";
import {
  rateLimiters,
  getClientIP,
  rateLimitResponse,
} from "@/lib/security/rate-limit";

/**
 * POST /api/auth/webauthn/authenticate/verify
 *
 * Verifies the WebAuthn authentication response and creates a session.
 * - Retrieves challenge from cookie
 * - Finds authenticator by credential ID
 * - Verifies the assertion
 * - Updates authenticator counter
 * - Creates NextAuth session via JWT
 */

// Cookie settings
const CHALLENGE_COOKIE_NAME = "webauthn-challenge";

// Check if we're on a production HTTPS deployment (not localhost or local dev)
function isLocalDevUrl(urlStr: string | undefined): boolean {
  if (!urlStr) return false;
  try {
    const url = new URL(urlStr);
    return (
      url.hostname === "localhost" ||
      url.hostname === "127.0.0.1" ||
      url.hostname === "local.appmeee.com"
    );
  } catch {
    return false;
  }
}

function getSessionCookieConfig() {
  const isProductionHttps =
    process.env.NEXTAUTH_URL?.startsWith("https://") &&
    !isLocalDevUrl(process.env.NEXTAUTH_URL);
  const isSecure = process.env.NEXTAUTH_URL?.startsWith("https://") ?? false;

  return {
    name: isProductionHttps
      ? "__Secure-authjs.session-token"
      : "authjs.session-token",
    options: {
      httpOnly: true,
      sameSite: "lax" as const,
      path: "/",
      secure: isSecure,
    },
  };
}

export async function POST(request: NextRequest) {
  // Rate limit by IP
  const ip = getClientIP(request);
  const rateLimit = await rateLimiters.auth.check(ip);
  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit.resetAt);
  }

  try {
    const body = await request.json();

    // The client sends { response: authenticationResponse }, so extract it
    const authResponse = body.response ?? body;

    // Get challenge from cookie
    const cookieStore = await cookies();
    const challenge = cookieStore.get(CHALLENGE_COOKIE_NAME)?.value;

    if (!challenge) {
      return NextResponse.json(
        { error: "Authentication challenge expired or not found" },
        { status: 400 },
      );
    }

    // Clear the challenge cookie immediately (one-time use)
    cookieStore.delete(CHALLENGE_COOKIE_NAME);

    // Extract credential ID from the response
    // The response.id is base64url encoded
    if (!authResponse.id || !authResponse.rawId || !authResponse.response) {
      return NextResponse.json(
        { error: "Invalid authentication response format" },
        { status: 400 },
      );
    }

    // Convert base64url credential ID to Uint8Array for database lookup
    const credentialIDBuffer = base64urlToBuffer(authResponse.id);
    const credentialIDUint8 = new Uint8Array(credentialIDBuffer);

    // Find the authenticator by credential ID
    const authenticator = await prisma.authenticator.findFirst({
      where: {
        credentialID: credentialIDUint8,
      },
    });

    if (!authenticator) {
      return NextResponse.json(
        { error: "Passkey not recognized" },
        { status: 400 },
      );
    }

    // Get the user associated with this authenticator
    const user = await prisma.user.findUnique({
      where: { id: authenticator.userId },
      select: {
        id: true,
        email: true,
        name: true,
        tokenVersion: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 400 });
    }

    // Verify the authentication response
    // Convert Uint8Array (Prisma Bytes) to Buffer for webauthn lib
    const verification = await verifyPasskeyAuthentication(
      authResponse,
      challenge,
      {
        credentialID: Buffer.from(authenticator.credentialID),
        credentialPublicKey: Buffer.from(authenticator.credentialPublicKey),
        counter: authenticator.counter,
      },
    );

    if (!verification.verified) {
      return NextResponse.json(
        { error: "Passkey verification failed" },
        { status: 400 },
      );
    }

    // Update the authenticator counter to prevent replay attacks
    const { authenticationInfo } = verification;
    await prisma.authenticator.update({
      where: { id: authenticator.id },
      data: {
        counter: BigInt(authenticationInfo.newCounter),
      },
    });

    // Create session token using NextAuth's JWT encoding
    // Include 'sub' claim (JWT standard for subject) to ensure proper token structure
    // and compatibility with NextAuth's session callback processing
    const sessionCookie = getSessionCookieConfig();
    const token = await encode({
      token: {
        sub: user.id, // JWT 'sub' claim - identifies the subject of the token
        id: user.id,
        email: user.email,
        name: user.name,
        tokenVersion: user.tokenVersion,
      },
      secret: process.env.NEXTAUTH_SECRET!,
      salt: sessionCookie.name,
    });

    // Set the session cookie with the same configuration as NextAuth
    cookieStore.set(sessionCookie.name, token, {
      ...sessionCookie.options,
      // JWT sessions don't have a fixed expiry in the database,
      // but we should set a reasonable cookie expiry
      maxAge: 30 * 24 * 60 * 60, // 30 days (matching NextAuth default)
    });

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
    });
  } catch (error) {
    console.error("WebAuthn authentication verification error:", error);
    return NextResponse.json(
      { error: "Authentication verification failed" },
      { status: 500 },
    );
  }
}
