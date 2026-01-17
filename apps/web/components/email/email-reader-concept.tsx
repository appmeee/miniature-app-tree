"use client"

/**
 * Email Reader Concept
 *
 * Design direction: Editorial/Magazine meets Superhuman speed
 *
 * Key principles:
 * 1. Content is king - minimal chrome, maximum reading space
 * 2. Speed obsessed - instant transitions, keyboard-first
 * 3. AI-enhanced - subtle intelligence, not intrusive
 * 4. Platform-aware - unified but respects origins
 *
 * Typography: IBM Plex Serif for reading, Space Grotesk for UI
 * Colors: Monochrome + single teal accent
 */

import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'
import { format } from 'date-fns'
import DOMPurify from 'dompurify'
import {
  CuteReplyIcon,
  CuteReplyAllIcon,
  CuteForwardIcon,
  CuteArchiveIcon,
  CuteSparklesIcon,
  CutePaperclipIcon,
  CuteMailOpenIcon,
  CuteTagIcon,
} from '@/components/icons/cute-icons-content'
import {
  CuteTrashIcon,
  CuteArrowLeftIcon,
  CutePencilIcon,
} from '@/components/icons/cute-icons-core'
import { CuteStarIcon } from '@/components/icons/cute-icons-status'

// ═══════════════════════════════════════════════════════════════════════════
// EMAIL CONTENT UTILITIES
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Strip HTML tags for plain text preview in list view
 */
