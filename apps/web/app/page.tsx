"use client"

import React from 'react'
import { Sidebar } from '@/components/sidebar/sidebar'
import { Inbox } from '@/components/inbox/inbox'
import { ConversationView } from '@/components/conversation/conversation-view'
import { CommandPalette } from '@/components/ui/command-palette'
import { PriorityCard } from '@/components/ui/priority-card'
import { SearchModal } from '@/components/search/search-modal'
import { useKeyboardNavigation } from '@/hooks/use-keyboard-navigation'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  Command, Bell, Search, Sparkles, LayoutGrid,
  MessageSquare, Mail, Hash, Settings, Moon, Sun, Zap,
  Accessibility, Volume2, VolumeX
} from 'lucide-react'
import { cn } from '@/lib/utils'

// Mock priority messages
const priorityMessages = [
  {
    id: '1',
    title: 'Q4 Budget Approval Needed',
    sender: 'Sarah Chen',
    senderAvatar: '/avatar-sarah.png',
    preview: 'Hi team, we need final approval on the Q4 budget by EOD. Please review the attached spreadsheet and...',
    channel: 'slack' as const,
    priority: 'urgent' as const,
    timestamp: '2 min ago'
  },
  {
    id: '2',
    title: 'Server Deployment Success 🚀',
    sender: 'DevOps Bot',
    preview: 'Production deployment completed successfully. All systems operational. Response time improved by 23%...',
    channel: 'discord' as const,
    priority: 'high' as const,
    timestamp: '15 min ago'
  },
  {
    id: '3',
    title: 'Team Meeting Recording Available',
    sender: 'Alex Kumar',
    senderAvatar: '/avatar-alex.png',
    preview: 'The recording from today\'s product roadmap meeting is now available. Key decisions included...',
    channel: 'gmail' as const,
    priority: 'trending' as const,
    timestamp: '1 hour ago'
  }
]

