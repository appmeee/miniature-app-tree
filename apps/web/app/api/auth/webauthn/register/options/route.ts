import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { validateTokenVersion } from "@/lib/security/session-guard";
import {
  generatePasskeyRegistrationOptions,
  parseTransports,
} from "@/lib/auth/webauthn";

/**
 * POST /api/auth/webauthn/register/options
 *
 * Generates WebAuthn registration options for adding a new passkey.
 * Requires authentication. Returns options JSON for the browser's WebAuthn API.
 */
export async function POST() {
  try {
    // 1. Require authentication
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;

    if (
      !(await validateTokenVersion(userId, session.tokenVersion ?? 0, {
        fresh: true,
      }))
    ) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // 2. Get user details for registration
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        name: true,
      },
    });

    if (!user || !user.email) {
      return NextResponse.json(
        { error: "User not found or missing email" },
        { status: 400 },
      );
    }

    // 3. Fetch existing authenticators to prevent duplicate registration
    const existingAuthenticators = await prisma.authenticator.findMany({
      where: { userId },
      select: {
        credentialID: true,
        transports: true,
      },
    });

    // Transform to the format expected by generatePasskeyRegistrationOptions
    const authenticatorsForOptions = existingAuthenticators.map((auth) => ({
      credentialID: Buffer.from(auth.credentialID),
      transports: parseTransports(auth.transports),
    }));

    // 4. Generate registration options
    const options = await generatePasskeyRegistrationOptions(
      {
        id: user.id,
        email: user.email,
        name: user.name,
      },
      authenticatorsForOptions,
    );

    // 5. Store challenge in a short-lived, httpOnly cookie for verification
    const cookieStore = await cookies();
    cookieStore.set("webauthn-challenge", options.challenge, {
      httpOnly: true,
      secure:
        process.env.NODE_ENV === "production" ||
        process.env.NEXTAUTH_URL?.startsWith("https://"),
      sameSite: "strict",
      maxAge: 5 * 60, // 5 minutes
      path: "/",
    });

    // 6. Return the options for the browser
    return NextResponse.json(options);
  } catch (error) {
    console.error("WebAuthn registration options error:", error);
    return NextResponse.json(
      { error: "Failed to generate registration options" },
      { status: 500 },
    );
  }
}
