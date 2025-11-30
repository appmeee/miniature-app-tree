import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authConfig } from '@/lib/auth/auth.config'
import { prisma } from '@/lib/db/prisma'
import { RateLimiter, createAuditLog } from '@/lib/security/session'
import { z } from 'zod'

// Rate limiter instances
const readRateLimiter = new RateLimiter(100, 60000) // 100 requests per minute
const writeRateLimiter = new RateLimiter(20, 60000) // 20 requests per minute

// Input validation schemas
const getMessagesSchema = z.object({
  conversationId: z.string().uuid(),
  limit: z.number().int().min(1).max(100).default(50),
  cursor: z.string().optional()
})

// Zero Trust API: Get messages
export async function GET(request: NextRequest) {
  try {
    // 1. Authenticate user
    const session = await getServerSession(authConfig)
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // 2. Rate limiting
    const rateLimitKey = `read:${session.user.id}`
    const { allowed, retryAfter } = await readRateLimiter.checkLimit(rateLimitKey)

    if (!allowed) {
      await createAuditLog(
        session.user.id,
        'READ_MESSAGES_RATE_LIMITED',
        request.url,
        request.headers.get('x-forwarded-for') || 'unknown',
        request.headers.get('user-agent') || 'unknown',
        false,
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
      cursor: searchParams.get('cursor')
    })

    // 4. Verify user has access to conversation (Zero Trust - verify every access)
    const conversation = await prisma.conversation.findFirst({
      where: {
        id: params.conversationId,
        userId: session.user.id
      }
    })

    if (!conversation) {
      await createAuditLog(
        session.user.id,
        'READ_MESSAGES_UNAUTHORIZED',
        request.url,
        request.headers.get('x-forwarded-for') || 'unknown',
        request.headers.get('user-agent') || 'unknown',
        false,
        { conversationId: params.conversationId }
      )

      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
    }

    // 5. Fetch messages with pagination
    const messages = await prisma.message.findMany({
      where: {
        conversationId: params.conversationId,
        userId: session.user.id // Double-check user ownership
      },
      take: params.limit,
      ...(params.cursor && {
        cursor: { id: params.cursor },
        skip: 1
      }),
      orderBy: { sentAt: 'desc' },
      select: {
        id: true,
        from: true,
        content: true,
        sentAt: true,
        isRead: true,
        direction: true,
        channel: {
          select: { type: true, name: true }
        }
      }
    })

    // 6. Audit successful access
    await createAuditLog(
      session.user.id,
      'READ_MESSAGES_SUCCESS',
      request.url,
      request.headers.get('x-forwarded-for') || 'unknown',
      request.headers.get('user-agent') || 'unknown',
      true,
      { conversationId: params.conversationId, messageCount: messages.length }
    )

    // 7. Return response with security headers
    return NextResponse.json(
      {
        messages,
        nextCursor: messages.length === params.limit ? messages[messages.length - 1].id : null
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
          'X-Content-Type-Options': 'nosniff'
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
    const session = await getServerSession(authConfig)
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