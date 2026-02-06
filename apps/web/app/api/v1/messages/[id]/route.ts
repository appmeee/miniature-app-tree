/**
 * Single Message API
 *
 * GET /api/v1/messages/[id] - Get a single message
 *
 * Authentication: API Key (X-API-Key header)
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db/prisma';

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/v1/messages/[id]
 * Get a single message by ID
 */
export async function GET(
  request: NextRequest,
  routeContext: RouteContext
): Promise<NextResponse> {
  // Manually apply withApiKey logic since we need route params
  const apiKey = request.headers.get('x-api-key');

  if (!apiKey) {
    return NextResponse.json(
      { error: 'Missing API key. Include X-API-Key header.' },
      { status: 401 }
    );
  }

  const { validateApiKey, hasScopes } = await import('@/lib/api/api-keys');
  const keyData = await validateApiKey(apiKey);

  if (!keyData) {
    return NextResponse.json(
      { error: 'Invalid or expired API key' },
      { status: 401 }
    );
  }

  if (!hasScopes(keyData.scopes, ['messages:read'])) {
    return NextResponse.json(
      { error: 'Insufficient permissions. Missing scope: messages:read' },
      { status: 403 }
    );
  }

  const { id: messageId } = await routeContext.params;

  try {
    const message = await prisma.message.findFirst({
      where: {
        id: messageId,
        userId: keyData.userId,
      },
      select: {
        id: true,
        from: true,
        content: true,
        htmlContent: true,
        sentAt: true,
        isRead: true,
        direction: true,
        conversationId: true,
        metadata: true,
        channel: {
          select: { type: true, name: true },
        },
        conversation: {
          select: {
            id: true,
            title: true,
            externalId: true,
          },
        },
      },
    });

    if (!message) {
      return NextResponse.json(
        { error: 'Message not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({ data: message });
  } catch (error) {
    console.error('[API v1] Get message error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch message' },
      { status: 500 }
    );
  }
}
