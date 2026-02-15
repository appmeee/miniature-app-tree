import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { createOpenClawClient } from "@/lib/integrations/openclaw/client";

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
        { error: "No active OpenClaw connection" },
        { status: 404 },
      );
    }

    const client = createOpenClawClient(connection.gatewayUrl, connection.webhookToken);
    const result = await client.testConnection();

    await prisma.openClawConnection.update({
      where: { userId: session.user.id },
      data: {
        lastConnectedAt: result.reachable ? new Date() : undefined,
        lastError: result.error,
      },
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("OpenClaw test error:", error);
    return NextResponse.json(
      { error: "Failed to test OpenClaw connection" },
      { status: 500 },
    );
  }
}
