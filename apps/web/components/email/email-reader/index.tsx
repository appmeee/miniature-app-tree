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
 *
 * This is the main entry point that composes all modular components.
 */

import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'

// Import modular components
import type { EmailReaderConceptProps } from './types'
import { tokens } from './tokens'
import { EmailList } from './email-list'
import { EmailReader } from './email-detail'
import { KeyboardHints } from './keyboard-hints'
import { CommandPalette } from './command-palette'
import { ComposeEmailModal } from './compose-modal'

// Re-export types for consumers
export type { EmailThread, EmailMessage, SendReplyParams, SendNewEmailParams, EmailReaderConceptProps } from './types'
export { demoEmails } from './demo-data'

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
  }, [emails.length, selectedEmail, isReading, showCommands, onArchiveEmail, onStarEmail, onDeleteEmail, onSendNewEmail])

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

// Default export for convenience
export default EmailReaderConcept
