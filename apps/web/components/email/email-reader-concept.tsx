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
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'
import { format } from 'date-fns'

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
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

interface Email {
  id: string
  from: { name: string; email: string; avatar?: string }
  subject: string
  preview: string
  content: string
  timestamp: Date
  isRead: boolean
  isStarred: boolean
  platform: 'gmail' | 'outlook' | 'icloud'
  aiPriority?: 'critical' | 'high' | 'normal' | 'low'
  aiSummary?: string
}

interface EmailReaderConceptProps {
  emails: Email[]
  className?: string
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function EmailReaderConcept({ emails, className }: EmailReaderConceptProps) {
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [isReading, setIsReading] = useState(false)
  const [showCommands, setShowCommands] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  const selectedEmail = emails[selectedIndex]

  // Keyboard navigation - Superhuman style
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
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
          e.preventDefault()
          setIsReading(true)
          break
        case 'Escape':
          e.preventDefault()
          setIsReading(false)
          setShowCommands(false)
          break
        case '/':
        case 'p':
          if (e.metaKey || e.ctrlKey) {
            e.preventDefault()
            setShowCommands(true)
          }
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [emails.length])

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative h-full w-full overflow-hidden",
        // Base styling - deep dark with subtle warmth
        "bg-[#0a0a0b]",
        className
      )}
    >
      {/* Ambient gradient background */}
      <div className="absolute inset-0 bg-gradient-to-br from-teal-950/20 via-transparent to-purple-950/10 pointer-events-none" />

      {/* Main content area */}
      <div className="relative h-full flex">
        {/* Email List Panel */}
        <motion.div
          className="h-full border-r border-white/5"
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
            isCompact={isReading}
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
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Empty state when not reading */}
        {!isReading && (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center space-y-4">
              <div className="text-6xl opacity-10">↵</div>
              <p className="text-white/30 text-sm font-mono tracking-wide">
                Press Enter to read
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
  isCompact,
}: {
  emails: Email[]
  selectedIndex: number
  onSelect: (index: number) => void
  isCompact: boolean
}) {
  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="px-5 py-4 border-b border-white/5">
        <h1 className="text-lg font-semibold text-white tracking-tight">
          Inbox
        </h1>
        <p className="text-xs text-white/40 mt-1 font-mono">
          {emails.filter(e => !e.isRead).length} unread
        </p>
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
}: {
  email: Email
  index: number
  isSelected: boolean
  isCompact: boolean
  onClick: () => void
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
          ? "border-l-teal-400 bg-teal-500/10"
          : "border-l-transparent hover:bg-white/[0.02]",
      )}
    >
      {/* Selection glow */}
      {isSelected && (
        <motion.div
          layoutId="selection-glow"
          className="absolute inset-0 bg-gradient-to-r from-teal-500/5 to-transparent pointer-events-none"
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
                ? "bg-teal-500/20 text-teal-400"
                : "bg-white/5 text-white/40"
            )}>
              {email.from.name.charAt(0).toUpperCase()}
            </div>

            {/* Sender name */}
            <span className={cn(
              "truncate",
              isCompact ? "text-sm" : "text-[15px]",
              !email.isRead
                ? "font-semibold text-white"
                : "font-medium text-white/70"
            )}>
              {email.from.name}
            </span>

            {/* Unread dot */}
            {!email.isRead && (
              <span className="w-1.5 h-1.5 rounded-full bg-teal-400 shrink-0" />
            )}
          </div>

          {/* Timestamp */}
          <span className="text-xs text-white/30 shrink-0 font-mono tabular-nums">
            {format(email.timestamp, 'h:mm a')}
          </span>
        </div>

        {/* Subject */}
        <p className={cn(
          "truncate",
          isCompact ? "text-xs" : "text-sm",
          !email.isRead
            ? "text-white/90"
            : "text-white/50"
        )}>
          {email.subject}
        </p>

        {/* Preview - hidden in compact mode */}
        {!isCompact && (
          <p className="text-sm text-white/30 line-clamp-2 leading-relaxed">
            {email.preview}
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
}: {
  email: Email
  onClose: () => void
}) {
  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between px-8 py-5 border-b border-white/5">
        <button
          onClick={onClose}
          className="text-white/40 hover:text-white transition-colors text-sm font-mono"
        >
          ← Back
        </button>

        <div className="flex items-center gap-2">
          <ActionButton icon="⭐" label="Star" />
          <ActionButton icon="📦" label="Archive" />
          <ActionButton icon="🗑" label="Delete" />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        <article className="max-w-2xl mx-auto px-8 py-10">
          {/* Subject */}
          <h1 className="text-2xl font-semibold text-white tracking-tight leading-tight mb-6">
            {email.subject}
          </h1>

          {/* Sender info */}
          <div className="flex items-center gap-4 mb-8 pb-6 border-b border-white/5">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-teal-400 to-teal-600 flex items-center justify-center text-white font-semibold text-lg">
              {email.from.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <p className="font-medium text-white">{email.from.name}</p>
              <p className="text-sm text-white/40">{email.from.email}</p>
            </div>
            <div className="ml-auto text-right">
              <p className="text-sm text-white/50">
                {format(email.timestamp, "EEEE, MMMM d")}
              </p>
              <p className="text-xs text-white/30 font-mono">
                {format(email.timestamp, "h:mm a")}
              </p>
            </div>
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

          {/* Email body */}
          <div className="prose prose-invert prose-lg max-w-none">
            <div
              className="text-white/80 leading-relaxed whitespace-pre-wrap"
              style={{
                fontFamily: "'IBM Plex Serif', Georgia, serif",
                fontSize: '17px',
                lineHeight: 1.8,
              }}
            >
              {email.content}
            </div>
          </div>
        </article>
      </div>

      {/* Reply bar */}
      <div className="border-t border-white/5 px-8 py-4 bg-white/[0.02]">
        <div className="max-w-2xl mx-auto flex items-center gap-3">
          <button className="flex-1 text-left px-4 py-3 rounded-lg bg-white/5 text-white/40 hover:text-white/60 hover:bg-white/[0.07] transition-colors text-sm">
            Click to reply...
          </button>
          <button className="px-4 py-3 rounded-lg bg-teal-500/20 text-teal-400 hover:bg-teal-500/30 transition-colors text-sm font-medium">
            Reply
          </button>
        </div>
      </div>
    </div>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// ACTION BUTTON
// ═══════════════════════════════════════════════════════════════════════════

function ActionButton({ icon, label }: { icon: string; label: string }) {
  return (
    <button
      className="p-2 rounded-lg hover:bg-white/5 transition-colors text-white/40 hover:text-white/70"
      title={label}
    >
      <span className="text-lg">{icon}</span>
    </button>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// KEYBOARD HINTS
// ═══════════════════════════════════════════════════════════════════════════

function KeyboardHints({ isReading }: { isReading: boolean }) {
  return (
    <div className="absolute bottom-0 left-0 right-0 h-10 px-6 flex items-center justify-center gap-8 border-t border-white/5 bg-black/50 backdrop-blur-sm">
      <Hint keys={['j', 'k']} action="navigate" />
      <Hint keys={['Enter']} action={isReading ? 'open' : 'read'} />
      {isReading && <Hint keys={['Esc']} action="back" />}
      <Hint keys={['e']} action="archive" />
      <Hint keys={['s']} action="star" />
      <Hint keys={['⌘', 'p']} action="commands" />
    </div>
  )
}

function Hint({ keys, action }: { keys: string[]; action: string }) {
  return (
    <div className="flex items-center gap-2 text-xs text-white/30">
      <div className="flex gap-0.5">
        {keys.map((key, i) => (
          <kbd
            key={i}
            className="px-1.5 py-0.5 rounded bg-white/10 text-white/50 font-mono text-[10px]"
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
    { key: 'r', label: 'Reply', icon: '↩' },
    { key: 'a', label: 'Reply All', icon: '↩↩' },
    { key: 'f', label: 'Forward', icon: '→' },
    { key: 'e', label: 'Archive', icon: '📦' },
    { key: 's', label: 'Star', icon: '⭐' },
    { key: 'd', label: 'Delete', icon: '🗑' },
    { key: 'm', label: 'Mark unread', icon: '○' },
    { key: 'l', label: 'Add label', icon: '🏷' },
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
                className="w-full px-4 py-2.5 flex items-center gap-3 hover:bg-white/5 transition-colors"
              >
                <span className="text-lg w-6">{cmd.icon}</span>
                <span className="text-sm text-white/80 flex-1 text-left">{cmd.label}</span>
                <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white/40 font-mono text-[10px]">
                  {cmd.key}
                </kbd>
              </button>
            ))}
          </div>

          {/* Footer */}
          <div className="px-4 py-2 border-t border-white/5 flex items-center justify-between text-[10px] text-white/30">
            <span>⌘P to toggle</span>
            <span>Esc to close</span>
          </div>
        </div>
      </motion.div>
    </>
  )
}

// ═══════════════════════════════════════════════════════════════════════════
// DEMO DATA
// ═══════════════════════════════════════════════════════════════════════════

export const demoEmails: Email[] = [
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
