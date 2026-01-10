"use client"

import * as React from 'react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import {
  CuteSearchIcon,
  CuteSparklesIcon,
  CuteZapIcon,
  CuteBotIcon,
  CuteLoaderIcon,
  CuteMonitorIcon,
  CuteWifiIcon,
  CuteCalendarIcon,
  CuteCalendarPlusIcon,
  CuteUsersIcon,
  CuteUserSearchIcon,
} from '@/components/icons/cute-icons'
import { cn } from '@/lib/utils'
import { useElectron } from '@/hooks/use-electron'
import { useModifierSymbol } from '@/hooks/use-keyboard-navigation'

interface CommandItem {
  id: string
  title: string
  description?: string
  icon?: React.ElementType
  action: () => void | Promise<void>
  category: string
  keywords?: string[]
  isAI?: boolean
}

interface AICommand {
  command: string
  description: string
  examples: string[]
  handler: (args: string) => Promise<void>
}

interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  commands: CommandItem[]
  onAICommand?: (command: string, args: string) => Promise<void>
  conversationId?: string
  onOpenCalendar?: (view: 'day' | 'week') => void
  onCreateEvent?: () => void
  onOpenContacts?: () => void
}

// AI commands triggered by slash or "gemini" keyword
const AI_COMMANDS: AICommand[] = [
  {
    command: 'prioritize',
    description: 'Prioritize messages & auto-star important ones',
    examples: ['/prioritize', 'gemini prioritize these messages', 'gemini prioritize my inbox'],
    handler: async () => {},
  },
  {
    command: 'star',
    description: 'Auto-star important messages with AI',
    examples: ['/star', 'gemini star important', 'gemini find important messages'],
    handler: async () => {},
  },
  {
    command: 'summarize',
    description: 'Summarize the conversation',
    examples: ['/summarize', 'gemini summarize this conversation', 'gemini give me a summary'],
    handler: async () => {},
  },
  {
    command: 'actions',
    description: 'Extract action items from messages',
    examples: ['/actions', 'gemini find action items', 'gemini what do I need to do'],
    handler: async () => {},
  },
  {
    command: 'reply',
    description: 'Generate smart reply suggestions',
    examples: ['/reply', 'gemini help me reply', 'gemini suggest a response'],
    handler: async () => {},
  },
  {
    command: 'categorize',
    description: 'Categorize and tag messages',
    examples: ['/categorize', 'gemini categorize this', 'gemini tag these messages'],
    handler: async () => {},
  },
]

// Parse input for AI commands
function parseAICommand(input: string): { command: string; args: string } | null {
  const trimmed = input.trim().toLowerCase()

  // Check for slash commands: /prioritize, /summarize, etc.
  if (trimmed.startsWith('/')) {
    const parts = trimmed.slice(1).split(/\s+/)
    const command = parts[0]
    const args = parts.slice(1).join(' ')

    const matchedCommand = AI_COMMANDS.find(c => c.command === command)
    if (matchedCommand) {
      return { command, args }
    }
  }

  // Check for "gemini" keyword trigger
  const geminiPatterns = [
    /^gemini\s+(.+)$/i,
    /^hey gemini\s+(.+)$/i,
    /^ask gemini\s+(.+)$/i,
  ]

  for (const pattern of geminiPatterns) {
    const match = input.match(pattern)
    if (match) {
      const request = match[1].toLowerCase()

      // Map natural language to commands
      if (request.includes('prioritize') || request.includes('priority') || request.includes('urgent')) {
        return { command: 'prioritize', args: request }
      }
      if (request.includes('summarize') || request.includes('summary') || request.includes('tldr')) {
        return { command: 'summarize', args: request }
      }
      if (request.includes('action') || request.includes('todo') || request.includes('task') || request.includes('need to do')) {
        return { command: 'actions', args: request }
      }
      if (request.includes('reply') || request.includes('respond') || request.includes('answer')) {
        return { command: 'reply', args: request }
      }
      if (request.includes('categorize') || request.includes('tag') || request.includes('label')) {
        return { command: 'categorize', args: request }
      }
      if (request.includes('star') || request.includes('important') || request.includes('highlight')) {
        return { command: 'star', args: request }
      }

      // Generic AI request
      return { command: 'ask', args: request }
    }
  }

  return null
}