export default function Home() {
  const [selectedConversation, setSelectedConversation] = React.useState<string>()
  const [commandPaletteOpen, setCommandPaletteOpen] = React.useState(false)
  const [searchOpen, setSearchOpen] = React.useState(false)
  const [showPriorityCards, setShowPriorityCards] = React.useState(true)
  const [ambientMode, setAmbientMode] = React.useState<'focus' | 'flow' | 'zen'>('focus')
  const [soundEnabled, setSoundEnabled] = React.useState(true)
  const [highContrast, setHighContrast] = React.useState(false)

  // Command palette commands
  const commands = [
    {
      id: 'search',
      title: 'Search messages',
      description: 'Search across all channels',
      icon: Search,
      action: () => setSearchOpen(true),
      category: 'Navigation',
      keywords: ['find', 'look']
    },
    {
      id: 'compose',
      title: 'Compose new message',
      description: 'Start a new conversation',
      icon: MessageSquare,
      action: () => console.log('Compose'),
      category: 'Actions',
      keywords: ['new', 'write']
    },
    {
      id: 'toggle-priority',
      title: showPriorityCards ? 'Hide priority cards' : 'Show priority cards',
      description: 'Toggle priority message display',
      icon: LayoutGrid,
      action: () => setShowPriorityCards(!showPriorityCards),
      category: 'View'
    },
    {
      id: 'ambient-focus',
      title: 'Focus Mode',
      description: 'Minimize distractions',
      icon: Zap,
      action: () => setAmbientMode('focus'),
      category: 'Ambient'
    },
    {
      id: 'ambient-flow',
      title: 'Flow Mode',
      description: 'Smooth animations and transitions',
      icon: Sparkles,
      action: () => setAmbientMode('flow'),
      category: 'Ambient'
    },
    {
      id: 'ambient-zen',
      title: 'Zen Mode',
      description: 'Calm and minimal interface',
      icon: Moon,
      action: () => setAmbientMode('zen'),
      category: 'Ambient'
    },
    {
      id: 'toggle-sound',
      title: soundEnabled ? 'Disable sounds' : 'Enable sounds',
      icon: soundEnabled ? VolumeX : Volume2,
      action: () => setSoundEnabled(!soundEnabled),
      category: 'Settings'
    },
    {
      id: 'toggle-contrast',
      title: highContrast ? 'Normal contrast' : 'High contrast',
      description: 'Improve visibility',
      icon: Accessibility,
      action: () => setHighContrast(!highContrast),
      category: 'Accessibility'
    }
  ]

  // Keyboard shortcuts
  useKeyboardNavigation([
    {
      key: 'k',
      cmd: true,
      action: () => setCommandPaletteOpen(true),
      description: 'Open command palette'
    },
    {
      key: '/',
      action: () => setSearchOpen(true),
      description: 'Open search'
    },
    {
      key: 'p',
      cmd: true,
      action: () => setShowPriorityCards(!showPriorityCards),
      description: 'Toggle priority cards'
    },
    {
      key: '1',
      cmd: true,
      action: () => setAmbientMode('focus'),
      description: 'Focus mode'
    },
    {
      key: '2',
      cmd: true,
      action: () => setAmbientMode('flow'),
      description: 'Flow mode'
    },
    {
      key: '3',
      cmd: true,
      action: () => setAmbientMode('zen'),
      description: 'Zen mode'
    }
  ])

  // Apply ambient mode classes
  const ambientClasses = {
    focus: 'ambient-focus',
    flow: 'ambient-flow',
    zen: 'ambient-zen'
  }

  // Play sound effect
  const playSound = (sound: 'click' | 'notification' | 'success') => {
    if (!soundEnabled) return
    // In production, you'd play actual sound files
    console.log(`Playing sound: ${sound}`)
  }

  return (
    <TooltipProvider delayDuration={0}>
      <div
        className={cn(
          "flex min-h-screen bg-background transition-all duration-500",
          ambientClasses[ambientMode],
          highContrast && "high-contrast"
        )}
      >
      {/* Skip to main content link for screen readers */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 z-50 bg-primary text-primary-foreground px-4 py-2 rounded-md"
      >
        Skip to main content
      </a>

      {/* Command Palette */}
      <CommandPalette
        open={commandPaletteOpen}
        onOpenChange={setCommandPaletteOpen}
        commands={commands}
      />

      {/* Search Modal */}
      <SearchModal
        open={searchOpen}
        onOpenChange={setSearchOpen}
      />

      {/* Sidebar */}
      <Sidebar className="w-64 flex-shrink-0 h-full" onSearchClick={() => setSearchOpen(true)} />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Priority Cards Section */}
        {showPriorityCards && (
          <div
            className="p-4 border-b bg-muted/5 animate-in slide-in-from-top duration-300"
            role="region"
            aria-label="Priority messages"
          >
            <div className="max-w-7xl">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                  Priority Messages
                </h2>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowPriorityCards(false)}
                  aria-label="Hide priority messages"
                >
                  Hide
                </Button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {priorityMessages.map((msg) => (
                  <PriorityCard
                    key={msg.id}
                    {...msg}
                    onClick={() => {
                      playSound('click')
                      setSelectedConversation(msg.id)
                    }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

      {/* Ambient Mode Indicator */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50">
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-background/95 backdrop-blur-sm border shadow-lg text-xs">
          <Sparkles className="h-3 w-3 text-primary" aria-hidden="true" />
          <span className="capitalize font-medium">{ambientMode} Mode</span>
          <Separator orientation="vertical" className="h-4 mx-1" />
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => setCommandPaletteOpen(true)}
                className="text-muted-foreground hover:text-foreground transition-colors"
                aria-label="Open command palette"
              >
                <Command className="h-3 w-3" />
                <span className="ml-1 text-[10px] opacity-70">⌘K</span>
              </button>
            </TooltipTrigger>
            <TooltipContent>
              <p>Command Palette</p>
            </TooltipContent>
          </Tooltip>
        </div>
      </div>

        {/* Main Layout */}
        <main
          id="main-content"
          className="flex-1 flex"
          role="main"
        >
          <Inbox
            className="w-[400px] flex-shrink-0"
            selectedId={selectedConversation}
            onSelectConversation={(id) => {
              playSound('click')
              setSelectedConversation(id)
            }}
            showPriorityToggle={!showPriorityCards}
            onTogglePriority={() => setShowPriorityCards(true)}
          />

          <ConversationView
            className="flex-1"
            conversationId={selectedConversation}
          />
        </main>
      </div>

      {/* Styles for ambient modes */}
      <style jsx global>{`
        .ambient-focus {
          --ring: 224 71.4% 4.1%;
          --ring-offset: 0 0% 100%;
        }

        .ambient-flow * {
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
        }

        .ambient-zen {
          filter: saturate(0.8);
        }

        .ambient-zen * {
          transition: none !important;
          animation: none !important;
        }

        .high-contrast {
          filter: contrast(1.2);
        }

        .high-contrast * {
          font-weight: 500;
        }

        @media (prefers-reduced-motion: reduce) {
          * {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>
      </div>
    </TooltipProvider>
  )
}