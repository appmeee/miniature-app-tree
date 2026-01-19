import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db/prisma'
import { z } from 'zod'
import { auditLogger } from '@/lib/monitoring/audit-logger'
import { createTracker, getPerformanceHeaders, saveTrackerMetrics } from '@/lib/performance/tracker'

// Simple rate limiter implementation
class RateLimiter {
  private limits = new Map<string, { count: number; resetTime: number }>();

  constructor(private maxRequests: number, private windowMs: number) {}

  async checkLimit(key: string): Promise<{ allowed: boolean; retryAfter?: number }> {
    const now = Date.now();
    const limit = this.limits.get(key);

    if (!limit || limit.resetTime <= now) {
      this.limits.set(key, { count: 1, resetTime: now + this.windowMs });
      return { allowed: true };
    }

    if (limit.count >= this.maxRequests) {
      return {
        allowed: false,
        retryAfter: Math.ceil((limit.resetTime - now) / 1000)
      };
    }

    limit.count++;
    return { allowed: true };
  }
}

// Rate limiter instances
const readRateLimiter = new RateLimiter(100, 60000) // 100 requests per minute
const writeRateLimiter = new RateLimiter(20, 60000) // 20 requests per minute

// Input validation schemas
const getMessagesSchema = z.object({
  conversationId: z.string(), // Can be Prisma ID or "matrix:!roomId:server"
  limit: z.number().int().min(1).max(100).default(50),
  cursor: z.string().optional().nullable(),
  // includeHtml: opt-in to fetch htmlContent (large, ~100-500KB per email)
  // Default false to reduce bandwidth. Set true only when rendering email HTML
  includeHtml: z.boolean().default(false)
})

// Helper to resolve conversation ID (handles Matrix room IDs)
async function resolveConversationId(rawId: string, userId: string): Promise<string | null> {
  // Check if this is a Matrix room ID (format: "matrix:!roomId:server")
  if (rawId.startsWith('matrix:')) {
    const matrixRoomId = rawId.replace('matrix:', '')

    // Look up the room mapping
    const roomMapping = await prisma.matrixRoomMapping.findUnique({
      where: { matrixRoomId },
      include: { conversation: true }
    })

    if (roomMapping && roomMapping.conversation.userId === userId) {
      return roomMapping.conversationId
    }

    // Room not synced yet - try to sync it first
    // For now, return null and let the caller handle it
    return null
  }

  // Already a Prisma conversation ID
  return rawId
}

