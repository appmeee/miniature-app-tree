import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { ChannelType } from "@prisma/client";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const channel = await prisma.channel.findFirst({
      where: {
        userId: session.user.id,
        type: ChannelType.OUTLOOK,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        accountId: true,
        lastSyncAt: true,
        isActive: true,
      },
    });

    if (!channel) {
      return NextResponse.json({
        connected: false,
      });
    }

    return NextResponse.json({
      connected: true,
      username: channel.accountId,
      name: channel.name,
      lastSyncAt: channel.lastSyncAt,
    });
  } catch (error) {
    console.error("Outlook status error:", error);
    return NextResponse.json(
      { error: "Failed to get status" },
      { status: 500 },
    );
  }
}
