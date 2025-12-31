"use client"

import React from 'react'
import { motion, AnimatePresence, LayoutGroup } from 'framer-motion'
import { Sidebar, type DiscordFilter } from '@/components/sidebar/sidebar'
import { Inbox } from '@/components/inbox/inbox'
import { ConversationView } from '@/components/conversation/conversation-view'
import { EmailInboxView } from '@/components/email'
import { CalendarSidebar, CreateEventModal } from '@/components/calendar'
import { ContactsPanel } from '@/components/contacts'
import { CommandPalette } from '@/components/ui/command-palette'
import { SearchModal } from '@/components/search/search-modal'
import { SettingsModal } from '@/components/settings/settings-modal'
import { useKeyboardNavigation, useModifierSymbol } from '@/hooks/use-keyboard-navigation'
import { APP_SHORTCUTS } from '@/lib/keyboard-shortcuts'
import { useAI } from '@/hooks/use-ai'
import { useElectron } from '@/hooks/use-electron'
import { Button } from '@/components/ui/button'
import { useInboxStore } from '@/stores/inbox-store'
import { ActionOverlay } from '@/components/inbox/action-overlay'
import { GenerativeDashboard } from '@/components/dashboard/generative-dashboard'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  Command, Bell, Search, Sparkles,
  MessageSquare, Zap, Filter, Bot,
  Volume2, VolumeX, ChevronLeft, ChevronRight,
  Activity, TrendingUp, Clock, AlertCircle,
  Moon, Sun, Maximize2, Minimize2,
  Settings, User, BarChart3, Calendar, Users
} from 'lucide-react'
import { useRouter, useParams } from 'next/navigation'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useTheme } from 'next-themes'
import { useAmbientMode, ambientModeStyles } from '@/contexts/ambient-mode-context'
import { AmbientModeSwitcher } from '@/components/ui/ambient-mode-switcher'
import { AgentModeSwitcher } from '@/components/agent/settings'
import { PendingActionsPanel } from '@/components/agent/approval'
import { useAgentSettings } from '@/hooks/use-agent-settings'
import { usePendingActions } from '@/hooks/use-pending-actions'

// Font imports for distinctive typography
import { JetBrains_Mono, Archivo } from 'next/font/google'

const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono'
})

const archivo = Archivo({
  subsets: ['latin'],
  variable: '--font-archivo'
})

