import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";

export async function GET(request: NextRequest) {
  try {
    // Get user session
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check if Discord channel exists and is active
    const channel = await prisma.channel.findFirst({
      where: {
        userId: session.user.id,
        type: "DISCORD",
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        accountId: true,
        lastSyncAt: true,
      },
    });

    return NextResponse.json({
      connected: !!channel,
      channel: channel || null,
    });
  } catch (error) {
    console.error("Error checking Discord status:", error);
    return NextResponse.json(
      { error: "Failed to check Discord status" },
      { status: 500 },
    );
  }
}
