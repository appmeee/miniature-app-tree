"use client"

import * as React from 'react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import {
  Search, Sparkles, Zap, Bot, Loader2,
  Monitor, Wifi
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useElectron } from '@/hooks/use-electron'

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
}

// AI commands triggered by slash or "gemini" keyword
const AI_COMMANDS: AICommand[] = [
  {
    command: 'prioritize',
    description: 'Prioritize messages by urgency',
    examples: ['/prioritize', 'gemini prioritize these messages', 'gemini prioritize my inbox'],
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
}: CommandPaletteProps) {
  const [search, setSearch] = React.useState('')
  const [selectedIndex, setSelectedIndex] = React.useState(0)
  const [isProcessingAI, setIsProcessingAI] = React.useState(false)
  const [aiResult, setAIResult] = React.useState<string | null>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)

  // Desktop app detection
  const { isElectron, api } = useElectron()

  // Check if input is an AI command
  const aiCommand = React.useMemo(() => parseAICommand(search), [search])
  const isAIMode = aiCommand !== null

  // Desktop-specific commands
  const desktopCommands = React.useMemo((): CommandItem[] => {
    if (!isElectron) return []

    return [
      {
        id: 'desktop-integrations',
        title: 'Manage Integrations',
        description: 'Connect WhatsApp, iMessage, and more',
        icon: Wifi,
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
        icon: Monitor,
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
        icon: Monitor,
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
      icon: Bot,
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
    return [...commands, ...desktopCommands, ...aiCommandItems]
  }, [commands, desktopCommands, aiCommandItems])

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
        className="max-w-2xl p-0 overflow-hidden"
        aria-label="Command palette"
      >
        {/* Visually hidden title for accessibility */}
        <DialogTitle className="sr-only">Command Palette</DialogTitle>

        {/* Search Input */}
        <div className="flex items-center px-4 py-3 border-b">
          {isAIMode ? (
            <Bot className="mr-3 h-4 w-4 text-primary" aria-hidden="true" />
          ) : (
            <Search className="mr-3 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          )}
          <input
            ref={inputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Type a command, / for AI, or 'gemini...' to ask AI"
            className="flex-1 bg-transparent outline-none text-sm placeholder:text-muted-foreground"
            aria-label="Command search"
            aria-describedby="command-description"
          />
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            {isElectron && (
              <span className="flex items-center gap-1 text-green-600">
                <Wifi className="h-3 w-3" />
                Desktop
              </span>
            )}
            <kbd className="px-1.5 py-0.5 bg-muted rounded">↵</kbd>
            <span>Select</span>
          </div>
        </div>

        {/* AI Mode Display */}
        {isAIMode && (
          <div className="px-4 py-3 bg-primary/5 border-b">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-primary" />
              <div className="flex-1">
                <div className="text-sm font-medium">
                  AI Command: <span className="text-primary">/{aiCommand?.command}</span>
                </div>
                <div className="text-xs text-muted-foreground">
                  {AI_COMMANDS.find(c => c.command === aiCommand?.command)?.description || 'Processing your request...'}
                </div>
              </div>
              {isProcessingAI ? (
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
              ) : (
                <button
                  onClick={executeAICommand}
                  className="px-3 py-1.5 bg-primary text-primary-foreground text-xs rounded-md hover:bg-primary/90 transition-colors"
                >
                  Run
                </button>
              )}
            </div>
            {aiResult && (
              <div className="mt-2 p-2 bg-background rounded text-xs">
                {aiResult}
              </div>
            )}
          </div>
        )}

        {/* Commands List */}
        {!isAIMode && (
          <div
            className="max-h-[400px] overflow-y-auto p-2"
            role="listbox"
            aria-label="Available commands"
            id="command-description"
          >
            {Object.entries(groupedCommands).map(([category, items]) => (
              <div key={category} role="group" aria-label={category}>
                <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground flex items-center gap-2">
                  {category}
                  {category === 'Desktop' && (
                    <span className="text-green-600">(Native)</span>
                  )}
                  {category === 'AI Commands' && (
                    <Bot className="h-3 w-3 text-primary" />
                  )}
                </div>
                {items.map((command) => {
                  currentIndex++
                  const isSelected = currentIndex === selectedIndex
                  const Icon = command.icon as React.ElementType | undefined

                  return (
                    <button
                      key={command.id}
                      type="button"
                      onClick={() => {
                        command.action()
                        onOpenChange(false)
                      }}
                      className={cn(
                        "w-full flex items-center gap-3 px-2 py-2.5 rounded-lg text-left transition-colors",
                        "hover:bg-accent hover:text-accent-foreground",
                        "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
                        isSelected && "bg-accent text-accent-foreground",
                        command.isAI && "border-l-2 border-primary/50"
                      )}
                      role="option"
                      aria-selected={isSelected ? "true" : "false"}
                      aria-label={`${command.title}. ${command.description || ''}`}
                    >
                      {Icon && React.createElement(Icon, {
                        className: cn(
                          "h-4 w-4 flex-shrink-0",
                          command.isAI && "text-primary"
                        ),
                        "aria-hidden": "true"
                      })}
                      <div className="flex-1">
                        <div className="text-sm font-medium">{command.title}</div>
                        {command.description && (
                          <div className="text-xs text-muted-foreground">{command.description}</div>
                        )}
                      </div>
                      {isSelected && (
                        <div className="ml-auto">
                          <Sparkles className="h-3 w-3 text-primary animate-pulse" aria-hidden="true" />
                        </div>
                      )}
                    </button>
                  )
                })}
              </div>
            ))}

            {filteredCommands.length === 0 && !isAIMode && (
              <div className="py-8 text-center text-sm text-muted-foreground">
                <p>No commands found for &ldquo;{search}&rdquo;</p>
                <p className="mt-2 text-xs">
                  Try <code className="px-1 py-0.5 bg-muted rounded">/prioritize</code> or <code className="px-1 py-0.5 bg-muted rounded">gemini summarize</code>
                </p>
              </div>
            )}
          </div>
        )}

        {/* AI Quick Actions */}
        {!isAIMode && search === '' && (
          <div className="border-t px-4 py-3 bg-muted/30">
            <div className="text-xs text-muted-foreground mb-2">AI Quick Actions</div>
            <div className="flex flex-wrap gap-2">
              {AI_COMMANDS.slice(0, 4).map(cmd => (
                <button
                  key={cmd.command}
                  type="button"
                  className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-background border rounded-md hover:border-primary hover:text-primary transition-colors"
                  onClick={() => setSearch(`/${cmd.command}`)}
                >
                  <Bot className="h-3 w-3" />
                  /{cmd.command}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Gemini Hint */}
        {search && !isAIMode && (
          <div className="border-t px-4 py-3 bg-muted/30">
            <button
              type="button"
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
              onClick={() => setSearch(`gemini ${search}`)}
            >
              <Zap className="h-3 w-3" />
              Ask Gemini: &ldquo;{search}&rdquo;
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