export default function Home() {
  const router = useRouter()
  const params = useParams()
  const locale = (params?.locale as string) || 'en'
  const [selectedConversation, setSelectedConversation] = React.useState<string>()
  const [selectedChannel, setSelectedChannel] = React.useState<string>('all')
  const [discordFilter, setDiscordFilter] = React.useState<DiscordFilter | undefined>()
  const [channelCounts, setChannelCounts] = React.useState<Record<string, number>>({})
  const [commandPaletteOpen, setCommandPaletteOpen] = React.useState(false)
  const [searchOpen, setSearchOpen] = React.useState(false)
  const [settingsOpen, setSettingsOpen] = React.useState(false)
  const [settingsTab, setSettingsTab] = React.useState<'profile' | 'channels' | 'preferences' | 'notifications' | 'security' | 'automation' | 'agent'>('profile')
  const [priorityPanelOpen, setPriorityPanelOpen] = React.useState(true)
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false)
  const [inboxCollapsed, setInboxCollapsed] = React.useState(false)
  const [conversationMaximized, setConversationMaximized] = React.useState(false)
  const [viewMode, setViewMode] = React.useState<'default' | 'focus' | 'command'>('default')
  const [soundEnabled, setSoundEnabled] = React.useState(true)
  const [mounted, setMounted] = React.useState(false)
  const [smartReplies, setSmartReplies] = React.useState<Array<{ text: string; confidence: number }>>([])
  const [smartRepliesLoading, setSmartRepliesLoading] = React.useState(false)

  // Calendar state
  const [calendarOpen, setCalendarOpen] = React.useState(false)
  const [calendarView, setCalendarView] = React.useState<'day' | 'week'>('day')
  const [createEventOpen, setCreateEventOpen] = React.useState(false)
  const [calendarRefreshKey, setCalendarRefreshKey] = React.useState(0)

  // Contacts state
  const [contactsOpen, setContactsOpen] = React.useState(false)

  // Dynamic radar state
  const [radarMode, setRadarMode] = React.useState<'priority' | 'actions' | 'summary' | 'pending'>('priority')
  const [radarPriorities, setRadarPriorities] = React.useState<Array<{
    messageId: string
    priority: 'urgent' | 'high' | 'normal' | 'low'
    reason: string
    content: string
    sender: string
    channel: string
  }>>([])
  const [radarActions, setRadarActions] = React.useState<Array<{
    task: string
    assignee?: string
    deadline?: string
    source: string
    platform: string
  }>>([])
  const [radarSummary, setRadarSummary] = React.useState<{
    summary: string
    keyPoints: string[]
    actionItems: string[]
    sentiment: string
  } | null>(null)
  const { setTheme, resolvedTheme } = useTheme()
  const { mode: ambientMode } = useAmbientMode()
  const ambientStyles = ambientModeStyles[ambientMode]

  // Agent settings for AI automation
  const {
    settings: agentSettings,
    setControlMode,
    pauseAgent,
    resumeAgent,
  } = useAgentSettings()

  // Pending agent actions awaiting approval
  const { actions: pendingActions } = usePendingActions()

  // Get real message stats from inbox store
  const inboxMessages = useInboxStore((state) => state.messages)
  const activeConversations = React.useMemo(() => {
    // Count unique conversations from the last 7 days
    const sevenDaysAgo = new Date()
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)
    const recentMessages = inboxMessages.filter(m => new Date(m.timestamp) > sevenDaysAgo)
    // Count unique conversation IDs (each message belongs to a conversation)
    const uniqueConversations = new Set(recentMessages.map(m => m.conversationId || m.id))
    return uniqueConversations.size
  }, [inboxMessages])

  const urgentCount = React.useMemo(() => {
    // Count unread high-priority messages (priority 1 or 2)
    return inboxMessages.filter(m => !m.isRead && m.priority <= 2).length
  }, [inboxMessages])

  // Transform Gmail messages into EmailThread format for Superhuman-style inbox
  const gmailEmailThreads = React.useMemo(() => {
    return inboxMessages
      .filter(m => m.platform.toLowerCase() === 'gmail')
      .map(m => ({
        id: m.conversationId || m.id,
        from: {
          name: m.from.name,
          email: m.from.email || '',
          avatar: m.from.avatar,
        },
        to: m.to,           // Pass through recipients
        cc: m.cc,           // Pass through CC
        subject: m.subject || 'No Subject',
        preview: m.content.substring(0, 100),
        content: m.content,
        htmlContent: m.htmlContent,
        timestamp: new Date(m.timestamp),
        isRead: m.isRead,
        isStarred: m.isStarred || false,
        isReminder: false, // TODO: Implement reminder tracking
        labels: [],
        category: (m.priority <= 2 ? 'important' : 'other') as 'important' | 'other',
      }))
  }, [inboxMessages])

  // Handlers for EmailInboxView actions
  const handleStarEmail = React.useCallback((id: string) => {
    const store = useInboxStore.getState()
    const msg = inboxMessages.find(m => m.conversationId === id || m.id === id)
    if (msg) {
      store.updateMessage(msg.id, { isStarred: !msg.isStarred })
    }
  }, [inboxMessages])

  const handleArchiveEmail = React.useCallback((id: string) => {
    const store = useInboxStore.getState()
    const msg = inboxMessages.find(m => m.conversationId === id || m.id === id)
    if (msg) {
      store.updateMessage(msg.id, { isArchived: true })
      toast.success('Email archived')
    }
  }, [inboxMessages])

  const handleDeleteEmail = React.useCallback((id: string) => {
    const store = useInboxStore.getState()
    const msg = inboxMessages.find(m => m.conversationId === id || m.id === id)
    if (msg) {
      // Mark as deleted (archived + hidden) - actual deletion would require Gmail API call
      store.updateMessage(msg.id, { isArchived: true, isRead: true })
      toast.success('Email moved to trash')
    }
  }, [inboxMessages])

  // Prevent hydration mismatch - only use theme after mount
  React.useEffect(() => setMounted(true), [])
  const isDark = mounted && resolvedTheme === 'dark'

  // Navigation commands for command palette
  const navigationCommands = React.useMemo(() => [
    {
      id: 'status',
      title: 'System Status',
      description: 'View service health and bridge status',
      icon: BarChart3,
      action: () => router.push(`/${locale}/status`),
      category: 'Navigation',
      keywords: ['status', 'health', 'services', 'bridges', 'operational', 'outage']
    },
    {
      id: 'settings',
      title: 'Settings',
      description: 'Manage your account and preferences',
      icon: Settings,
      action: () => {
        setSettingsTab('preferences')
        setSettingsOpen(true)
      },
      category: 'Navigation',
      keywords: ['settings', 'preferences', 'account', 'configuration']
    },
    {
      id: 'profile',
      title: 'Profile',
      description: 'View and edit your profile',
      icon: User,
      action: () => {
        setSettingsTab('profile')
        setSettingsOpen(true)
      },
      category: 'Navigation',
      keywords: ['profile', 'user', 'account']
    },
  ], [router, locale])

  // Calendar handlers
  const handleOpenCalendar = React.useCallback((view: 'day' | 'week') => {
    setCalendarView(view)
    setCalendarOpen(true)
    setCommandPaletteOpen(false)
  }, [])

  const handleCreateEvent = React.useCallback(() => {
    setCreateEventOpen(true)
    setCommandPaletteOpen(false)
  }, [])

  // Detect Electron for macOS traffic light padding
  const { isElectron, platform } = useElectron()
  const isMacElectron = isElectron && platform === 'darwin'

  // AI hook for Gemini-powered features
  const { prioritizeMessages, summarizeConversation, extractActionItems, generateSmartReplies, generateDashboard } = useAI()

  // Handle AI commands from command palette
  const handleAICommand = React.useCallback(async (command: string, args: string) => {
    // Get real messages from store
    const store = useInboxStore.getState()
    let messages = store.messages

    // Filter messages based on selected channel
    if (selectedChannel && selectedChannel !== 'all') {
      const channelMap: Record<string, string> = {
        'gmail': 'gmail',
        'discord': 'discord',
        'slack': 'slack',
        'imessage': 'imessage',
        'whatsapp': 'whatsapp',
        'matrix': 'matrix',
      }
      const platformFilter = channelMap[selectedChannel.toLowerCase()]
      if (platformFilter) {
        messages = messages.filter(m => m.platform.toLowerCase() === platformFilter)
      }
    }

    // Filter out placeholder/empty messages before AI processing
    // Note: Don't filter [image], [attachment], etc. as they represent real content
    const placeholderPatterns = [
      'no messages yet',
      'no preview available',
      'no content available',
      'no subject',
      'no message content',
      'message unavailable',
      'content unavailable',
    ]
    messages = messages.filter(m => {
      const content = m.content.toLowerCase().trim()
      // Skip empty content
      if (!content || content.length < 10) return false
      // Skip placeholder content
      if (placeholderPatterns.some(p => content.includes(p))) return false
      // Skip messages that are just whitespace or punctuation
      if (!/[a-zA-Z0-9]/.test(content)) return false
      return true
    })

    // Show which scope is being analyzed
    const scopeLabel = selectedChannel === 'all' ? 'all messages' : `${selectedChannel} messages`

    // Map to AI format
    const aiInputMessages = messages.map(msg => ({
      id: msg.id,
      content: msg.content,
      sender: msg.from.email || msg.from.name,
      senderName: msg.from.name,
      timestamp: new Date(msg.timestamp),
      channel: msg.platform,
      isFromMe: false
    }))

    try {
      switch (command) {
        case 'prioritize':
          if (messages.length === 0) {
            toast.error(`No ${scopeLabel} to analyze`)
            return
          }

          // Additional filter for AI - only process messages with real content
          const validAiMessages = aiInputMessages.filter(m =>
            m.content &&
            m.content.trim().length > 10 &&
            !m.content.toLowerCase().includes('no messages yet') &&
            !m.content.toLowerCase().includes('no preview')
          )

          if (validAiMessages.length === 0) {
            toast.error(`No messages with content to analyze in ${scopeLabel}`)
            return
          }

          toast.loading(`Analyzing ${validAiMessages.length} ${scopeLabel}...`)

          // 1. Call AI Hook (limited to 30 in gemini-service)
          const priorities = await prioritizeMessages(validAiMessages)

          // 2. Update Store - set priority AND auto-star important messages
          let starredCount = 0
          const radarPriorityItems: typeof radarPriorities = []

          priorities.forEach(p => {
            // AI returns messageId which might be the actual ID or an index
            // Try to find the message by ID first, then fall back to treating it as an index
            let msg = messages.find(m => m.id === p.messageId)

            // If not found by ID, try treating messageId as an index
            if (!msg && !isNaN(Number(p.messageId))) {
              const index = Number(p.messageId)
              if (index >= 0 && index < messages.length) {
                msg = messages[index]
              }
            }

            if (!msg) return // Skip if we can't find the message

            const actualMessageId = msg.id

            // Map AI priority string to 1-5 number
            // urgent=1, high=2, normal=3, low=4
            let level: 1 | 2 | 3 | 4 | 5 = 3
            const isImportant = p.priority === 'urgent' || p.priority === 'high'

            if (p.priority === 'urgent') level = 1
            else if (p.priority === 'high') level = 2
            else if (p.priority === 'low') level = 4

            // Auto-star urgent and high priority messages
            store.updateMessage(actualMessageId, {
              priority: level,
              ...(isImportant && { isStarred: true })
            })

            if (isImportant) starredCount++

            // Add to radar display (only urgent and high)
            if (isImportant) {
              radarPriorityItems.push({
                messageId: actualMessageId,
                priority: p.priority,
                reason: p.reason,
                content: msg.content.substring(0, 100),
                sender: msg.from.name,
                channel: msg.platform
              })
            }
          })

          // 3. Update radar to show priorities
          setRadarPriorities(radarPriorityItems)
          setRadarMode('priority')
          setPriorityPanelOpen(true)

          // 4. Switch View
          store.enterSmartMode()

          toast.dismiss()
          toast.success(`Prioritized ${priorities.length} ${scopeLabel}`, {
            description: starredCount > 0 ? `${starredCount} important messages starred` : undefined
          })
          break

        case 'summarize':
          if (messages.length === 0) {
            toast.error(`No ${scopeLabel} to summarize`)
            return
          }
          toast.loading(`Summarizing ${messages.length} ${scopeLabel}...`)
          const summary = await summarizeConversation(aiInputMessages.slice(0, 20))
          toast.dismiss()

          // Update radar to show summary
          setRadarSummary({
            summary: summary.summary,
            keyPoints: summary.keyPoints,
            actionItems: summary.actionItems,
            sentiment: summary.sentiment
          })
          setRadarMode('summary')
          setPriorityPanelOpen(true)

          toast.success('Inbox summarized')
          break

        case 'actions':
          if (messages.length === 0) {
            toast.error(`No ${scopeLabel} to analyze`)
            return
          }
          toast.loading(`Extracting tasks from ${messages.length} ${scopeLabel}...`)
          // 1. Call AI extraction
          const extractedActions = await extractActionItems(aiInputMessages.slice(0, 20))

          // 2. Map actions to include source platform from message
          const mappedActions = extractedActions.map(action => {
            const sourceMsg = messages.find(m => m.content.includes(action.source.substring(0, 20)))
            return {
              ...action,
              source: action.source,
              platform: sourceMsg?.platform || 'gmail'
            }
          })

          toast.dismiss()

          // 3. Update radar to show actions
          if (mappedActions.length > 0) {
            setRadarActions(mappedActions)
            setRadarMode('actions')
            setPriorityPanelOpen(true)
            toast.success(`Found ${mappedActions.length} action items`)
          } else {
            toast.info('No explicit action items found')
          }
          break

        case 'reply':
          if (!selectedConversation) {
            toast.error('Please select a conversation first')
            return
          }
          setSmartRepliesLoading(true)
          toast.loading('Generating smart replies...')

          // Try to find messages in the store first (works for Matrix and cached messages)
          // Match by id or conversationId, also extract roomId for Matrix rooms
          const roomId = selectedConversation.startsWith('matrix:')
            ? selectedConversation.replace('matrix:', '')
            : selectedConversation

          console.log('[Smart Reply] Looking for messages:', {
            selectedConversation,
            roomId,
            storeMessageCount: store.messages.length,
            storeMessageIds: store.messages.slice(0, 5).map(m => m.id)
          })

          const conversationMessages = store.messages.filter(m => {
            const msgRoomId = m.id.startsWith('matrix:')
              ? m.id.replace('matrix:', '')
              : m.id
            return m.id === selectedConversation ||
                   m.conversationId === selectedConversation ||
                   m.conversationId === roomId ||
                   msgRoomId === roomId
          })

          console.log('[Smart Reply] Found messages:', {
            count: conversationMessages.length,
            lastMessageContent: conversationMessages[conversationMessages.length - 1]?.content?.substring(0, 50)
          })

          // If we have messages in the store, use content-based approach
          if (conversationMessages.length > 0) {
            const lastMessage = conversationMessages[conversationMessages.length - 1]
            const context = conversationMessages.slice(-5).map(m => ({
              content: m.content,
              sender: m.from.name,
              isFromMe: false,
            }))

            try {
              const replies = await generateSmartReplies(selectedConversation, {
                messageContent: lastMessage.content,
                senderName: lastMessage.from.name,
                conversationContext: context,
              })

              toast.dismiss()
              if (replies.length > 0) {
                setSmartReplies(replies.map(r => ({ text: r.text, confidence: r.confidence })))
                toast.success(`${replies.length} smart replies ready`)
              } else {
                setSmartReplies([])
                toast.info('Could not generate replies')
              }
            } catch (replyError) {
              toast.dismiss()
              setSmartReplies([])
              toast.error('Failed to generate replies')
              console.error('Smart reply error:', replyError)
            }
          } else {
            // No messages in store - this conversation might not be loaded yet
            toast.dismiss()
            setSmartReplies([])
            toast.info('Please open the conversation first to generate replies')
          }
          setSmartRepliesLoading(false)
          break

        case 'star':
          toast.loading('AI is finding important messages...')

          // Use the same prioritize logic but only star, don't change view
          const starPriorities = await prioritizeMessages(aiInputMessages)

          let importantCount = 0
          starPriorities.forEach(p => {
            const isImportant = p.priority === 'urgent' || p.priority === 'high'
            if (isImportant) {
              store.updateMessage(p.messageId, { isStarred: true })
              importantCount++
            }
          })

          toast.dismiss()
          if (importantCount > 0) {
            toast.success(`Starred ${importantCount} important messages`, {
              description: 'Check your starred messages to see them'
            })
          } else {
            toast.info('No urgent or high-priority messages found')
          }
          break

        case 'dashboard':
        case 'show':
          toast.loading('Generating dashboard layout...')
          try {
            // Pass the command args as "query" (e.g. "show me a kanban...")
            const query = args || "Show me a dashboard of my inbox"

            // 1. Call AI Hook
            const dashboardConfig = await generateDashboard(query, aiInputMessages)

            // 2. Open Dashboard
            store.setDashboardConfig(dashboardConfig)
            store.setDashboardOpen(true)

            toast.dismiss()
            toast.success('Dashboard Generated')
          } catch (e) {
            console.error(e)
            toast.error('Failed to generate dashboard')
          }
          break

        default:
          toast.error(`Unknown AI command: ${command}`)
      }
    } catch (error) {
      console.error('AI Command Error:', error)
      toast.error('AI processing failed')
    }
  }, [prioritizeMessages, summarizeConversation, extractActionItems, generateSmartReplies, generateDashboard, selectedConversation, selectedChannel])

  // Play sound effect
  const playSound = (sound: 'click' | 'notification' | 'success') => {
    if (!soundEnabled) return
    console.log(`Playing sound: ${sound}`)
  }

  // Platform-specific modifier symbols
  const { cmd } = useModifierSymbol()

  // Keyboard shortcuts - using centralized config from lib/keyboard-shortcuts.ts
  useKeyboardNavigation([
    {
      ...APP_SHORTCUTS.commandPalette,
      action: () => setCommandPaletteOpen(true),
    },
    {
      ...APP_SHORTCUTS.search,
      action: () => setSearchOpen(true),
    },
    {
      ...APP_SHORTCUTS.togglePriorityPanel,
      action: () => setPriorityPanelOpen(!priorityPanelOpen),
    },
    {
      ...APP_SHORTCUTS.toggleFocusMode,
      action: () => setViewMode(viewMode === 'focus' ? 'default' : 'focus'),
    }
  ])

  return (
    <TooltipProvider delayDuration={0}>
      <div className={cn(
        "min-h-screen bg-gray-950 text-gray-100 overflow-hidden",
        mono.variable,
        archivo.variable,
        ambientStyles.container,
        ambientStyles.transition,
        !isDark && "bg-gradient-to-br from-teal-50 via-cyan-50 to-emerald-50 text-gray-900"
      )}>
        <LayoutGroup>
          {/* Atmospheric Background */}
          <div className="fixed inset-0 pointer-events-none">
            <div className={cn(
              "absolute top-0 left-1/4 w-96 h-96 rounded-full blur-3xl",
              isDark ? "bg-teal-500/5" : "bg-teal-400/20"
            )} />
            <div className={cn(
              "absolute bottom-0 right-1/4 w-[600px] h-[600px] rounded-full blur-3xl",
              isDark ? "bg-cyan-500/5" : "bg-cyan-400/15"
            )} />
            <div className={cn(
              "absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full blur-3xl",
              isDark ? "bg-emerald-500/3" : "bg-emerald-400/10"
            )} />
          </div>

          {/* Command Bar */}
          <motion.header
            layout
            className={cn(
              "fixed top-0 left-0 right-0 z-40 bg-gray-950/80 backdrop-blur-xl border-b border-gray-800",
              !isDark && "bg-white/70 border-teal-200/50"
            )}
            initial={{ y: -100 }}
            animate={{ y: 0 }}
            transition={{ type: "spring", damping: 20 }}
          >
            <div className={cn(
              "flex items-center justify-between px-6 h-16",
              isMacElectron && "pl-20" // Extra left padding for macOS traffic lights
            )}>
              {/* Left side - Navigation */}
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-teal-500" />
                  <span className="font-archivo font-semibold text-sm">COMMAND CENTER</span>
                </div>

                <div className={cn("h-6 w-px", isDark ? "bg-gray-800" : "bg-teal-200")} />

                {/* Quick Stats */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-emerald-500" />
                    <span className={cn("text-xs tabular-nums", isDark ? "text-gray-400" : "text-gray-600")}>
                      {activeConversations} active
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className={cn("h-4 w-4", urgentCount > 0 ? "text-red-500" : "text-cyan-500")} />
                    <span className={cn(
                      "text-xs tabular-nums",
                      urgentCount > 0 ? "text-red-500 font-medium" : isDark ? "text-gray-400" : "text-gray-600"
                    )}>
                      {urgentCount} urgent
                    </span>
                  </div>
                </div>
              </div>

              {/* Center - Search */}
              <div className="flex-1 max-w-2xl mx-8">
                <button
                  onClick={() => setSearchOpen(true)}
                  className={cn(
                    "w-full flex items-center gap-3 px-4 py-2.5 rounded-xl transition-all",
                    isDark
                      ? "bg-gray-900/50 border border-gray-800 hover:border-gray-700 text-gray-400 hover:text-gray-300"
                      : "bg-white/60 border border-teal-200 hover:border-teal-300 text-gray-500 hover:text-gray-700",
                    "group"
                  )}
                >
                  <Search className="h-4 w-4" />
                  <span className="text-sm">Search messages...</span>
                  <div className="ml-auto flex items-center gap-1 opacity-50">
                    <kbd className={cn(
                      "px-2 py-0.5 text-xs rounded border",
                      isDark ? "bg-gray-800/50 border-gray-700" : "bg-teal-50 border-teal-200"
                    )}>{cmd}</kbd>
                    <kbd className={cn(
                      "px-2 py-0.5 text-xs rounded border",
                      isDark ? "bg-gray-800/50 border-gray-700" : "bg-teal-50 border-teal-200"
                    )}>F</kbd>
                  </div>
                </button>
              </div>

              {/* Right side - Actions (Grouped) */}
              <div className="flex items-center gap-1">
                {/* Notifications Group */}
                <div className={cn(
                  "flex items-center gap-0.5 px-1.5 py-1 rounded-lg",
                  isDark ? "bg-gray-900/50" : "bg-gray-100/50"
                )}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setPriorityPanelOpen(!priorityPanelOpen)}
                        className={cn(
                          "relative h-8 w-8",
                          priorityPanelOpen && "bg-teal-500/10 text-teal-500"
                        )}
                      >
                        <AlertCircle className="h-4 w-4" />
                        {(radarPriorities.length > 0 || radarActions.length > 0 || radarSummary || pendingActions.length > 0) && (
                          <span className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 bg-red-500 rounded-full" />
                        )}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Priority Messages</TooltipContent>
                  </Tooltip>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => playSound('notification')}
                        className="h-8 w-8"
                      >
                        <Bell className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Notifications</TooltipContent>
                  </Tooltip>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setSoundEnabled(!soundEnabled)}
                        className="h-8 w-8"
                      >
                        {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{soundEnabled ? 'Mute' : 'Unmute'}</TooltipContent>
                  </Tooltip>
                </div>

                {/* Panels Group (Contacts, Calendar) */}
                <div className={cn(
                  "flex items-center gap-0.5 px-1.5 py-1 rounded-lg",
                  isDark ? "bg-gray-900/50" : "bg-gray-100/50"
                )}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setContactsOpen(!contactsOpen)}
                        className={cn("h-8 w-8", contactsOpen && "bg-teal-500/10 text-teal-500")}
                      >
                        <Users className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Contacts</TooltipContent>
                  </Tooltip>

                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => calendarOpen ? setCalendarOpen(false) : handleOpenCalendar('day')}
                        className={cn("h-8 w-8", calendarOpen && "bg-teal-500/10 text-teal-500")}
                      >
                        <Calendar className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>Calendar</TooltipContent>
                  </Tooltip>
                </div>

                {/* AI Features Group (Ambient Mode, Agent Mode) */}
                <div className={cn(
                  "flex items-center gap-0.5 px-1.5 py-1 rounded-lg border",
                  isDark ? "bg-gradient-to-r from-teal-950/30 to-cyan-950/30 border-teal-800/30" : "bg-gradient-to-r from-teal-50 to-cyan-50 border-teal-200/50"
                )}>
                  <AmbientModeSwitcher />
                  <AgentModeSwitcher
                    mode={agentSettings?.controlMode}
                    isPaused={agentSettings?.isPaused}
                    onModeChange={agentSettings ? setControlMode : undefined}
                    onPause={agentSettings ? pauseAgent : undefined}
                    onResume={agentSettings ? resumeAgent : undefined}
                    onSetup={() => {
                      setSettingsTab('agent')
                      setSettingsOpen(true)
                    }}
                  />
                </div>

                {/* Theme Toggle */}
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setTheme(isDark ? 'light' : 'dark')}
                      className="h-8 w-8"
                    >
                      {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Toggle Theme</TooltipContent>
                </Tooltip>

                <div className={cn("h-6 w-px mx-1", isDark ? "bg-gray-800" : "bg-teal-200")} />

                <Button
                  onClick={() => setCommandPaletteOpen(true)}
                  className="bg-teal-500 hover:bg-teal-600 text-white shadow-lg shadow-teal-500/20"
                  size="sm"
                >
                  <Command className="h-4 w-4 mr-2" />
                  Command
                </Button>
              </div>
            </div>
          </motion.header>

          {/* Main Content Area */}
          <div className="flex h-screen pt-16">
            {/* Sidebar - manages its own collapsed state, notifies parent for layout */}
            <Sidebar
              className={cn(
                "h-full flex-shrink-0",
                !isDark && "border-gray-200"
              )}
              onSearchClick={() => setSearchOpen(true)}
              onChannelSelect={(channel, filter) => {
                setSelectedChannel(channel)
                setDiscordFilter(filter)
              }}
              selectedChannel={selectedChannel}
              discordFilter={discordFilter}
              channelCounts={channelCounts}
              onCollapsedChange={setSidebarCollapsed}
            />

            {/* Priority Panel */}
            <AnimatePresence initial={false}>
              {priorityPanelOpen && (
                <motion.div
                  initial={{ width: 0, opacity: 0 }}
                  animate={{ width: 360, opacity: 1 }}
                  exit={{ width: 0, opacity: 0 }}
                  transition={{ type: "spring", damping: 20 }}
                  className={cn(
                    "relative border-r border-gray-800 bg-gray-900/50 flex-shrink-0 overflow-hidden",
                    !isDark && "border-gray-200 bg-gray-50"
                  )}
                >
                  <div className="h-full overflow-y-auto p-6">
                    <div className="flex items-start justify-between mb-6">
                      <div>
                        <h2 className="font-archivo font-bold text-lg mb-1">
                          {radarMode === 'priority' && 'Priority Radar'}
                          {radarMode === 'actions' && 'Action Items'}
                          {radarMode === 'summary' && 'Inbox Summary'}
                          {radarMode === 'pending' && 'Pending Actions'}
                        </h2>
                        <p className="text-sm text-gray-400">
                          {radarMode === 'priority' && 'Critical messages requiring attention'}
                          {radarMode === 'actions' && 'Tasks extracted from your messages'}
                          {radarMode === 'summary' && 'AI-generated overview of your inbox'}
                          {radarMode === 'pending' && 'Agent actions awaiting your approval'}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setPriorityPanelOpen(false)}
                        className="h-8 w-8 -mr-2 -mt-1 text-gray-400 hover:text-gray-100"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                    </div>

                    {/* Priority Mode */}
                    {radarMode === 'priority' && (
                      <div className="space-y-4">
                        {radarPriorities.length > 0 ? (
                          radarPriorities.map((item, index) => (
                            <motion.div
                              key={item.messageId}
                              initial={{ x: -50, opacity: 0 }}
                              animate={{ x: 0, opacity: 1 }}
                              transition={{ delay: index * 0.1 }}
                              className={cn(
                                "p-4 rounded-xl border cursor-pointer transition-all hover:scale-[1.02]",
                                item.priority === 'urgent'
                                  ? "bg-red-500/10 border-red-500/30 hover:border-red-500/50"
                                  : "bg-amber-500/10 border-amber-500/30 hover:border-amber-500/50"
                              )}
                              onClick={() => {
                                playSound('click')
                                // Find the message and its conversation
                                const msg = inboxMessages.find(m => m.id === item.messageId)
                                if (msg?.conversationId) {
                                  setSelectedConversation(msg.conversationId)
                                }
                              }}
                            >
                              <div className="flex items-center gap-2 mb-2">
                                <span className={cn(
                                  "px-2 py-0.5 rounded text-xs font-medium uppercase",
                                  item.priority === 'urgent'
                                    ? "bg-red-500/20 text-red-400"
                                    : "bg-amber-500/20 text-amber-400"
                                )}>
                                  {item.priority}
                                </span>
                                <span className="text-xs text-gray-500">{item.channel}</span>
                              </div>
                              <p className="font-medium text-sm mb-1">{item.sender}</p>
                              <p className="text-sm text-gray-400 line-clamp-2">{item.content}</p>
                              <p className="text-xs text-gray-500 mt-2 italic">{item.reason}</p>
                            </motion.div>
                          ))
                        ) : (
                          <div className="text-center py-8 text-gray-500">
                            <Zap className="h-8 w-8 mx-auto mb-2 opacity-50" />
                            <p className="text-sm">Run /prioritize to analyze your inbox</p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Actions Mode */}
                    {radarMode === 'actions' && (
                      <div className="space-y-3">
                        {radarActions.length > 0 ? (
                          radarActions.map((action, index) => (
                            <motion.div
                              key={index}
                              initial={{ x: -50, opacity: 0 }}
                              animate={{ x: 0, opacity: 1 }}
                              transition={{ delay: index * 0.1 }}
                              className="p-4 rounded-xl bg-teal-500/10 border border-teal-500/30"
                            >
                              <div className="flex items-start gap-3">
                                <div className="w-5 h-5 rounded-full border-2 border-teal-500 flex-shrink-0 mt-0.5" />
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium text-sm">{action.task}</p>
                                  {action.assignee && (
                                    <p className="text-xs text-gray-400 mt-1">Assignee: {action.assignee}</p>
                                  )}
                                  {action.deadline && (
                                    <p className="text-xs text-amber-400 mt-1">Due: {action.deadline}</p>
                                  )}
                                  <p className="text-xs text-gray-500 mt-2 truncate">From: {action.source}</p>
                                </div>
                              </div>
                            </motion.div>
                          ))
                        ) : (
                          <div className="text-center py-8 text-gray-500">
                            <Activity className="h-8 w-8 mx-auto mb-2 opacity-50" />
                            <p className="text-sm">Run /actions to extract tasks</p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Summary Mode */}
                    {radarMode === 'summary' && (
                      <div className="space-y-4">
                        {radarSummary ? (
                          <>
                            <div className="p-4 rounded-xl bg-cyan-500/10 border border-cyan-500/30">
                              <p className="text-sm leading-relaxed">{radarSummary.summary}</p>
                            </div>

                            {radarSummary.keyPoints.length > 0 && (
                              <div>
                                <h3 className="text-xs font-semibold uppercase text-gray-500 mb-2">Key Points</h3>
                                <ul className="space-y-2">
                                  {radarSummary.keyPoints.map((point, i) => (
                                    <li key={i} className="flex items-start gap-2 text-sm">
                                      <span className="text-teal-500 mt-1">•</span>
                                      <span>{point}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            {radarSummary.actionItems.length > 0 && (
                              <div>
                                <h3 className="text-xs font-semibold uppercase text-gray-500 mb-2">Action Items</h3>
                                <ul className="space-y-2">
                                  {radarSummary.actionItems.map((item, i) => (
                                    <li key={i} className="flex items-start gap-2 text-sm">
                                      <span className="text-amber-500 mt-1">→</span>
                                      <span>{item}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}

                            <div className="flex items-center gap-2 pt-2">
                              <span className="text-xs text-gray-500">Sentiment:</span>
                              <span className={cn(
                                "px-2 py-0.5 rounded text-xs font-medium",
                                radarSummary.sentiment === 'positive' && "bg-emerald-500/20 text-emerald-400",
                                radarSummary.sentiment === 'negative' && "bg-red-500/20 text-red-400",
                                radarSummary.sentiment === 'neutral' && "bg-gray-500/20 text-gray-400",
                                radarSummary.sentiment === 'mixed' && "bg-amber-500/20 text-amber-400"
                              )}>
                                {radarSummary.sentiment}
                              </span>
                            </div>
                          </>
                        ) : (
                          <div className="text-center py-8 text-gray-500">
                            <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-50" />
                            <p className="text-sm">Run /summarize to get an overview</p>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Pending Mode - Agent actions awaiting approval */}
                    {radarMode === 'pending' && (
                      <PendingActionsPanel
                        compact
                        embedded
                        className="border-0 shadow-none bg-transparent"
                      />
                    )}

                    {/* AI Actions */}
                    <div className="mt-8 p-4 rounded-xl bg-gradient-to-br from-teal-500/10 to-cyan-500/10 border border-teal-500/20">
                      <div className="flex items-center gap-2 mb-3">
                        <Sparkles className="h-5 w-5 text-teal-400" />
                        <span className="font-semibold text-sm">AI Assistant</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          size="sm"
                          variant={radarMode === 'priority' ? 'secondary' : 'ghost'}
                          onClick={() => handleAICommand('prioritize', '')}
                          className="justify-start text-xs"
                        >
                          <Zap className="h-3 w-3 mr-2" />
                          Prioritize
                        </Button>
                        <Button
                          size="sm"
                          variant={radarMode === 'summary' ? 'secondary' : 'ghost'}
                          onClick={() => handleAICommand('summarize', '')}
                          className="justify-start text-xs"
                        >
                          <MessageSquare className="h-3 w-3 mr-2" />
                          Summarize
                        </Button>
                        <Button
                          size="sm"
                          variant={radarMode === 'actions' ? 'secondary' : 'ghost'}
                          onClick={() => handleAICommand('actions', '')}
                          className="justify-start text-xs"
                        >
                          <Activity className="h-3 w-3 mr-2" />
                          Extract Actions
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleAICommand('reply', '')}
                          className="justify-start text-xs"
                        >
                          <Filter className="h-3 w-3 mr-2" />
                          Smart Reply
                        </Button>
                      </div>

                      {/* Pending Actions Button */}
                      {pendingActions.length > 0 && (
                        <Button
                          size="sm"
                          variant={radarMode === 'pending' ? 'secondary' : 'outline'}
                          onClick={() => setRadarMode('pending')}
                          className="w-full mt-3 justify-center text-xs"
                        >
                          <Bot className="h-3 w-3 mr-2" />
                          View Pending ({pendingActions.length})
                        </Button>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Main Content Grid */}
            <motion.main layout="position" className="flex-1 flex relative overflow-hidden">
              {/* Gmail: Email inbox experience */}
              {selectedChannel === 'gmail' ? (
                <EmailInboxView
                  className="flex-1"
                  emails={gmailEmailThreads}
                  onStarEmail={handleStarEmail}
                  onArchiveEmail={handleArchiveEmail}
                  onDeleteEmail={handleDeleteEmail}
                />
              ) : (
                <>
                  {/* Non-Gmail: Regular Inbox + Conversation View */}
                  <AnimatePresence initial={false}>
                    {!inboxCollapsed && !conversationMaximized && (
                      <motion.div
                        initial={{ width: 0, opacity: 0 }}
                        animate={{
                          width: sidebarCollapsed
                            ? (viewMode === 'focus' ? 520 : 460)
                            : (viewMode === 'focus' ? 480 : 420),
                          opacity: 1
                        }}
                        exit={{ width: 0, opacity: 0 }}
                        transition={{ type: "spring", damping: 25, stiffness: 300 }}
                        className={cn(
                          "border-r border-gray-800 overflow-hidden flex-shrink-0 relative",
                          !isDark && "border-gray-200"
                        )}
                        style={{ willChange: 'width, opacity' }}
                      >
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setInboxCollapsed(true)}
                          className={cn(
                            "absolute top-1/2 -translate-y-1/2 -right-3 z-10 h-6 w-6 rounded-full border",
                            isDark
                              ? "bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-gray-100 border-gray-700"
                              : "bg-white hover:bg-gray-100 text-gray-500 hover:text-gray-700 border-gray-300 shadow-sm"
                          )}
                        >
                          <ChevronLeft className="h-3 w-3" />
                        </Button>
                        <Inbox
                          className="h-full"
                          selectedId={selectedConversation}
                          selectedChannel={selectedChannel}
                          discordFilter={discordFilter}
                          onSelectConversation={(id) => {
                            playSound('click')
                            setSelectedConversation(id)
                            setSmartReplies([])
                          }}
                          onChannelCountsChange={setChannelCounts}
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Inbox expand button when collapsed */}
                  {inboxCollapsed && !conversationMaximized && (
                    <div className={cn(
                      "flex-shrink-0 border-r border-gray-800 flex items-start pt-3 px-1",
                      !isDark && "border-gray-200"
                    )}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setInboxCollapsed(false)}
                            className="h-8 w-8 text-gray-400 hover:text-gray-100"
                          >
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="right">Expand inbox</TooltipContent>
                      </Tooltip>
                    </div>
                  )}

                  {/* Conversation View */}
                  <motion.div
                    layout="position"
                    className="flex-1 relative overflow-hidden"
                  >
                    <div className="absolute top-4 right-4 z-10">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setConversationMaximized(!conversationMaximized)}
                            className="bg-gray-900/50 backdrop-blur-sm"
                          >
                            {conversationMaximized ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>{conversationMaximized ? 'Exit Full Screen' : 'Full Screen'}</TooltipContent>
                      </Tooltip>
                    </div>

                    <ConversationView
                      className="h-full"
                      conversationId={selectedConversation}
                      smartReplies={smartReplies}
                      smartRepliesLoading={smartRepliesLoading}
                      onSmartReplyUsed={() => setSmartReplies([])}
                    />
                  </motion.div>
                </>
              )}
            </motion.main>

            {/* Contacts Panel */}
            <ContactsPanel
              isOpen={contactsOpen}
              onClose={() => setContactsOpen(false)}
              onSelectContact={(contact) => {
                // Check if a specific conversation was selected
                const conversationId = (contact.metadata as Record<string, unknown>)?.selectedConversationId as string | undefined
                if (conversationId) {
                  setSelectedConversation(conversationId)
                  setContactsOpen(false)
                }
              }}
            />

            {/* Calendar Sidebar */}
            <CalendarSidebar
              key={calendarRefreshKey}
              isOpen={calendarOpen}
              onClose={() => setCalendarOpen(false)}
              initialView={calendarView}
            />

            {/* AI Overlays */}
            <ActionOverlay />
            <GenerativeDashboard />
          </div>

          {/* Command Palette */}
          <CommandPalette
            open={commandPaletteOpen}
            onOpenChange={setCommandPaletteOpen}
            commands={navigationCommands}
            onAICommand={handleAICommand}
            conversationId={selectedConversation}
            onOpenCalendar={handleOpenCalendar}
            onCreateEvent={handleCreateEvent}
          />

          {/* Search Modal */}
          <SearchModal
            open={searchOpen}
            onOpenChange={setSearchOpen}
          />

          {/* Settings Modal */}
          <SettingsModal
            open={settingsOpen}
            onOpenChange={setSettingsOpen}
            initialTab={settingsTab}
          />

          {/* Create Event Modal */}
          <CreateEventModal
            isOpen={createEventOpen}
            onClose={() => setCreateEventOpen(false)}
            onEventCreated={() => {
              // Refresh calendar sidebar by incrementing key
              setCalendarRefreshKey(k => k + 1)
            }}
          />
        </LayoutGroup>

        {/* Global Styles */}
        <style jsx global>{`
          :root {
            --font-archivo: ${archivo.style.fontFamily};
            --font-mono: ${mono.style.fontFamily};
          }

          /* Custom scrollbar */
          ::-webkit-scrollbar {
            width: 8px;
            height: 8px;
          }

          ::-webkit-scrollbar-track {
            background: transparent;
          }

          ::-webkit-scrollbar-thumb {
            background: rgb(55 65 81 / 0.5);
            border-radius: 4px;
          }

          ::-webkit-scrollbar-thumb:hover {
            background: rgb(55 65 81 / 0.8);
          }

          /* Focus styles */
          *:focus-visible {
            outline: 2px solid rgb(20 184 166 / 0.5);
            outline-offset: 2px;
            border-radius: 4px;
          }

          /* Animations */
          @keyframes float {
            0%, 100% { transform: translateY(0); }
            50% { transform: translateY(-10px); }
          }

          .animate-float {
            animation: float 6s ease-in-out infinite;
          }
        `}</style>
      </div>
    </TooltipProvider>
  )
}