import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db/prisma'
import { createTracker, getPerformanceHeaders, saveTrackerMetrics } from '@/lib/performance/tracker'

// Get all conversations for inbox view
export async function GET(request: NextRequest) {
  const perf = createTracker()

  try {
    // Time auth check
    const session = await perf.timeAsync('auth', 'api', () => auth())
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Time database query
    const conversations = await perf.timeAsync(
      'db.conversations.findMany',
      'db',
      () => prisma.conversation.findMany({
        where: {
          userId: session.user.id,
          channel: {
            isActive: true
          }
        },
        select: {
          id: true,
          title: true,
          externalId: true, // Include for Matrix room ID fallback
          metadata: true,
          createdAt: true,
          channel: {
            select: {
              id: true,
              type: true,
              name: true,
            }
          },
          messages: {
            take: 1,
            orderBy: { sentAt: 'desc' },
            select: {
              id: true,
              from: true,
              content: true,
              htmlContent: true,
              sentAt: true,
              isRead: true,
              direction: true
            }
          },
          _count: {
            select: {
              messages: {
                where: { isRead: false }
              }
            }
          }
        },
        orderBy: {
          lastMessageAt: 'desc'
        }
      }),
      { userId: session.user.id }
    )

    // Time formatting
    const endFormat = perf.start('format.conversations', 'api')
    const formattedConversations = conversations.map((conv: typeof conversations[number]) => {
      const metadata = conv.metadata as { bridgeType?: string; matrixRoomId?: string } | null
      const bridgeType = metadata?.bridgeType?.toLowerCase()
      const channel = bridgeType || conv.channel.type.toLowerCase()

      // Ensure matrixRoomId is in metadata for message sending
      // Use externalId as fallback for older conversations
      const enrichedMetadata = {
        ...metadata,
        matrixRoomId: metadata?.matrixRoomId || (conv.channel.type === 'MATRIX' ? conv.externalId : undefined),
      }

      return {
        id: conv.id,
        channel,
        channelName: conv.channel.name,
        from: conv.messages[0]?.from || conv.title,
        subject: conv.title,
        preview: conv.messages[0]?.content || 'No messages yet',
        htmlContent: conv.messages[0]?.htmlContent || null,
        timestamp: conv.messages[0]?.sentAt || conv.createdAt,
        unread: conv._count.messages > 0,
        unreadCount: conv._count.messages,
        metadata: enrichedMetadata,
        externalId: conv.externalId, // Include for direct access
      }
    })
    endFormat()

    // Print performance report
    perf.printReport('GET /api/conversations')

    // Save metrics to database (async, don't await)
    saveTrackerMetrics(perf, {
      endpoint: '/api/conversations',
      method: 'GET',
      statusCode: 200,
      userId: session.user.id,
      responseSize: JSON.stringify(formattedConversations).length,
    })

    return NextResponse.json(
      { conversations: formattedConversations },
      { headers: getPerformanceHeaders(perf) }
    )
  } catch (error) {
    console.error('Conversations API error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
