import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { getDeviceTypeLabel, parseTransports } from "@/lib/auth/webauthn";

/**
 * GET /api/auth/webauthn/credentials
 *
 * Returns a list of the user's registered passkeys.
 * Requires authentication.
 */
export async function GET() {
  try {
    // 1. Require authentication
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;

    // 2. Fetch all authenticators for this user
    const authenticators = await prisma.authenticator.findMany({
      where: { userId },
      select: {
        id: true,
        name: true,
        createdAt: true,
        credentialDeviceType: true,
        credentialBackedUp: true,
        transports: true,
      },
      orderBy: { createdAt: "desc" },
    });

    // 3. Transform to response format
    const credentials = authenticators.map((auth) => ({
      id: auth.id,
      name: auth.name,
      createdAt: auth.createdAt.toISOString(),
      deviceType: getDeviceTypeLabel(
        auth.credentialDeviceType,
        parseTransports(auth.transports),
      ),
      isBackedUp: auth.credentialBackedUp,
    }));

    return NextResponse.json({ credentials });
  } catch (error) {
    console.error("Error fetching passkeys:", error);
    return NextResponse.json(
      { error: "Failed to fetch passkeys" },
      { status: 500 },
    );
  }
}
