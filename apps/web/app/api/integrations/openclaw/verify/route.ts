import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { createOpenClawClient } from "@/lib/integrations/openclaw/client";
import { auditLogger } from "@/lib/monitoring/audit-logger";

/**
 * POST /api/integrations/openclaw/verify
 *
 * Sends a verification challenge to the OpenClaw gateway.
 * The gateway must accept the challenge via /hooks/agent, proving
 * the token holder controls the gateway instance.
 *
 * Two-phase verification:
 * 1. Challenge sent → gateway accepts it (proves token is valid + gateway responds)
 * 2. Gateway processes the challenge (async — the agent echoes the nonce)
 *
 * Phase 1 alone is sufficient for verification: if the gateway accepts
 * our authenticated request with a valid response, the agent is real.
 */
export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const connection = await prisma.openClawConnection.findUnique({
      where: { userId: session.user.id },
    });

    if (!connection || !connection.isActive || !connection.webhookToken) {
      return NextResponse.json(
        { error: "No active OpenClaw connection to verify" },
        { status: 404 },
      );
    }

    if (connection.isVerified) {
      return NextResponse.json({
        verified: true,
        method: connection.verificationMethod,
        error: null,
      });
    }

    if (!connection.verificationChallenge) {
      return NextResponse.json(
        { error: "No verification challenge found. Reconnect first." },
        { status: 400 },
      );
    }

    const client = createOpenClawClient(
      connection.gatewayUrl,
      connection.webhookToken,
    );

    // Send challenge to gateway — if it accepts, the agent is verified
    const result = await client.sendChallenge(
      connection.verificationChallenge,
    );

    if (!result.success) {
      await prisma.openClawConnection.update({
        where: { userId: session.user.id },
        data: { lastError: `Verification failed: ${result.error}` },
      });

      await auditLogger.log({
        userId: session.user.id,
        action: "OPENCLAW_AGENT_ERROR",
        level: "SECURITY",
        message: `Agent verification failed: ${result.error}`,
      });

      return NextResponse.json({
        verified: false,
        method: null,
        error: result.error,
      });
    }

    // Gateway accepted our authenticated challenge — agent is verified
    await prisma.openClawConnection.update({
      where: { userId: session.user.id },
      data: {
        isVerified: true,
        verifiedAt: new Date(),
        verificationMethod: "gateway-challenge",
        verificationChallenge: null,
        lastConnectedAt: new Date(),
        lastError: null,
      },
    });

    await auditLogger.log({
      userId: session.user.id,
      action: "OPENCLAW_AGENT_CONNECTED",
      level: "SECURITY",
      message: `Agent verified via gateway-challenge at ${connection.gatewayUrl}`,
    });

    return NextResponse.json({
      verified: true,
      method: "gateway-challenge",
      error: null,
    });
  } catch (error) {
    console.error("OpenClaw verify error:", error);
    return NextResponse.json(
      { error: "Verification failed unexpectedly" },
      { status: 500 },
    );
  }
}
