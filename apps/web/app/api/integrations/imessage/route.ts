import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { IMessageSyncService } from "@/lib/integrations/imessage/sync";
import { z } from "zod";

const syncSchema = z.object({
  action: z.literal("sync"),
  messages: z.array(
    z.object({
      id: z.string(),
      text: z.string(),
      date: z.string().or(z.date()).transform((d) => new Date(d)),
      isFromMe: z.boolean(),
      sender: z.string(),
      chatId: z.string(),
      attachments: z.array(z.string()).optional(),
    }),
  ),
  chats: z.array(
    z.object({
      id: z.string(),
      participants: z.array(z.string()),
      lastMessage: z.string().optional(),
      lastMessageDate: z.string().or(z.date()).transform((d) => new Date(d)).optional(),
    }),
  ),
});

const sendSchema = z.object({
  action: z.literal("send"),
  conversationId: z.string().min(1),
  recipient: z.string().min(1),
  message: z.string().min(1).max(10000),
});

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
      { error: "Failed to access iMessage" },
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
      case "sync": {
        const parsed = syncSchema.safeParse(body);
        if (!parsed.success) {
          return NextResponse.json(
            { error: "Invalid request", details: z.formatError(parsed.error) },
            { status: 400 },
          );
        }

        const result = await syncService.syncWithDesktop(
          parsed.data.messages,
          parsed.data.chats,
        );

        return NextResponse.json({
          success: true,
          result,
          timestamp: new Date().toISOString(),
        });
      }

      case "send": {
        const parsed = sendSchema.safeParse(body);
        if (!parsed.success) {
          return NextResponse.json(
            { error: "Invalid request", details: z.formatError(parsed.error) },
            { status: 400 },
          );
        }

        const sendResult = await syncService.sendMessage(
          parsed.data.conversationId,
          parsed.data.recipient,
          parsed.data.message,
        );

        return NextResponse.json(sendResult);
      }

      default:
        return NextResponse.json(
          { error: "Invalid action" },
          { status: 400 },
        );
    }
  } catch (error) {
    console.error("iMessage API error:", error);
    return NextResponse.json(
      { error: "Failed to process iMessage request" },
      { status: 500 },
    );
  }
}
