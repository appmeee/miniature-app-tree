"use client"

import React from 'react'
import { motion, AnimatePresence, LayoutGroup } from 'framer-motion'
import { Sidebar } from '@/components/sidebar/sidebar'
import { Inbox } from '@/components/inbox/inbox'
import { ConversationView } from '@/components/conversation/conversation-view'
import { CommandPalette } from '@/components/ui/command-palette'
import { PriorityCard } from '@/components/ui/priority-card'
import { SearchModal } from '@/components/search/search-modal'
import { useKeyboardNavigation } from '@/hooks/use-keyboard-navigation'
import { useAI } from '@/hooks/use-ai'
import { useElectron } from '@/hooks/use-electron'
import { Button } from '@/components/ui/button'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  Command, Bell, Search, Sparkles,
  MessageSquare, Zap, Filter,
  Volume2, VolumeX, ChevronLeft, ChevronRight,
  Activity, TrendingUp, Clock, AlertCircle,
  Moon, Sun, Maximize2, Minimize2
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

// Font imports for distinctive typography
import { JetBrains_Mono, Archivo } from 'next/font/google'

const mono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono'
})

const archivo = Archivo({
  subsets: ['latin'],
  variable: '--font-archivo'
})

// Placeholder priority messages - will be populated from real data
const priorityMessages = [
  {
    id: '1',
    title: 'Deploy Review Required',
    sender: 'Engineering Team',
    preview: 'The production deployment is awaiting your review. Multiple changes to critical systems need approval.',
    channel: 'slack' as const,
    priority: 'urgent' as const,
    timestamp: '2 min ago'
  },
  {
    id: '2',
    title: 'Quarterly Report Discussion',
    sender: 'Leadership',
    preview: 'Review Q4 metrics and discuss strategic initiatives for next quarter. Key decisions needed.',
    channel: 'discord' as const,
    priority: 'high' as const,
    timestamp: '15 min ago'
  },
  {
    id: '3',
    title: 'Client Feedback Compilation',
    sender: 'Product Team',
    preview: 'Compiled user feedback from the last sprint. Several high-impact feature requests to prioritize.',
    channel: 'gmail' as const,
    priority: 'trending' as const,
    timestamp: '1 hour ago'
  }
]

