import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";

export async function POST(_request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Delete the iMessage channel for this user (if any)
    const deletedChannel = await prisma.channel.deleteMany({
      where: {
        userId: session.user.id,
        type: "IMESSAGE",
      },
    });

    // Also update/delete the MatrixBridge record for iMessage
    const deletedBridge = await prisma.matrixBridge.deleteMany({
      where: {
        userId: session.user.id,
        bridgeType: "IMESSAGE",
      },
    });

    if (deletedChannel.count === 0 && deletedBridge.count === 0) {
      return NextResponse.json(
        { error: "No iMessage connection found" },
        { status: 404 },
      );
    }

    console.log(
      `[iMessage] Disconnected for user ${session.user.id} (channel: ${deletedChannel.count}, bridge: ${deletedBridge.count})`,
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("iMessage disconnect error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Disconnect failed" },
      { status: 500 },
    );
  }
}
