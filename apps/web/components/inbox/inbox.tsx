'use client'

import React, { useEffect, useState, useMemo, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { format, isToday, isYesterday, startOfHour } from 'date-fns'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { designSystem as ds } from '@/lib/design-system'
import { toast } from 'sonner'
import { useMatrixCore } from '@/components/providers/matrix/core-provider'
import {
  MessageSquare,
  ChevronDown,
  ChevronRight,
  Clock,
  Star,
  Archive,
  Sparkles,
  Bell,
  Users,
  ShoppingBag,
  Hash,
  Zap,
  Mail
} from 'lucide-react'
import {
  GmailIcon,
  SlackIcon,
  DiscordIcon,
  IMessageIcon,
  WhatsAppIcon,
  SignalIcon,
} from '@/components/icons/channel-icons'

// Message interface with smart categorization
interface UnifiedMessage {
  id: string
  conversationId: string
  platform: 'discord' | 'slack' | 'gmail' | 'imessage' | 'whatsapp' | 'signal' | 'matrix'
  from: {
    name: string
    email?: string
    avatar?: string
  }
  subject?: string
  content: string
  timestamp: Date | string
  isRead: boolean
  // Smart categorization
  category: 'important' | 'updates' | 'social' | 'promotions' | 'forums'
  priority: 1 | 2 | 3 | 4 | 5 // 1 = highest
  tags?: string[]
  // Actions
  isStarred?: boolean
  isArchived?: boolean
  attachments?: number
  // Matrix specific
  metadata?: {
    matrixRoomId?: string
  }
}

// Platform configuration
const platformConfig = {
  discord: { icon: DiscordIcon, color: ds.colors.platforms.discord.base },
  slack: { icon: SlackIcon, color: ds.colors.platforms.slack.base },
  gmail: { icon: GmailIcon, color: ds.colors.platforms.gmail.base },
  imessage: { icon: IMessageIcon, color: ds.colors.platforms.imessage.base },
  whatsapp: { icon: WhatsAppIcon, color: ds.colors.platforms.whatsapp.base },
  signal: { icon: SignalIcon, color: ds.colors.platforms.signal.base },
  matrix: { icon: MessageSquare, color: ds.colors.platforms.matrix.base },
}

// Smart category configuration
const categoryConfig = {
  important: {
    label: 'Important',
    icon: Sparkles,
    color: ds.colors.semantic.error.base,
    bg: 'rgba(239, 68, 68, 0.1)',
    description: 'Urgent messages requiring attention'
  },
  updates: {
    label: 'Updates',
    icon: Bell,
    color: ds.colors.semantic.info.base,
    bg: 'rgba(59, 130, 246, 0.1)',
    description: 'System updates and notifications'
  },
  social: {
    label: 'Social',
    icon: Users,
    color: ds.colors.semantic.success.base,
    bg: 'rgba(16, 185, 129, 0.1)',
    description: 'Personal conversations'
  },
  promotions: {
    label: 'Promotions',
    icon: ShoppingBag,
    color: ds.colors.semantic.warning.base,
    bg: 'rgba(245, 158, 11, 0.1)',
    description: 'Marketing and deals'
  },
  forums: {
    label: 'Forums',
    icon: Hash,
    color: ds.colors.brand[500],
    bg: ds.colors.platforms.discord.bg,
    description: 'Community discussions'
  }
}

// View modes
type ViewMode = 'timeline' | 'priority' | 'category'

// Convert Matrix mxc:// URL to authenticated HTTP URL
function mxcToHttp(
  mxcUrl: string | undefined,
  accessToken?: string | null,
  homeserver: string = 'http://localhost:8008'
): string | undefined {
  if (!mxcUrl || !mxcUrl.startsWith('mxc://')) return undefined
  const parts = mxcUrl.replace('mxc://', '').split('/')
  if (parts.length < 2) return undefined
  const [server, mediaId] = parts
  // Use authenticated media endpoint (Matrix 1.11+) which requires access token
  const baseUrl = `${homeserver}/_matrix/client/v1/media/thumbnail/${server}/${mediaId}?width=80&height=80`
  if (accessToken) {
    return `${baseUrl}&access_token=${encodeURIComponent(accessToken)}`
  }
  return baseUrl
}

interface InboxProps {
  onSelectConversation?: (id: string) => void
  selectedId?: string
  className?: string
  selectedChannel?: string
  onChannelCountsChange?: (counts: Record<string, number>) => void
}

export const Inbox = React.memo(function Inbox({
  onSelectConversation,
  selectedId,
  className,
  selectedChannel = 'all',
  onChannelCountsChange
}: InboxProps) {
  const [messages, setMessages] = useState<UnifiedMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [viewMode, setViewMode] = useState<ViewMode>('timeline')
  const [expandedHours, setExpandedHours] = useState<Set<string>>(new Set())
  const [starredOnly, setStarredOnly] = useState(false)

  // Get Matrix rooms and client for authenticated media access
  const { rooms, isConnected: matrixConnected, client: matrixClient } = useMatrixCore()
  const accessToken = matrixClient?.getAccessToken?.()

  useEffect(() => {
    fetchMessages()
  }, [])

  const fetchMessages = async () => {
    try {
      setLoading(true)
      const response = await fetch('/api/conversations')

      if (!response.ok) {
        throw new Error('Failed to fetch conversations')
      }

      const data = await response.json()
      const conversations = data.conversations || []

      // Convert to unified message format with smart categorization
      const unifiedMessages: UnifiedMessage[] = conversations.map((conv: any) => ({
        id: conv.id,
        conversationId: conv.id,
        platform: conv.channel?.toLowerCase() || 'matrix',
        from: {
          name: conv.from || 'Unknown',
          email: conv.email,
          avatar: conv.avatarUrl
        },
        subject: conv.subject,
        content: conv.preview || conv.subject || 'No preview',
        timestamp: new Date(conv.timestamp),
        isRead: !conv.unread,
        // Smart categorization - in production this would be ML-powered
        category: categorizeMessage(conv),
        priority: calculatePriority(conv),
        tags: extractTags(conv),
        isStarred: false,
        isArchived: false,
        attachments: 0,
        metadata: conv.metadata
      }))

      setMessages(unifiedMessages)

      if (onChannelCountsChange) {
        const counts: Record<string, number> = {}
        unifiedMessages.forEach((msg) => {
          if (!msg.isRead) {
            counts[msg.platform] = (counts[msg.platform] || 0) + 1
          }
        })
        onChannelCountsChange(counts)
      }
    } catch (error) {
      console.error('Error fetching messages:', error)
      toast.error('Failed to load messages')
    } finally {
      setLoading(false)
    }
  }

  // Helper to detect bridge type from room state or members
  const detectBridgeType = (room: any): string | null => {
    try {
      // First, check m.bridge room state (most reliable)
      const timeline = room.getLiveTimeline?.()
      const state = timeline?.getState?.('f') // Forward state
      if (state) {
        // Check both m.bridge and uk.half-shot.bridge state events
        const bridgeEvents = [
          ...(state.getStateEvents?.('m.bridge') || []),
          ...(state.getStateEvents?.('uk.half-shot.bridge') || []),
        ]
        for (const event of bridgeEvents) {
          const content = event.getContent?.()
          const protocolId = content?.protocol?.id?.toLowerCase() || ''
          if (protocolId.includes('discord')) return 'Discord'
          if (protocolId.includes('slack')) return 'Slack'
          if (protocolId.includes('whatsapp')) return 'WhatsApp'
          if (protocolId.includes('signal')) return 'Signal'
          if (protocolId.includes('telegram')) return 'Telegram'
          if (protocolId.includes('imessage')) return 'iMessage'
        }
      }

      // Fallback: check room members
      const members = room.getJoinedMembers?.() || []
      for (const member of members) {
        const userId = member.userId || ''
        if (userId.includes('@discordbot:') || userId.includes('@discord_')) return 'Discord'
        if (userId.includes('@whatsappbot:') || userId.includes('@whatsapp_')) return 'WhatsApp'
        if (userId.includes('@slackbot:') || userId.includes('@slack_')) return 'Slack'
        if (userId.includes('@signalbot:') || userId.includes('@signal_')) return 'Signal'
        if (userId.includes('@telegrambot:') || userId.includes('@telegram_')) return 'Telegram'
        if (userId.includes('@imessagebot:') || userId.includes('@imessage_')) return 'iMessage'
      }
    } catch {
      // Ignore errors
    }
    return null
  }

  // Convert Matrix rooms to messages
  const matrixMessages = useMemo(() => {
    if (!matrixConnected || !rooms) return []

    return rooms.map((room: any) => {
      const lastEvent = room.timeline?.[room.timeline.length - 1]
      const lastMessage = lastEvent?.getContent?.()?.body || 'No messages yet'
      const timestamp = lastEvent?.getDate?.() || new Date()
      const roomAvatarMxc = room.getMxcAvatarUrl?.() || room.getAvatarUrl?.()
      const avatarUrl = mxcToHttp(roomAvatarMxc, accessToken)

      // Detect bridge type for tagging and platform icon
      const bridgeType = detectBridgeType(room)
      const tags: string[] = []
      if (bridgeType) {
        tags.push(bridgeType)
      }

      // Map bridge type to platform for correct icon display
      // Discord-bridged rooms should show Discord icon, etc.
      let platform: 'discord' | 'slack' | 'gmail' | 'imessage' | 'whatsapp' | 'signal' | 'matrix' = 'matrix'
      if (bridgeType) {
        const bridgeLower = bridgeType.toLowerCase()
        if (bridgeLower === 'discord') platform = 'discord'
        else if (bridgeLower === 'slack') platform = 'slack'
        else if (bridgeLower === 'whatsapp') platform = 'whatsapp'
        else if (bridgeLower === 'signal') platform = 'signal'
        else if (bridgeLower === 'imessage') platform = 'imessage'
        else if (bridgeLower === 'gmail') platform = 'gmail'
      }

      return {
        id: `matrix:${room.roomId}`,
        conversationId: room.roomId,
        platform,
        from: {
          name: room.name || 'Matrix Room',
          avatar: avatarUrl
        },
        content: lastMessage,
        timestamp,
        isRead: (room.getUnreadNotificationCount?.() || 0) === 0,
        category: 'social' as const,
        priority: 3 as const,
        tags,
        isStarred: false,
        isArchived: false,
        attachments: 0,
        metadata: { matrixRoomId: room.roomId, bridgeType }
      }
    })
  }, [rooms, matrixConnected, accessToken])

  // Merge all messages, deduplicating by Matrix room ID
  const allMessages = useMemo(() => {
    // Build a set of Matrix room IDs from live Matrix data
    // These take precedence over database entries
    const liveMatrixRoomIds = new Set<string>()
    for (const msg of matrixMessages) {
      const roomId = msg.metadata?.matrixRoomId
      if (roomId) {
        liveMatrixRoomIds.add(roomId)
      }
    }

    // Filter database messages to exclude those that have live Matrix equivalents
    const filteredDbMessages = messages.filter(msg => {
      const roomId = (msg.metadata as { matrixRoomId?: string })?.matrixRoomId
      // If this database message has a Matrix room ID that's in our live data, skip it
      if (roomId && liveMatrixRoomIds.has(roomId)) {
        return false
      }
      return true
    })

    // Merge filtered database messages with live Matrix messages
    const merged = [...filteredDbMessages, ...matrixMessages]
    const uniqueIds = new Set<string>()

    return merged
      .filter(msg => {
        if (uniqueIds.has(msg.id)) return false
        uniqueIds.add(msg.id)
        return true
      })
      .sort((a, b) => {
        const timeA = new Date(a.timestamp).getTime()
        const timeB = new Date(b.timestamp).getTime()
        return timeB - timeA
      })
  }, [messages, matrixMessages])

  // Filter messages based on sidebar channel selection
  const filteredMessages = useMemo(() => {
    let filtered = [...allMessages]

    // Filter by channel selected in sidebar
    if (selectedChannel !== 'all') {
      filtered = filtered.filter(m => m.platform === selectedChannel)
    }

    if (starredOnly) {
      filtered = filtered.filter(m => m.isStarred)
    }

    return filtered
  }, [allMessages, selectedChannel, starredOnly])

  // Group messages by hour for timeline view
  const groupedByHour = useMemo(() => {
    const groups: Record<string, UnifiedMessage[]> = {}

    filteredMessages.forEach(message => {
      const hourKey = startOfHour(new Date(message.timestamp)).toISOString()
      if (!groups[hourKey]) {
        groups[hourKey] = []
      }
      groups[hourKey].push(message)
    })

    return groups
  }, [filteredMessages])

  // Auto-expand the most recent hour group on initial load
  useEffect(() => {
    const hourKeys = Object.keys(groupedByHour)
    if (hourKeys.length > 0 && expandedHours.size === 0) {
      // Expand the first (most recent) hour group
      setExpandedHours(new Set([hourKeys[0]]))
    }
  }, [groupedByHour])

  // Toggle hour expansion
  const toggleHour = useCallback((hourKey: string) => {
    setExpandedHours(prev => {
      const next = new Set(prev)
      if (next.has(hourKey)) {
        next.delete(hourKey)
      } else {
        next.add(hourKey)
      }
      return next
    })
  }, [])

  // Get time label for hour group
  const getTimeLabel = (dateStr: string) => {
    const date = new Date(dateStr)
    if (isToday(date)) {
      return `Today, ${format(date, 'h:00 a')}`
    } else if (isYesterday(date)) {
      return `Yesterday, ${format(date, 'h:00 a')}`
    } else {
      return format(date, 'MMM d, h:00 a')
    }
  }

  // Toggle star
  const toggleStar = useCallback((messageId: string, e: React.MouseEvent) => {
    e.stopPropagation()
    setMessages(prev => prev.map(msg =>
      msg.id === messageId ? { ...msg, isStarred: !msg.isStarred } : msg
    ))
  }, [])

  // Message item component
  const MessageItem = ({ message }: { message: UnifiedMessage }) => {
    const PlatformIcon = platformConfig[message.platform].icon
    const CategoryConfig = categoryConfig[message.category]
    const isSelected = selectedId === message.id

    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ duration: 0.2 }}
        onClick={() => onSelectConversation?.(message.id)}
        className={cn(
          'group relative px-4 py-3 cursor-pointer transition-all border-l-4',
          // Light mode
          'hover:bg-slate-100/80',
          // Dark mode
          'dark:hover:bg-gray-900/50',
          // Selected state
          isSelected
            ? 'bg-slate-100 dark:bg-gray-900/50 border-l-teal-500'
            : 'border-l-transparent hover:border-l-slate-300 dark:hover:border-l-gray-800',
          // Unread state
          !message.isRead && 'bg-blue-50/50 dark:bg-gray-950/50'
        )}
      >
        <div className="flex items-start gap-3">
          {/* Avatar with platform indicator */}
          <div className="relative">
            <Avatar className="h-10 w-10 ring-2 ring-slate-300 dark:ring-gray-800">
              {message.from.avatar && <AvatarImage src={message.from.avatar} />}
              <AvatarFallback className="text-sm font-medium bg-slate-200 dark:bg-gray-800 text-slate-700 dark:text-gray-300">
                {message.from.name.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div
              className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-white dark:bg-gray-950 p-0.5 flex items-center justify-center"
              style={{ boxShadow: `0 0 0 2px ${platformConfig[message.platform].color}` }}
            >
              <PlatformIcon className="h-3 w-3" style={{ color: platformConfig[message.platform].color }} />
            </div>
          </div>

          {/* Message content */}
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2 mb-0.5">
              <div className="flex items-center gap-2">
                <span className={cn(
                  "font-medium truncate text-slate-900 dark:text-gray-100",
                  !message.isRead && "text-slate-900 dark:text-gray-50"
                )}>
                  {message.from.name}
                </span>
                {message.subject && (
                  <span className="text-slate-500 dark:text-gray-500 text-sm truncate">
                    · {message.subject}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 flex-shrink-0">
                {/* Priority indicator */}
                {message.priority <= 2 && (
                  <Zap className={cn(
                    "h-3.5 w-3.5",
                    message.priority === 1 ? "text-red-500" : "text-orange-500"
                  )} />
                )}

                {/* Time */}
                <span className="text-xs text-slate-500 dark:text-gray-500">
                  {format(new Date(message.timestamp), 'h:mm a')}
                </span>
              </div>
            </div>

            <p className={cn(
              "text-sm truncate pr-4",
              message.isRead
                ? "text-slate-500 dark:text-gray-400"
                : "text-slate-700 dark:text-gray-200"
            )}>
              {message.content}
            </p>

            {/* Tags and category */}
            <div className="flex items-center gap-2 mt-1.5">
              <Badge
                className="text-[10px] px-1.5 py-0 h-4"
                style={{
                  backgroundColor: CategoryConfig.bg,
                  color: CategoryConfig.color,
                  borderColor: CategoryConfig.color
                }}
              >
                <CategoryConfig.icon className="h-2.5 w-2.5 mr-0.5" />
                {CategoryConfig.label}
              </Badge>

              {message.tags?.map(tag => (
                <Badge
                  key={tag}
                  variant="outline"
                  className="text-[10px] px-1.5 py-0 h-4 border-slate-300 dark:border-gray-800"
                >
                  {tag}
                </Badge>
              ))}
            </div>
          </div>

          {/* Quick actions */}
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <Button
              size="icon"
              variant="ghost"
              className="h-7 w-7"
              onClick={(e) => toggleStar(message.id, e)}
            >
              <Star className={cn("h-3.5 w-3.5", message.isStarred && "fill-current text-yellow-500")} />
            </Button>
            <Button size="icon" variant="ghost" className="h-7 w-7">
              <Archive className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </motion.div>
    )
  }

  return (
    <div className={cn(
      "flex flex-col h-full",
      // Light mode: light blue-gray gradient
      "bg-gradient-to-b from-slate-50 via-blue-50/30 to-slate-100",
      // Dark mode: rich dark tones
      "dark:bg-gradient-to-b dark:from-gray-950/50 dark:via-gray-900/30 dark:to-gray-950/50",
      className
    )}>
      {/* Header with view controls */}
      <div className="border-b border-slate-200 bg-white/80 backdrop-blur-sm dark:border-gray-900 dark:bg-gray-950/80">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-4">
            <h2 className="font-semibold text-base text-slate-900 dark:text-gray-100">Inbox</h2>
            <Badge className="bg-teal-500/10 text-teal-600 border-teal-500/20 dark:bg-brand-500/10 dark:text-brand-400 dark:border-brand-500/20">
              {filteredMessages.filter(m => !m.isRead).length} unread
            </Badge>
          </div>

          {/* View mode selector */}
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setStarredOnly(!starredOnly)}
              className={cn(starredOnly && "bg-slate-200 dark:bg-gray-900")}
            >
              <Star className={cn("h-4 w-4", starredOnly && "fill-current text-yellow-500")} />
            </Button>

            <div className="flex items-center border rounded-lg border-slate-200 dark:border-gray-800 p-0.5 bg-slate-100 dark:bg-gray-900">
              <Button
                variant={viewMode === 'timeline' ? 'secondary' : 'ghost'}
                size="sm"
                className="h-7 px-2"
                onClick={() => setViewMode('timeline')}
                title="Timeline view"
              >
                <Clock className="h-4 w-4" />
              </Button>
              <Button
                variant={viewMode === 'priority' ? 'secondary' : 'ghost'}
                size="sm"
                className="h-7 px-2"
                onClick={() => setViewMode('priority')}
                title="Priority view"
              >
                <Zap className="h-4 w-4" />
              </Button>
              <Button
                variant={viewMode === 'category' ? 'secondary' : 'ghost'}
                size="sm"
                className="h-7 px-2"
                onClick={() => setViewMode('category')}
                title="Category view"
              >
                <Sparkles className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>

      </div>

      {/* Message list */}
      <ScrollArea className="flex-1">
        <AnimatePresence mode="popLayout">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="h-5 w-5 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : filteredMessages.length === 0 ? (
            <div className="text-center py-12 px-4">
              <div className="w-12 h-12 rounded-full bg-slate-200 dark:bg-gray-900 flex items-center justify-center mx-auto mb-3">
                <Mail className="h-6 w-6 text-slate-500 dark:text-gray-600" />
              </div>
              <p className="text-slate-600 dark:text-gray-500 text-sm font-medium">No messages</p>
              <p className="text-xs text-slate-500 dark:text-gray-600 mt-1">
                Connect your accounts to get started
              </p>
            </div>
          ) : (
            <>
              {/* Timeline View */}
              {viewMode === 'timeline' && (
                <div className="py-2">
                  {Object.entries(groupedByHour).map(([hourKey, hourMessages]) => {
                    const isExpanded = expandedHours.has(hourKey)

                    return (
                      <div key={hourKey}>
                        {/* Hour header */}
                        <button
                          type="button"
                          onClick={() => toggleHour(hourKey)}
                          className="w-full flex items-center gap-2 px-4 py-2 transition-colors sticky top-0 z-10
                            hover:bg-slate-200/80 bg-slate-100/95 backdrop-blur-sm
                            dark:hover:bg-gray-900/80 dark:bg-gray-900/95"
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4 text-slate-500 dark:text-gray-600" />
                          ) : (
                            <ChevronRight className="h-4 w-4 text-slate-500 dark:text-gray-600" />
                          )}
                          <span className="text-sm font-medium text-slate-600 dark:text-gray-500">
                            {getTimeLabel(hourKey)}
                          </span>
                          <Badge variant="outline" className="ml-2 h-5 px-1.5 text-[10px] border-slate-300 dark:border-gray-800">
                            {hourMessages.length}
                          </Badge>
                          <div className="flex-1" />
                          <div className="flex items-center gap-1">
                            {/* Platform indicators */}
                            {Array.from(new Set(hourMessages.map(m => m.platform))).map(platform => {
                              const Icon = platformConfig[platform as keyof typeof platformConfig].icon
                              return (
                                <Icon
                                  key={platform}
                                  className="h-3 w-3"
                                  style={{ color: platformConfig[platform as keyof typeof platformConfig].color }}
                                />
                              )
                            })}
                          </div>
                        </button>

                        {/* Messages in hour */}
                        <AnimatePresence>
                          {isExpanded && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.2 }}
                            >
                              {hourMessages.map((message) => (
                                <MessageItem key={message.id} message={message} />
                              ))}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )
                  })}
                </div>
              )}

              {/* Priority View */}
              {viewMode === 'priority' && (
                <div className="py-4 px-4 space-y-6">
                  {[1, 2, 3, 4, 5].map(priority => {
                    const priorityMessages = filteredMessages.filter(m => m.priority === priority)
                    if (priorityMessages.length === 0) return null

                    return (
                      <div key={priority}>
                        <div className="flex items-center gap-2 mb-3">
                          <div className="flex items-center gap-0.5">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Zap
                                key={i}
                                className={cn(
                                  "h-4 w-4",
                                  i < (6 - priority) ? "text-yellow-500 fill-current" : "text-slate-300 dark:text-gray-700"
                                )}
                              />
                            ))}
                          </div>
                          <span className="text-sm font-medium text-slate-600 dark:text-gray-500">
                            Priority {priority}
                          </span>
                          <Badge variant="outline" className="ml-2 h-5 px-1.5 text-[10px] border-slate-300 dark:border-gray-800">
                            {priorityMessages.length}
                          </Badge>
                        </div>
                        <div className="space-y-1 ml-2">
                          {priorityMessages.map(message => (
                            <MessageItem key={message.id} message={message} />
                          ))}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {/* Category View */}
              {viewMode === 'category' && (
                <div className="py-4 px-4 grid gap-4">
                  {Object.entries(categoryConfig).map(([category, config]) => {
                    const categoryMessages = filteredMessages.filter(m => m.category === category)
                    if (categoryMessages.length === 0) return null

                    const Icon = config.icon

                    return (
                      <motion.div
                        key={category}
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="border rounded-xl overflow-hidden border-slate-200 dark:border-gray-900"
                        style={{ borderColor: `${config.color}20` }}
                      >
                        <div
                          className="px-4 py-3 flex items-center gap-3"
                          style={{ backgroundColor: config.bg }}
                        >
                          <Icon className="h-5 w-5" style={{ color: config.color }} />
                          <div className="flex-1">
                            <h3 className="font-medium" style={{ color: config.color }}>
                              {config.label}
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-gray-600">{config.description}</p>
                          </div>
                          <Badge className="bg-slate-100 text-slate-600 dark:bg-gray-900 dark:text-gray-400">
                            {categoryMessages.length}
                          </Badge>
                        </div>
                        <div className="divide-y divide-slate-100 dark:divide-gray-900">
                          {categoryMessages.slice(0, 5).map(message => (
                            <MessageItem key={message.id} message={message} />
                          ))}
                          {categoryMessages.length > 5 && (
                            <button
                              type="button"
                              className="w-full p-3 text-sm text-slate-500 hover:text-slate-700 dark:text-gray-500 dark:hover:text-gray-300 transition-colors"
                            >
                              View all {categoryMessages.length} messages
                            </button>
                          )}
                        </div>
                      </motion.div>
                    )
                  })}
                </div>
              )}
            </>
          )}
        </AnimatePresence>
      </ScrollArea>
    </div>
  )
})

// Helper functions for smart categorization
function categorizeMessage(conv: any): UnifiedMessage['category'] {
  const content = (conv.preview || conv.subject || '').toLowerCase()
  const from = (conv.from || '').toLowerCase()

  if (from.includes('noreply') || from.includes('notification')) return 'updates'
  if (content.includes('sale') || content.includes('offer') || content.includes('discount')) return 'promotions'
  if (conv.channel === 'discord' && conv.isServer) return 'forums'
  if (content.includes('urgent') || content.includes('important') || content.includes('asap')) return 'important'

  return 'social'
}

function calculatePriority(conv: any): UnifiedMessage['priority'] {
  if (!conv.unread) return 4
  if (conv.preview?.includes('urgent') || conv.preview?.includes('ASAP')) return 1
  if (conv.from?.includes('boss') || conv.from?.includes('manager')) return 2
  return 3
}

function extractTags(conv: any): string[] {
  const tags: string[] = []
  if (conv.attachments > 0) tags.push('attachments')
  if (conv.preview?.includes('meeting')) tags.push('meeting')
  if (conv.preview?.includes('deadline')) tags.push('deadline')
  return tags
}