function stripHtmlForPreview(html: string): string {
  if (!html) return ''

  // Remove DOCTYPE declarations (including truncated ones without closing >)
  let text = html.replace(/<!DOCTYPE[^>]*>?/gi, '')

  // Remove style and script tags with their content
  text = text.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
  text = text.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')

  // Remove all HTML tags (including truncated/incomplete tags)
  text = text.replace(/<[^>]*>?/g, ' ')

  // Remove any remaining < that might be start of truncated tag
  text = text.replace(/<[^>]*$/g, '')

  // Decode common HTML entities
  text = text.replace(/&nbsp;/gi, ' ')
  text = text.replace(/&amp;/gi, '&')
  text = text.replace(/&lt;/gi, '<')
  text = text.replace(/&gt;/gi, '>')
  text = text.replace(/&quot;/gi, '"')
  text = text.replace(/&#39;/gi, "'")
  text = text.replace(/&#\d+;/gi, '') // Remove numeric entities

  // Collapse multiple whitespace into single space
  text = text.replace(/\s+/g, ' ').trim()

  return text
}

/**
 * Clean email body content by stripping raw SMTP headers
 * Emails often include technical headers in forwarded/bounced messages
 * This extracts just the human-readable content
 */
function cleanEmailContent(content: string | undefined): string {
  if (!content) return ''

  let cleaned = content

  // Common markers for where raw headers begin in bounced/forwarded emails
  const headerMarkers = [
    '----- Original message -----',
    '--- Original message ---',
    '---------- Original Message ----------',
    '---------- Forwarded message ---------',
    '-------- Original Message --------',
  ]

  // Find the earliest marker and cut content there
  let cutIndex = cleaned.length
  for (const marker of headerMarkers) {
    const idx = cleaned.indexOf(marker)
    if (idx !== -1 && idx < cutIndex) {
      cutIndex = idx
    }
  }
  cleaned = cleaned.substring(0, cutIndex).trim()

  // Also strip any raw SMTP headers that might appear inline
  // These patterns match common email header formats
  const headerPatterns = [
    /^X-Received:.*$/gm,
    /^X-Google-.*:.*$/gm,
    /^X-Gm-.*:.*$/gm,
    /^ARC-.*:.*$/gm,
    /^DKIM-Signature:.*$/gm,
    /^Received-SPF:.*$/gm,
    /^Authentication-Results:.*$/gm,
    /^Return-Path:.*$/gm,
    /^Received:.*by.*$/gm,
    /^MIME-Version:.*$/gm,
    /^Content-Type:.*boundary=.*$/gm,
    /^Message-ID:.*$/gm,
    /^\s+[a-zA-Z0-9+/=]+$/gm, // Base64 encoded lines
    /^\s+b=[a-zA-Z0-9+/=]+;?$/gm, // DKIM b= parameters
    /^\s+h=[a-zA-Z0-9:+-]+;?$/gm, // DKIM h= parameters
  ]

  for (const pattern of headerPatterns) {
    cleaned = cleaned.replace(pattern, '')
  }

  // Remove excessive whitespace created by stripping headers
  cleaned = cleaned.replace(/\n{3,}/g, '\n\n').trim()

  return cleaned
}

// ═══════════════════════════════════════════════════════════════════════════
// DESIGN TOKENS
// ═══════════════════════════════════════════════════════════════════════════

const tokens = {
  // Timing - everything feels instant
  timing: {
    instant: 0.1,
    fast: 0.15,
    normal: 0.2,
    smooth: 0.3,
  },
  // Easing - snappy but not jarring
  ease: {
    out: "easeOut" as const,
    inOut: "easeInOut" as const,
  },
}

// ═══════════════════════════════════════════════════════════════════════════
// TYPES - Matches EmailThread from email-inbox-view for compatibility
// ═══════════════════════════════════════════════════════════════════════════

// Individual email message within a thread
interface EmailMessage {
  id: string
  from: {
    name: string
    email: string
    avatar?: string
  }
  to?: string[]
  cc?: string[]
  htmlContent?: string
  content?: string
  timestamp: Date
  isRead: boolean
}

interface EmailThread {
  id: string
  conversationId?: string
  // Platform-specific IDs for API calls
  threadId?: string      // Gmail thread ID
  messageId?: string     // Outlook message ID / Gmail message ID
  externalId?: string    // Generic external platform ID
  from: {
    name: string
    email: string
    avatar?: string
  }
  to?: string[]
  cc?: string[]
  subject: string
  preview: string
  htmlContent?: string
  content?: string
  timestamp: Date
  isRead: boolean
  isStarred: boolean
  labels?: string[]
  // Extended fields for our concept
  platform?: 'gmail' | 'outlook' | 'icloud'
  aiPriority?: 'critical' | 'high' | 'normal' | 'low'
  aiSummary?: string
  // Threading support - all messages in this thread
  messages?: EmailMessage[]
  messageCount?: number
}

interface SendReplyParams {
  emailId: string
  threadId?: string
  messageId?: string
  platform?: 'gmail' | 'outlook' | 'icloud'
  body: string
  mode: 'reply' | 'reply-all' | 'forward'
  forwardTo?: string
}

interface SendNewEmailParams {
  to: string
  cc?: string
  bcc?: string
  subject: string
  body: string
  platform?: 'gmail' | 'outlook' | 'icloud'
}

interface EmailReaderConceptProps {
  emails: EmailThread[]
  selectedEmailId?: string
  onStarEmail: (id: string) => void
  onArchiveEmail: (id: string) => void
  onDeleteEmail: (id: string) => void
  onMarkAsRead?: (id: string) => void
  onSendReply?: (params: SendReplyParams) => Promise<{ success: boolean; error?: string }>
  onSendNewEmail?: (params: SendNewEmailParams) => Promise<{ success: boolean; error?: string }>
  className?: string
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function EmailReaderConcept({
  emails,
  selectedEmailId,
  onStarEmail,
  onArchiveEmail,
  onDeleteEmail,
  onSendNewEmail,
  onMarkAsRead,
  onSendReply,
  className,
}: EmailReaderConceptProps) {
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [isReading, setIsReading] = useState(true)
  const [showCommands, setShowCommands] = useState(false)
  const [isComposing, setIsComposing] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const selectedEmail = emails[selectedIndex]

  // Handle external selection via selectedEmailId prop
  useEffect(() => {
    if (selectedEmailId) {
      const index = emails.findIndex(e => e.id === selectedEmailId || e.conversationId === selectedEmailId)
      if (index !== -1) {
        setSelectedIndex(index)
        setIsReading(true) // Auto-open the email when navigating from search
      }
    }
  }, [selectedEmailId, emails])

  // Auto-open first email when emails load (skip "Press Enter to read" state)
  useEffect(() => {
    if (emails.length > 0 && !selectedEmailId) {
      setIsReading(true)
      // Ensure selectedIndex is valid
      if (selectedIndex >= emails.length) {
        setSelectedIndex(0)
      }
    }
  }, [emails.length, selectedEmailId, selectedIndex])

  // Mark email as read when selected for reading
  useEffect(() => {
    if (isReading && selectedEmail && !selectedEmail.isRead && onMarkAsRead) {
      onMarkAsRead(selectedEmail.id)
    }
  }, [isReading, selectedEmail, onMarkAsRead])

  // Keyboard navigation - Superhuman style
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Skip if typing in an input field
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return

      switch (e.key) {
        case 'j':
        case 'ArrowDown':
          e.preventDefault()
          setSelectedIndex(i => Math.min(i + 1, emails.length - 1))
          break
        case 'k':
        case 'ArrowUp':
          e.preventDefault()
          setSelectedIndex(i => Math.max(i - 1, 0))
          break
        case 'Enter':
        case 'o':
          // Only open email if not already reading and we have a selected email
          // Also handle when focus is on buttons/other elements
          if (!isReading && selectedEmail) {
            e.preventDefault()
            e.stopPropagation()
            setIsReading(true)
          }
          break
        case 'Escape':
          e.preventDefault()
          // Only exit reading mode if command palette is open
          // Otherwise, stay in reading mode to always show an email
          if (showCommands) {
            setShowCommands(false)
          }
          // Note: We no longer set isReading to false since user always wants to see an email
          break
        case '/':
          if (!e.metaKey && !e.ctrlKey) {
            e.preventDefault()
            setShowCommands(true)
          }
          break
        case 'c':
          // Compose new email
          if (!e.metaKey && !e.ctrlKey && onSendNewEmail) {
            e.preventDefault()
            setIsComposing(true)
          }
          break
        case 'e':
          // Archive - works in both list and detail view
          if (!e.metaKey && !e.ctrlKey && selectedEmail) {
            e.preventDefault()
            onArchiveEmail(selectedEmail.id)
            if (isReading) setIsReading(false)
          }
          break
        case 's':
          // Star - works in both list and detail view
          if (!e.metaKey && !e.ctrlKey && selectedEmail) {
            e.preventDefault()
            onStarEmail(selectedEmail.id)
          }
          break
        case '#':
        case 'd':
          // Delete - works in both list and detail view
          if (!e.metaKey && !e.ctrlKey && selectedEmail) {
            e.preventDefault()
            onDeleteEmail(selectedEmail.id)
            if (isReading) setIsReading(false)
          }
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [emails.length, selectedEmail, isReading, onArchiveEmail, onStarEmail, onDeleteEmail])

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative h-full w-full overflow-hidden",
        // Theme-aware background
        "bg-white dark:bg-[#0a0a0b]",
        className
      )}
    >
      {/* Ambient gradient background - only in dark mode */}
      <div className="absolute inset-0 bg-gradient-to-br from-teal-100/30 via-transparent to-purple-100/20 dark:from-teal-950/20 dark:via-transparent dark:to-purple-950/10 pointer-events-none" />

      {/* Main content area */}
      <div className="relative h-full flex">
        {/* Email List Panel */}
        <motion.div
          className="h-full border-r border-gray-200 dark:border-white/5"
          animate={{
            width: isReading ? 320 : 420,
          }}
          transition={{ duration: tokens.timing.smooth, ease: tokens.ease.out }}
        >
          <EmailList
            emails={emails}
            selectedIndex={selectedIndex}
            onSelect={(i) => {
              setSelectedIndex(i)
              setIsReading(true)
            }}
            onStar={onStarEmail}
            isCompact={isReading}
            onCompose={onSendNewEmail ? () => setIsComposing(true) : undefined}
          />
        </motion.div>

        {/* Reading Pane */}
        <AnimatePresence mode="wait">
          {isReading && selectedEmail && (
            <motion.div
              key={selectedEmail.id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: tokens.timing.fast, ease: tokens.ease.out }}
              className="flex-1 h-full overflow-hidden"
            >
              <EmailReader
                email={selectedEmail}
                onClose={() => setIsReading(false)}
                onStar={() => onStarEmail(selectedEmail.id)}
                onArchive={() => {
                  onArchiveEmail(selectedEmail.id)
                  setIsReading(false)
                }}
                onDelete={() => {
                  onDeleteEmail(selectedEmail.id)
                  setIsReading(false)
                }}
                onSendReply={onSendReply}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* No emails state */}
        {emails.length === 0 && (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center space-y-4">
              <div className="text-6xl opacity-10">✨</div>
              <p className="text-gray-400 dark:text-white/30 text-sm font-mono tracking-wide">
                Your inbox is empty
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Keyboard hints bar */}
      <KeyboardHints isReading={isReading} />

      {/* Command palette */}
      <AnimatePresence>
        {showCommands && (
          <CommandPalette onClose={() => setShowCommands(false)} />
        )}
      </AnimatePresence>

      {/* Compose email modal */}
      <AnimatePresence>
        {isComposing && onSendNewEmail && (
          <ComposeEmailModal
            onClose={() => setIsComposing(false)}
            onSend={onSendNewEmail}
          />
        )}
      </AnimatePresence>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// EMAIL LIST
// ═══════════════════════════════════════════════════════════════════════════

function EmailList({
  emails,
  selectedIndex,
  onSelect,
  onStar,
  isCompact,
  onCompose,
}: {
  emails: EmailThread[]
  selectedIndex: number
  onSelect: (index: number) => void
  onStar: (id: string) => void
  isCompact: boolean
  onCompose?: () => void
}) {
  return (
    <div className="h-full flex flex-col bg-gray-50 dark:bg-transparent">
      {/* Header */}
      <div className="px-5 py-4 border-b border-gray-200 dark:border-white/5">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold text-gray-900 dark:text-white tracking-tight">Inbox</h1>
            <p className="text-xs text-gray-500 dark:text-white/40 mt-1 font-mono">{emails.filter(e => !e.isRead).length} unread</p>
          </div>
          {onCompose && (
            <button
              onClick={onCompose}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-500 hover:bg-teal-600 text-white text-sm font-medium transition-colors"
              title="Compose new email (c)"
            >
              <CutePencilIcon className="w-4 h-4" />
              <span className="hidden sm:inline">Compose</span>
            </button>
          )}
        </div>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {emails.map((email, index) => (
          <EmailRow
            key={email.id}
            email={email}
            index={index}
            isSelected={index === selectedIndex}
            isCompact={isCompact}
            onClick={() => onSelect(index)}
            onStar={() => onStar(email.id)}
          />
        ))}
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// EMAIL ROW
// ═══════════════════════════════════════════════════════════════════════════

function EmailRow({
  email,
  index,
  isSelected,
  isCompact,
  onClick,
  onStar,
}: {
  email: EmailThread
  index: number
  isSelected: boolean
  isCompact: boolean
  onClick: () => void
  onStar: () => void
}) {
  return (
    <motion.div
      layoutId={`email-row-${email.id}`}
      onClick={onClick}
      className={cn(
        "relative cursor-pointer group",
        "transition-colors duration-150",
        // Selection indicator - bold left border
        "border-l-[3px]",
        isSelected
          ? "border-l-teal-400 bg-teal-50 dark:bg-teal-500/10"
          : "border-l-transparent hover:bg-gray-100 dark:hover:bg-white/[0.02]",
      )}
    >
      {/* Selection glow */}
      {isSelected && (
        <motion.div
          layoutId="selection-glow"
          className="absolute inset-0 bg-gradient-to-r from-teal-500/10 dark:from-teal-500/5 to-transparent pointer-events-none"
          transition={{ type: "spring", stiffness: 500, damping: 30 }}
        />
      )}

      <div className={cn(
        "px-4 py-3",
        isCompact ? "space-y-1" : "space-y-2"
      )}>
        {/* Top row: sender + time */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            {/* Avatar */}
            <div className={cn(
              "shrink-0 rounded-full flex items-center justify-center font-medium text-xs",
              isCompact ? "w-6 h-6" : "w-8 h-8",
              !email.isRead
                ? "bg-teal-100 text-teal-600 dark:bg-teal-500/20 dark:text-teal-400"
                : "bg-gray-100 text-gray-500 dark:bg-white/5 dark:text-white/40"
            )}>
              {email.from.name.charAt(0).toUpperCase()}
            </div>

            {/* Sender name */}
            <span className={cn(
              "truncate",
              isCompact ? "text-sm" : "text-[15px]",
              !email.isRead
                ? "font-semibold text-gray-900 dark:text-white"
                : "font-medium text-gray-600 dark:text-white/70"
            )}>
              {email.from.name}
            </span>

            {/* Unread dot */}
            {!email.isRead && (
              <span className="w-1.5 h-1.5 rounded-full bg-teal-400 shrink-0" />
            )}
          </div>

          {/* Timestamp */}
          <span className="text-xs text-gray-400 dark:text-white/30 shrink-0 font-mono tabular-nums">
            {format(email.timestamp, 'h:mm a')}
          </span>
        </div>

        {/* Subject */}
        <p className={cn(
          "truncate",
          isCompact ? "text-xs" : "text-sm",
          !email.isRead
            ? "text-gray-800 dark:text-white/90"
            : "text-gray-500 dark:text-white/50"
        )}>
          {email.subject}
        </p>

        {/* Preview - hidden in compact mode */}
        {!isCompact && (
          <p className="text-sm text-gray-500 dark:text-white/40 line-clamp-2 leading-relaxed">
            {stripHtmlForPreview(email.preview)}
          </p>
        )}

        {/* AI priority indicator */}
        {email.aiPriority && email.aiPriority !== 'normal' && (
          <div className="flex items-center gap-1.5">
            <span className={cn(
              "text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded",
              email.aiPriority === 'critical' && "bg-red-500/20 text-red-400",
              email.aiPriority === 'high' && "bg-amber-500/20 text-amber-400",
              email.aiPriority === 'low' && "bg-white/5 text-white/30",
            )}>
              {email.aiPriority}
            </span>
          </div>
        )}
      </div>
    </motion.div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// EMAIL READER
// ═══════════════════════════════════════════════════════════════════════════

function EmailReader({
  email,
  onClose,
  onStar,
  onArchive,
  onDelete,
  onSendReply,
}: {
  email: EmailThread
  onClose: () => void
  onStar: () => void
  onArchive: () => void
  onDelete: () => void
  onSendReply?: (params: SendReplyParams) => Promise<{ success: boolean; error?: string }>
}) {
  const [isReplying, setIsReplying] = useState(false)
  const [replyMode, setReplyMode] = useState<'reply' | 'reply-all' | 'forward'>('reply')
  const [replyText, setReplyText] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const replyInputRef = useRef<HTMLTextAreaElement>(null)

  // Handle sending the reply
  const handleSend = async () => {
    if (!replyText.trim() || isSending) return

    // Clear any previous errors
    setSendError(null)

    if (!onSendReply) {
      setSendError('Send functionality not configured')
      return
    }

    setIsSending(true)

    try {
      const result = await onSendReply({
        emailId: email.id,
        threadId: email.threadId,
        messageId: email.messageId,
        platform: email.platform,
        body: replyText,
        mode: replyMode,
      })

      if (result.success) {
        // Clear the reply text and close the reply area
        setReplyText('')
        setIsReplying(false)
      } else {
        setSendError(result.error || 'Failed to send message')
      }
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'Failed to send message')
    } finally {
      setIsSending(false)
    }
  }

  // Handle keyboard shortcut for reply
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return

      if (e.key === 'r' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault()
        setReplyMode('reply')
        setIsReplying(true)
        setTimeout(() => replyInputRef.current?.focus(), 50)
      } else if (e.key === 'a' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault()
        setReplyMode('reply-all')
        setIsReplying(true)
        setTimeout(() => replyInputRef.current?.focus(), 50)
      } else if (e.key === 'f' && !e.metaKey && !e.ctrlKey) {
        e.preventDefault()
        setReplyMode('forward')
        setIsReplying(true)
        setTimeout(() => replyInputRef.current?.focus(), 50)
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // Generate appropriate recipient label based on mode
  const getReplyRecipientLabel = () => {
    switch (replyMode) {
      case 'reply':
        return `Reply to ${email.from.name}`
      case 'reply-all': {
        const recipients = [email.from.name]
        if (email.to) recipients.push(...email.to.slice(0, 2))
        if (email.cc) recipients.push(...email.cc.slice(0, 1))
        const displayRecipients = recipients.slice(0, 3).join(', ')
        const hasMore = recipients.length > 3
        return `Reply all to ${displayRecipients}${hasMore ? '...' : ''}`
      }
      case 'forward':
        return 'Forward to...'
      default:
        return ''
    }
  }

  return (
    <div className="h-full flex flex-col bg-white dark:bg-transparent">
      {/* Header */}
      <div className="flex items-center justify-between px-8 py-5 border-b border-gray-200 dark:border-white/5">
        <button
          onClick={onClose}
          className="flex items-center gap-2 text-gray-500 dark:text-white/40 hover:text-gray-900 dark:hover:text-white transition-colors text-sm font-mono"
        >
          <CuteArrowLeftIcon className="w-4 h-4" />
          Back
        </button>

        <div className="flex items-center gap-1">
          <ActionButton
            icon={<CuteStarIcon className={cn("w-5 h-5", email.isStarred && "fill-amber-400 text-amber-400")} />}
            label="Star"
            shortcut="s"
            onClick={onStar}
          />
          <ActionButton icon={<CuteArchiveIcon className="w-5 h-5" />} label="Archive" shortcut="e" onClick={onArchive} />
          <ActionButton icon={<CuteTrashIcon className="w-5 h-5" />} label="Delete" shortcut="#" onClick={onDelete} />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto pb-8">
        <article className="max-w-4xl mx-auto px-6 py-10">
          {/* Subject + Thread count */}
          <div className="flex items-start justify-between gap-4 mb-6">
            <h1 className="text-2xl font-semibold text-gray-900 dark:text-white tracking-tight leading-tight">
              {email.subject}
            </h1>
            {email.messages && email.messages.length > 1 && (
              <span className="shrink-0 px-2 py-1 rounded-full bg-teal-500/10 text-teal-500 dark:text-teal-400 text-xs font-mono">
                {email.messages.length} messages
              </span>
            )}
          </div>

          {/* AI Summary */}
          {email.aiSummary && (
            <div className="mb-8 p-4 rounded-lg bg-teal-500/5 border border-teal-500/10">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-mono uppercase tracking-wider text-teal-400/70">
                  AI Summary
                </span>
              </div>
              <p className="text-sm text-white/60 leading-relaxed">
                {email.aiSummary}
              </p>
            </div>
          )}

          {/* Thread messages - render all if multiple, otherwise just the main email */}
          {email.messages && email.messages.length > 0 ? (
            <div className="space-y-6">
              {email.messages.map((message, index) => (
                <ThreadMessage
                  key={message.id}
                  message={message}
                  isFirst={index === 0}
                  isLast={index === email.messages!.length - 1}
                />
              ))}
            </div>
          ) : (
            /* Single message view (backward compatible) */
            <>
              {/* Sender info */}
              <div className="flex items-center gap-4 mb-8 pb-6 border-b border-gray-200 dark:border-white/5">
                <div className="w-12 h-12 rounded-full bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center text-white font-semibold text-lg">
                  {email.from.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="font-medium text-gray-900 dark:text-white">{email.from.name}</p>
                  <p className="text-sm text-gray-500 dark:text-white/40">{email.from.email}</p>
                </div>
                <div className="ml-auto text-right">
                  <p className="text-sm text-gray-500 dark:text-white/50">
                    {format(email.timestamp, "EEEE, MMMM d")}
                  </p>
                  <p className="text-xs text-gray-400 dark:text-white/30 font-mono">
                    {format(email.timestamp, "h:mm a")}
                  </p>
                </div>
              </div>

              {/* Email body */}
          <div className="max-w-none">
            {email.htmlContent ? (
              // Render HTML content sanitized with DOMPurify
              // Note: We don't use 'prose' class here as it interferes with email table layouts
              <ScaledEmailHtml htmlContent={email.htmlContent} />
            ) : (
              // Render plain text content with prose styling
              <div className="prose prose-lg dark:prose-invert max-w-none">
                <div
                  className="text-gray-700 dark:text-white/80 leading-relaxed whitespace-pre-wrap"
                  style={{
                    fontFamily: "'IBM Plex Serif', Georgia, serif",
                    fontSize: '17px',
                    lineHeight: 1.8,
                  }}
                >
                  {cleanEmailContent(email.content)}
                </div>
              </div>
            )}
          </div>
            </>
          )}
        </article>
      </div>

      {/* Reply bar - expanded with more spacing */}
      <div className="border-t border-gray-200 dark:border-white/5 bg-gray-50 dark:bg-[#0d0d0e] mb-12">
        <div className="max-w-4xl mx-auto px-6 py-5">
          {/* Reply mode tabs */}
          <div className="flex items-center gap-1 mb-4">
            <ReplyModeButton
              icon={<CuteReplyIcon className="w-4 h-4" />}
              label="Reply"
              shortcut="r"
              isActive={replyMode === 'reply'}
              onClick={() => {
                setReplyMode('reply')
                setIsReplying(true)
                setTimeout(() => replyInputRef.current?.focus(), 50)
              }}
            />
            <ReplyModeButton
              icon={<CuteReplyAllIcon className="w-4 h-4" />}
              label="Reply All"
              shortcut="a"
              isActive={replyMode === 'reply-all'}
              onClick={() => {
                setReplyMode('reply-all')
                setIsReplying(true)
                setTimeout(() => replyInputRef.current?.focus(), 50)
              }}
            />
            <ReplyModeButton
              icon={<CuteForwardIcon className="w-4 h-4" />}
              label="Forward"
              shortcut="f"
              isActive={replyMode === 'forward'}
              onClick={() => {
                setReplyMode('forward')
                setIsReplying(true)
                setTimeout(() => replyInputRef.current?.focus(), 50)
              }}
            />
          </div>

          {/* Reply input area */}
          <motion.div
            animate={{ height: isReplying ? 'auto' : 48 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div
              className={cn(
                "rounded-xl border transition-all duration-200",
                isReplying
                  ? "border-teal-500/30 bg-teal-50/50 dark:bg-white/[0.03]"
                  : "border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02]"
              )}
            >
              {isReplying ? (
                <div className="p-4">
                  <div className="text-xs text-gray-500 dark:text-white/40 mb-2 font-mono">
                    {getReplyRecipientLabel()}
                  </div>
                  <textarea
                    ref={replyInputRef}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write your reply..."
                    className="w-full bg-transparent text-gray-900 dark:text-white/90 placeholder:text-gray-400 dark:placeholder:text-white/30 outline-none resize-none text-sm leading-relaxed min-h-[100px]"
                    style={{
                      fontFamily: "'IBM Plex Serif', Georgia, serif",
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape') {
                        setIsReplying(false)
                        replyInputRef.current?.blur()
                      }
                    }}
                  />
                  {/* Error message */}
                  {sendError && (
                    <div className="mb-3 px-3 py-2 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-400 text-sm">
                      {sendError}
                    </div>
                  )}
                  <div className="flex items-center justify-between mt-4 pt-3 border-t border-gray-200 dark:border-white/5">
                    <div className="flex items-center gap-1">
                      <button className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 text-gray-600 dark:text-white/40 hover:text-gray-800 dark:hover:text-white/70 transition-colors" title="Attach file">
                        <CutePaperclipIcon className="w-4 h-4" />
                      </button>
                      <button className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 text-gray-600 dark:text-white/40 hover:text-teal-500 dark:hover:text-teal-400 transition-colors" title="AI assist">
                        <CuteSparklesIcon className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setIsReplying(false)
                          setSendError(null)
                        }}
                        disabled={isSending}
                        className="px-3 py-1.5 text-sm text-gray-600 dark:text-white/40 hover:text-gray-800 dark:hover:text-white/70 transition-colors disabled:opacity-50"
                      >
                        Cancel
                      </button>
                      <button
                        onClick={handleSend}
                        disabled={isSending || !replyText.trim()}
                        className={cn(
                          "px-4 py-2 rounded-lg text-white transition-colors text-sm font-medium",
                          isSending || !replyText.trim()
                            ? "bg-teal-500/50 cursor-not-allowed"
                            : "bg-teal-500 hover:bg-teal-400"
                        )}
                      >
                        {isSending ? (
                          <span className="flex items-center gap-2">
                            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                            </svg>
                            Sending...
                          </span>
                        ) : (
                          'Send'
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => {
                    setIsReplying(true)
                    setTimeout(() => replyInputRef.current?.focus(), 50)
                  }}
                  className="w-full text-left px-4 py-3 text-gray-600 dark:text-white/40 hover:text-gray-800 dark:hover:text-white/60 transition-colors text-sm"
                >
                  Press <kbd className="px-1.5 py-0.5 rounded bg-gray-200 dark:bg-white/10 text-gray-700 dark:text-white/50 font-mono text-[10px] mx-1">r</kbd> to reply...
                </button>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// THREAD MESSAGE - Individual message within a threaded email conversation
// ═══════════════════════════════════════════════════════════════════════════

function ThreadMessage({
  message,
  isFirst,
  isLast,
}: {
  message: EmailMessage
  isFirst: boolean
  isLast: boolean
}) {
  const [isExpanded, setIsExpanded] = useState(isLast) // Latest message expanded by default

  return (
    <div className={cn(
      "relative",
      !isLast && "pb-6"
    )}>
      {/* Thread line connector */}
      {!isLast && (
        <div className="absolute left-6 top-14 bottom-0 w-px bg-gray-200 dark:bg-white/10" />
      )}

      {/* Message header - clickable to expand/collapse */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className={cn(
          "w-full flex items-center gap-4 p-4 rounded-lg text-left transition-all duration-200",
          isExpanded
            ? "bg-gray-50 dark:bg-white/[0.02]"
            : "hover:bg-gray-50 dark:hover:bg-white/[0.02]"
        )}
      >
        {/* Avatar */}
        <div className={cn(
          "w-12 h-12 shrink-0 rounded-full flex items-center justify-center text-white font-semibold text-lg",
          isFirst
            ? "bg-gradient-to-br from-teal-400 to-teal-600"
            : "bg-gradient-to-br from-gray-400 to-gray-500 dark:from-gray-600 dark:to-gray-700"
        )}>
          {message.from.name.charAt(0).toUpperCase()}
        </div>

        {/* Sender info */}
        <div className="flex-1 min-w-0">
          <p className="font-medium text-gray-900 dark:text-white truncate">
            {message.from.name}
          </p>
          <p className="text-sm text-gray-500 dark:text-white/40 truncate">
            {message.from.email}
          </p>
        </div>

        {/* Timestamp + expand indicator */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <p className="text-xs text-gray-500 dark:text-white/50">
              {format(message.timestamp, "MMM d")}
            </p>
            <p className="text-xs text-gray-400 dark:text-white/30 font-mono">
              {format(message.timestamp, "h:mm a")}
            </p>
          </div>
          <motion.div
            animate={{ rotate: isExpanded ? 180 : 0 }}
            transition={{ duration: 0.2 }}
            className="text-gray-400 dark:text-white/30"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </motion.div>
        </div>
      </button>

      {/* Message content - collapsible */}
      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="pl-20 pr-4 pb-4">
              {/* Email body */}
              <div className="max-w-none">
                {message.htmlContent ? (
                  <ScaledEmailHtml htmlContent={message.htmlContent} />
                ) : (
                  <div
                    className="text-gray-700 dark:text-white/80 leading-relaxed whitespace-pre-wrap"
                    style={{
                      fontFamily: "'IBM Plex Serif', Georgia, serif",
                      fontSize: '15px',
                      lineHeight: 1.7,
                    }}
                  >
                    {cleanEmailContent(message.content)}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// SCALED EMAIL HTML - Automatically scales email content to fit container
// ═══════════════════════════════════════════════════════════════════════════

function ScaledEmailHtml({ htmlContent }: { htmlContent: string }) {
  const sanitizedHtml = DOMPurify.sanitize(htmlContent, {
    ADD_TAGS: ['style'],
    ADD_ATTR: ['target', 'style', 'width', 'height', 'align', 'valign', 'bgcolor', 'border', 'cellpadding', 'cellspacing'],
    ALLOW_DATA_ATTR: true,
  })

  return (
    <>
      <style>{`
        .email-html-content {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          font-size: 14px;
          line-height: 1.5;
          color: #1f2937;
        }
        .email-html-content table {
          border-collapse: collapse;
          border-spacing: 0;
        }
        .email-html-content td,
        .email-html-content th {
          padding: 0;
        }
        .email-html-content td[align="center"],
        .email-html-content td[style*="text-align:center"],
        .email-html-content td[style*="text-align: center"] {
          text-align: center !important;
        }
        .email-html-content span {
          display: inline !important;
          vertical-align: middle;
        }
        .email-html-content td {
          white-space: normal;
        }
        .email-html-content img {
          max-width: 100%;
          height: auto;
        }
        .email-html-content span img,
        .email-html-content a img {
          display: inline !important;
          vertical-align: middle;
        }
        .email-html-content a {
          color: #0d9488;
          display: inline !important;
        }
        .email-html-content a:hover {
          color: #14b8a6;
        }
      `}</style>
      <div
        className="email-html-content w-full"
        dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
      />
    </>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// ACTION BUTTON
// ═══════════════════════════════════════════════════════════════════════════

function ActionButton({
  icon,
  label,
  shortcut,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  shortcut?: string
  onClick?: () => void
}) {
  return (
    <button
      onClick={onClick}
      className="group relative p-2.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 transition-colors text-gray-500 dark:text-white/40 hover:text-gray-700 dark:hover:text-white/70"
      title={`${label}${shortcut ? ` (${shortcut})` : ''}`}
    >
      {icon}
      {shortcut && (
        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity text-[9px] font-mono text-gray-400 dark:text-white/30">
          {shortcut}
        </span>
      )}
    </button>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// REPLY MODE BUTTON
// ═══════════════════════════════════════════════════════════════════════════

function ReplyModeButton({
  icon,
  label,
  shortcut,
  isActive,
  onClick,
}: {
  icon: React.ReactNode
  label: string
  shortcut: string
  isActive: boolean
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-all duration-150",
        isActive
          ? "bg-teal-500/15 text-teal-600 dark:text-teal-400 border border-teal-500/30"
          : "text-gray-700 dark:text-white/50 hover:text-gray-900 dark:hover:text-white/70 hover:bg-gray-100 dark:hover:bg-white/5 border border-gray-200 dark:border-transparent"
      )}
    >
      {icon}
      <span>{label}</span>
      <kbd className="ml-1 px-1.5 py-0.5 rounded bg-gray-200 dark:bg-white/10 text-gray-600 dark:text-white/40 font-mono text-[10px]">
        {shortcut}
      </kbd>
    </button>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// KEYBOARD HINTS
// ═══════════════════════════════════════════════════════════════════════════

function KeyboardHints({ isReading }: { isReading: boolean }) {
  return (
    <div className="absolute bottom-0 left-0 right-0 h-12 px-6 flex items-center justify-center gap-6 border-t border-gray-200 dark:border-white/5 bg-gray-100/90 dark:bg-[#0a0a0b]/90 backdrop-blur-sm">
      <Hint keys={['j', 'k']} action="navigate" />
      <Hint keys={['Enter']} action={isReading ? 'open' : 'read'} />
      {isReading && (
        <>
          <Hint keys={['Esc']} action="back" />
          <div className="w-px h-4 bg-gray-300 dark:bg-white/10" />
          <Hint keys={['r']} action="reply" />
          <Hint keys={['a']} action="reply all" />
          <Hint keys={['f']} action="forward" />
        </>
      )}
      <div className="w-px h-4 bg-gray-300 dark:bg-white/10" />
      <Hint keys={['e']} action="archive" />
      <Hint keys={['s']} action="star" />
      <Hint keys={['/']} action="commands" />
    </div>
  )
}

function Hint({ keys, action }: { keys: string[]; action: string }) {
  return (
    <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-white/30">
      <div className="flex gap-0.5">
        {keys.map((key, i) => (
          <kbd
            key={i}
            className="px-1.5 py-0.5 rounded bg-gray-200 dark:bg-white/10 text-gray-600 dark:text-white/50 font-mono text-[10px]"
          >
            {key}
          </kbd>
        ))}
      </div>
      <span>{action}</span>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// COMMAND PALETTE
// ═══════════════════════════════════════════════════════════════════════════

function CommandPalette({ onClose }: { onClose: () => void }) {
  const commands = [
    { key: 'r', label: 'Reply', icon: <CuteReplyIcon className="w-4 h-4" /> },
    { key: 'a', label: 'Reply All', icon: <CuteReplyAllIcon className="w-4 h-4" /> },
    { key: 'f', label: 'Forward', icon: <CuteForwardIcon className="w-4 h-4" /> },
    { key: 'e', label: 'Archive', icon: <CuteArchiveIcon className="w-4 h-4" /> },
    { key: 's', label: 'Star', icon: <CuteStarIcon className="w-4 h-4" /> },
    { key: 'd', label: 'Delete', icon: <CuteTrashIcon className="w-4 h-4" /> },
    { key: 'm', label: 'Mark unread', icon: <CuteMailOpenIcon className="w-4 h-4" /> },
    { key: 'l', label: 'Add label', icon: <CuteTagIcon className="w-4 h-4" /> },
  ]

  return (
    <>
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50"
      />

      {/* Palette */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: -20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: -20 }}
        transition={{ duration: 0.15 }}
        className="absolute top-1/4 left-1/2 -translate-x-1/2 w-full max-w-md z-50"
      >
        <div className="bg-[#1a1a1c] border border-white/10 rounded-xl shadow-2xl overflow-hidden">
          {/* Search input */}
          <div className="px-4 py-3 border-b border-white/5">
            <input
              type="text"
              placeholder="Type a command..."
              autoFocus
              className="w-full bg-transparent text-white placeholder:text-white/30 outline-none text-sm"
            />
          </div>

          {/* Commands */}
          <div className="py-2 max-h-64 overflow-y-auto">
            {commands.map((cmd) => (
              <button
                key={cmd.key}
                className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-white/5 transition-colors text-white/50 hover:text-white/80"
              >
                <span className="w-5 flex justify-center">{cmd.icon}</span>
                <span className="text-sm flex-1 text-left">{cmd.label}</span>
                <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white/40 font-mono text-[10px]">
                  {cmd.key}
                </kbd>
              </button>
            ))}
          </div>

          {/* Footer */}
          <div className="px-4 py-2 border-t border-white/5 flex items-center justify-between text-[10px] text-white/30">
            <span>/ to toggle</span>
            <span>Esc to close</span>
          </div>
        </div>
      </motion.div>
    </>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// COMPOSE EMAIL MODAL
// ═══════════════════════════════════════════════════════════════════════════

function ComposeEmailModal({
  onClose,
  onSend,
}: {
  onClose: () => void
  onSend: (params: SendNewEmailParams) => Promise<{ success: boolean; error?: string }>
}) {
  const [to, setTo] = useState('')
  const [cc, setCc] = useState('')
  const [bcc, setBcc] = useState('')
  const [showCcBcc, setShowCcBcc] = useState(false)
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const toInputRef = useRef<HTMLInputElement>(null)

  // Auto-focus the To field on mount
  useEffect(() => {
    setTimeout(() => toInputRef.current?.focus(), 50)
  }, [])

  const handleSend = async () => {
    if (!to.trim() || !subject.trim() || !body.trim() || isSending) return

    setError(null)
    setIsSending(true)

    try {
      const result = await onSend({
        to: to.trim(),
        cc: cc.trim() || undefined,
        bcc: bcc.trim() || undefined,
        subject: subject.trim(),
        body: body.trim(),
        platform: 'gmail', // Default to Gmail for now
      })

      if (result.success) {
        onClose()
      } else {
        setError(result.error || 'Failed to send email')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send email')
    } finally {
      setIsSending(false)
    }
  }

  // Handle keyboard shortcuts
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      handleSend()
    }
  }

  return createPortal(
    <>
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[9999]"
      />

      {/* Modal Container - uses inset-0 + flex for true centering */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        className="fixed inset-0 z-[9999] flex items-center justify-center p-4 pointer-events-none"
        onKeyDown={handleKeyDown}
      >
        <div className="w-full max-w-2xl pointer-events-auto">
        <div className="bg-white dark:bg-[#1a1a1c] border border-gray-200 dark:border-white/10 rounded-xl shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="px-6 py-4 border-b border-gray-200 dark:border-white/5 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">New Message</h2>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 text-gray-500 dark:text-white/40 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Form */}
          <div className="p-6 space-y-4">
            {/* To field */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-medium text-gray-500 dark:text-white/40 font-mono uppercase tracking-wider">
                  To
                </label>
                {!showCcBcc && (
                  <button
                    type="button"
                    onClick={() => setShowCcBcc(true)}
                    className="text-xs text-teal-600 dark:text-teal-400 hover:text-teal-700 dark:hover:text-teal-300 transition-colors"
                  >
                    Cc/Bcc
                  </button>
                )}
              </div>
              <input
                ref={toInputRef}
                type="email"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                placeholder="recipient@example.com"
                className="w-full px-4 py-2.5 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 outline-none focus:border-teal-500 dark:focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/20 transition-colors"
              />
            </div>

            {/* CC/BCC fields - collapsible */}
            {showCcBcc && (
              <>
                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-white/40 mb-1.5 font-mono uppercase tracking-wider">
                    Cc
                  </label>
                  <input
                    type="email"
                    value={cc}
                    onChange={(e) => setCc(e.target.value)}
                    placeholder="cc@example.com"
                    className="w-full px-4 py-2.5 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 outline-none focus:border-teal-500 dark:focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/20 transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-white/40 mb-1.5 font-mono uppercase tracking-wider">
                    Bcc
                  </label>
                  <input
                    type="email"
                    value={bcc}
                    onChange={(e) => setBcc(e.target.value)}
                    placeholder="bcc@example.com"
                    className="w-full px-4 py-2.5 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 outline-none focus:border-teal-500 dark:focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/20 transition-colors"
                  />
                </div>
              </>
            )}

            {/* Subject field */}
            <div>
              <label className="block text-xs font-medium text-gray-500 dark:text-white/40 mb-1.5 font-mono uppercase tracking-wider">
                Subject
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="What's this about?"
                className="w-full px-4 py-2.5 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 outline-none focus:border-teal-500 dark:focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/20 transition-colors"
              />
            </div>

            {/* Body field */}
            <div>
              <label className="block text-xs font-medium text-gray-500 dark:text-white/40 mb-1.5 font-mono uppercase tracking-wider">
                Message
              </label>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write your message..."
                rows={8}
                className="w-full px-4 py-3 rounded-lg border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.02] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 outline-none focus:border-teal-500 dark:focus:border-teal-500/50 focus:ring-1 focus:ring-teal-500/20 transition-colors resize-none leading-relaxed"
                style={{ fontFamily: "'IBM Plex Serif', Georgia, serif" }}
              />
            </div>

            {/* Error message */}
            {error && (
              <div className="px-4 py-3 rounded-lg bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-400 text-sm">
                {error}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-gray-200 dark:border-white/5 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-gray-400 dark:text-white/30">
              <kbd className="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-white/10 text-gray-500 dark:text-white/40 font-mono">
                ⌘ Enter
              </kbd>
              <span>to send</span>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={onClose}
                disabled={isSending}
                className="px-4 py-2 text-sm text-gray-600 dark:text-white/50 hover:text-gray-800 dark:hover:text-white/70 transition-colors disabled:opacity-50"
              >
                Discard
              </button>
              <button
                onClick={handleSend}
                disabled={isSending || !to.trim() || !subject.trim() || !body.trim()}
                className={cn(
                  "px-5 py-2 rounded-lg text-white text-sm font-medium transition-colors",
                  isSending || !to.trim() || !subject.trim() || !body.trim()
                    ? "bg-teal-500/50 cursor-not-allowed"
                    : "bg-teal-500 hover:bg-teal-400"
                )}
              >
                {isSending ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    Sending...
                  </span>
                ) : (
                  'Send'
                )}
              </button>
            </div>
          </div>
        </div>
        </div>
      </motion.div>
    </>,
    document.body
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// DEMO DATA
// ═══════════════════════════════════════════════════════════════════════════

export const demoEmails: EmailThread[] = [
  {
    id: '1',
    from: { name: 'Sarah Chen', email: 'sarah@acme.com' },
    subject: 'Q4 Budget Review - Action Required',
    preview: 'Hi team, I wanted to follow up on our discussion from yesterday regarding the Q4 budget allocations...',
    content: `Hi team,

I wanted to follow up on our discussion from yesterday regarding the Q4 budget allocations. We need to finalize these numbers by end of week.

Key points to address:
• Marketing budget increase request (+15%)
• Engineering headcount for new initiative
• Infrastructure costs for cloud migration

Please review the attached spreadsheet and send your feedback by Thursday.

Best,
Sarah`,
    timestamp: new Date(Date.now() - 1000 * 60 * 30), // 30 min ago
    isRead: false,
    isStarred: false,
    platform: 'gmail',
    aiPriority: 'high',
    aiSummary: 'Budget review deadline Friday. Requests feedback on marketing +15%, engineering headcount, and cloud migration costs.',
  },
  {
    id: '2',
    from: { name: 'GitHub', email: 'notifications@github.com' },
    subject: '[appmeee/core] PR #342 merged: Fix voice connection stability',
    preview: 'Your pull request has been merged into main. The changes will be deployed in the next release cycle...',
    content: `Your pull request has been merged into main.

The changes will be deployed in the next release cycle.

Merged commits:
• a1b2c3d - Fix WebRTC reconnection logic
• e4f5g6h - Add connection state recovery
• i7j8k9l - Update LiveKit SDK to v2.0

Thanks for your contribution!`,
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 2), // 2 hours ago
    isRead: true,
    isStarred: false,
    platform: 'gmail',
  },
  {
    id: '3',
    from: { name: 'Alex Rivera', email: 'alex@startup.io' },
    subject: 'Coffee next week?',
    preview: 'Hey! Been a while since we caught up. Are you free for coffee sometime next week? I have some exciting news...',
    content: `Hey!

Been a while since we caught up. Are you free for coffee sometime next week?

I have some exciting news about the new project I mentioned last time. Would love to get your thoughts on it.

Let me know what works for you!

Alex`,
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 5), // 5 hours ago
    isRead: false,
    isStarred: true,
    platform: 'gmail',
    aiPriority: 'low',
  },
]
