import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { ChannelType } from "@prisma/client";

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Check if Teams is connected for this user
    const channel = await prisma.channel.findFirst({
      where: {
        userId: session.user.id,
        type: ChannelType.TEAMS,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        accountId: true,
        createdAt: true,
      },
    });

    if (!channel) {
      return NextResponse.json({ connected: false });
    }

    return NextResponse.json({
      connected: true,
      account: channel.accountId,
      connectedAt: channel.createdAt,
    });
  } catch (error) {
    console.error("Error checking Teams status:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
