"use client"

import React from 'react'
import { motion, AnimatePresence, LayoutGroup } from 'framer-motion'
import { AppShell } from '@/components/layout/app-shell'
import { type DiscordFilter, type SlackFilter } from '@/components/sidebar/sidebar'
import { DiscordSidebarSection } from '@/components/sidebar/discord-sidebar-section'
import { SlackSidebarSection } from '@/components/sidebar/slack-sidebar-section'
import { useMatrixBridges } from '@/components/providers/matrix/providers/matrix-bridges-provider'
import { Inbox } from '@/components/inbox/inbox'
import { ConversationView } from '@/components/conversation/conversation-view'
import { EmailReaderConcept } from '@/components/email'
import { CalendarSidebar, CreateEventModal } from '@/components/calendar'
import { ContactsPanel } from '@/components/contacts'
import { CalendarModal } from '@/components/header/calendar-modal'
import { ContactsModal } from '@/components/header/contacts-modal'
import { OmniSearch } from '@/components/search/omni-search'
import { SettingsModal } from '@/components/settings/settings-modal'
import { IntegrationsModal } from '@/components/integrations/integrations-modal'
import { SnippetsPanel } from '@/components/snippets/snippets-panel'
import { RecentOpens } from '@/components/inbox/recent-opens'
import { AgentActivityFeed } from '@/components/agent/activity/agent-activity-feed'
import { useKeyboardNavigation } from '@/hooks/use-keyboard-navigation'
import { useAI } from '@/hooks/use-ai'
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
  CuteChevronLeftIcon, CuteChevronRightIcon,
  CuteMaximize2Icon, CuteMinimize2Icon,
} from '@/components/icons/cute-icons'
import { useRouter, useParams, useSearchParams } from 'next/navigation'
import { toast } from 'sonner'
import { cn, htmlToText } from '@/lib/utils'
import { useTheme } from 'next-themes'
import { useAmbientMode, ambientModeStyles } from '@/contexts/ambient-mode-context'
import { usePendingActions } from '@/hooks/use-pending-actions'
import { PriorityRadar, type RadarMode, type RadarPriority, type RadarAction, type RadarSummary } from '@/components/app/priority-radar'
import {
  useNavigationState,
  useUIState,
  useAppActions,
} from '@/stores/app-store'
import { FaceTimeProvider } from '@/components/facetime'
import { useBackgroundSync } from '@/hooks/use-background-sync'
import { PersistentVoiceIndicator } from '@/components/discord'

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
  const searchParams = useSearchParams()
  const locale = (params?.locale as string) || 'en'

  // ============================================
  // Background sync for Gmail & Contacts (every 60s)
  // ============================================
  useBackgroundSync({ interval: 60000, syncOnMount: true })

  // ============================================
  // Handle OAuth success - trigger sync after redirect
  // (Serverless functions kill background tasks after response)
  // ============================================
  React.useEffect(() => {
    const success = searchParams.get('success')
    if (!success) return

    const triggerSync = async () => {
      if (success === 'gmail') {
        toast.info('Syncing Gmail...', { id: 'gmail-sync' })
        try {
          const res = await fetch('/api/integrations/gmail/sync', { method: 'POST' })
          const data = await res.json()
          if (data.success) {
            toast.success(`Synced ${data.synced} emails`, { id: 'gmail-sync' })
          } else {
            toast.error('Gmail sync failed', { id: 'gmail-sync' })
          }
        } catch {
          toast.error('Gmail sync failed', { id: 'gmail-sync' })
        }
      } else if (success === 'outlook') {
        toast.info('Syncing Outlook...', { id: 'outlook-sync' })
        try {
          const res = await fetch('/api/integrations/outlook/sync', { method: 'POST' })
          const data = await res.json()
          if (data.success) {
            toast.success(`Synced ${data.synced} emails`, { id: 'outlook-sync' })
          } else {
            toast.error('Outlook sync failed', { id: 'outlook-sync' })
          }
        } catch {
          toast.error('Outlook sync failed', { id: 'outlook-sync' })
        }
      }
      // Clear the success param from URL
      const url = new URL(window.location.href)
      url.searchParams.delete('success')
      router.replace(url.pathname + url.search, { scroll: false })
    }

    triggerSync()
  }, [searchParams, router])

  // ============================================
  // App Store - Secure in-memory state (no localStorage)
  // Uses useShallow selectors to prevent re-render loops
  // ============================================
  const {
    selectedChannel,
    selectedConversation: storeSelectedConversation,
    discordFilter: storeDiscordFilter,
    slackFilter: storeSlackFilter,
    channelCounts,
  } = useNavigationState()

  const {
    priorityPanelOpen,
    contactsPanelOpen,
    activeModal,
  } = useUIState()

  const {
    selectChannel,
    selectConversation,
    togglePriorityPanel,
    toggleContactsPanel,
    openModal,
    closeModal,
    setChannelCounts,
  } = useAppActions()

  // Convert store null values to undefined for component compatibility
  const selectedConversation = storeSelectedConversation ?? undefined
  const discordFilter = (storeDiscordFilter ?? undefined) as DiscordFilter | undefined
  const slackFilter = (storeSlackFilter ?? undefined) as SlackFilter | undefined
  const contactsOpen = contactsPanelOpen

  // Derived modal states from activeModal
  const omniSearchOpen = activeModal === 'command' || activeModal === 'search'
  const settingsOpen = activeModal === 'settings'
  const calendarOpen = activeModal === 'calendar'
  const integrationsOpen = activeModal === 'integrations'

  // Stable setter functions using React.useCallback
  const setOmniSearchOpen = React.useCallback(
    (open: boolean) => open ? openModal('command') : closeModal(),
    [openModal, closeModal]
  )
  const setSettingsOpen = React.useCallback(
    (open: boolean) => open ? openModal('settings') : closeModal(),
    [openModal, closeModal]
  )
  const setCalendarOpen = React.useCallback(
    (open: boolean) => open ? openModal('calendar') : closeModal(),
    [openModal, closeModal]
  )
  const setContactsOpen = React.useCallback(
    (open: boolean) => {
      if (open !== contactsOpen) toggleContactsPanel()
    },
    [contactsOpen, toggleContactsPanel]
  )
  const setPriorityPanelOpen = React.useCallback(
    (open: boolean) => {
      if (open !== priorityPanelOpen) togglePriorityPanel()
    },
    [priorityPanelOpen, togglePriorityPanel]
  )

  // Legacy setter for component compatibility
  const setSelectedConversation = React.useCallback(
    (id: string | undefined) => selectConversation(id ?? null),
    [selectConversation]
  )

  // ============================================
  // Local UI State (not shared across components)
  // ============================================
  const [settingsTab, setSettingsTab] = React.useState<'profile' | 'channels' | 'preferences' | 'notifications' | 'security' | 'automation' | 'agent'>('profile')
  const [sidebarCollapsed] = React.useState(false)
  const [inboxCollapsed, setInboxCollapsed] = React.useState(false)
  const [conversationMaximized, setConversationMaximized] = React.useState(false)
  const [viewMode, setViewMode] = React.useState<'default' | 'focus' | 'command'>('default')
  const [soundEnabled] = React.useState(true)
  const [mounted, setMounted] = React.useState(false)
  const [smartReplies, setSmartReplies] = React.useState<Array<{ text: string; confidence: number }>>([])
  const [smartRepliesLoading, setSmartRepliesLoading] = React.useState(false)
  const [calendarView, setCalendarView] = React.useState<'day' | 'week'>('day')
  const [createEventOpen, setCreateEventOpen] = React.useState(false)
  const [calendarRefreshKey, setCalendarRefreshKey] = React.useState(0)

  // Modal states for peek card "View all" actions
  const [calendarModalOpen, setCalendarModalOpen] = React.useState(false)
  const [contactsModalOpen, setContactsModalOpen] = React.useState(false)
  const [snippetsPanelOpen, setSnippetsPanelOpen] = React.useState(false)
  const [recentOpensOpen, setRecentOpensOpen] = React.useState(false)
  const [agentActivityOpen, setAgentActivityOpen] = React.useState(false)

  // Thread messages cache for email threading view
  // Maps conversationId -> array of all messages in thread
  const [threadMessagesCache, setThreadMessagesCache] = React.useState<Record<string, {
    id: string
    from: { name: string; email: string; avatar?: string }
    to?: string[]
    cc?: string[]
    htmlContent?: string
    content?: string
    timestamp: Date
    isRead: boolean
  }[]>>({})

  // Labels cache for displaying conversation labels
  // Maps conversationId -> array of labels
  const [labelsCache, setLabelsCache] = React.useState<Record<string, {
    id: string
    name: string
    color: string | null
    icon?: string | null
  }[]>>({})

  // Mobile detection for responsive layout
  const [isMobile, setIsMobile] = React.useState(false)
  React.useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768)
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  // Dynamic radar state (using imported types from PriorityRadar)
  const [radarMode, setRadarMode] = React.useState<RadarMode>('priority')
  const [radarPriorities, setRadarPriorities] = React.useState<RadarPriority[]>([])
  const [radarActions, setRadarActions] = React.useState<RadarAction[]>([])
  const [radarSummary, setRadarSummary] = React.useState<RadarSummary | null>(null)
  const { resolvedTheme } = useTheme()

  // Matrix bridge status for Discord and Slack connections
  const { bridgeStatuses } = useMatrixBridges()
  const discordStatus = bridgeStatuses['discord']
  const isDiscordConnected = discordStatus?.connected ?? false
  const slackStatus = bridgeStatuses['slack']
  const isSlackConnected = slackStatus?.connected ?? false
  const { mode: ambientMode } = useAmbientMode()
  const ambientStyles = ambientModeStyles[ambientMode]

  // Pending agent actions awaiting approval
  const { actions: pendingActions, batchApprove, batchReject } = usePendingActions()

  // Get real message stats from inbox store
  const inboxMessages = useInboxStore((state) => state.messages)

  // Transform Gmail messages into EmailThread format with thread caching for full conversations
  const gmailEmailThreads = React.useMemo(() => {
    const gmailMessages = inboxMessages.filter(m => m.platform.toLowerCase() === 'gmail')
    const threadMap = new Map<string, typeof gmailMessages>()

    gmailMessages.forEach(m => {
      const threadId = (m.metadata as Record<string, unknown>)?.threadId as string | undefined
      const groupKey = threadId || m.conversationId || m.id
      if (!threadMap.has(groupKey)) threadMap.set(groupKey, [])
      threadMap.get(groupKey)!.push(m)
    })

    return Array.from(threadMap.entries()).map(([, messages]) => {
      const sortedMessages = [...messages].sort(
        (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
      )
      const latestMessage = sortedMessages[sortedMessages.length - 1]
      const firstMessage = sortedMessages[0]
      const convId = latestMessage.conversationId
      const cachedMessages = convId ? threadMessagesCache[convId] : null

      // Get cached labels for this conversation
      const cachedLabels = convId ? labelsCache[convId] : null

      return {
        id: convId || latestMessage.id,
        conversationId: convId,
        threadId: (latestMessage.metadata as Record<string, unknown>)?.threadId as string | undefined,
        messageId: latestMessage.id,
        from: { name: latestMessage.from.name, email: latestMessage.from.email || '', avatar: latestMessage.from.avatar },
        to: latestMessage.to,
        cc: latestMessage.cc,
        subject: firstMessage.subject || 'No Subject',
        preview: htmlToText(latestMessage.content).substring(0, 150),
        content: latestMessage.content,
        htmlContent: latestMessage.htmlContent,
        timestamp: new Date(latestMessage.timestamp),
        isRead: !sortedMessages.some(m => !m.isRead),
        isStarred: sortedMessages.some(m => m.isStarred),
        isReminder: false,
        labels: cachedLabels || [],
        platform: 'gmail' as const,
        category: (latestMessage.priority <= 2 ? 'important' : 'other') as 'important' | 'other',
        // Use cached full thread messages if available, otherwise use inbox messages
        messages: cachedMessages && cachedMessages.length > 1 ? cachedMessages : sortedMessages.map(m => ({
          id: m.id,
          from: { name: m.from.name, email: m.from.email || '', avatar: m.from.avatar },
          to: m.to, cc: m.cc, htmlContent: m.htmlContent || undefined, content: m.content,
          timestamp: new Date(m.timestamp), isRead: m.isRead,
        })),
        messageCount: cachedMessages?.length || sortedMessages.length,
      }
    }).sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
  }, [inboxMessages, threadMessagesCache, labelsCache])

  // Fetch full thread messages and labels when viewing a Gmail email
  React.useEffect(() => {
    if (selectedChannel !== 'gmail' || !selectedConversation) return
    const thread = gmailEmailThreads.find(t => t.conversationId === selectedConversation || t.id === selectedConversation)
    if (!thread?.conversationId) return

    // Fetch thread messages if not cached
    if (!threadMessagesCache[thread.conversationId]) {
      fetch(`/api/conversations/${thread.conversationId}/messages`)
        .then(r => r.ok ? r.json() : null)
        .then(data => {
          if (data?.messages?.length > 0) {
            setThreadMessagesCache(prev => ({
              ...prev,
              [thread.conversationId!]: data.messages.map((m: any) => ({
                id: m.id, from: { name: m.from.name, email: m.from.email, avatar: undefined },
                to: m.to, cc: m.cc, htmlContent: m.htmlContent || undefined, content: m.content || undefined,
                timestamp: new Date(m.timestamp), isRead: m.isRead,
              }))
            }))
          }
        })
        .catch(err => console.error('Error fetching thread:', err))
    }

    // Fetch labels if not cached
    if (!labelsCache[thread.conversationId]) {
      fetch(`/api/conversations/${thread.conversationId}/labels`)
        .then(r => r.ok ? r.json() : null)
        .then(data => {
          if (data?.labels) {
            setLabelsCache(prev => ({
              ...prev,
              [thread.conversationId!]: data.labels.map((l: any) => ({
                id: l.id,
                name: l.name,
                color: l.color,
                icon: l.icon || null,
              }))
            }))
          }
        })
        .catch(err => console.error('Error fetching labels:', err))
    }
  }, [selectedChannel, selectedConversation, gmailEmailThreads, threadMessagesCache, labelsCache])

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

  // Handler for marking email as unread (syncs with Gmail)
  const handleMarkUnread = React.useCallback(async (id: string) => {
    const store = useInboxStore.getState()
    const msg = inboxMessages.find(m => m.conversationId === id || m.id === id)
    if (!msg) return

    // Optimistic UI update
    store.updateMessage(msg.id, { isRead: false })

    try {
      // Call API to update database and sync with Gmail
      const response = await fetch(`/api/messages/${encodeURIComponent(msg.id)}/read`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isRead: false }),
      })

      if (!response.ok) {
        // Revert on error
        store.updateMessage(msg.id, { isRead: true })
        const data = await response.json()
        toast.error(data.error || 'Failed to mark as unread')
        return
      }

      const data = await response.json()
      if (data.gmailSynced) {
        toast.success('Marked as unread')
      } else {
        toast.success('Marked as unread locally')
      }
    } catch (error) {
      // Revert on error
      store.updateMessage(msg.id, { isRead: true })
      toast.error('Failed to mark as unread')
      console.error('Mark unread error:', error)
    }
  }, [inboxMessages])

  // Handler for sending email replies
  const handleSendReply = React.useCallback(async (params: {
    emailId: string
    threadId?: string
    messageId?: string
    platform?: 'gmail' | 'outlook' | 'icloud'
    body: string
    mode: 'reply' | 'reply-all' | 'forward'
    forwardTo?: string
  }): Promise<{ success: boolean; error?: string }> => {
    const { threadId, body, platform } = params
    // Note: 'mode' (reply/reply-all/forward) is available but not yet used
    // Will be needed when implementing reply-all and forward functionality

    // Validate we have the necessary data
    if (!body.trim()) {
      return { success: false, error: 'Message body is required' }
    }

    try {
      // Route to the appropriate platform API
      if (platform === 'gmail') {
        if (!threadId) {
          return { success: false, error: 'Thread ID is required for Gmail replies' }
        }

        const response = await fetch('/api/integrations/gmail/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            threadId,
            body,
            // Note: reply-all and forward would need additional handling
            // For now, we just support basic reply
          }),
        })

        const data = await response.json()

        if (!response.ok) {
          return { success: false, error: data.error || 'Failed to send reply' }
        }

        toast.success('Reply sent!')
        return { success: true }

      } else if (platform === 'outlook') {
        // TODO: Implement Outlook reply
        return { success: false, error: 'Outlook replies not yet implemented' }

      } else {
        return { success: false, error: `Platform ${platform || 'unknown'} not supported` }
      }

    } catch (error) {
      console.error('Send reply error:', error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send reply'
      }
    }
  }, [])

  // Handler for sending new emails (compose)
  const handleSendNewEmail = React.useCallback(async (params: {
    to: string
    cc?: string
    bcc?: string
    subject: string
    body: string
    platform?: 'gmail' | 'outlook' | 'icloud'
  }): Promise<{ success: boolean; error?: string }> => {
    const { to, cc, bcc, subject, body, platform } = params

    if (!to.trim() || !subject.trim() || !body.trim()) {
      return { success: false, error: 'To, subject, and body are required' }
    }

    try {
      if (platform === 'gmail' || !platform) {
        // Use the existing Gmail send endpoint which supports both new emails and replies
        const response = await fetch('/api/integrations/gmail/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ to, cc, bcc, subject, body }),
        })

        const data = await response.json()

        if (!response.ok) {
          return { success: false, error: data.error || 'Failed to send email' }
        }

        toast.success('Email sent!')
        return { success: true }
      } else {
        return { success: false, error: `Platform ${platform} not yet supported for compose` }
      }
    } catch (error) {
      console.error('Send new email error:', error)
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send email'
      }
    }
  }, [])

  // Prevent hydration mismatch - only use theme after mount
  React.useEffect(() => setMounted(true), [])
  const isDark = mounted && resolvedTheme === 'dark'

  // Handler for opening settings from OmniSearch
  const handleOpenSettings = React.useCallback((tab?: string) => {
    if (tab) {
      setSettingsTab(tab as typeof settingsTab)
    }
    setSettingsOpen(true)
  }, [])

  // Calendar handlers
  const handleOpenCalendar = React.useCallback((view: 'day' | 'week') => {
    setCalendarView(view)
    setCalendarModalOpen(true)
    setOmniSearchOpen(false)
  }, [setOmniSearchOpen])

  const handleCreateEvent = React.useCallback(() => {
    setCreateEventOpen(true)
    setOmniSearchOpen(false)
  }, [setOmniSearchOpen])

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

        case 'snippets':
          setSnippetsPanelOpen(true)
          break

        case 'opens':
          setRecentOpensOpen(true)
          break

        case 'activity':
          setAgentActivityOpen(true)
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

  // Keyboard shortcuts
  useKeyboardNavigation([
    {
      key: 'k',
      cmd: true,
      description: 'Open command palette',
      action: () => setOmniSearchOpen(true),
    },
    {
      key: 'f',
      cmd: true,
      description: 'Open search',
      action: () => setOmniSearchOpen(true),
    },
    {
      key: 'p',
      cmd: true,
      description: 'Toggle priority panel',
      action: () => setPriorityPanelOpen(!priorityPanelOpen),
    },
    {
      key: 'f',
      cmd: true,
      shift: true,
      description: 'Toggle focus mode',
      action: () => setViewMode(viewMode === 'focus' ? 'default' : 'focus'),
    }
  ])

  return (
    <FaceTimeProvider>
    <TooltipProvider delayDuration={0}>
      <AppShell
        className={cn(
          mono.variable,
          archivo.variable,
          ambientStyles.container,
          ambientStyles.transition
        )}
        selectedChannel={selectedChannel}
        channelCounts={channelCounts}
        agentActive={pendingActions.length > 0}
        agentProcessing={false}
        pendingActions={pendingActions.map(a => ({
          id: a.id,
          type: (a.action?.toLowerCase() || 'reply') as 'reply' | 'archive' | 'label' | 'forward' | 'schedule',
          title: a.reasoning || `${a.action} action`,
          description: a.proposedContent || undefined,
        }))}
        onChannelSelect={(channelId) => selectChannel(channelId)}
        onSearchClick={() => setOmniSearchOpen(true)}
        onCommandPaletteClick={() => setOmniSearchOpen(true)}
        onSettingsClick={() => setSettingsOpen(true)}
        onAgentClick={() => setPriorityPanelOpen(!priorityPanelOpen)}
        onAgentReview={() => setPriorityPanelOpen(true)}
        onAgentApproveAll={async () => {
          // Approve all pending actions
          const ids = pendingActions.map(a => a.id)
          await batchApprove(ids)
          toast.success(`Approved ${ids.length} actions`)
        }}
        onAgentDismiss={async () => {
          // Reject/dismiss all pending actions
          const ids = pendingActions.map(a => a.id)
          await batchReject(ids, 'Dismissed by user')
          toast.success(`Dismissed ${ids.length} actions`)
        }}
        onOpenFullCalendar={() => setCalendarModalOpen(true)}
        onOpenFullContacts={() => setContactsModalOpen(true)}
        onSelectContact={async (contact) => {
          // Handle contact selection - find and open their conversation
          const existingConvId = (contact.metadata as Record<string, unknown>)?.selectedConversationId as string | undefined
          if (existingConvId) {
            setSelectedConversation(existingConvId)
            return
          }

          // Look up conversations for this contact
          try {
            const res = await fetch(`/api/contacts/conversations?contactId=${contact.id}`)
            if (res.ok) {
              const data = await res.json()
              if (data.conversations?.length > 0) {
                // Select the most recent conversation
                setSelectedConversation(data.conversations[0].id)
              } else {
                toast.info(`No conversations found for ${contact.name || 'this contact'}`)
              }
            }
          } catch (err) {
            console.error('Failed to find contact conversations:', err)
          }
        }}
      >
        {/* Priority Panel - Fixed overlay (outside LayoutGroup) */}
        <PriorityRadar
          isOpen={priorityPanelOpen}
          onClose={() => setPriorityPanelOpen(false)}
          isDark={isDark}
          mode={radarMode}
          onModeChange={setRadarMode}
          priorities={radarPriorities}
          actions={radarActions}
          summary={radarSummary}
          pendingActionsCount={pendingActions.length}
          onPriorityClick={(messageId) => {
            playSound('click')
            const msg = inboxMessages.find(m => m.id === messageId)
            if (msg?.conversationId) {
              setSelectedConversation(msg.conversationId)
            }
          }}
          onAICommand={(command) => handleAICommand(command, '')}
        />

        <LayoutGroup>
            {/* Main Content Grid */}
            <motion.main layout="position" className="flex-1 h-full flex relative overflow-hidden">
              {/* Gmail: Email inbox experience */}
              {selectedChannel === 'gmail' ? (
                <EmailReaderConcept
                  className="flex-1"
                  emails={gmailEmailThreads}
                  selectedEmailId={selectedConversation}
                  onStarEmail={handleStarEmail}
                  onArchiveEmail={handleArchiveEmail}
                  onDeleteEmail={handleDeleteEmail}
                  onMarkUnread={handleMarkUnread}
                  onSendReply={handleSendReply}
                  onSendNewEmail={handleSendNewEmail}
                />
              ) : (
                <>
                  {/* Non-Gmail: Regular Inbox + Conversation View */}
                  {/* Mobile: Show inbox OR conversation, not both */}
                  {/* Desktop: Show both side by side */}

                  {/* Discord Server/Channel Filter Panel */}
                  {selectedChannel === 'discord' && !isMobile && (
                    <div className={cn(
                      "w-64 h-full border-r flex-shrink-0 overflow-hidden",
                      isDark ? "border-gray-800 bg-gray-900/50" : "border-gray-200 bg-gray-50"
                    )}>
                      <DiscordSidebarSection
                        isConnected={isDiscordConnected}
                        collapsed={false}
                        isSelected={true}
                        unreadCount={channelCounts['discord'] || 0}
                        selectedFilter={discordFilter}
                        onConnect={() => openModal('integrations')}
                        onSelect={(filter) => selectChannel('discord', filter)}
                        onManageServers={() => openModal('integrations')}
                      />
                    </div>
                  )}

                  {/* Slack Workspace/Channel Filter Panel */}
                  {selectedChannel === 'slack' && !isMobile && (
                    <div className={cn(
                      "w-64 h-full border-r flex-shrink-0 overflow-hidden",
                      isDark ? "border-gray-800 bg-gray-900/50" : "border-gray-200 bg-gray-50"
                    )}>
                      <SlackSidebarSection
                        isConnected={isSlackConnected}
                        collapsed={false}
                        isSelected={true}
                        unreadCount={channelCounts['slack'] || 0}
                        selectedFilter={slackFilter}
                        onConnect={() => openModal('integrations')}
                        onSelect={(filter) => selectChannel('slack', filter)}
                        onAddWorkspace={() => openModal('integrations')}
                      />
                    </div>
                  )}

                  {/* Inbox - on mobile: hide when conversation selected */}
                  <AnimatePresence initial={false}>
                    {!inboxCollapsed && !conversationMaximized && !(isMobile && selectedConversation) && (
                      <motion.div
                        initial={{ width: isMobile ? '100%' : 0, opacity: 0 }}
                        animate={{
                          width: isMobile
                            ? '100%' // Full width on mobile
                            : sidebarCollapsed
                              ? (viewMode === 'focus' ? 520 : 460)
                              : (viewMode === 'focus' ? 480 : 420),
                          opacity: 1
                        }}
                        exit={{ width: 0, opacity: 0 }}
                        transition={{ type: "spring", damping: 25, stiffness: 300 }}
                        className={cn(
                          "h-full overflow-hidden relative",
                          !isMobile && "border-r border-gray-800 flex-shrink-0",
                          !isMobile && !isDark && "border-gray-200",
                          isMobile && "flex-1" // Take full width on mobile
                        )}
                        style={{ willChange: 'width, opacity' }}
                      >
                        {/* Collapse button - desktop only */}
                        {!isMobile && (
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
                            <CuteChevronLeftIcon className="h-3 w-3" />
                          </Button>
                        )}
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

                  {/* Inbox expand button when collapsed - desktop only */}
                  {!isMobile && inboxCollapsed && !conversationMaximized && (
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
                            <CuteChevronRightIcon className="h-4 w-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent side="right">Expand inbox</TooltipContent>
                      </Tooltip>
                    </div>
                  )}

                  {/* Conversation View */}
                  {/* Mobile: Only show when conversation selected */}
                  {/* Desktop: Always show */}
                  {(!isMobile || selectedConversation) && (
                    <motion.div
                      layout="position"
                      className="flex-1 h-full relative overflow-hidden"
                    >
                      {/* Mobile: Back button to return to inbox */}
                      {isMobile && selectedConversation && (
                        <div className="absolute top-4 left-4 z-10">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setSelectedConversation(undefined)}
                            className="bg-gray-900/50 backdrop-blur-sm"
                          >
                            <CuteChevronLeftIcon className="h-4 w-4" />
                          </Button>
                        </div>
                      )}

                      {/* Desktop: Fullscreen toggle */}
                      {!isMobile && (
                        <div className="absolute top-4 right-4 z-10">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setConversationMaximized(!conversationMaximized)}
                                className="bg-gray-900/50 backdrop-blur-sm"
                              >
                                {conversationMaximized ? <CuteMinimize2Icon className="h-4 w-4" /> : <CuteMaximize2Icon className="h-4 w-4" />}
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>{conversationMaximized ? 'Exit Full Screen' : 'Full Screen'}</TooltipContent>
                          </Tooltip>
                        </div>
                      )}

                      <ConversationView
                        className="h-full"
                        conversationId={selectedConversation}
                        smartReplies={smartReplies}
                        smartRepliesLoading={smartRepliesLoading}
                        onSmartReplyUsed={() => setSmartReplies([])}
                      />
                    </motion.div>
                  )}
                </>
              )}
            </motion.main>

            {/* Contacts Panel */}
            <ContactsPanel
              isOpen={contactsOpen}
              onClose={() => setContactsOpen(false)}
              onSelectContact={async (contact) => {
                // Check if a specific conversation was already selected
                const existingConvId = (contact.metadata as Record<string, unknown>)?.selectedConversationId as string | undefined
                if (existingConvId) {
                  setSelectedConversation(existingConvId)
                  setContactsOpen(false)
                  return
                }

                // Look up conversations for this contact
                try {
                  const res = await fetch(`/api/contacts/conversations?contactId=${contact.id}`)
                  if (res.ok) {
                    const data = await res.json()
                    if (data.conversations?.length > 0) {
                      setSelectedConversation(data.conversations[0].id)
                      setContactsOpen(false)
                    } else {
                      toast.info(`No conversations found for ${contact.name || 'this contact'}`)
                    }
                  }
                } catch (err) {
                  console.error('Failed to find contact conversations:', err)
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

          {/* Unified Omni-Search (⌘K) */}
          <OmniSearch
            open={omniSearchOpen}
            onOpenChange={setOmniSearchOpen}
            onSelectConversation={(conversationId) => {
              setSelectedConversation(conversationId)
              setOmniSearchOpen(false)
            }}
            onSelectChannel={(channel) => selectChannel(channel)}
            onAICommand={handleAICommand}
            onOpenCalendar={handleOpenCalendar}
            onCreateEvent={handleCreateEvent}
            onOpenContacts={() => setContactsModalOpen(true)}
            onOpenSettings={handleOpenSettings}
            onNavigate={(path) => router.push(path)}
            locale={locale}
            // Email-specific props (only when Gmail channel and email selected)
            selectedEmail={
              selectedChannel === 'gmail' && selectedConversation
                ? (() => {
                    const thread = gmailEmailThreads.find(
                      t => t.conversationId === selectedConversation || t.id === selectedConversation
                    )
                    return thread
                      ? {
                          id: thread.id,
                          conversationId: thread.conversationId,
                          subject: thread.subject,
                        }
                      : undefined
                  })()
                : undefined
            }
            onReply={() => {
              // For now, just log - in future this could open a reply composer
              const thread = gmailEmailThreads.find(
                t => t.conversationId === selectedConversation || t.id === selectedConversation
              )
              if (thread) {
                console.log('Reply to:', thread.subject)
                toast.info('Reply functionality coming soon')
              }
            }}
            onReplyAll={() => {
              const thread = gmailEmailThreads.find(
                t => t.conversationId === selectedConversation || t.id === selectedConversation
              )
              if (thread) {
                console.log('Reply all to:', thread.subject)
                toast.info('Reply All functionality coming soon')
              }
            }}
            onForward={() => {
              const thread = gmailEmailThreads.find(
                t => t.conversationId === selectedConversation || t.id === selectedConversation
              )
              if (thread) {
                console.log('Forward:', thread.subject)
                toast.info('Forward functionality coming soon')
              }
            }}
            onArchive={() => {
              if (selectedConversation) {
                handleArchiveEmail(selectedConversation)
              }
            }}
            onStar={() => {
              if (selectedConversation) {
                handleStarEmail(selectedConversation)
              }
            }}
            onDelete={() => {
              if (selectedConversation) {
                handleDeleteEmail(selectedConversation)
              }
            }}
            onMarkUnread={() => {
              if (selectedConversation) {
                handleMarkUnread(selectedConversation)
              }
            }}
            onAddLabel={() => {
              // Label functionality requires modal - for now just log
              const thread = gmailEmailThreads.find(
                t => t.conversationId === selectedConversation || t.id === selectedConversation
              )
              if (thread) {
                console.log('Add label to:', thread.subject)
                toast.info('Label functionality coming soon')
              }
            }}
          />

          {/* Settings Modal */}
          <SettingsModal
            open={settingsOpen}
            onOpenChange={setSettingsOpen}
            initialTab={settingsTab}
          />

          {/* Integrations Modal */}
          <IntegrationsModal
            open={integrationsOpen}
            onOpenChange={(open) => open ? openModal('integrations') : closeModal()}
            initialPlatform={selectedChannel === 'slack' ? 'slack' : selectedChannel === 'discord' ? 'discord' : undefined}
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

          {/* Calendar Modal - opened from peek card "View full calendar" */}
          <CalendarModal
            open={calendarModalOpen}
            onOpenChange={setCalendarModalOpen}
            initialView={calendarView}
            onCreateEvent={() => {
              setCalendarModalOpen(false)
              setCreateEventOpen(true)
            }}
          />

          {/* Contacts Modal - opened from peek card "View all contacts" */}
          <ContactsModal
            open={contactsModalOpen}
            onOpenChange={setContactsModalOpen}
            onSelectContact={async (contact) => {
              // Navigate to conversation with this contact
              const existingConvId = (contact.metadata as Record<string, unknown>)?.selectedConversationId as string | undefined
              if (existingConvId) {
                setSelectedConversation(existingConvId)
                setContactsModalOpen(false)
                return
              }

              // Look up conversations for this contact
              try {
                const res = await fetch(`/api/contacts/conversations?contactId=${contact.id}`)
                if (res.ok) {
                  const data = await res.json()
                  if (data.conversations?.length > 0) {
                    setSelectedConversation(data.conversations[0].id)
                  } else {
                    toast.info(`No conversations found for ${contact.name || 'this contact'}`)
                  }
                }
              } catch (err) {
                console.error('Failed to find contact conversations:', err)
              }
              setContactsModalOpen(false)
            }}
          />

          {/* Snippets Panel - manage and insert text snippets */}
          <SnippetsPanel
            open={snippetsPanelOpen}
            onOpenChange={setSnippetsPanelOpen}
          />

          {/* Recent Opens Panel - track email opens */}
          <AnimatePresence>
            {recentOpensOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
                onClick={() => setRecentOpensOpen(false)}
              >
                <motion.div
                  initial={{ scale: 0.95, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.95, opacity: 0 }}
                  className="w-full max-w-md max-h-[80vh] bg-background rounded-xl shadow-2xl border overflow-hidden"
                  onClick={(e) => e.stopPropagation()}
                >
                  <RecentOpens
                    maxItems={15}
                    showHeader={true}
                    onViewConversation={(conversationId) => {
                      setSelectedConversation(conversationId)
                      setRecentOpensOpen(false)
                    }}
                  />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Agent Activity Panel - view AI agent actions */}
          <AnimatePresence>
            {agentActivityOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
                onClick={() => setAgentActivityOpen(false)}
              >
                <motion.div
                  initial={{ scale: 0.95, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.95, opacity: 0 }}
                  className="w-full max-w-lg max-h-[80vh] bg-background rounded-xl shadow-2xl border overflow-hidden"
                  onClick={(e) => e.stopPropagation()}
                >
                  <AgentActivityFeed
                    maxHeight="70vh"
                    showFilters={true}
                  />
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </LayoutGroup>

        {/* Persistent Voice Indicator - shows when in Discord voice call */}
        <PersistentVoiceIndicator />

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
      </AppShell>
    </TooltipProvider>
    </FaceTimeProvider>
  )
}