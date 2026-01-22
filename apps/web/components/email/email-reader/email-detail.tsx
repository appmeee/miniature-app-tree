"use client"

/**
 * Email Detail Components
 *
 * Reading pane with threaded message support and reply functionality.
 * Uses IBM Plex Serif for content, editorial-style typography.
 *
 * Security: HTML content is sanitized with DOMPurify before rendering.
 */

import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { format } from 'date-fns'
import DOMPurify from 'dompurify'
import { cn, isHtmlContent } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n/context'
import { isOverlayOpen } from '@/hooks/use-keyboard-shortcuts'
import {
  CuteReplyIcon,
  CuteReplyAllIcon,
  CuteForwardIcon,
  CuteArchiveIcon,
  CutePaperclipIcon,
  CuteSparklesIcon,
} from '@/components/icons/cute-icons-content'
import { CuteTrashIcon, CuteArrowLeftIcon } from '@/components/icons/cute-icons-core'
import { CuteStarIcon } from '@/components/icons/cute-icons-status'
import type { EmailThread, EmailMessage, SendReplyParams } from './types'
import { cleanEmailContent } from './utils'
import { ActionButton, ReplyModeButton } from './action-buttons'

interface EmailReaderProps {
  email: EmailThread
  onClose: () => void
  onStar: () => void
  onArchive: () => void
  onDelete: () => void
  onSendReply?: (params: SendReplyParams) => Promise<{ success: boolean; error?: string }>
}

export function EmailReader({
  email,
  onClose,
  onStar,
  onArchive,
  onDelete,
  onSendReply,
}: EmailReaderProps) {
  const { t } = useTranslation()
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
      setSendError(t('email.reader.sendFunctionalityNotConfigured'))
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
        setSendError(result.error || t('email.reader.failedToSendMessage'))
      }
    } catch (err) {
      setSendError(err instanceof Error ? err.message : t('email.reader.failedToSendMessage'))
    } finally {
      setIsSending(false)
    }
  }

  // Handle keyboard shortcut for reply
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      // Skip if any overlay (dialog, popover, menu) is open
      if (isOverlayOpen()) return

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
        return t('email.reader.replyTo', { name: email.from.name })
      case 'reply-all': {
        const recipients = [email.from.name]
        if (email.to) recipients.push(...email.to.slice(0, 2))
        if (email.cc) recipients.push(...email.cc.slice(0, 1))
        const displayRecipients = recipients.slice(0, 3).join(', ')
        const hasMore = recipients.length > 3
        return t('email.reader.replyAllTo', { names: `${displayRecipients}${hasMore ? '...' : ''}` })
      }
      case 'forward':
        return t('email.reader.forwardTo')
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
          {t('email.reader.back')}
        </button>

        <div className="flex items-center gap-1">
          <ActionButton
            icon={<CuteStarIcon className={cn("w-5 h-5", email.isStarred && "fill-amber-400 text-amber-400")} />}
            label={t('email.reader.star')}
            shortcut="s"
            onClick={onStar}
          />
          <ActionButton icon={<CuteArchiveIcon className="w-5 h-5" />} label={t('email.reader.archive')} shortcut="e" onClick={onArchive} />
          <ActionButton icon={<CuteTrashIcon className="w-5 h-5" />} label={t('email.reader.delete')} shortcut="#" onClick={onDelete} />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto pb-8">
        <article className="max-w-4xl mx-auto px-6 py-10">
          {/* Subject + Thread count */}
          <div className="flex items-start justify-between gap-4 mb-4">
            <h1 className="text-2xl font-semibold text-gray-900 dark:text-white tracking-tight leading-tight">
              {email.subject}
            </h1>
            {email.messages && email.messages.length > 1 && (
              <span className="shrink-0 px-2 py-1 rounded-full bg-teal-500/10 text-teal-500 dark:text-teal-400 text-xs font-mono">
                {t('email.reader.messages', { count: email.messages.length })}
              </span>
            )}
          </div>

          {/* Labels */}
          {email.labels && email.labels.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 mb-6">
              {email.labels.map((label) => (
                <span
                  key={label.id}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium"
                  style={{
                    backgroundColor: label.color ? `${label.color}15` : '#6b728015',
                    color: label.color || '#6b7280',
                    border: `1px solid ${label.color ? `${label.color}30` : '#6b728030'}`,
                  }}
                >
                  {label.icon && <span>{label.icon}</span>}
                  {label.name}
                </span>
              ))}
            </div>
          )}

          {/* AI Summary */}
          {email.aiSummary && (
            <div className="mb-8 p-4 rounded-lg bg-teal-500/5 border border-teal-500/10">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-mono uppercase tracking-wider text-teal-400/70">
                  {t('email.reader.aiSummary')}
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
                  <ScaledEmailHtml htmlContent={email.htmlContent} />
                ) : email.content && isHtmlContent(email.content) ? (
                  <ScaledEmailHtml htmlContent={email.content} />
                ) : (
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
              label={t('email.reader.reply')}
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
              label={t('email.reader.replyAll')}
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
              label={t('email.reader.forward')}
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
                    placeholder={t('email.reader.writeYourReply')}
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
                      <button className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 text-gray-600 dark:text-white/40 hover:text-gray-800 dark:hover:text-white/70 transition-colors" title={t('email.actions.attachFile')}>
                        <CutePaperclipIcon className="w-4 h-4" />
                      </button>
                      <button className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 text-gray-600 dark:text-white/40 hover:text-teal-500 dark:hover:text-teal-400 transition-colors" title={t('email.actions.aiAssist')}>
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
                        {t('common.cancel')}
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
                            {t('email.compose.sending')}
                          </span>
                        ) : (
                          t('common.send')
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
                  {t('email.reader.pressRToReply')}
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

interface ThreadMessageProps {
  message: EmailMessage
  isFirst: boolean
  isLast: boolean
}

function ThreadMessage({ message, isFirst, isLast }: ThreadMessageProps) {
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
                ) : message.content && isHtmlContent(message.content) ? (
                  <ScaledEmailHtml htmlContent={message.content} />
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
// Security: All HTML content is sanitized with DOMPurify before rendering.
// ═══════════════════════════════════════════════════════════════════════════

function ScaledEmailHtml({ htmlContent }: { htmlContent: string }) {
  // Sanitize HTML content - IMPORTANT: FORBID <style> tags as they leak into parent UI!
  // The Google Workspace invoice email had <style> tags that caused overlay issues.
  const sanitizedHtml = DOMPurify.sanitize(htmlContent, {
    FORBID_TAGS: ['style', 'script', 'iframe', 'object', 'embed', 'form'],
    ADD_ATTR: ['target', 'width', 'height', 'align', 'valign', 'bgcolor', 'border', 'cellpadding', 'cellspacing'],
    ALLOW_DATA_ATTR: false,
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
        // Security: HTML is sanitized by DOMPurify above
        dangerouslySetInnerHTML={{ __html: sanitizedHtml }}
      />
    </>
  )
}
