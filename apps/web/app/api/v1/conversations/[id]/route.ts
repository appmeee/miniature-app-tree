/**
 * Single Conversation API
 *
 * GET /api/v1/conversations/[id] - Get conversation with messages
 *
 * Authentication: API Key (X-API-Key header)
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { validateApiKey, hasScopes } from "@/lib/api/api-keys";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const querySchema = z.object({
  includeMessages: z.coerce.boolean().default(true),
  messageLimit: z.coerce.number().int().min(1).max(100).default(50),
});

/**
 * GET /api/v1/conversations/[id]
 * Get a single conversation with its messages
 */
export async function GET(
  request: NextRequest,
  routeContext: RouteContext,
): Promise<NextResponse> {
  // Validate API key
  const apiKey = request.headers.get("x-api-key");

  if (!apiKey) {
    return NextResponse.json(
      { error: "Missing API key. Include X-API-Key header." },
      { status: 401 },
    );
  }

  const keyData = await validateApiKey(apiKey);

  if (!keyData) {
    return NextResponse.json(
      { error: "Invalid or expired API key" },
      { status: 401 },
    );
  }

  // Check for both conversation and message scopes if including messages
  const { searchParams } = new URL(request.url);
  const includeMessages = searchParams.get("includeMessages") !== "false";

  const requiredScopes: ("conversations:read" | "messages:read")[] = [
    "conversations:read",
  ];
  if (includeMessages) {
    requiredScopes.push("messages:read");
  }

  if (!hasScopes(keyData.scopes, requiredScopes)) {
    const missing = requiredScopes.filter((s) => !keyData.scopes.includes(s));
    return NextResponse.json(
      {
        error: `Insufficient permissions. Missing scopes: ${missing.join(", ")}`,
      },
      { status: 403 },
    );
  }

  // Parse query params
  const parseResult = querySchema.safeParse({
    includeMessages: searchParams.get("includeMessages") || undefined,
    messageLimit: searchParams.get("messageLimit") || undefined,
  });

  if (!parseResult.success) {
    return NextResponse.json(
      {
        error: "Invalid parameters",
        details: z.flattenError(parseResult.error),
      },
      { status: 400 },
    );
  }

  const params = parseResult.data;
  const { id: conversationId } = await routeContext.params;

  try {
    // Get conversation with channel
    const conversation = await prisma.conversation.findFirst({
      where: {
        id: conversationId,
        userId: keyData.userId,
      },
      include: {
        channel: {
          select: { type: true, name: true },
        },
        _count: {
          select: {
            messages: {
              where: { isRead: false },
            },
          },
        },
      },
    });

    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found" },
        { status: 404 },
      );
    }

    // Get messages separately if requested
    let messages: Array<{
      id: string;
      from: string;
      content: string;
      sentAt: Date;
      isRead: boolean;
      direction: string;
    }> = [];
    let lastMessageContent: string | null = null;

    if (params.includeMessages) {
      messages = await prisma.message.findMany({
        where: { conversationId: conversation.id },
        take: params.messageLimit,
        orderBy: { sentAt: "desc" },
        select: {
          id: true,
          from: true,
          content: true,
          sentAt: true,
          isRead: true,
          direction: true,
        },
      });
      // Get last message content before reversing (first element is most recent)
      lastMessageContent = messages.length > 0 ? messages[0].content : null;
      messages.reverse(); // Return in chronological order
    } else {
      // Only fetch last message for preview when messages aren't included
      const lastMessage = await prisma.message.findFirst({
        where: { conversationId: conversation.id },
        orderBy: { sentAt: "desc" },
        select: { content: true },
      });
      lastMessageContent = lastMessage?.content ?? null;
    }

    // Transform response
    const data = {
      id: conversation.id,
      title: conversation.title,
      isRead: conversation.isRead,
      unreadCount: conversation._count.messages,
      lastMessageAt: conversation.lastMessageAt,
      lastMessagePreview: lastMessageContent?.substring(0, 100) ?? null,
      externalId: conversation.externalId,
      createdAt: conversation.createdAt,
      channel: conversation.channel,
      ...(params.includeMessages && { messages }),
    };

    return NextResponse.json({ data });
  } catch (error) {
    console.error("[API v1] Get conversation error:", error);
    return NextResponse.json(
      { error: "Failed to fetch conversation" },
      { status: 500 },
    );
  }
}
