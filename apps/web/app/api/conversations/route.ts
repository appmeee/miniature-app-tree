import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db/prisma'

// Get all conversations for inbox view
export async function GET(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Fetch all conversations with latest message
    const conversations = await prisma.conversation.findMany({
      where: {
        userId: session.user.id,
        channel: {
          isActive: true
        }
      },
      include: {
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
    })

    // Format conversations for inbox
    const formattedConversations = conversations.map((conv: typeof conversations[number]) => {
      // For Matrix bridge rooms, use bridgeType from metadata for filtering
      const metadata = conv.metadata as { bridgeType?: string } | null
      const bridgeType = metadata?.bridgeType?.toLowerCase()

      // Use bridgeType if available (for bridged conversations), otherwise use channel type
      const channel = bridgeType || conv.channel.type.toLowerCase()

      return {
        id: conv.id,
        channel,
        channelName: conv.channel.name,
        from: conv.messages[0]?.from || conv.title,
        subject: conv.title,
        preview: conv.messages[0]?.content || 'No messages yet',
        timestamp: conv.messages[0]?.sentAt || conv.createdAt,
        unread: conv._count.messages > 0,
        unreadCount: conv._count.messages,
        metadata: conv.metadata
      }
    })

    return NextResponse.json({ conversations: formattedConversations })
  } catch (error) {
    console.error('Conversations API error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}