'use client'

import React from 'react'
import { toast } from 'sonner'
import { useInboxStore } from '@/stores/inbox-store'
import type { RadarMode, RadarPriority, RadarAction, RadarSummary } from '@/components/app/priority-radar'
import type { DashboardConfig } from '@/hooks/use-ai'

// Types for AI hook callbacks
interface AICallbacks {
  prioritizeMessages: (messages: AIMessage[]) => Promise<MessagePriority[]>
  summarizeConversation: (messages: AIMessage[]) => Promise<ConversationSummary>
  extractActionItems: (messages: AIMessage[]) => Promise<ActionItem[]>
  generateSmartReplies: (
    messageIdOrContent: string,
    options?: SmartReplyOptions
  ) => Promise<SmartReply[]>
  generateDashboard: (query: string, messages: AIMessage[]) => Promise<DashboardConfig>
}

interface AIMessage {
  id: string
  content: string
  sender: string
  senderName?: string
  timestamp: Date
  channel: string
  isFromMe?: boolean
}

interface MessagePriority {
  messageId: string
  priority: 'urgent' | 'high' | 'normal' | 'low'
  reason: string
  suggestedAction?: string
}

interface ConversationSummary {
  summary: string
  keyPoints: string[]
  actionItems: string[]
  sentiment: 'positive' | 'neutral' | 'negative' | 'mixed'
  participants: string[]
}

interface ActionItem {
  task: string
  assignee?: string
  deadline?: string
  source: string
}

interface SmartReply {
  text: string
  tone: 'professional' | 'casual' | 'friendly' | 'formal'
  confidence: number
}

interface SmartReplyOptions {
  tone?: 'professional' | 'friendly' | 'casual' | 'formal'
  length?: 'short' | 'medium' | 'long'
  messageContent?: string
  senderName?: string
  conversationContext?: Array<{ content: string; sender: string; isFromMe?: boolean }>
}

// Hook parameters
interface UseAICommandsParams {
  selectedChannel: string | null
  selectedConversation: string | undefined
  aiCallbacks: AICallbacks
  onSetPriorityPanelOpen: (open: boolean) => void
  onSetSnippetsPanelOpen: (open: boolean) => void
  onSetRecentOpensOpen: (open: boolean) => void
  onSetAgentActivityOpen: (open: boolean) => void
}

// Hook return type
interface UseAICommandsReturn {
  handleAICommand: (command: string, args: string) => Promise<void>
  smartReplies: Array<{ text: string; confidence: number }>
  smartRepliesLoading: boolean
  setSmartReplies: React.Dispatch<React.SetStateAction<Array<{ text: string; confidence: number }>>>
  // Radar state
  radarMode: RadarMode
  setRadarMode: React.Dispatch<React.SetStateAction<RadarMode>>
  radarPriorities: RadarPriority[]
  setRadarPriorities: React.Dispatch<React.SetStateAction<RadarPriority[]>>
  radarActions: RadarAction[]
  setRadarActions: React.Dispatch<React.SetStateAction<RadarAction[]>>
  radarSummary: RadarSummary | null
  setRadarSummary: React.Dispatch<React.SetStateAction<RadarSummary | null>>
}

/**
 * Hook for handling AI commands from the command palette.
 * Extracts the handleAICommand logic from page.tsx for reusability.
 */
export function useAICommands({
  selectedChannel,
  selectedConversation,
  aiCallbacks,
  onSetPriorityPanelOpen,
  onSetSnippetsPanelOpen,
  onSetRecentOpensOpen,
  onSetAgentActivityOpen,
}: UseAICommandsParams): UseAICommandsReturn {
  const {
    prioritizeMessages,
    summarizeConversation,
    extractActionItems,
    generateSmartReplies,
    generateDashboard,
  } = aiCallbacks

  // Smart replies state
  const [smartReplies, setSmartReplies] = React.useState<Array<{ text: string; confidence: number }>>([])
  const [smartRepliesLoading, setSmartRepliesLoading] = React.useState(false)

  // Radar state
  const [radarMode, setRadarMode] = React.useState<RadarMode>('priority')
  const [radarPriorities, setRadarPriorities] = React.useState<RadarPriority[]>([])
  const [radarActions, setRadarActions] = React.useState<RadarAction[]>([])
  const [radarSummary, setRadarSummary] = React.useState<RadarSummary | null>(null)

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
    const aiInputMessages: AIMessage[] = messages.map(msg => ({
      id: msg.id,
      content: msg.content,
      sender: msg.from.email || msg.from.name,
      senderName: msg.from.name,
      timestamp: new Date(msg.timestamp),
      channel: msg.platform,
      isFromMe: false,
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
          const radarPriorityItems: RadarPriority[] = []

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
            let level: 1 | 2 | 3 | 4 | 5 = 3
            const isImportant = p.priority === 'urgent' || p.priority === 'high'

            if (p.priority === 'urgent') level = 1
            else if (p.priority === 'high') level = 2
            else if (p.priority === 'low') level = 4

            // Auto-star urgent and high priority messages
            store.updateMessage(actualMessageId, {
              priority: level,
              ...(isImportant && { isStarred: true }),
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
                channel: msg.platform,
              })
            }
          })

          // 3. Update radar to show priorities
          setRadarPriorities(radarPriorityItems)
          setRadarMode('priority')
          onSetPriorityPanelOpen(true)

          // 4. Switch View
          store.enterSmartMode()

          toast.dismiss()
          toast.success(`Prioritized ${priorities.length} ${scopeLabel}`, {
            description: starredCount > 0 ? `${starredCount} important messages starred` : undefined,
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
            sentiment: summary.sentiment,
          })
          setRadarMode('summary')
          onSetPriorityPanelOpen(true)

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
              platform: sourceMsg?.platform || 'gmail',
            }
          })

          toast.dismiss()

          // 3. Update radar to show actions
          if (mappedActions.length > 0) {
            setRadarActions(mappedActions)
            setRadarMode('actions')
            onSetPriorityPanelOpen(true)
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
          const roomId = selectedConversation.startsWith('matrix:')
            ? selectedConversation.replace('matrix:', '')
            : selectedConversation

          console.log('[Smart Reply] Looking for messages:', {
            selectedConversation,
            roomId,
            storeMessageCount: store.messages.length,
            storeMessageIds: store.messages.slice(0, 5).map(m => m.id),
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
            lastMessageContent: conversationMessages[conversationMessages.length - 1]?.content?.substring(0, 50),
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
              description: 'Check your starred messages to see them',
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
            const query = args || 'Show me a dashboard of my inbox'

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
          onSetSnippetsPanelOpen(true)
          break

        case 'opens':
          onSetRecentOpensOpen(true)
          break

        case 'activity':
          onSetAgentActivityOpen(true)
          break

        default:
          toast.error(`Unknown AI command: ${command}`)
      }
    } catch (error) {
      console.error('AI Command Error:', error)
      toast.error('AI processing failed')
    }
  }, [
    prioritizeMessages,
    summarizeConversation,
    extractActionItems,
    generateSmartReplies,
    generateDashboard,
    selectedConversation,
    selectedChannel,
    onSetPriorityPanelOpen,
    onSetSnippetsPanelOpen,
    onSetRecentOpensOpen,
    onSetAgentActivityOpen,
  ])

  return {
    handleAICommand,
    smartReplies,
    smartRepliesLoading,
    setSmartReplies,
    radarMode,
    setRadarMode,
    radarPriorities,
    setRadarPriorities,
    radarActions,
    setRadarActions,
    radarSummary,
    setRadarSummary,
  }
}

export type { UseAICommandsParams, UseAICommandsReturn }
