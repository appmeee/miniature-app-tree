'use client'

import { motion } from 'framer-motion'
import {
  CuteStarIcon,
  CuteArchiveIcon,
  CuteSparklesIcon,
  CuteBellIcon,
  CuteUsersIcon,
  CuteShoppingBagIcon,
  CuteHashIcon,
  CuteMoreHorizontalIcon,
  CutePaperclipIcon,
  CuteAlertIcon,
} from '@/components/icons/cute-icons'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { designSystem as ds } from '@/lib/design-system'
import { getPlatformConfig } from '@/lib/platforms/config'
import type { UnifiedMessage } from '@/stores/inbox-store'
import { isToday, isYesterday, isThisWeek, format, differenceInMinutes } from 'date-fns'

// Translation function type
type TranslationFn = (key: string, params?: Record<string, string | number>) => string

// Smart category configuration
const categoryConfig = {
  important: {
    label: 'Important',
    icon: CuteSparklesIcon,
    color: ds.colors.semantic.error.base,
  },
  updates: {
    label: 'Updates',
    icon: CuteBellIcon,
    color: ds.colors.semantic.info.base,
  },
  social: {
    label: 'Social',
    icon: CuteUsersIcon,
    color: ds.colors.semantic.success.base,
  },
  promotions: {
    label: 'Promotions',
    icon: CuteShoppingBagIcon,
    color: ds.colors.semantic.warning.base,
  },
  forums: {
    label: 'Forums',
    icon: CuteHashIcon,
    color: ds.colors.brand[500],
  }
}

// Contextual time formatting with i18n support
function getContextualTime(date: Date | string, t: TranslationFn): string {
  const d = new Date(date)
  const now = new Date()
  const minutes = differenceInMinutes(now, d)

  if (minutes < 1) return t('inbox.time.justNow')
  if (minutes < 5) return t('inbox.time.momentsAgo')
  if (minutes < 60) return t('inbox.time.minutesAgo', { count: minutes })

  if (isToday(d)) {
    const hours = Math.floor(minutes / 60)
    if (hours < 2) return t('inbox.time.hoursAgo', { count: hours })
    return format(d, 'h:mm a')
  }

  if (isYesterday(d)) return t('inbox.time.yesterday')
  if (isThisWeek(d)) return format(d, 'EEEE') // Day name

  return format(d, 'MMM d')
}

// Strip HTML tags for preview
function stripHtmlForPreview(html: string): string {
  if (!html) return ''
  let text = html.replace(/<!DOCTYPE[^>]*>?/gi, '')
  text = text.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
  text = text.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
  text = text.replace(/<[^>]*>?/g, ' ')
  text = text.replace(/<[^>]*$/g, '')
  text = text.replace(/&nbsp;/gi, ' ')
  text = text.replace(/&amp;/gi, '&')
  text = text.replace(/&lt;/gi, '<')
  text = text.replace(/&gt;/gi, '>')
  text = text.replace(/&quot;/gi, '"')
  text = text.replace(/&#39;/gi, "'")
  text = text.replace(/&#\d+;/gi, '')
  text = text.replace(/\s+/g, ' ').trim()
  return text
}

// AI Priority Badge from agent analysis
interface AgentAnalysis {
  priority?: {
    priority: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'DEFER'
    score: number
  }
  summary?: {
    summary: string
    keyPoints?: string[]
  }
  analyzedAt?: string
}

function AgentPriorityBadge({ metadata }: { metadata?: Record<string, unknown> }) {
  const analysis = (metadata as { agentAnalysis?: AgentAnalysis })?.agentAnalysis
  if (!analysis?.priority) return null

  const { priority, score } = analysis.priority

  const config: Record<string, { bg: string; text: string; icon: React.ReactNode }> = {
    CRITICAL: { bg: 'bg-red-100 dark:bg-red-900/30', text: 'text-red-600 dark:text-red-400', icon: <CuteAlertIcon className="h-3 w-3" /> },
    HIGH: { bg: 'bg-orange-100 dark:bg-orange-900/30', text: 'text-orange-600 dark:text-orange-400', icon: <CuteAlertIcon className="h-3 w-3" /> },
    MEDIUM: { bg: 'bg-yellow-100 dark:bg-yellow-900/30', text: 'text-yellow-600 dark:text-yellow-400', icon: <CuteSparklesIcon className="h-3 w-3" /> },
    LOW: { bg: 'bg-blue-100 dark:bg-blue-900/30', text: 'text-blue-600 dark:text-blue-400', icon: <CuteSparklesIcon className="h-3 w-3" /> },
    DEFER: { bg: 'bg-slate-100 dark:bg-slate-800', text: 'text-slate-500 dark:text-slate-400', icon: <CuteSparklesIcon className="h-3 w-3" /> },
  }

  const style = config[priority] || config.MEDIUM

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded",
        style.bg,
        style.text
      )}
      title={`AI Priority: ${priority} (${score}%)`}
    >
      {style.icon}
      {priority}
    </span>
  )
}

