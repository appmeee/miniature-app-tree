"use client"

import * as React from 'react'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Search, Sparkles, Zap } from 'lucide-react'
import { cn } from '@/lib/utils'

interface CommandItem {
  id: string
  title: string
  description?: string
  icon?: React.ElementType
  action: () => void
  category: string
  keywords?: string[]
}

interface CommandPaletteProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  commands: CommandItem[]
}

export function CommandPalette({ open, onOpenChange, commands }: CommandPaletteProps) {
  const [search, setSearch] = React.useState('')
  const [selectedIndex, setSelectedIndex] = React.useState(0)
  const inputRef = React.useRef<HTMLInputElement>(null)

  // Filter commands based on search
  const filteredCommands = React.useMemo(() => {
    if (!search) return commands

    const searchLower = search.toLowerCase()
    return commands.filter(cmd =>
      cmd.title.toLowerCase().includes(searchLower) ||
      cmd.description?.toLowerCase().includes(searchLower) ||
      cmd.keywords?.some(k => k.toLowerCase().includes(searchLower)) ||
      cmd.category.toLowerCase().includes(searchLower)
    )
  }, [commands, search])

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

  // Handle keyboard navigation
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!open) return

      const totalCommands = filteredCommands.length

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault()
          setSelectedIndex(prev => (prev + 1) % totalCommands)
          break
        case 'ArrowUp':
          e.preventDefault()
          setSelectedIndex(prev => (prev - 1 + totalCommands) % totalCommands)
          break
        case 'Enter':
          e.preventDefault()
          if (filteredCommands[selectedIndex]) {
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
  }, [open, selectedIndex, filteredCommands, onOpenChange])

  // Reset when opened
  React.useEffect(() => {
    if (open) {
      setSearch('')
      setSelectedIndex(0)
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
          <Search className="mr-3 h-4 w-4 text-muted-foreground" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Type a command or search..."
            className="flex-1 bg-transparent outline-none text-sm placeholder:text-muted-foreground"
            aria-label="Command search"
            aria-describedby="command-description"
          />
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <kbd className="px-1.5 py-0.5 bg-muted rounded">↑↓</kbd>
            <span>Navigate</span>
            <kbd className="px-1.5 py-0.5 bg-muted rounded">↵</kbd>
            <span>Select</span>
            <kbd className="px-1.5 py-0.5 bg-muted rounded">ESC</kbd>
            <span>Close</span>
          </div>
        </div>

        {/* Commands List */}
        <div
          className="max-h-[400px] overflow-y-auto p-2"
          role="listbox"
          aria-label="Available commands"
          id="command-description"
        >
          {Object.entries(groupedCommands).map(([category, items]) => (
            <div key={category} role="group" aria-label={category}>
              <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
                {category}
              </div>
              {items.map((command) => {
                currentIndex++
                const isSelected = currentIndex === selectedIndex
                const Icon = command.icon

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
                      isSelected && "bg-accent text-accent-foreground"
                    )}
                    role="option"
                    aria-selected={isSelected ? "true" : "false"}
                    aria-label={`${command.title}. ${command.description || ''}`}
                  >
                    {Icon && <Icon className="h-4 w-4 flex-shrink-0" aria-hidden="true" />}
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

          {filteredCommands.length === 0 && (
            <div className="py-8 text-center text-sm text-muted-foreground">
              No commands found for &ldquo;{search}&rdquo;
            </div>
          )}
        </div>

        {/* AI Suggestion */}
        {search && (
          <div className="border-t px-4 py-3 bg-muted/30">
            <button
              type="button"
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
              onClick={() => {
                // Trigger AI command suggestion
                console.log('AI suggestion for:', search)
              }}
            >
              <Zap className="h-3 w-3" />
              Ask AI: &ldquo;{search}&rdquo;
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}