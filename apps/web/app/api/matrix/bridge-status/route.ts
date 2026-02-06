import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { z } from "zod";

// Accept lowercase bridge names and transform to uppercase
const bridgeTypes = [
  "IMESSAGE",
  "WHATSAPP",
  "DISCORD",
  "SLACK",
  "TELEGRAM",
  "SIGNAL",
  "GMAIL",
  "TWITTER",
  "GOOGLEMESSAGES",
  "GOOGLEVOICE",
  "LINKEDIN",
] as const;
type BridgeType = (typeof bridgeTypes)[number];

const updateStatusSchema = z.object({
  bridge: z
    .string()
    .transform((val) => val.toUpperCase() as BridgeType)
    .pipe(z.enum(bridgeTypes)),
  status: z.enum([
    "CONNECTED",
    "CONNECTING",
    "DISCONNECTED",
    "ERROR",
    "PAUSED",
  ]),
  error: z.string().optional(),
});

// GET - Get all bridge statuses for current user
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const bridges = await prisma.matrixBridge.findMany({
      where: { userId: session.user.id },
      select: {
        bridgeType: true,
        status: true,
        lastError: true,
        lastSyncAt: true,
        config: true,
      },
    });

    // Convert to a map for easier access
    const statusMap: Record<string, any> = {};
    for (const bridge of bridges) {
      statusMap[bridge.bridgeType.toLowerCase()] = {
        bridge: bridge.bridgeType.toLowerCase(),
        connected: bridge.status === "CONNECTED",
        status: bridge.status,
        error: bridge.lastError,
        lastSyncAt: bridge.lastSyncAt,
      };
    }

    return NextResponse.json({ bridges: statusMap });
  } catch (error) {
    console.error("[Bridge Status] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

// POST - Update bridge status
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { bridge, status, error } = updateStatusSchema.parse(body);

    // Upsert the bridge status
    const result = await prisma.matrixBridge.upsert({
      where: {
        userId_bridgeType: {
          userId: session.user.id,
          bridgeType: bridge,
        },
      },
      update: {
        status,
        lastError: error || null,
        lastSyncAt: status === "CONNECTED" ? new Date() : undefined,
      },
      create: {
        userId: session.user.id,
        bridgeType: bridge,
        status,
        lastError: error || null,
        lastSyncAt: status === "CONNECTED" ? new Date() : undefined,
      },
    });

    console.log(
      `[Bridge Status] Updated ${bridge} to ${status} for user ${session.user.id}`,
    );

    return NextResponse.json({
      bridge: result.bridgeType.toLowerCase(),
      connected: result.status === "CONNECTED",
      status: result.status,
      error: result.lastError,
    });
  } catch (error) {
    console.error("[Bridge Status] Error:", error);
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid request data", details: error.errors },
        { status: 400 },
      );
    }
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