export interface MessageRowProps {
  message: UnifiedMessage
  index: number
  isSelected: boolean
  isFocused: boolean
  onSelect: () => void
  onStar: (e: React.MouseEvent | React.KeyboardEvent) => void
  onArchive?: (e: React.MouseEvent) => void
  onKeyDown: (e: React.KeyboardEvent) => void
  t: TranslationFn
}

export function MessageRow({
  message,
  index,
  isSelected,
  isFocused,
  onSelect,
  onStar,
  onArchive,
  onKeyDown,
  t
}: MessageRowProps) {
  const platform = getPlatformConfig(message.platform)
  const PlatformIcon = platform.icon
  const category = categoryConfig[message.category]
  const CategoryIcon = category.icon

  const categoryLabel = t(`inbox.categories.${message.category}`)

  return (
    <motion.article
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15, delay: Math.min(index * 0.015, 0.08) }}
      layout={false}
      data-message-index={index}
      tabIndex={0}
      role="listitem"
      aria-selected={isSelected}
      aria-label={`${t('inbox.messageFrom', { name: message.from.name })}. ${message.isRead ? '' : `${t('common.unread')}.`} ${message.content.substring(0, 100)}`}
      onClick={onSelect}
      onKeyDown={onKeyDown}
      className={cn(
        "group relative cursor-pointer outline-none overflow-hidden",
        "transition-all duration-150 ease-out",
        "border-l-[3px]",
        "hover:bg-slate-50 dark:hover:bg-gray-900/50",
        // Selected state - more prominent styling
        isSelected && [
          "bg-teal-50/80 dark:bg-teal-950/40",
          "ring-1 ring-inset ring-teal-500/30 dark:ring-teal-400/20",
          "shadow-sm"
        ],
        // Focused state (keyboard navigation)
        isFocused && !isSelected && "ring-2 ring-inset ring-teal-500/50",
        // Unread state (only if not selected)
        !message.isRead && !isSelected && "bg-teal-50/30 dark:bg-teal-950/20"
      )}
      style={{
        borderLeftColor: isSelected ? platform.color : (!message.isRead ? platform.color : 'transparent')
      }}
    >
      <div className="flex items-start gap-3 px-4 py-3">
        {/* Avatar with platform indicator */}
        <div className="relative flex-shrink-0">
          <Avatar className="h-11 w-11 ring-2 ring-white dark:ring-gray-950">
            {message.from.avatar && <AvatarImage src={message.from.avatar} alt="" />}
            <AvatarFallback
              className="text-sm font-semibold bg-slate-100 dark:bg-gray-800 text-slate-600 dark:text-gray-300"
              aria-hidden="true"
            >
              {message.from.name.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div
            className={cn(
              "absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full flex items-center justify-center",
              "bg-white dark:bg-gray-950 shadow-sm border-2",
              `border-platform-${message.platform}`
            )}
            aria-label={platform.label}
          >
            <PlatformIcon
              className={cn("h-2.5 w-2.5", `text-platform-${message.platform}`)}
            />
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 overflow-hidden space-y-1">
          {/* Top row: sender, time */}
          <div className="flex items-center gap-2">
            <span className={cn(
              "font-medium text-[15px] truncate",
              message.isRead
                ? "text-slate-700 dark:text-gray-300"
                : "text-slate-900 dark:text-gray-50"
            )}>
              {message.from.name}
            </span>

            {!message.isRead && (
              <span
                className="w-2 h-2 rounded-full bg-teal-500 flex-shrink-0"
                aria-label={t('common.unread')}
              />
            )}

            {message.subject && (
              <span className="text-slate-400 dark:text-gray-600 text-sm truncate hidden sm:inline">
                — {message.subject}
              </span>
            )}

            <div className="flex-1" />

            <time
              dateTime={new Date(message.timestamp).toISOString()}
              className="text-xs text-slate-400 dark:text-gray-500 flex-shrink-0 tabular-nums"
            >
              {getContextualTime(message.timestamp, t)}
            </time>
          </div>

          {/* Message preview */}
          <p className={cn(
            "text-sm leading-relaxed line-clamp-2 break-words",
            message.isRead
              ? "text-slate-500 dark:text-gray-400"
              : "text-slate-600 dark:text-gray-300"
          )}>
            {stripHtmlForPreview(message.content)}
          </p>

          {/* Bottom row: category, AI priority, tags, attachments */}
          <div className="flex items-center gap-2 pt-1">
            <span
              className="inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded"
              style={{
                backgroundColor: `${category.color}10`,
                color: category.color
              }}
            >
              <CategoryIcon className="h-3 w-3" aria-hidden="true" />
              {categoryLabel}
            </span>

            <AgentPriorityBadge metadata={message.metadata} />

            {message.tags?.slice(0, 2).map(tag => (
              <span
                key={tag}
                className="text-[11px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-gray-800
                           text-slate-500 dark:text-gray-400"
              >
                {tag}
              </span>
            ))}

            {(message.attachments ?? 0) > 0 && (
              <span
                className="flex items-center gap-1 text-[11px] text-slate-400 dark:text-gray-500"
                aria-label={`${message.attachments} ${t('inbox.attachments')}`}
              >
                <CutePaperclipIcon className="h-3 w-3" aria-hidden="true" />
                {message.attachments}
              </span>
            )}
          </div>
        </div>

        {/* Quick actions */}
        <div
          className={cn(
            "flex items-center gap-1 opacity-0 transition-opacity duration-150",
            "group-hover:opacity-100 group-focus:opacity-100",
            "group-focus-within:opacity-100"
          )}
          role="group"
          aria-label={t('accessibility.messageActions')}
        >
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "h-8 w-8 text-slate-400 hover:text-amber-500 dark:text-gray-500 dark:hover:text-amber-400",
              "focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-amber-500/50"
            )}
            onClick={onStar}
            aria-label={message.isStarred ? t('inbox.unstar') : t('inbox.star')}
            aria-pressed={message.isStarred}
          >
            <CuteStarIcon
              className={cn("h-4 w-4", message.isStarred && "fill-amber-400 text-amber-400")}
              aria-hidden="true"
            />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "h-8 w-8 text-slate-400 hover:text-slate-600 dark:text-gray-500 dark:hover:text-gray-300",
              "focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-slate-400/50"
            )}
            onClick={onArchive}
            aria-label={t('inbox.archive')}
          >
            <CuteArchiveIcon className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "h-8 w-8 text-slate-400 hover:text-slate-600 dark:text-gray-500 dark:hover:text-gray-300",
              "focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-slate-400/50"
            )}
            aria-label={t('inbox.moreActions')}
          >
            <CuteMoreHorizontalIcon className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </motion.article>
  )
}

// Export category config for other components
export { categoryConfig }