export function CommandPalette({
  open,
  onOpenChange,
  commands,
  onAICommand,
  conversationId,
  onOpenCalendar,
  onCreateEvent,
  onOpenContacts,
}: CommandPaletteProps) {
  const [search, setSearch] = React.useState('')
  const [selectedIndex, setSelectedIndex] = React.useState(0)
  const [isProcessingAI, setIsProcessingAI] = React.useState(false)
  const [aiResult, setAIResult] = React.useState<string | null>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const listRef = React.useRef<HTMLDivElement>(null)
  const selectedRef = React.useRef<HTMLButtonElement>(null)

  // Desktop app detection
  const { isElectron, api } = useElectron()

  // Platform-specific modifier symbols
  const { cmd } = useModifierSymbol()

  // Check if input is an AI command
  const aiCommand = React.useMemo(() => parseAICommand(search), [search])
  const isAIMode = aiCommand !== null

  // Calendar commands
  const calendarCommands = React.useMemo((): CommandItem[] => {
    const cmds: CommandItem[] = []

    if (onOpenCalendar) {
      cmds.push({
        id: 'calendar-day',
        title: 'Open Day',
        description: "See today's schedule",
        icon: CuteCalendarIcon,
        action: () => onOpenCalendar('day'),
        category: 'Calendar',
        keywords: ['calendar', 'day', 'schedule', 'today', '0']
      })
      cmds.push({
        id: 'calendar-week',
        title: 'Open Week',
        description: 'See your week at a glance',
        icon: CuteCalendarIcon,
        action: () => onOpenCalendar('week'),
        category: 'Calendar',
        keywords: ['calendar', 'week', 'schedule', '2']
      })
    }

    if (onCreateEvent) {
      cmds.push({
        id: 'calendar-create',
        title: 'Create Event',
        description: 'Schedule a new event',
        icon: CuteCalendarPlusIcon,
        action: () => onCreateEvent(),
        category: 'Calendar',
        keywords: ['calendar', 'event', 'create', 'new', 'meeting', 'schedule', 'b']
      })
      cmds.push({
        id: 'calendar-empty',
        title: 'Create Empty Event',
        description: 'Create a blank event to fill in',
        icon: CuteCalendarPlusIcon,
        action: () => onCreateEvent(),
        category: 'Calendar',
        keywords: ['calendar', 'event', 'empty', 'blank', 'new']
      })
    }

    return cmds
  }, [onOpenCalendar, onCreateEvent])

  // Contacts commands
  const contactsCommands = React.useMemo((): CommandItem[] => {
    const cmds: CommandItem[] = []

    if (onOpenContacts) {
      cmds.push({
        id: 'contacts-all',
        title: 'View Contacts',
        description: 'Browse all your contacts',
        icon: CuteUsersIcon,
        action: () => onOpenContacts(),
        category: 'Contacts',
        keywords: ['contacts', 'people', 'address', 'book', 'directory']
      })
      cmds.push({
        id: 'contacts-search',
        title: 'Search Contacts',
        description: 'Find a specific contact',
        icon: CuteUserSearchIcon,
        action: () => onOpenContacts(),
        category: 'Contacts',
        keywords: ['contacts', 'search', 'find', 'person', 'lookup']
      })
    }

    return cmds
  }, [onOpenContacts])

  // Desktop-specific commands
  const desktopCommands = React.useMemo((): CommandItem[] => {
    if (!isElectron) return []

    return [
      {
        id: 'desktop-integrations',
        title: 'Manage Integrations',
        description: 'Connect WhatsApp, iMessage, and more',
        icon: CuteWifiIcon,
        action: () => {
          api?.navigate('/integrations')
        },
        category: 'Desktop',
        keywords: ['connect', 'whatsapp', 'imessage', 'bridges']
      },
      {
        id: 'desktop-fullscreen',
        title: 'Toggle Fullscreen',
        description: 'Enter or exit fullscreen mode',
        icon: CuteMonitorIcon,
        action: () => {
          api?.toggleFullscreen()
        },
        category: 'Desktop',
        keywords: ['fullscreen', 'maximize']
      },
      {
        id: 'desktop-minimize',
        title: 'Minimize to Tray',
        description: 'Hide window to system tray',
        icon: CuteMonitorIcon,
        action: () => {
          api?.minimizeToTray()
        },
        category: 'Desktop',
        keywords: ['minimize', 'tray', 'hide']
      },
    ]
  }, [isElectron, api])

  // AI command items for display
  const aiCommandItems = React.useMemo((): CommandItem[] => {
    return AI_COMMANDS.map(cmd => ({
      id: `ai-${cmd.command}`,
      title: `/${cmd.command}`,
      description: cmd.description,
      icon: CuteBotIcon,
      action: async () => {
        if (onAICommand) {
          setIsProcessingAI(true)
          try {
            await onAICommand(cmd.command, '')
          } finally {
            setIsProcessingAI(false)
          }
        }
      },
      category: 'AI Commands',
      keywords: cmd.examples,
      isAI: true,
    }))
  }, [onAICommand])

  // Combine all commands
  const allCommands = React.useMemo(() => {
    return [...commands, ...calendarCommands, ...contactsCommands, ...desktopCommands, ...aiCommandItems]
  }, [commands, calendarCommands, contactsCommands, desktopCommands, aiCommandItems])

  // Filter commands based on search
  const filteredCommands = React.useMemo(() => {
    // If in AI mode, don't show regular commands
    if (isAIMode) return []

    if (!search) return allCommands

    const searchLower = search.toLowerCase()
    return allCommands.filter(cmd =>
      cmd.title.toLowerCase().includes(searchLower) ||
      cmd.description?.toLowerCase().includes(searchLower) ||
      cmd.keywords?.some(k => k.toLowerCase().includes(searchLower)) ||
      cmd.category.toLowerCase().includes(searchLower)
    )
  }, [allCommands, search, isAIMode])

  // Group commands by category
  const groupedCommands = React.useMemo(() => {
    const groups: Record<string, CommandItem[]> = {}
    filteredCommands.forEach(cmd => {
      if (!groups[cmd.category]) {
        groups[cmd.category] = []
      }
      groups[cmd.category].push(cmd)
    })
    return groups
  }, [filteredCommands])

  // Handle AI command execution
  const executeAICommand = React.useCallback(async () => {
    if (!aiCommand || !onAICommand) return

    setIsProcessingAI(true)
    setAIResult(null)

    try {
      await onAICommand(aiCommand.command, aiCommand.args)
      onOpenChange(false)
    } catch (error) {
      setAIResult(`Error: ${error instanceof Error ? error.message : 'Failed to process'}`)
    } finally {
      setIsProcessingAI(false)
    }
  }, [aiCommand, onAICommand, onOpenChange])

  // Handle keyboard navigation
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!open) return

      const totalCommands = filteredCommands.length

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault()
          if (!isAIMode && totalCommands > 0) {
            setSelectedIndex(prev => (prev + 1) % totalCommands)
          }
          break
        case 'ArrowUp':
          e.preventDefault()
          if (!isAIMode && totalCommands > 0) {
            setSelectedIndex(prev => (prev - 1 + totalCommands) % totalCommands)
          }
          break
        case 'Enter':
          e.preventDefault()
          if (isAIMode) {
            executeAICommand()
          } else if (filteredCommands[selectedIndex]) {
            filteredCommands[selectedIndex].action()
            onOpenChange(false)
          }
          break
        case 'Escape':
          e.preventDefault()
          onOpenChange(false)
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, selectedIndex, filteredCommands, onOpenChange, isAIMode, executeAICommand])

  // Auto-scroll selected item into view
  React.useEffect(() => {
    if (selectedRef.current && listRef.current) {
      const container = listRef.current
      const element = selectedRef.current

      const containerRect = container.getBoundingClientRect()
      const elementRect = element.getBoundingClientRect()

      // Check if element is outside visible area
      if (elementRect.bottom > containerRect.bottom) {
        element.scrollIntoView({ block: 'end', behavior: 'smooth' })
      } else if (elementRect.top < containerRect.top) {
        element.scrollIntoView({ block: 'start', behavior: 'smooth' })
      }
    }
  }, [selectedIndex])

  // Reset when opened
  React.useEffect(() => {
    if (open) {
      setSearch('')
      setSelectedIndex(0)
      setAIResult(null)
      setIsProcessingAI(false)
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }, [open])

  let currentIndex = -1

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="w-[95vw] max-w-2xl p-0 overflow-hidden mx-auto"
        aria-label="Command palette"
        hideCloseButton
      >
        {/* Visually hidden title for accessibility */}
        <DialogTitle className="sr-only">Command Palette</DialogTitle>

        {/* Search Input */}
        <div className="flex items-center pl-4 pr-4 md:pl-5 md:pr-14 py-3 md:py-4 border-b border-border/50">
          {isAIMode ? (
            <CuteBotIcon className="mr-3 md:mr-4 h-5 w-5 text-primary flex-shrink-0" aria-hidden="true" />
          ) : (
            <CuteSearchIcon className="mr-3 md:mr-4 h-5 w-5 text-muted-foreground flex-shrink-0" aria-hidden="true" />
          )}
          <input
            ref={inputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Type a command, / for AI..."
            className="flex-1 bg-transparent outline-none text-sm placeholder:text-muted-foreground/70 min-w-0"
            aria-label="Command search"
            aria-describedby="command-description"
          />
          {/* Keyboard hints - hidden on mobile */}
          <div className="hidden md:flex items-center gap-2 text-xs text-muted-foreground ml-4 flex-shrink-0">
            {isElectron && (
              <span className="flex items-center gap-1.5 text-green-600 font-medium mr-1">
                <CuteWifiIcon className="h-3.5 w-3.5" />
                Desktop
              </span>
            )}
            <div className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-muted/80 rounded text-[10px] font-mono">{cmd}</kbd>
              <kbd className="px-1.5 py-0.5 bg-muted/80 rounded text-[10px] font-mono">K</kbd>
            </div>
            <span className="text-muted-foreground/60 mx-1">|</span>
            <kbd className="px-1.5 py-0.5 bg-muted/80 rounded text-[10px] font-mono">↵</kbd>
            <span className="text-muted-foreground/70">Run</span>
            <kbd className="px-1.5 py-0.5 bg-muted/80 rounded text-[10px] font-mono">Esc</kbd>
            <span className="text-muted-foreground/70">Close</span>
          </div>
        </div>

        {/* AI Mode Display */}
        {isAIMode && (
          <div className="px-5 py-4 bg-primary/5 border-b border-border/50">
            <div className="flex items-center gap-4">
              <div className="p-2 bg-primary/10 rounded-lg">
                <CuteBotIcon className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1">
                <div className="text-sm font-semibold">
                  AI Command: <span className="text-primary">/{aiCommand?.command}</span>
                </div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  {AI_COMMANDS.find(c => c.command === aiCommand?.command)?.description || 'Processing your request...'}
                </div>
              </div>
              {isProcessingAI ? (
                <CuteLoaderIcon className="h-5 w-5 animate-spin text-primary" />
              ) : (
                <button
                  onClick={executeAICommand}
                  className="px-4 py-2 bg-primary text-primary-foreground text-xs font-medium rounded-lg hover:bg-primary/90 transition-all duration-150 shadow-sm"
                >
                  Run
                </button>
              )}
            </div>
            {aiResult && (
              <div className="mt-3 p-3 bg-background rounded-lg text-xs border border-border/50">
                {aiResult}
              </div>
            )}
          </div>
        )}

        {/* Commands List */}
        {!isAIMode && (
          <div
            ref={listRef}
            className="max-h-[420px] overflow-y-auto px-3 py-4"
            role="listbox"
            aria-label="Available commands"
            id="command-description"
          >
            {Object.entries(groupedCommands).map(([category, items], groupIndex) => (
              <div
                key={category}
                role="group"
                aria-label={category}
                className={cn(groupIndex > 0 && "mt-6 pt-5 border-t border-border/50")}
              >
                <div className="px-3 pb-3 text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                  {category}
                  {category === 'Desktop' && (
                    <span className="text-green-600 font-medium normal-case tracking-normal">(Native)</span>
                  )}
                  {category === 'AI Commands' && (
                    <CuteBotIcon className="h-3.5 w-3.5 text-primary" />
                  )}
                </div>
                <div className="space-y-1">
                  {items.map((command) => {
                    currentIndex++
                    const isSelected = currentIndex === selectedIndex
                    const Icon = command.icon as React.ElementType | undefined

                    return (
                      <button
                        key={command.id}
                        ref={isSelected ? selectedRef : undefined}
                        type="button"
                        onClick={() => {
                          command.action()
                          onOpenChange(false)
                        }}
                        className={cn(
                          "w-full flex items-center gap-4 px-4 py-3.5 rounded-xl text-left transition-all duration-150",
                          "hover:bg-accent/80 hover:text-accent-foreground",
                          "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
                          isSelected && "bg-accent text-accent-foreground shadow-sm",
                          command.isAI && "border-l-2 border-primary/60 ml-1"
                        )}
                        role="option"
                        aria-selected={isSelected ? "true" : "false"}
                        aria-label={`${command.title}. ${command.description || ''}`}
                      >
                        {Icon && React.createElement(Icon, {
                          className: cn(
                            "h-5 w-5 flex-shrink-0 text-muted-foreground",
                            command.isAI && "text-primary",
                            isSelected && "text-foreground"
                          ),
                          "aria-hidden": "true"
                        })}
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium leading-tight">{command.title}</div>
                          {command.description && (
                            <div className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{command.description}</div>
                          )}
                        </div>
                        {isSelected && (
                          <div className="ml-auto flex-shrink-0">
                            <CuteSparklesIcon className="h-4 w-4 text-primary animate-pulse" aria-hidden="true" />
                          </div>
                        )}
                      </button>
                    )
                  })}
                </div>
              </div>
            ))}

            {filteredCommands.length === 0 && !isAIMode && (
              <div className="py-12 text-center text-sm text-muted-foreground">
                <p>No commands found for &ldquo;{search}&rdquo;</p>
                <p className="mt-3 text-xs">
                  Try <code className="px-2 py-1 bg-muted rounded-md">/prioritize</code> or <code className="px-2 py-1 bg-muted rounded-md">gemini summarize</code>
                </p>
              </div>
            )}
          </div>
        )}

        {/* AI Quick Actions */}
        {!isAIMode && search === '' && (
          <div className="border-t border-border/50 px-4 md:px-5 py-3 md:py-4 bg-muted/20">
            <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 md:mb-3">AI Quick Actions</div>
            <div className="flex gap-2 md:gap-2.5 overflow-x-auto pb-1 scrollbar-hide">
              {AI_COMMANDS.slice(0, 4).map(cmd => (
                <button
                  key={cmd.command}
                  type="button"
                  className="flex items-center gap-2 px-3 md:px-3.5 py-2 text-xs font-medium bg-background border border-border/60 rounded-lg hover:border-primary/60 hover:text-primary hover:bg-primary/5 transition-all duration-150 flex-shrink-0 whitespace-nowrap"
                  onClick={() => setSearch(`/${cmd.command}`)}
                >
                  <CuteBotIcon className="h-3.5 w-3.5" />
                  /{cmd.command}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Gemini Hint */}
        {search && !isAIMode && (
          <div className="border-t border-border/50 px-5 py-4 bg-muted/20">
            <button
              type="button"
              className="flex items-center gap-3 text-sm text-muted-foreground hover:text-foreground transition-all duration-150 group"
              onClick={() => setSearch(`gemini ${search}`)}
            >
              <div className="p-1.5 bg-primary/10 rounded-md group-hover:bg-primary/20 transition-colors">
                <CuteZapIcon className="h-3.5 w-3.5 text-primary" />
              </div>
              <span>Ask Gemini: &ldquo;<span className="text-foreground font-medium">{search}</span>&rdquo;</span>
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