export default function Home() {
  const [selectedConversation, setSelectedConversation] = React.useState<string>()
  const [selectedChannel, setSelectedChannel] = React.useState<string>('all')
  const [channelCounts, setChannelCounts] = React.useState<Record<string, number>>({})
  const [commandPaletteOpen, setCommandPaletteOpen] = React.useState(false)
  const [searchOpen, setSearchOpen] = React.useState(false)
  const [priorityPanelOpen, setPriorityPanelOpen] = React.useState(true)
  const [sidebarCollapsed, setSidebarCollapsed] = React.useState(false)
  const [inboxCollapsed, setInboxCollapsed] = React.useState(false)
  const [conversationMaximized, setConversationMaximized] = React.useState(false)
  const [viewMode, setViewMode] = React.useState<'default' | 'focus' | 'command'>('default')
  const [soundEnabled, setSoundEnabled] = React.useState(true)
  const [theme, setTheme] = React.useState<'dark' | 'light'>('dark')

  // Sync theme with document class for Tailwind dark mode
  React.useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
  }, [theme])

  // Detect Electron for macOS traffic light padding
  const { isElectron, platform } = useElectron()
  const isMacElectron = isElectron && platform === 'darwin'

  // AI hook for Gemini-powered features
  const { prioritizeMessages, summarizeConversation, extractActionItems, generateSmartReplies } = useAI()

  // Handle AI commands from command palette
  const handleAICommand = React.useCallback(async (command: string, args: string) => {
    const mockMessages = [
      {
        id: '1',
        content: 'Sample message for AI processing',
        sender: 'user@example.com',
        senderName: 'User',
        timestamp: new Date(),
        channel: 'slack',
      },
      {
        id: '2',
        content: 'Another sample message for demonstration',
        sender: 'system@example.com',
        senderName: 'System',
        timestamp: new Date(Date.now() - 15 * 60 * 1000),
        channel: 'discord',
      },
    ]

    try {
      switch (command) {
        case 'prioritize':
          toast.loading('Analyzing message priorities...')
          const priorities = await prioritizeMessages(mockMessages)
          toast.dismiss()
          toast.success(`Prioritized ${priorities.length} messages`)
          break

        case 'summarize':
          toast.loading('Summarizing conversation...')
          const summary = await summarizeConversation(mockMessages)
          toast.dismiss()
          toast.success('Conversation Summary', {
            description: summary.summary,
            duration: 10000,
          })
          break

        case 'actions':
          toast.loading('Finding action items...')
          const actions = await extractActionItems(mockMessages)
          toast.dismiss()
          if (actions.length > 0) {
            toast.success(`Found ${actions.length} action items`)
          } else {
            toast.info('No action items found')
          }
          break

        case 'reply':
          if (!selectedConversation) {
            toast.error('Please select a conversation first')
            return
          }
          toast.loading('Generating smart replies...')
          const replies = await generateSmartReplies(selectedConversation)
          toast.dismiss()
          if (replies.length > 0) {
            toast.success('Smart Replies Generated')
          } else {
            toast.info('Could not generate replies')
          }
          break

        default:
          toast.error(`Unknown AI command: ${command}`)
      }
    } catch (error) {
      toast.error('AI processing failed')
    }
  }, [prioritizeMessages, summarizeConversation, extractActionItems, generateSmartReplies, selectedConversation])

  // Play sound effect
  const playSound = (sound: 'click' | 'notification' | 'success') => {
    if (!soundEnabled) return
    console.log(`Playing sound: ${sound}`)
  }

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
      action: () => setPriorityPanelOpen(!priorityPanelOpen),
      description: 'Toggle priority panel'
    },
    {
      key: 'f',
      cmd: true,
      shift: true,
      action: () => setViewMode(viewMode === 'focus' ? 'default' : 'focus'),
      description: 'Toggle focus mode'
    }
  ])

  return (
    <TooltipProvider delayDuration={0}>
      <div className={cn(
        "min-h-screen bg-gray-950 text-gray-100 overflow-hidden",
        mono.variable,
        archivo.variable,
        theme === 'light' && "bg-gray-50 text-gray-900"
      )}>
        <LayoutGroup>
          {/* Atmospheric Background */}
          <div className="fixed inset-0 pointer-events-none">
            <div className="absolute top-0 left-1/4 w-96 h-96 bg-teal-500/5 rounded-full blur-3xl" />
            <div className="absolute bottom-0 right-1/4 w-[600px] h-[600px] bg-cyan-500/5 rounded-full blur-3xl" />
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-emerald-500/3 rounded-full blur-3xl" />
          </div>

          {/* Command Bar */}
          <motion.header
            layout
            className={cn(
              "fixed top-0 left-0 right-0 z-40 bg-gray-950/80 backdrop-blur-xl border-b border-gray-800",
              theme === 'light' && "bg-white/80 border-gray-200"
            )}
            initial={{ y: -100 }}
            animate={{ y: 0 }}
            transition={{ type: "spring", damping: 20 }}
          >
            <div className={cn(
              "flex items-center justify-between px-6 h-16",
              isMacElectron && "pl-20" // Extra left padding for macOS traffic lights
            )}>
              {/* Left side - Navigation */}
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-teal-500" />
                  <span className="font-archivo font-semibold text-sm">COMMAND CENTER</span>
                </div>

                <div className="h-6 w-px bg-gray-800" />

                {/* Quick Stats */}
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-emerald-500" />
                    <span className="text-xs text-gray-400">24 active</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-cyan-500" />
                    <span className="text-xs text-gray-400">3 urgent</span>
                  </div>
                </div>
              </div>

              {/* Center - Search */}
              <div className="flex-1 max-w-2xl mx-8">
                <button
                  onClick={() => setSearchOpen(true)}
                  className={cn(
                    "w-full flex items-center gap-3 px-4 py-2.5 rounded-xl",
                    "bg-gray-900/50 border border-gray-800 hover:border-gray-700",
                    "text-gray-400 hover:text-gray-300 transition-all",
                    "group",
                    theme === 'light' && "bg-gray-100 border-gray-300 hover:border-gray-400"
                  )}
                >
                  <Search className="h-4 w-4" />
                  <span className="text-sm">Search messages...</span>
                  <div className="ml-auto flex items-center gap-1 opacity-50">
                    <kbd className="px-2 py-0.5 text-xs bg-gray-800/50 rounded border border-gray-700">⌘</kbd>
                    <kbd className="px-2 py-0.5 text-xs bg-gray-800/50 rounded border border-gray-700">K</kbd>
                  </div>
                </button>
              </div>

              {/* Right side - Actions */}
              <div className="flex items-center gap-2">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setPriorityPanelOpen(!priorityPanelOpen)}
                      className={cn(
                        "relative",
                        priorityPanelOpen && "bg-teal-500/10 text-teal-500"
                      )}
                    >
                      <AlertCircle className="h-5 w-5" />
                      {priorityMessages.length > 0 && (
                        <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full" />
                      )}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Priority Messages</TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => playSound('notification')}
                    >
                      <Bell className="h-5 w-5" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Notifications</TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setSoundEnabled(!soundEnabled)}
                    >
                      {soundEnabled ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{soundEnabled ? 'Mute' : 'Unmute'}</TooltipContent>
                </Tooltip>

                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                    >
                      {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Toggle Theme</TooltipContent>
                </Tooltip>

                <div className="h-6 w-px bg-gray-800 mx-2" />

                <Button
                  onClick={() => setCommandPaletteOpen(true)}
                  className="bg-teal-500 hover:bg-teal-600 text-white"
                  size="sm"
                >
                  <Command className="h-4 w-4 mr-2" />
                  Command
                </Button>
              </div>
            </div>
          </motion.header>

          {/* Main Content Area */}
          <div className="flex h-screen pt-16">
            {/* Sidebar - manages its own collapsed state, notifies parent for layout */}
            <Sidebar
              className={cn(
                "h-full flex-shrink-0",
                theme === 'light' && "border-gray-200"
              )}
              onSearchClick={() => setSearchOpen(true)}
              onChannelSelect={setSelectedChannel}
              selectedChannel={selectedChannel}
              channelCounts={channelCounts}
              onCollapsedChange={setSidebarCollapsed}
            />

            {/* Priority Panel */}
            <AnimatePresence initial={false}>
              {priorityPanelOpen && (
                <motion.div
                  initial={{ width: 0, opacity: 0 }}
                  animate={{ width: 360, opacity: 1 }}
                  exit={{ width: 0, opacity: 0 }}
                  transition={{ type: "spring", damping: 20 }}
                  className={cn(
                    "relative border-r border-gray-800 bg-gray-900/50 flex-shrink-0 overflow-hidden",
                    theme === 'light' && "border-gray-200 bg-gray-50"
                  )}
                >
                  <div className="h-full overflow-y-auto p-6">
                    <div className="flex items-start justify-between mb-6">
                      <div>
                        <h2 className="font-archivo font-bold text-lg mb-1">Priority Radar</h2>
                        <p className="text-sm text-gray-400">Critical messages requiring attention</p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setPriorityPanelOpen(false)}
                        className="h-8 w-8 -mr-2 -mt-1 text-gray-400 hover:text-gray-100"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="space-y-4">
                      {priorityMessages.map((msg, index) => (
                        <motion.div
                          key={msg.id}
                          initial={{ x: -50, opacity: 0 }}
                          animate={{ x: 0, opacity: 1 }}
                          transition={{ delay: index * 0.1 }}
                        >
                          <PriorityCard
                            {...msg}
                            onClick={() => {
                              playSound('click')
                              setSelectedConversation(msg.id)
                            }}
                            className="backdrop-blur-sm"
                          />
                        </motion.div>
                      ))}
                    </div>

                    {/* AI Actions */}
                    <div className="mt-8 p-4 rounded-xl bg-gradient-to-br from-teal-500/10 to-cyan-500/10 border border-teal-500/20">
                      <div className="flex items-center gap-2 mb-3">
                        <Sparkles className="h-5 w-5 text-teal-400" />
                        <span className="font-semibold text-sm">AI Assistant</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleAICommand('prioritize', '')}
                          className="justify-start text-xs"
                        >
                          <Zap className="h-3 w-3 mr-2" />
                          Prioritize
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleAICommand('summarize', '')}
                          className="justify-start text-xs"
                        >
                          <MessageSquare className="h-3 w-3 mr-2" />
                          Summarize
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleAICommand('actions', '')}
                          className="justify-start text-xs"
                        >
                          <Activity className="h-3 w-3 mr-2" />
                          Extract Actions
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleAICommand('reply', '')}
                          className="justify-start text-xs"
                        >
                          <Filter className="h-3 w-3 mr-2" />
                          Smart Reply
                        </Button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Main Content Grid */}
            <motion.main layout className="flex-1 flex relative">
              {/* Inbox - width adjusts based on sidebar collapsed state */}
              <AnimatePresence initial={false}>
                {!inboxCollapsed && !conversationMaximized && (
                  <motion.div
                    initial={{ width: 0, opacity: 0 }}
                    animate={{
                      // When sidebar is collapsed (64px vs 256px), we gain ~192px - use some of it for inbox
                      width: sidebarCollapsed
                        ? (viewMode === 'focus' ? 520 : 460)  // Wider when sidebar collapsed
                        : (viewMode === 'focus' ? 480 : 420), // Normal width when sidebar expanded
                      opacity: 1
                    }}
                    exit={{ width: 0, opacity: 0 }}
                    transition={{ type: "spring", damping: 20 }}
                    className={cn(
                      "border-r border-gray-800 overflow-hidden flex-shrink-0 relative",
                      theme === 'light' && "border-gray-200"
                    )}
                  >
                    {/* Collapse button */}
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setInboxCollapsed(true)}
                      className="absolute top-3 right-2 z-10 h-7 w-7 text-gray-400 hover:text-gray-100"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Inbox
                      className="h-full"
                      selectedId={selectedConversation}
                      selectedChannel={selectedChannel}
                      onSelectConversation={(id) => {
                        playSound('click')
                        setSelectedConversation(id)
                      }}
                      onChannelCountsChange={setChannelCounts}
                    />
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Inbox expand button when collapsed */}
              {inboxCollapsed && !conversationMaximized && (
                <div className={cn(
                  "flex-shrink-0 border-r border-gray-800 flex items-start pt-3 px-1",
                  theme === 'light' && "border-gray-200"
                )}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setInboxCollapsed(false)}
                        className="h-8 w-8 text-gray-400 hover:text-gray-100"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent side="right">Expand inbox</TooltipContent>
                  </Tooltip>
                </div>
              )}

              {/* Conversation View */}
              <motion.div
                layout
                className="flex-1 relative"
              >
                <div className="absolute top-4 right-4 z-10">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => setConversationMaximized(!conversationMaximized)}
                        className="bg-gray-900/50 backdrop-blur-sm"
                      >
                        {conversationMaximized ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{conversationMaximized ? 'Exit Full Screen' : 'Full Screen'}</TooltipContent>
                  </Tooltip>
                </div>

                <ConversationView
                  className="h-full"
                  conversationId={selectedConversation}
                />
              </motion.div>
            </motion.main>
          </div>

          {/* Command Palette */}
          <CommandPalette
            open={commandPaletteOpen}
            onOpenChange={setCommandPaletteOpen}
            commands={[]}
            onAICommand={handleAICommand}
            conversationId={selectedConversation}
          />

          {/* Search Modal */}
          <SearchModal
            open={searchOpen}
            onOpenChange={setSearchOpen}
          />
        </LayoutGroup>

        {/* Global Styles */}
        <style jsx global>{`
          :root {
            --font-archivo: ${archivo.style.fontFamily};
            --font-mono: ${mono.style.fontFamily};
          }

          /* Custom scrollbar */
          ::-webkit-scrollbar {
            width: 8px;
            height: 8px;
          }

          ::-webkit-scrollbar-track {
            background: transparent;
          }

          ::-webkit-scrollbar-thumb {
            background: rgb(55 65 81 / 0.5);
            border-radius: 4px;
          }

          ::-webkit-scrollbar-thumb:hover {
            background: rgb(55 65 81 / 0.8);
          }

          /* Focus styles */
          *:focus-visible {
            outline: 2px solid rgb(20 184 166 / 0.5);
            outline-offset: 2px;
            border-radius: 4px;
          }

          /* Animations */
          @keyframes float {
            0%, 100% { transform: translateY(0); }
            50% { transform: translateY(-10px); }
          }

          .animate-float {
            animation: float 6s ease-in-out infinite;
          }
        `}</style>
      </div>
    </TooltipProvider>
  )
}