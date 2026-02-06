import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { IMessageSyncService } from "@/lib/integrations/imessage/sync";

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Get query parameters
    const { searchParams } = new URL(req.url);
    const action = searchParams.get("action");

    switch (action) {
      case "status": {
        // Check database for iMessage channel to determine connection status
        const channel = await prisma.channel.findFirst({
          where: {
            userId: session.user.id,
            type: "IMESSAGE",
          },
        });

        return NextResponse.json({
          connected: channel !== null,
          username: channel?.name || undefined,
        });
      }

      default:
        return NextResponse.json({
          available: true,
          requiresDesktop: true,
          platform: process.platform,
        });
    }
  } catch (error) {
    console.error("iMessage API error:", error);
    return NextResponse.json(
      {
        error: "Failed to access iMessage",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { action } = body;

    const syncService = new IMessageSyncService(session.user.id);

    switch (action) {
      case "sync":
        // Sync messages from desktop
        const { messages, chats } = body;

        if (!messages || !chats) {
          return NextResponse.json(
            {
              error: "Missing required fields: messages, chats",
            },
            { status: 400 },
          );
        }

        const result = await syncService.syncWithDesktop(messages, chats);

        return NextResponse.json({
          success: true,
          result,
          timestamp: new Date().toISOString(),
        });

      case "send":
        // Send message through desktop
        const { conversationId, recipient, message } = body;

        if (!conversationId || !recipient || !message) {
          return NextResponse.json(
            {
              error:
                "Missing required fields: conversationId, recipient, message",
            },
            { status: 400 },
          );
        }

        const sendResult = await syncService.sendMessage(
          conversationId,
          recipient,
          message,
        );

        return NextResponse.json(sendResult);

      default:
        return NextResponse.json(
          {
            error: "Invalid action",
          },
          { status: 400 },
        );
    }
  } catch (error) {
    console.error("iMessage API error:", error);
    return NextResponse.json(
      {
        error: "Failed to process iMessage request",
        message: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
