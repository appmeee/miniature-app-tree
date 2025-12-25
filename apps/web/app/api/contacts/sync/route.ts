import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/db/prisma'
import { SlackClient } from '@/lib/integrations/slack/client'

/**
 * POST /api/contacts/sync
 *
 * Comprehensive contact sync from multiple sources:
 * 1. All conversations (represents actual contacts)
 * 2. Message senders
 * 3. Slack workspace members
 */
export async function POST(request: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Parse sender info and deduplicate
    const senderMap = new Map<string, {
      name: string
      email: string | null
      phone: string | null
      platforms: Set<string>
      avatarUrl: string | null
    }>()

    // === Source 1: Conversations (primary source - these ARE the contacts) ===
    // IMPORTANT: Exclude GMAIL - emails are not contacts, just senders
    const conversations = await prisma.conversation.findMany({
      where: {
        userId: session.user.id,
        channel: {
          type: { not: 'GMAIL' }  // Exclude email conversations
        }
      },
      select: {
        id: true,
        title: true,
        metadata: true,
        channel: {
          select: { type: true },
        },
      },
    })

    for (const conv of conversations) {
      // Skip system/bot conversations
      if (conv.title?.toLowerCase().includes('bot')) continue

      // Skip Slack channels (they're not people!)
      // Channels start with # or are public/private channels
      if (conv.title?.startsWith('#')) continue

      // Parse participants from metadata (stored as members array)
      const metadata = conv.metadata as Record<string, unknown> | null
      const participants = (metadata?.members as Array<{ userId?: string; displayName?: string }>) || null

      // Skip Slack channels based on metadata type
      const convType = metadata?.type as string | undefined
      if (convType === 'channel' || convType === 'public_channel' || convType === 'private_channel') {
        continue
      }

      // Get avatar from metadata if available
      const avatarUrl = (metadata?.avatarUrl as string) || null

      // Get platform from channel type or metadata bridgeType
      const channelPlatform = conv.channel.type
      const bridgeType = metadata?.bridgeType as string | undefined

      // For Matrix-bridged conversations, parse phone/username from title
      // e.g., "+17548021577 (iMessage)" or "username (Discord)"
      if (conv.title) {
        const phoneMatch = conv.title.match(/^\+?(\d{10,15})/)
        const platformMatch = conv.title.match(/\((\w+)\)/)
        const platform = platformMatch?.[1]?.toUpperCase() || bridgeType || channelPlatform

        // Clean name - remove platform suffix and phone prefix
        let name = conv.title
          .replace(/\s*\([^)]+\)\s*$/, '') // Remove (Platform) suffix
          .replace(/^[\d+\-\s]+/, '') // Remove phone prefix
          .trim()

        // If name is empty after cleaning, use the original title
        if (!name) name = conv.title.replace(/\s*\([^)]+\)\s*$/, '').trim()

        // For phone numbers, use them as the key
        if (phoneMatch) {
          const phone = `+${phoneMatch[1].replace(/\D/g, '')}`
          const key = phone

          if (senderMap.has(key)) {
            const existing = senderMap.get(key)!
            existing.platforms.add(platform)
            if (name && name.length > 2 && (!existing.name || name.length > existing.name.length)) {
              existing.name = name
            }
          } else {
            senderMap.set(key, {
              name: name || phone,
              email: null,
              phone,
              platforms: new Set([platform]),
              avatarUrl,
            })
          }
        } else if (name && name.length >= 2) {
          // Non-phone contact
          const key = name.toLowerCase()

          if (senderMap.has(key)) {
            const existing = senderMap.get(key)!
            existing.platforms.add(platform)
          } else {
            senderMap.set(key, {
              name,
              email: null,
              phone: null,
              platforms: new Set([platform]),
              avatarUrl,
            })
          }
        }
      }

      // Also process explicit participants array (from metadata.members)
      if (participants && Array.isArray(participants)) {
        for (const participant of participants) {
          const participantName = participant?.displayName || participant?.userId
          if (!participantName || participantName === 'Unknown') continue

          // Skip bot users
          if (participantName.includes('bot:')) continue

          const key = participantName.toLowerCase()
          const platform = bridgeType || channelPlatform
          if (!senderMap.has(key)) {
            senderMap.set(key, {
              name: participantName,
              email: null,
              phone: null,
              platforms: new Set([platform]),
              avatarUrl: null,
            })
          } else {
            senderMap.get(key)!.platforms.add(platform)
          }
        }
      }
    }

    // === Source 2: Messages (for additional contacts not in conversations) ===
    // IMPORTANT: Exclude GMAIL - emails are not contacts
    const messages = await prisma.message.findMany({
      where: {
        userId: session.user.id,
        direction: 'INBOUND',
        channel: {
          type: { not: 'GMAIL' }  // Exclude email senders
        }
      },
      select: {
        from: true,
        channel: {
          select: { type: true }
        }
      },
      distinct: ['from'],
    })

    for (const msg of messages) {
      const from = msg.from
      if (!from || from === 'Unknown' || from === 'System') continue

      // Skip anything that looks like an email address or newsletter
      if (from.includes('@') || from.includes('<')) continue

      // Skip promotional/newsletter patterns
      if (from.match(/newsletter|update|digest|notification|noreply|no-reply/i)) continue

      const name = from.trim()

      // Skip if name is too short or looks like spam/promotional
      if (!name || name.length < 2) continue
      if (name.match(/^[A-Z]{2,3}$/)) continue  // Skip initials like "LC", "LN"

      const key = name.toLowerCase()

      if (senderMap.has(key)) {
        const existing = senderMap.get(key)!
        existing.platforms.add(msg.channel.type)
        if (name.length > existing.name.length) {
          existing.name = name
        }
      } else {
        senderMap.set(key, {
          name,
          email: null,
          phone: null,
          platforms: new Set([msg.channel.type]),
          avatarUrl: null,
        })
      }
    }

    // === Source 3: Slack workspace members ===
    try {
      const slackChannel = await prisma.channel.findFirst({
        where: {
          userId: session.user.id,
          type: 'SLACK',
          isActive: true,
        },
      })

      if (slackChannel) {
        const slackClient = new SlackClient(session.user.id)
        await slackClient.initialize()

        // Get DM channels which represent actual contacts
        const channels = await slackClient.listChannels()
        const dmChannels = channels.filter(c => c.is_im)

        // Get user info for DM contacts
        const userIds = dmChannels.map(c => (c as unknown as { user?: string }).user).filter(Boolean) as string[]
        if (userIds.length > 0) {
          const userInfo = await slackClient.getUsersInfo(userIds)

          for (const [, user] of Object.entries(userInfo)) {
            if (!user || user.is_bot) continue

            const name = user.real_name || user.name || user.profile?.real_name
            if (!name) continue

            const key = name.toLowerCase()
            const avatarUrl = user.profile?.image_72 || user.profile?.image_48

            if (senderMap.has(key)) {
              senderMap.get(key)!.platforms.add('SLACK')
              if (avatarUrl && !senderMap.get(key)!.avatarUrl) {
                senderMap.get(key)!.avatarUrl = avatarUrl
              }
            } else {
              senderMap.set(key, {
                name,
                email: user.profile?.email || null,
                phone: null,
                platforms: new Set(['SLACK']),
                avatarUrl,
              })
            }
          }
        }
      }
    } catch (err) {
      console.error('Failed to sync Slack contacts:', err)
      // Continue with other sources
    }

    // Upsert contacts
    let created = 0
    let updated = 0
    let skipped = 0

    for (const [key, sender] of senderMap) {
      try {
        // Skip if no valid name
        if (!sender.name || sender.name.length < 2) {
          skipped++
          continue
        }

        const metadata = {
          platforms: Array.from(sender.platforms),
          phone: sender.phone,
          autoCreated: true,
          syncedAt: new Date().toISOString(),
        }

        // Try to find existing contact by phone, email, or name
        let existing = null

        if (sender.phone) {
          // First try by phone in metadata
          existing = await prisma.contact.findFirst({
            where: {
              userId: session.user.id,
              metadata: { path: ['phone'], equals: sender.phone },
            }
          })
        }

        if (!existing && sender.email) {
          existing = await prisma.contact.findUnique({
            where: {
              userId_email: {
                userId: session.user.id,
                email: sender.email,
              }
            }
          })
        }

        if (!existing) {
          // Try by name match
          existing = await prisma.contact.findFirst({
            where: {
              userId: session.user.id,
              name: { equals: sender.name, mode: 'insensitive' },
            }
          })
        }

        if (existing) {
          // Update existing contact
          const existingMeta = (existing.metadata as Record<string, unknown>) || {}
          const existingPlatforms = new Set<string>((existingMeta.platforms as string[]) || [])
          sender.platforms.forEach(p => existingPlatforms.add(p))
          const existingPhone = (existingMeta.phone as string | null) || null

          await prisma.contact.update({
            where: { id: existing.id },
            data: {
              name: sender.name.length > (existing.name?.length || 0) ? sender.name : existing.name,
              avatarUrl: sender.avatarUrl || existing.avatarUrl,
              metadata: {
                ...existingMeta,
                platforms: Array.from(existingPlatforms),
                phone: sender.phone || existingPhone,
                lastSyncedAt: new Date().toISOString(),
              }
            }
          })
          updated++
        } else {
          // Create new contact
          await prisma.contact.create({
            data: {
              userId: session.user.id,
              name: sender.name,
              email: sender.email,
              avatarUrl: sender.avatarUrl,
              metadata,
            }
          })
          created++
        }
      } catch (err) {
        console.error(`Failed to upsert contact ${key}:`, err)
        skipped++
      }
    }

    return NextResponse.json({
      success: true,
      stats: {
        created,
        updated,
        skipped,
        total: senderMap.size,
      }
    })
  } catch (error) {
    console.error('Contact sync error:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
