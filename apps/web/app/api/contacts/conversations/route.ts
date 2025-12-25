import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db/prisma'

/**
 * GET /api/contacts/conversations?contactId=xxx
 *
 * Find conversations associated with a contact by matching:
 * - Phone number (in conversation title or metadata)
 * - Contact name (exact and partial matches)
 * - Platform-specific identifiers
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const contactId = request.nextUrl.searchParams.get('contactId')
    if (!contactId) {
      return NextResponse.json({ error: 'Contact ID required' }, { status: 400 })
    }

    // Get the contact
    const contact = await prisma.contact.findUnique({
      where: { id: contactId, userId: session.user.id },
    })

    if (!contact) {
      return NextResponse.json({ error: 'Contact not found' }, { status: 404 })
    }

    const phone = (contact.metadata as Record<string, unknown>)?.phone as string | undefined
    const platforms = (contact.metadata as Record<string, unknown>)?.platforms as string[] | undefined
    const contactName = contact.name || ''

    // Build search conditions
    const orConditions: Array<Record<string, unknown>> = []

    // Search by phone number in title (multiple formats)
    if (phone) {
      const phoneDigits = phone.replace(/\D/g, '')
      // Try full phone number
      orConditions.push({ title: { contains: phoneDigits } })
      // Try with + prefix
      orConditions.push({ title: { contains: `+${phoneDigits}` } })
      // Try last 10 digits (without country code)
      if (phoneDigits.length > 10) {
        orConditions.push({ title: { contains: phoneDigits.slice(-10) } })
      }
    }

    // Extract phone from name if it looks like a phone number
    const phoneInName = contactName.match(/\+?(\d{10,15})/)
    if (phoneInName) {
      const digits = phoneInName[1]
      orConditions.push({ title: { contains: digits } })
      if (digits.length > 10) {
        orConditions.push({ title: { contains: digits.slice(-10) } })
      }
    }

    // Search by contact name in title
    if (contactName && contactName.length >= 2) {
      // Clean name - remove platform suffixes like "(iMessage)", "(WA)", "(Discord)"
      const cleanName = contactName
        .replace(/\s*\([^)]+\)\s*$/, '')
        .replace(/^discord_\d+$/i, '') // Skip discord IDs as names
        .trim()

      if (cleanName && cleanName.length >= 2 && !/^\d+$/.test(cleanName)) {
        orConditions.push({ title: { contains: cleanName, mode: 'insensitive' } })

        // For Discord-style names, also search externalId
        if (platforms?.includes('DISCORD')) {
          orConditions.push({ externalId: { contains: cleanName, mode: 'insensitive' } })
        }
      }
    }

    // For Discord contacts with ID-style names, search by the ID in metadata
    if (contactName.match(/^discord_\d+$/i)) {
      const discordId = contactName.replace(/^discord_/i, '')
      orConditions.push({ externalId: { contains: discordId } })
    }

    if (orConditions.length === 0) {
      return NextResponse.json({ conversations: [], contact })
    }

    // Find matching conversations
    const conversations = await prisma.conversation.findMany({
      where: {
        userId: session.user.id,
        OR: orConditions,
      },
      include: {
        channel: {
          select: {
            type: true,
            name: true,
          },
        },
        _count: {
          select: { messages: true },
        },
      },
      orderBy: { lastMessageAt: 'desc' },
      take: 10,
    })

    // Filter out system/bot conversations
    const filteredConversations = conversations.filter(conv => {
      const title = conv.title?.toLowerCase() || ''
      // Skip bridge bot rooms
      if (title.includes('bridge bot') || title.includes('bridgebot')) return false
      // Skip system rooms
      if (title === 'discord' || title === 'direct messages' || title === 'whatsapp') return false
      return true
    })

    // If platforms specified, prioritize matching platform conversations
    const sortedConversations = filteredConversations.sort((a, b) => {
      if (!platforms?.length) return 0
      const aMatches = platforms.includes(a.channel.type)
      const bMatches = platforms.includes(b.channel.type)
      if (aMatches && !bMatches) return -1
      if (!aMatches && bMatches) return 1
      return 0
    })

    return NextResponse.json({
      conversations: sortedConversations.map(conv => ({
        id: conv.id,
        title: conv.title,
        platform: conv.channel.type,
        channelName: conv.channel.name,
        messageCount: conv._count.messages,
        lastMessageAt: conv.lastMessageAt,
        metadata: conv.metadata,
      })),
      contact: {
        id: contact.id,
        name: contact.name,
        phone,
        platforms,
      },
    })
  } catch (error) {
    console.error('Error finding contact conversations:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
