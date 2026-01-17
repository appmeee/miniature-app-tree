"use client"

import { useState, useEffect, useRef, useMemo, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import {
  CuteArrowLeftIcon,
  CuteStarIcon,
  CuteArchiveIcon,
  CuteTrashIcon,
  CuteReplyIcon,
  CuteReplyAllIcon,
  CuteForwardIcon,
  CuteSendIcon,
  CuteLoaderIcon,
  CutePaperclipIcon,
  CuteSearchIcon,
  CuteInboxIcon,
} from '@/components/icons/cute-icons'
import { format, isToday, isYesterday, isThisWeek } from 'date-fns'
import { toast } from 'sonner'
import DOMPurify from 'dompurify'

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

interface EmailThread {
  id: string
  conversationId?: string
  from: {
    name: string
    email: string
    avatar?: string
  }
  to?: string[]      // Recipients (To: field)
  cc?: string[]      // CC recipients
  subject: string
  preview: string
  htmlContent?: string
  content?: string
  timestamp: Date
  isRead: boolean
  isStarred: boolean
  labels?: string[]
}

interface EmailInboxViewProps {
  emails: EmailThread[]
  onStarEmail: (id: string) => void
  onArchiveEmail: (id: string) => void
  onDeleteEmail: (id: string) => void
  onMarkAsRead?: (id: string) => void
  className?: string
}

// ═══════════════════════════════════════════════════════════════════════════
// UTILITIES
// ═══════════════════════════════════════════════════════════════════════════

function formatEmailDate(date: Date): string {
  if (isToday(date)) return format(date, 'h:mm a')
  if (isYesterday(date)) return 'Yesterday'
  if (isThisWeek(date)) return format(date, 'EEEE')
  return format(date, 'MMM d')
}

function getInitials(name: string): string {
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
}

// Format email address for display (extract name if present, otherwise use email)
function formatEmailAddress(email: string): string {
  // Handle "Name <email@domain.com>" format
  const match = email.match(/^(.+?)\s*<(.+)>$/)
  if (match) {
    return match[1].trim().replace(/^["']|["']$/g, '') // Remove surrounding quotes
  }
  return email
}

// Get recipients based on reply mode
function getReplyRecipients(
  email: EmailThread,
  mode: 'reply' | 'replyAll' | 'forward' | null
): { to: string[]; cc: string[] } {
  if (!mode || mode === 'forward') {
    return { to: [], cc: [] }
  }

  if (mode === 'reply') {
    // Reply: just the original sender
    return {
      to: [email.from.email],
      cc: [],
    }
  }

  // Reply All: original sender + all To recipients (except self) + CC
  const toRecipients = [email.from.email]

  // Add other To recipients (in a real implementation, we'd filter out the current user)
  if (email.to) {
    toRecipients.push(...email.to.filter(addr => addr !== email.from.email))
  }

  return {
    to: toRecipients,
    cc: email.cc || [],
  }
}

// Strip HTML tags for plain text preview in list view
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

function sanitizeEmailHtml(html: string): string {
  // Extract body content if full HTML document is provided
  let content = html

  // Remove DOCTYPE declaration
  content = content.replace(/<!DOCTYPE[^>]*>/gi, '')

  // Extract body content if present
  const bodyMatch = content.match(/<body[^>]*>([\s\S]*?)<\/body>/i)
  if (bodyMatch) {
    content = bodyMatch[1]
  } else {
    // Try to remove html/head tags if no body found
    content = content.replace(/<html[^>]*>/gi, '')
    content = content.replace(/<\/html>/gi, '')
    content = content.replace(/<head[^>]*>[\s\S]*?<\/head>/gi, '')
  }

  const config = {
    ALLOWED_TAGS: [
      'a', 'b', 'br', 'div', 'em', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
      'i', 'img', 'li', 'ol', 'p', 'span', 'strong', 'table', 'tbody',
      'td', 'th', 'thead', 'tr', 'u', 'ul', 'blockquote', 'pre', 'code',
      'hr', 'center', 'font', 'style'
    ],
    ALLOWED_ATTR: [
      'href', 'src', 'alt', 'title', 'style', 'class', 'target', 'rel',
      'align', 'valign', 'bgcolor', 'color', 'border',
      'cellpadding', 'cellspacing'
      // Note: width/height removed to make emails responsive
    ],
    ADD_ATTR: ['target'],
    FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input'],
    FORBID_ATTR: ['onclick', 'onerror', 'onload', 'onmouseover', 'width', 'height'],
  }
  let sanitized = DOMPurify.sanitize(content, config)

  // Strip width-related inline styles for mobile responsiveness
  // This removes: width:Npx, width:N%, min-width:, max-width: from style attributes
  sanitized = sanitized.replace(
    /style="([^"]*)"/gi,
    (match, styles: string) => {
      const cleanedStyles = styles
        .split(';')
        .filter((s: string) => {
          const prop = s.trim().toLowerCase()
          return !prop.startsWith('width') &&
                 !prop.startsWith('min-width') &&
                 !prop.startsWith('max-width')
        })
        .join(';')
      return cleanedStyles ? `style="${cleanedStyles}"` : ''
    }
  )

  sanitized = sanitized.replace(/<a\s+(?![^>]*target=)/gi, '<a target="_blank" rel="noopener noreferrer" ')
  return sanitized
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function EmailInboxView({
  emails,
  onStarEmail,
  onArchiveEmail,
  onDeleteEmail,
  onMarkAsRead,
  className,
}: EmailInboxViewProps) {
  const [selectedEmail, setSelectedEmail] = useState<EmailThread | null>(null)
  const [focusedIndex, setFocusedIndex] = useState(0)
  const [replyMode, setReplyMode] = useState<'reply' | 'replyAll' | 'forward' | null>(null)
  const [replyContent, setReplyContent] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const detailRef = useRef<HTMLDivElement>(null)
  const replyInputRef = useRef<HTMLTextAreaElement>(null)

  // Filter emails by search
  const filteredEmails = useMemo(() => {
    if (!searchQuery.trim()) return emails
    const query = searchQuery.toLowerCase()
    return emails.filter(e =>
      e.subject.toLowerCase().includes(query) ||
      e.from.name.toLowerCase().includes(query) ||
      e.from.email.toLowerCase().includes(query) ||
      e.preview.toLowerCase().includes(query)
    )
  }, [emails, searchQuery])

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Handle Escape specially - works even in textarea to close composer
      if (e.key === 'Escape' && replyMode) {
        e.preventDefault()
        setReplyMode(null)
        setReplyContent('')
        return
      }

      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return

      if (selectedEmail) {
        // In detail view
        if (e.key === 'Escape' || e.key === 'Backspace') {
          e.preventDefault()
          setSelectedEmail(null)
          setReplyMode(null)
          setReplyContent('')
        } else if (e.key === 'r' && !e.metaKey && !e.ctrlKey) {
          e.preventDefault()
          setReplyMode('reply')
        } else if (e.key === 'e') {
          e.preventDefault()
          onArchiveEmail(selectedEmail.id)
          setSelectedEmail(null)
        } else if (e.key === 's') {
          e.preventDefault()
          onStarEmail(selectedEmail.id)
        }
      } else {
        // In list view
        if (e.key === 'j' || e.key === 'ArrowDown') {
          e.preventDefault()
          setFocusedIndex(prev => Math.min(prev + 1, filteredEmails.length - 1))
        } else if (e.key === 'k' || e.key === 'ArrowUp') {
          e.preventDefault()
          setFocusedIndex(prev => Math.max(prev - 1, 0))
        } else if (e.key === 'Enter' || e.key === 'o') {
          e.preventDefault()
          if (filteredEmails[focusedIndex]) {
            handleSelectEmail(filteredEmails[focusedIndex])
          }
        } else if (e.key === 'e') {
          e.preventDefault()
          if (filteredEmails[focusedIndex]) {
            onArchiveEmail(filteredEmails[focusedIndex].id)
          }
        } else if (e.key === 's') {
          e.preventDefault()
          if (filteredEmails[focusedIndex]) {
            onStarEmail(filteredEmails[focusedIndex].id)
          }
        } else if (e.key === '/') {
          e.preventDefault()
          document.getElementById('email-search')?.focus()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedEmail, filteredEmails, focusedIndex, onArchiveEmail, onStarEmail, replyMode])

  // Scroll focused item into view
  useEffect(() => {
    if (!selectedEmail) {
      const item = listRef.current?.querySelector(`[data-index="${focusedIndex}"]`)
      item?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    }
  }, [focusedIndex, selectedEmail])

  // Two-finger swipe left to go back (trackpad gesture)
  useEffect(() => {
    if (!selectedEmail || !detailRef.current) return

    const element = detailRef.current
    let accumulatedDeltaX = 0
    let isGestureActive = false
    let gestureTimeout: NodeJS.Timeout | null = null

    const handleWheel = (e: WheelEvent) => {
      // Only handle horizontal scroll (two-finger swipe)
      // deltaX > 0 means swipe left (fingers moving right), which is "back" gesture
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && e.deltaX < -30) {
        // Accumulate gesture
        accumulatedDeltaX += e.deltaX

        if (!isGestureActive) {
          isGestureActive = true
        }

        // Reset accumulator after gesture stops
        if (gestureTimeout) clearTimeout(gestureTimeout)
        gestureTimeout = setTimeout(() => {
          // If we've accumulated enough horizontal movement, trigger back
          if (accumulatedDeltaX < -100) {
            setSelectedEmail(null)
            setReplyMode(null)
            setReplyContent('')
          }
          accumulatedDeltaX = 0
          isGestureActive = false
        }, 100)
      }
    }

    element.addEventListener('wheel', handleWheel, { passive: true })
    return () => {
      element.removeEventListener('wheel', handleWheel)
      if (gestureTimeout) clearTimeout(gestureTimeout)
    }
  }, [selectedEmail])

  const handleSelectEmail = useCallback((email: EmailThread) => {
    setSelectedEmail(email)
    onMarkAsRead?.(email.id)
  }, [onMarkAsRead])

  const handleBack = useCallback(() => {
    setSelectedEmail(null)
    setReplyMode(null)
    setReplyContent('')
  }, [])

  const handleSendReply = useCallback(async () => {
    if (!replyContent.trim() || isSending || !selectedEmail) return

    setIsSending(true)
    try {
      const response = await fetch('/api/integrations/gmail/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          threadId: selectedEmail.conversationId || selectedEmail.id,
          body: replyContent,
        }),
      })

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        throw new Error(errorData.error || 'Failed to send reply')
      }

      setReplyMode(null)
      setReplyContent('')
      toast.success('Reply sent')
    } catch (error) {
      console.error('Error sending reply:', error)
      toast.error(error instanceof Error ? error.message : 'Failed to send reply')
    } finally {
      setIsSending(false)
    }
  }, [replyContent, isSending, selectedEmail])

  // ═══════════════════════════════════════════════════════════════════════════
  // RENDER: DETAIL VIEW
  // ═══════════════════════════════════════════════════════════════════════════

  if (selectedEmail) {
    return (
      <div ref={detailRef} className={cn("flex flex-col h-full bg-background w-full min-w-0 overflow-hidden", className)}>
        {/* Header */}
        <div className="flex items-center gap-3 px-4 h-14 border-b border-border/50 min-w-0">
          <Button
            variant="ghost"
            size="icon"
            onClick={handleBack}
            className="h-8 w-8 shrink-0"
          >
            <CuteArrowLeftIcon className="h-4 w-4" />
          </Button>

          <div className="flex-1 min-w-0 overflow-hidden">
            <h1 className="text-sm font-medium truncate text-foreground">
              {selectedEmail.subject || 'No Subject'}
            </h1>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => onArchiveEmail(selectedEmail.id)}
            >
              <CuteArchiveIcon className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className={cn("h-8 w-8", selectedEmail.isStarred && "text-amber-500")}
              onClick={() => onStarEmail(selectedEmail.id)}
            >
              <CuteStarIcon className={cn("h-4 w-4", selectedEmail.isStarred && "fill-current")} />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => {
                onDeleteEmail(selectedEmail.id)
                handleBack()
              }}
            >
              <CuteTrashIcon className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Email Content */}
        <ScrollArea className="flex-1 min-w-0 w-full">
          <div className="w-full max-w-3xl mx-auto px-6 sm:px-10 py-5 sm:py-6 overflow-hidden">
            {/* Subject */}
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-foreground mb-4 sm:mb-6 break-words">
              {selectedEmail.subject || 'No Subject'}
            </h2>

            {/* Sender Info */}
            <div className="flex items-start gap-3 sm:gap-4 mb-4 sm:mb-6 pb-4 sm:pb-6 border-b border-border/50">
              <Avatar className="h-10 w-10 sm:h-12 sm:w-12 shrink-0">
                {selectedEmail.from.avatar && <AvatarImage src={selectedEmail.from.avatar} />}
                <AvatarFallback className="bg-gradient-to-br from-violet-500 to-purple-600 text-white text-sm sm:text-base font-medium">
                  {getInitials(selectedEmail.from.name)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0 overflow-hidden">
                <div className="flex flex-col sm:flex-row sm:items-baseline sm:gap-2">
                  <span className="font-semibold text-foreground truncate">
                    {selectedEmail.from.name}
                  </span>
                  <span className="text-xs sm:text-sm text-muted-foreground truncate">
                    &lt;{selectedEmail.from.email}&gt;
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
                  {format(selectedEmail.timestamp, "EEEE, MMMM d, yyyy 'at' h:mm a")}
                </p>
              </div>
            </div>

            {/* Email Body */}
            <article className="prose prose-sm dark:prose-invert max-w-full overflow-hidden">
              {selectedEmail.htmlContent ? (
                <div
                  className="email-html-content overflow-x-auto"
                  dangerouslySetInnerHTML={{ __html: sanitizeEmailHtml(selectedEmail.htmlContent) }}
                />
              ) : (
                <div className="whitespace-pre-wrap text-foreground leading-relaxed break-words">
                  {selectedEmail.content || selectedEmail.preview}
                </div>
              )}
            </article>
          </div>
        </ScrollArea>

        {/* Reply Bar */}
        <AnimatePresence mode="wait">
          {replyMode ? (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="border-t border-border/50 bg-muted/30"
            >
              <div className="max-w-3xl mx-auto p-4">
                <div className="rounded-xl border border-border bg-background shadow-sm">
                  <div className="px-4 py-2 border-b border-border/50 flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      {replyMode === 'reply' && 'Reply'}
                      {replyMode === 'replyAll' && 'Reply All'}
                      {replyMode === 'forward' && 'Forward'}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setReplyMode(null)
                        setReplyContent('')
                      }}
                    >
                      Cancel
                    </Button>
                  </div>

                  {/* Recipient display */}
                  {replyMode !== 'forward' && (
                    <div className="px-4 py-2 border-b border-border/50 space-y-1">
                      {(() => {
                        const recipients = getReplyRecipients(selectedEmail, replyMode)
                        return (
                          <>
                            <div className="flex items-center gap-2 text-sm">
                              <span className="text-muted-foreground w-8 shrink-0">To:</span>
                              <span className="text-foreground truncate">
                                {recipients.to.map(formatEmailAddress).join(', ') || 'No recipients'}
                              </span>
                            </div>
                            {recipients.cc.length > 0 && (
                              <div className="flex items-center gap-2 text-sm">
                                <span className="text-muted-foreground w-8 shrink-0">Cc:</span>
                                <span className="text-foreground/70 truncate">
                                  {recipients.cc.map(formatEmailAddress).join(', ')}
                                </span>
                              </div>
                            )}
                          </>
                        )
                      })()}
                    </div>
                  )}

                  <textarea
                    ref={replyInputRef}
                    value={replyContent}
                    onChange={(e) => setReplyContent(e.target.value)}
                    placeholder="Write your reply..."
                    className="w-full min-h-[120px] p-4 bg-transparent resize-none focus:outline-none text-sm text-foreground placeholder:text-muted-foreground"
                    autoFocus
                  />
                  <div className="px-4 py-3 border-t border-border/50 flex items-center justify-between">
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                      <CutePaperclipIcon className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      disabled={!replyContent.trim() || isSending}
                      onClick={handleSendReply}
                      className="gap-2"
                    >
                      {isSending ? (
                        <CuteLoaderIcon className="h-4 w-4 animate-spin" />
                      ) : (
                        <>
                          <CuteSendIcon className="h-4 w-4" />
                          Send
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="border-t border-border/50 bg-muted/30 px-6 py-3"
            >
              <div className="max-w-3xl mx-auto flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-2"
                  onClick={() => setReplyMode('reply')}
                >
                  <CuteReplyIcon className="h-4 w-4" />
                  Reply
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-2"
                  onClick={() => setReplyMode('replyAll')}
                >
                  <CuteReplyAllIcon className="h-4 w-4" />
                  Reply All
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="gap-2"
                  onClick={() => setReplyMode('forward')}
                >
                  <CuteForwardIcon className="h-4 w-4" />
                  Forward
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Custom styles for HTML email content */}
        <style>{`
          .email-html-content {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            font-size: 15px;
            line-height: 1.65;
            color: var(--foreground);
          }
          .email-html-content img { max-width: 100%; height: auto; border-radius: 8px; }
          .email-html-content a { color: hsl(var(--primary)); }
          .email-html-content blockquote {
            border-left: 3px solid hsl(var(--border));
            padding-left: 1rem;
            margin: 1rem 0;
            color: hsl(var(--muted-foreground));
          }
          .email-html-content table { max-width: 100%; }
          .email-html-content pre, .email-html-content code {
            background: hsl(var(--muted));
            padding: 0.2em 0.4em;
            border-radius: 4px;
            font-size: 0.9em;
          }

          /* Dark mode: Email content gets a light container so original email styling works */
          /* Most emails are designed with white/light backgrounds and dark text */
          .dark .email-html-content {
            background-color: #ffffff;
            color: #1a1a1a;
            padding: 16px;
            border-radius: 8px;
          }
          /* Force dark text colors in dark mode since container is white */
          .dark .email-html-content * {
            color: inherit;
          }
          /* Links should be visible blue */
          .dark .email-html-content a {
            color: #0066cc !important;
          }
          /* Ensure headings are dark */
          .dark .email-html-content h1,
          .dark .email-html-content h2,
          .dark .email-html-content h3,
          .dark .email-html-content h4,
          .dark .email-html-content h5,
          .dark .email-html-content h6 {
            color: #1a1a1a !important;
          }
          /* Body text should be dark */
          .dark .email-html-content p,
          .dark .email-html-content span,
          .dark .email-html-content div,
          .dark .email-html-content td,
          .dark .email-html-content th,
          .dark .email-html-content li {
            color: #1a1a1a;
          }
          /* Muted text stays muted but readable */
          .dark .email-html-content [style*="color: #666"],
          .dark .email-html-content [style*="color: #777"],
          .dark .email-html-content [style*="color: #888"],
          .dark .email-html-content [style*="color: #999"],
          .dark .email-html-content [style*="color:#666"],
          .dark .email-html-content [style*="color:#777"],
          .dark .email-html-content [style*="color:#888"],
          .dark .email-html-content [style*="color:#999"] {
            color: #666666 !important;
          }
        `}</style>
      </div>
    )
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // RENDER: LIST VIEW
  // ═══════════════════════════════════════════════════════════════════════════

  return (
    <div className={cn("flex flex-col h-full bg-background w-full min-w-0 overflow-hidden", className)}>
      {/* Header */}
      <div className="flex items-center gap-3 px-4 h-14 border-b border-border/50 min-w-0">
        <CuteInboxIcon className="h-5 w-5 text-muted-foreground shrink-0" />
        <h1 className="text-base font-semibold text-foreground">Inbox</h1>
        <span className="text-sm text-muted-foreground">
          {emails.filter(e => !e.isRead).length} unread
        </span>

        <div className="flex-1" />

        {/* Search */}
        <div className="relative w-64">
          <CuteSearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input
            id="email-search"
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search emails..."
            className="w-full h-9 pl-9 pr-3 rounded-lg border border-border/50 bg-muted/30 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring/20"
          />
        </div>
      </div>

      {/* Email List */}
      <ScrollArea className="flex-1">
        <div ref={listRef} className="divide-y divide-border/30">
          {filteredEmails.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
              <CuteInboxIcon className="h-12 w-12 mb-4 opacity-30" />
              <p className="text-base font-medium">No emails found</p>
              <p className="text-sm mt-1">
                {searchQuery ? 'Try a different search term' : 'Your inbox is empty'}
              </p>
            </div>
          ) : (
            filteredEmails.map((email, index) => (
              <motion.div
                key={email.id}
                data-index={index}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: index * 0.02 }}
                onClick={() => handleSelectEmail(email)}
                className={cn(
                  "group flex items-start gap-4 px-4 py-4 cursor-pointer transition-all duration-150 border-l-[3px]",
                  // Default state - transparent border
                  "border-l-transparent",
                  // Focused/selected state - prominent left border + stronger background
                  focusedIndex === index && "border-l-primary bg-primary/10 dark:bg-primary/15",
                  // Unread state (only if not focused)
                  !email.isRead && focusedIndex !== index && "bg-primary/[0.03]",
                  // Hover state (only if not focused)
                  focusedIndex !== index && "hover:bg-muted/40 hover:border-l-muted-foreground/30"
                )}
              >
                {/* Avatar */}
                <Avatar className="h-10 w-10 shrink-0 mt-0.5">
                  {email.from.avatar && <AvatarImage src={email.from.avatar} />}
                  <AvatarFallback className={cn(
                    "text-sm font-medium text-white",
                    !email.isRead
                      ? "bg-gradient-to-br from-violet-500 to-purple-600"
                      : "bg-muted-foreground/20 text-muted-foreground"
                  )}>
                    {getInitials(email.from.name)}
                  </AvatarFallback>
                </Avatar>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2 mb-1">
                    <span className={cn(
                      "text-sm truncate",
                      !email.isRead ? "font-semibold text-foreground" : "font-medium text-foreground/80"
                    )}>
                      {email.from.name}
                    </span>
                    <span className="text-xs text-muted-foreground shrink-0">
                      {formatEmailDate(email.timestamp)}
                    </span>
                  </div>

                  <p className={cn(
                    "text-sm truncate mb-1",
                    !email.isRead ? "font-medium text-foreground" : "text-foreground/70"
                  )}>
                    {email.subject || 'No Subject'}
                  </p>

                  <p className="text-sm text-muted-foreground truncate">
                    {stripHtmlForPreview(email.preview)}
                  </p>
                </div>

                {/* Status & Actions */}
                <div className="flex items-center gap-2 shrink-0 self-start pt-1">
                  {/* Unread indicator */}
                  {!email.isRead && (
                    <div className="w-2 h-2 rounded-full bg-primary" />
                  )}

                  {/* Star */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onStarEmail(email.id)
                    }}
                    className={cn(
                      "p-1 rounded transition-colors",
                      email.isStarred
                        ? "text-amber-500"
                        : "text-muted-foreground/30 opacity-0 group-hover:opacity-100 hover:text-muted-foreground"
                    )}
                  >
                    <CuteStarIcon className={cn("h-4 w-4", email.isStarred && "fill-current")} />
                  </button>

                  {/* Archive */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation()
                      onArchiveEmail(email.id)
                    }}
                    className="p-1 rounded text-muted-foreground/30 opacity-0 group-hover:opacity-100 hover:text-muted-foreground transition-colors"
                  >
                    <CuteArchiveIcon className="h-4 w-4" />
                  </button>
                </div>
              </motion.div>
            ))
          )}
        </div>
      </ScrollArea>

      {/* Footer with keyboard hints */}
      <div className="h-10 px-4 flex items-center justify-center gap-6 border-t border-border/50 text-xs text-muted-foreground">
        <span><kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono">j</kbd> / <kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono">k</kbd> navigate</span>
        <span><kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono">Enter</kbd> open</span>
        <span><kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono">e</kbd> archive</span>
        <span><kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono">s</kbd> star</span>
        <span><kbd className="px-1.5 py-0.5 rounded bg-muted text-[10px] font-mono">/</kbd> search</span>
      </div>
    </div>
  )
}
