/**
 * External Conversations API
 *
 * GET /api/v1/conversations - List conversations with filters
 *
 * Authentication: API Key (X-API-Key header)
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { withApiKey } from "@/lib/api/middleware/with-api-key";
import { decryptField } from "@/lib/integrations/gmail/gmail-encryption";

const listConversationsSchema = z.object({
  channelType: z
    .enum(["GMAIL", "SLACK", "DISCORD", "IMESSAGE", "MATRIX"])
    .optional(),
  unreadOnly: z.coerce.boolean().default(false),
  hasUnreadMessages: z.coerce.boolean().optional(),
  since: z.string().datetime().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().optional(),
});

/**
 * GET /api/v1/conversations
 * List conversations with optional filters
 */
export const GET = withApiKey(
  async (request: NextRequest, context) => {
    const { searchParams } = new URL(request.url);

    const parseResult = listConversationsSchema.safeParse({
      channelType: searchParams.get("channelType") || undefined,
      unreadOnly: searchParams.get("unreadOnly") || undefined,
      hasUnreadMessages: searchParams.get("hasUnreadMessages") || undefined,
      since: searchParams.get("since") || undefined,
      limit: searchParams.get("limit") || undefined,
      cursor: searchParams.get("cursor") || undefined,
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
      const conversations = await prisma.conversation.findMany({
        where: {
          userId: context.userId,
          ...(params.channelType && {
            channel: { type: params.channelType },
          }),
          ...(params.unreadOnly && { isRead: false }),
          ...(params.since && {
            lastMessageAt: { gte: new Date(params.since) },
          }),
        },
        take: params.limit,
        ...(params.cursor && {
          cursor: { id: params.cursor },
          skip: 1,
        }),
        orderBy: { lastMessageAt: "desc" },
        select: {
          id: true,
          title: true,
          isRead: true,
          lastMessageAt: true,
          externalId: true,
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
          messages: {
            take: 1,
            orderBy: { sentAt: "desc" },
            select: { content: true },
          },
        },
      });

      const nextCursor =
        conversations.length === params.limit
          ? conversations[conversations.length - 1]?.id
          : null;

      // Transform to cleaner output (decrypt Gmail fields)
      const data = await Promise.all(
        conversations.map(async (conv) => ({
          id: conv.id,
          title:
            conv.channel.type === "GMAIL"
              ? await decryptField(conv.title)
              : conv.title,
          isRead: conv.isRead,
          unreadCount: conv._count.messages,
          lastMessageAt: conv.lastMessageAt,
          lastMessagePreview:
            conv.messages[0]?.content?.substring(0, 100) || null,
          externalId: conv.externalId,
          channel: conv.channel,
        })),
      );

      return NextResponse.json({
        data,
        pagination: {
          nextCursor,
          hasMore: !!nextCursor,
        },
      });
    } catch (error) {
      console.error("[API v1] Conversations list error:", error);
      return NextResponse.json(
        { error: "Failed to fetch conversations" },
        { status: 500 },
      );
    }
  },
  ["conversations:read"],
);
