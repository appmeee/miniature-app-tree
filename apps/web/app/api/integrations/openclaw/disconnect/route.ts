import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { auditLogger } from "@/lib/monitoring/audit-logger";

export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const connection = await prisma.openClawConnection.findUnique({
      where: { userId: session.user.id },
    });

    if (!connection) {
      return NextResponse.json({ error: "No OpenClaw connection found" }, { status: 404 });
    }

    await prisma.openClawConnection.update({
      where: { userId: session.user.id },
      data: {
        isActive: false,
        isVerified: false,
        verifiedAt: null,
        verificationMethod: null,
        verificationChallenge: null,
        webhookToken: "",
        tokenHash: null,
      },
    });

    await auditLogger.log({
      userId: session.user.id,
      action: "OPENCLAW_AGENT_DISCONNECTED",
      level: "SECURITY",
      message: "OpenClaw agent disconnected (kill switch)",
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("OpenClaw disconnect error:", error);
    return NextResponse.json(
      { error: "Failed to disconnect OpenClaw agent" },
      { status: 500 },
    );
  }
}
