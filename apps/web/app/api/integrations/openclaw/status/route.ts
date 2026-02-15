import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import type { OpenClawConnectionStatus } from "@/types/openclaw";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const connection = await prisma.openClawConnection.findUnique({
      where: { userId: session.user.id },
    });

    if (!connection) {
      const status: OpenClawConnectionStatus = {
        connected: false,
        isActive: false,
        isVerified: false,
        verificationMethod: null,
        verifiedAt: null,
        gatewayUrl: null,
        gatewayReachable: null,
        lastConnectedAt: null,
        lastError: null,
      };
      return NextResponse.json(status);
    }

    const status: OpenClawConnectionStatus = {
      connected: true,
      isActive: connection.isActive,
      isVerified: connection.isVerified,
      verificationMethod: connection.verificationMethod,
      verifiedAt: connection.verifiedAt,
      gatewayUrl: connection.gatewayUrl,
      gatewayReachable: null,
      lastConnectedAt: connection.lastConnectedAt,
      lastError: connection.lastError,
    };

    return NextResponse.json(status);
  } catch (error) {
    console.error("OpenClaw status error:", error);
    return NextResponse.json(
      { error: "Failed to fetch OpenClaw status" },
      { status: 500 },
    );
  }
}
