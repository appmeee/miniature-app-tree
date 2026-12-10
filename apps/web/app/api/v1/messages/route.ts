/**
 * External Messages API
 *
 * GET  /api/v1/messages - List messages (with filters)
 * POST /api/v1/messages - Send a message
 *
 * Authentication: API Key (X-API-Key header)
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { withApiKey } from "@/lib/api/middleware/with-api-key";

// Rate limiting per API key
const rateLimits = new Map<string, { count: number; resetTime: number }>();

function checkRateLimit(keyId: string, maxRequests = 100): boolean {
  const now = Date.now();
  const windowMs = 60000; // 1 minute
  const limit = rateLimits.get(keyId);

  if (!limit || limit.resetTime <= now) {
    rateLimits.set(keyId, { count: 1, resetTime: now + windowMs });
    return true;
  }

  if (limit.count >= maxRequests) {
    return false;
  }

  limit.count++;
  return true;
}

const listMessagesSchema = z.object({
  conversationId: z.string().optional(),
  channelType: z
    .enum(["GMAIL", "SLACK", "DISCORD", "IMESSAGE", "MATRIX"])
    .optional(),
  since: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().optional(),
  unreadOnly: z.coerce.boolean().default(false),
});

const sendMessageSchema = z.object({
  conversationId: z.string(),
  content: z.string().min(1).max(10000),
  channelType: z
    .enum(["GMAIL", "SLACK", "DISCORD", "IMESSAGE", "MATRIX"])
    .optional(),
});

/**
 * GET /api/v1/messages
 * List messages with optional filters
 */
export const GET = withApiKey(
  async (request: NextRequest, context) => {
    // Rate limit check
    if (!checkRateLimit(context.keyId)) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Max 100 requests per minute." },
        { status: 429, headers: { "Retry-After": "60" } },
      );
    }

    const { searchParams } = new URL(request.url);

    const parseResult = listMessagesSchema.safeParse({
      conversationId: searchParams.get("conversationId") || undefined,
      channelType: searchParams.get("channelType") || undefined,
      since: searchParams.get("since") || undefined,
      limit: searchParams.get("limit") || undefined,
      cursor: searchParams.get("cursor") || undefined,
      unreadOnly: searchParams.get("unreadOnly") || undefined,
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

    try {
      const messages = await prisma.message.findMany({
        where: {
          userId: context.userId,
          ...(params.conversationId && {
            conversationId: params.conversationId,
          }),
          ...(params.channelType && {
            channel: { type: params.channelType },
          }),
          ...(params.since && {
            sentAt: { gte: new Date(params.since) },
          }),
          ...(params.unreadOnly && { isRead: false }),
        },
        take: params.limit,
        ...(params.cursor && {
          cursor: { id: params.cursor },
          skip: 1,
        }),
        orderBy: { sentAt: "desc" },
        select: {
          id: true,
          from: true,
          content: true,
          sentAt: true,
          isRead: true,
          direction: true,
          conversationId: true,
          channel: {
            select: { type: true, name: true },
          },
        },
      });

      const nextCursor =
        messages.length === params.limit
          ? messages[messages.length - 1]?.id
          : null;

      return NextResponse.json({
        data: messages,
        pagination: {
          nextCursor,
          hasMore: !!nextCursor,
        },
      });
    } catch (error) {
      console.error("[API v1] Messages list error:", error);
      return NextResponse.json(
        { error: "Failed to fetch messages" },
        { status: 500 },
      );
    }
  },
  ["messages:read"],
);

/**
 * POST /api/v1/messages
 * Send a new message
 */
export const POST = withApiKey(
  async (request: NextRequest, context) => {
    // Stricter rate limit for writes
    if (!checkRateLimit(context.keyId, 20)) {
      return NextResponse.json(
        { error: "Rate limit exceeded. Max 20 write requests per minute." },
        { status: 429, headers: { "Retry-After": "60" } },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const parseResult = sendMessageSchema.safeParse(body);
    if (!parseResult.success) {
      return NextResponse.json(
        {
          error: "Invalid request body",
          details: z.flattenError(parseResult.error),
        },
        { status: 400 },
      );
    }

    const { conversationId, content } = parseResult.data;

    try {
      // Verify conversation belongs to user
      const conversation = await prisma.conversation.findFirst({
        where: {
          id: conversationId,
          userId: context.userId,
        },
        include: {
          channel: true,
        },
      });

      if (!conversation) {
        return NextResponse.json(
          { error: "Conversation not found" },
          { status: 404 },
        );
      }

      // Create the outbound message record
      const externalId = `api-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      const message = await prisma.message.create({
        data: {
          userId: context.userId,
          channelId: conversation.channelId,
          conversationId: conversation.id,
          externalId,
          from: context.user.email || context.user.name || "User",
          content,
          direction: "OUTBOUND",
          sentAt: new Date(),
          isRead: true,
        },
        select: {
          id: true,
          from: true,
          content: true,
          sentAt: true,
          direction: true,
          conversationId: true,
        },
      });

      // TODO: Actually send via platform (Discord, Slack, Gmail, etc.)
      // This would dispatch to the appropriate integration client
      // For now, we just record the message

      return NextResponse.json(
        {
          data: message,
          status: "queued",
          message: "Message recorded. Platform delivery pending integration.",
        },
        { status: 201 },
      );
    } catch (error) {
      console.error("[API v1] Send message error:", error);
      return NextResponse.json(
        { error: "Failed to send message" },
        { status: 500 },
      );
    }
  },
  ["messages:write"],
);
