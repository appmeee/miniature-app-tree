import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { validateTokenVersion } from "@/lib/security/session-guard";
import {
  verifyPasskeyRegistration,
  serializeTransports,
  getDeviceTypeLabel,
} from "@/lib/auth/webauthn";
import type { RegistrationResponseJSON } from "@simplewebauthn/types";

/**
 * POST /api/auth/webauthn/register/verify
 *
 * Verifies the WebAuthn registration response from the browser
 * and stores the new authenticator in the database.
 */
export async function POST(request: NextRequest) {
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

    // 2. Get the challenge from the cookie
    const cookieStore = await cookies();
    const challengeCookie = cookieStore.get("webauthn-challenge");

    if (!challengeCookie?.value) {
      return NextResponse.json(
        { error: "Challenge not found or expired. Please try again." },
        { status: 400 },
      );
    }

    const expectedChallenge = challengeCookie.value;

    // 3. Parse the registration response from the request body
    // The client sends { response: registrationResponse, name?: string }
    let registrationResponse: RegistrationResponseJSON;
    let passKeyName: string | undefined;
    try {
      const body = await request.json();
      // Extract the nested response object sent by the client
      registrationResponse = body.response;
      passKeyName = body.name;
    } catch {
      return NextResponse.json(
        { error: "Invalid request body" },
        { status: 400 },
      );
    }

    // Basic validation of the response structure
    if (
      !registrationResponse?.id ||
      !registrationResponse?.rawId ||
      !registrationResponse?.response
    ) {
      return NextResponse.json(
        { error: "Invalid registration response format" },
        { status: 400 },
      );
    }

    // 4. Verify the registration response
    let verification;
    try {
      verification = await verifyPasskeyRegistration(
        registrationResponse,
        expectedChallenge,
      );
    } catch (verifyError) {
      console.error("WebAuthn verification failed:", verifyError);
      return NextResponse.json(
        { error: "Verification failed. Please try again." },
        { status: 400 },
      );
    }

    if (!verification.verified || !verification.registrationInfo) {
      return NextResponse.json(
        { error: "Registration verification failed" },
        { status: 400 },
      );
    }

    const { registrationInfo } = verification;

    // 5. Store the new authenticator in the database
    const transports = registrationResponse.response.transports;
    const serializedTransports = serializeTransports(transports);

    // Use provided name or generate a default name based on device type
    const authenticatorName =
      passKeyName?.trim() ||
      getDeviceTypeLabel(
        registrationInfo.credentialDeviceType,
        transports ?? null,
      );

    const authenticator = await prisma.authenticator.create({
      data: {
        credentialID: Buffer.from(registrationInfo.credential.id, "base64url"),
        credentialPublicKey: Buffer.from(registrationInfo.credential.publicKey),
        counter: BigInt(registrationInfo.credential.counter),
        credentialDeviceType: registrationInfo.credentialDeviceType,
        credentialBackedUp: registrationInfo.credentialBackedUp,
        transports: serializedTransports,
        userId,
        name: authenticatorName,
      },
      select: {
        id: true,
        name: true,
        credentialDeviceType: true,
        credentialBackedUp: true,
        createdAt: true,
      },
    });

    // 6. Clear the challenge cookie
    cookieStore.delete("webauthn-challenge");

    // 7. Return success with the new authenticator info
    return NextResponse.json({
      success: true,
      authenticator: {
        id: authenticator.id,
        name: authenticator.name,
        deviceType: authenticator.credentialDeviceType,
        backedUp: authenticator.credentialBackedUp,
        createdAt: authenticator.createdAt.toISOString(),
      },
    });
  } catch (error) {
    console.error("WebAuthn registration verify error:", error);

    // Clear the challenge cookie on error to prevent reuse
    try {
      const cookieStore = await cookies();
      cookieStore.delete("webauthn-challenge");
    } catch {
      // Ignore cookie deletion errors
    }

    return NextResponse.json(
      { error: "Failed to complete registration" },
      { status: 500 },
    );
  }
}
