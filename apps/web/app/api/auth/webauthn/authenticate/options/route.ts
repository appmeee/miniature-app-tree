import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";
import type { AuthenticatorForAuth } from "@/lib/auth/webauthn";
import {
  generatePasskeyAuthenticationOptions,
  parseTransports,
} from "@/lib/auth/webauthn";
import {
  rateLimiters,
  getClientIP,
  rateLimitResponse,
} from "@/lib/security/rate-limit";

/**
 * POST /api/auth/webauthn/authenticate/options
 *
 * Generates WebAuthn authentication options for passkey sign-in.
 * - If email is provided, returns options limited to that user's credentials
 * - If no email provided, returns options for discoverable credentials (passwordless)
 *
 * The challenge is stored in a cookie for verification in the next step.
 */

const requestSchema = z.object({
  email: z.string().email().optional(),
});

// Cookie settings
const CHALLENGE_COOKIE_NAME = "webauthn-challenge";
const CHALLENGE_EXPIRY_SECONDS = 5 * 60; // 5 minutes

export async function POST(request: NextRequest) {
  // Rate limit by IP
  const ip = getClientIP(request);
  const rateLimit = await rateLimiters.auth.check(ip);
  if (!rateLimit.allowed) {
    return rateLimitResponse(rateLimit.resetAt);
  }

  try {
    const body = await request.json().catch(() => ({}));

    // Validate input
    const validation = requestSchema.safeParse(body);
    if (!validation.success) {
      return NextResponse.json(
        { error: validation.error.errors[0].message },
        { status: 400 },
      );
    }

    const { email } = validation.data;

    // If email provided, look up user's authenticators
    let allowCredentials: AuthenticatorForAuth[] | undefined;

    if (email) {
      const user = await prisma.user.findUnique({
        where: { email },
        include: {
          authenticators: {
            select: {
              credentialID: true,
              transports: true,
            },
          },
        },
      });

      if (!user || user.authenticators.length === 0) {
        // Don't reveal if user exists - return generic error
        return NextResponse.json(
          { error: "No passkeys found for this account" },
          { status: 400 },
        );
      }

      // Convert Uint8Array (Prisma Bytes) to Buffer for webauthn lib
      allowCredentials = user.authenticators.map((auth) => ({
        credentialID: Buffer.from(auth.credentialID),
        transports: parseTransports(auth.transports),
      }));
    }

    // Generate authentication options
    const options =
      await generatePasskeyAuthenticationOptions(allowCredentials);

    // Store challenge in a secure HTTP-only cookie
    const cookieStore = await cookies();
    cookieStore.set(CHALLENGE_COOKIE_NAME, options.challenge, {
      httpOnly: true,
      secure:
        process.env.NODE_ENV === "production" ||
        process.env.NEXTAUTH_URL?.startsWith("https://"),
      sameSite: "strict",
      maxAge: CHALLENGE_EXPIRY_SECONDS,
      path: "/",
    });

    return NextResponse.json(options);
  } catch (error) {
    console.error("WebAuthn authentication options error:", error);
    return NextResponse.json(
      { error: "Failed to generate authentication options" },
      { status: 500 },
    );
  }
}
