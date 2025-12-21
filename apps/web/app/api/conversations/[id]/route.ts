import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db/prisma'
import { createTracker, getPerformanceHeaders, saveTrackerMetrics } from '@/lib/performance/tracker'

// Get a single conversation by ID - much faster than fetching all
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const perf = createTracker()

  try {
    const session = await perf.timeAsync('auth', 'api', () => auth())
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params

    // Handle Matrix room IDs
    let conversationId = id
    if (id.startsWith('matrix:')) {
      const matrixRoomId = id.replace('matrix:', '')
      const roomMapping = await perf.timeAsync(
        'db.matrixRoomMapping.findUnique',
        'db',
        () => prisma.matrixRoomMapping.findUnique({
          where: { matrixRoomId },
          select: { conversationId: true }
        })
      )
      if (!roomMapping) {
        // Matrix room not synced - return minimal data
        return NextResponse.json({
          conversation: {
            id,
            title: 'Matrix Room',
            channel: { type: 'matrix', name: 'Matrix' },
            metadata: { matrixRoomId }
          }
        })
      }
      conversationId = roomMapping.conversationId
    }

    // Fetch single conversation with minimal data needed
    const conversation = await perf.timeAsync(
      'db.conversation.findFirst',
      'db',
      () => prisma.conversation.findFirst({
        where: {
          id: conversationId,
          userId: session.user.id
        },
        select: {
          id: true,
          title: true,
          externalId: true,
          metadata: true,
          channel: {
            select: {
              type: true,
              name: true
            }
          }
        }
      })
    )

    if (!conversation) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
    }

    perf.printReport(`GET /api/conversations/${id}`)

    // Save metrics to database (async, don't await)
    saveTrackerMetrics(perf, {
      endpoint: '/api/conversations/[id]',
      method: 'GET',
      statusCode: 200,
      userId: session.user.id,
    })

    // Ensure matrixRoomId is in metadata for Matrix channels (for message sending)
    const metadata = conversation.metadata as { matrixRoomId?: string } | null
    const enrichedMetadata = {
      ...metadata,
      matrixRoomId: metadata?.matrixRoomId || (conversation.channel.type === 'MATRIX' ? conversation.externalId : undefined),
    }

    return NextResponse.json(
      {
        conversation: {
          id: conversation.id,
          title: conversation.title,
          channel: {
            type: conversation.channel.type.toLowerCase(),
            name: conversation.channel.name
          },
          metadata: enrichedMetadata,
          externalId: conversation.externalId
        }
      },
      { headers: getPerformanceHeaders(perf) }
    )
  } catch (error) {
    console.error('Single conversation API error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
