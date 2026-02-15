import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { z } from "zod";
import { randomBytes } from "crypto";
import { encryptFast, hashData } from "@/lib/security/encryption";
import { auditLogger } from "@/lib/monitoring/audit-logger";

const connectSchema = z.object({
  gatewayUrl: z.string().url().max(512),
  webhookToken: z.string().min(8).max(512),
  riskAcknowledged: z.literal(true, {
    errorMap: () => ({ message: "Risk disclaimer must be acknowledged" }),
  }),
});

function generateChallenge(): string {
  return `appmeee-verify-${randomBytes(16).toString("hex")}`;
}

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const result = connectSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: result.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 },
      );
    }

    const { gatewayUrl, webhookToken } = result.data;

    const encryptedToken = encryptFast(webhookToken);
    const tokenHash = hashData(webhookToken);
    const challenge = generateChallenge();

    await prisma.openClawConnection.upsert({
      where: { userId: session.user.id },
      create: {
        userId: session.user.id,
        gatewayUrl,
        webhookToken: encryptedToken,
        tokenHash,
        isActive: true,
        isVerified: false,
        verificationChallenge: challenge,
        riskAcknowledgedAt: new Date(),
      },
      update: {
        gatewayUrl,
        webhookToken: encryptedToken,
        tokenHash,
        isActive: true,
        isVerified: false,
        verificationChallenge: challenge,
        verifiedAt: null,
        verificationMethod: null,
        riskAcknowledgedAt: new Date(),
        lastError: null,
      },
    });

    await auditLogger.log({
      userId: session.user.id,
      action: "OPENCLAW_AGENT_CONNECTED",
      level: "SECURITY",
      message: `OpenClaw agent connected at ${gatewayUrl} (pending verification)`,
    });

    return NextResponse.json({
      success: true,
      requiresVerification: true,
    });
  } catch (error) {
    console.error("OpenClaw connect error:", error);
    return NextResponse.json(
      { error: "Failed to connect OpenClaw agent" },
      { status: 500 },
    );
  }
}