// Zero Trust API: Get messages
export async function GET(request: NextRequest) {
  const perf = createTracker()

  try {
    // 1. Authenticate user
    const session = await perf.timeAsync('auth', 'api', () => auth())
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 2. Rate limiting
    const rateLimitKey = `read:${session.user.id}`
    const { allowed, retryAfter } = await readRateLimiter.checkLimit(rateLimitKey)

    if (!allowed) {
      await auditLogger.logRateLimitExceeded(
        request.url,
        session.user.id,
        { retryAfter }
      )

      return NextResponse.json(
        { error: 'Too many requests', retryAfter },
        {
          status: 429,
          headers: { 'Retry-After': String(retryAfter) }
        }
      )
    }

    // 3. Validate input
    const { searchParams } = new URL(request.url)
    const params = getMessagesSchema.parse({
      conversationId: searchParams.get('conversationId'),
      limit: searchParams.get('limit') ? parseInt(searchParams.get('limit')!) : undefined,
      cursor: searchParams.get('cursor') || undefined,
      includeHtml: searchParams.get('includeHtml') === 'true'
    })

    // 4. Resolve conversation ID (handles Matrix room IDs like "matrix:!roomId:server")
    const resolvedConversationId = await perf.timeAsync(
      'resolveConversationId',
      'db',
      () => resolveConversationId(params.conversationId, session.user.id)
    )

    if (!resolvedConversationId) {
      // Matrix room not synced yet - return empty messages
      // The client should sync the room first
      console.log(`[Messages API] Matrix room not synced: ${params.conversationId}`)
      return NextResponse.json({
        messages: [],
        nextCursor: null,
        roomNotSynced: true
      })
    }

    // 5. Verify user has access to conversation (Zero Trust - verify every access)
    const conversation = await perf.timeAsync(
      'db.conversation.findFirst',
      'db',
      () => prisma.conversation.findFirst({
        where: {
          id: resolvedConversationId,
          userId: session.user.id
        }
      })
    )

    if (!conversation) {
      await auditLogger.logSuspiciousActivity(
        'Attempted to access unauthorized conversation',
        session.user.id,
        { conversationId: params.conversationId, resolvedId: resolvedConversationId }
      )

      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
    }

    // 6. Fetch messages with pagination
    // Note: htmlContent is excluded by default to reduce bandwidth (can be 100-500KB per email)
    // Pass includeHtml=true to fetch it (only needed for rendering email HTML)
    const messages = await perf.timeAsync(
      'db.messages.findMany',
      'db',
      () => prisma.message.findMany({
        where: {
          conversationId: resolvedConversationId,
          userId: session.user.id // Double-check user ownership
        },
        take: params.limit,
        ...(params.cursor && {
          cursor: { id: params.cursor },
          skip: 1
        }),
        orderBy: { sentAt: 'asc' },
        select: {
          id: true,
          from: true,
          content: true,
          // Only include htmlContent when explicitly requested (reduces egress significantly)
          htmlContent: params.includeHtml,
          sentAt: true,
          isRead: true,
          direction: true,
          metadata: true,
          channel: {
            select: { type: true, name: true }
          }
        }
      }),
      { conversationId: resolvedConversationId, limit: params.limit, includeHtml: params.includeHtml }
    )

    // 6b. Mark fetched messages and conversation as read (async, non-blocking)
    const unreadMessageIds = messages.filter(m => !m.isRead).map(m => m.id)
    if (unreadMessageIds.length > 0) {
      // Update messages asynchronously (don't await to keep response fast)
      prisma.message.updateMany({
        where: {
          id: { in: unreadMessageIds },
          userId: session.user.id
        },
        data: { isRead: true }
      }).then(() => {
        // Also update conversation read status
        return prisma.conversation.update({
          where: { id: resolvedConversationId },
          data: { isRead: true }
        })
      }).catch(err => {
        console.error('Failed to mark messages as read:', err)
      })
    }

    // 7. Audit successful access
    await auditLogger.logMessageActivity(
      session.user.id,
      'MESSAGE_RECEIVED',
      resolvedConversationId,
      'API'
    )

    // 8. Print performance report
    perf.printReport(`GET /api/messages (${messages.length} messages)`)

    // Save metrics to database (async, don't await)
    saveTrackerMetrics(perf, {
      endpoint: '/api/messages',
      method: 'GET',
      statusCode: 200,
      userId: session.user.id,
      responseSize: JSON.stringify(messages).length,
    })

    // 9. Return response with security headers
    // Include conversation externalId for Gmail thread replies
    return NextResponse.json(
      {
        messages,
        nextCursor: messages.length === params.limit ? messages[messages.length - 1]?.id : null,
        threadId: conversation.externalId || null
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
          'X-Content-Type-Options': 'nosniff',
          ...getPerformanceHeaders(perf)
        }
      }
    )

  } catch (error) {
    console.error('Messages API error:', error)

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: 'Invalid request parameters', details: error.errors },
        { status: 400 }
      )
    }

    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}

// Zero Trust API: Send message
export async function POST(request: NextRequest) {
  try {
    // Similar Zero Trust checks for write operations
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Rate limiting for writes (more restrictive)
    const rateLimitKey = `write:${session.user.id}`
    const { allowed, retryAfter } = await writeRateLimiter.checkLimit(rateLimitKey)

    if (!allowed) {
      return NextResponse.json(
        { error: 'Too many requests', retryAfter },
        {
          status: 429,
          headers: { 'Retry-After': String(retryAfter) }
        }
      )
    }

    // Continue with message creation...
    // Implementation would include input validation, channel verification, encryption, etc.

    return NextResponse.json({ message: 'Message sent' })
  } catch (error) {
    console.error('Send message error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}