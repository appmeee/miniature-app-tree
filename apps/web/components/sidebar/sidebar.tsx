"use client"

import React from 'react'
import { Plus, Settings, Command, Bell, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import {
  GmailIcon,
  SlackIcon,
  DiscordIcon,
  AppMeeeIcon
} from '@/components/icons/channel-icons'
import {
  PriorityPulseIcon,
  WorkspaceFlowIcon
} from '@/components/icons/custom-icons'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { Badge } from "@/components/ui/badge"
import { SettingsModal } from '@/components/settings/settings-modal'
import { SearchModal } from '@/components/search/search-modal'

const channels = [
  {
    id: 'gmail',
    name: 'Gmail',
    icon: GmailIcon,
    count: 12,
    status: 'connected' as const,
    description: 'Personal and work emails'
  },
  {
    id: 'slack',
    name: 'Slack',
    icon: SlackIcon,
    count: 5,
    status: 'connected' as const,
    description: 'Team communications'
  },
  {
    id: 'discord',
    name: 'Discord',
    icon: DiscordIcon,
    count: 3,
    status: 'syncing' as const,
    description: 'Community chats'
  },
]

interface SidebarProps {
  className?: string
  onSearchClick?: () => void
}

export function Sidebar({ className, onSearchClick }: SidebarProps) {
  const [selectedChannel, setSelectedChannel] = React.useState('all')
  const [collapsed, setCollapsed] = React.useState(false)
  const [settingsOpen, setSettingsOpen] = React.useState(false)

  // Check for demo user
  const [demoUser, setDemoUser] = React.useState<any>(null)
  React.useEffect(() => {
    const userData = localStorage.getItem('demoUser')
    if (userData) {
      setDemoUser(JSON.parse(userData))
    }
  }, [])

  return (
    <TooltipProvider delayDuration={0}>
      <aside
        className={cn(
          "flex flex-col h-full bg-muted/40 border-r transition-all duration-300",
          collapsed ? "w-16" : "w-64",
          className
        )}
        aria-label="Main navigation"
      >
        {/* Logo and Brand */}
        <div className="p-4 border-b">
          <div className="flex items-center justify-between">
            <div className={cn("flex items-center gap-3", collapsed && "justify-center")}>
              <AppMeeeIcon size={32} className="flex-shrink-0" />
              {!collapsed && (
                <div className="animate-in slide-in-from-left duration-300">
                  <h1 className="font-bold text-lg">AppMeee</h1>
                  <p className="text-xs text-muted-foreground">Unified messaging</p>
                </div>
              )}
            </div>
            {!collapsed && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setCollapsed(true)}
                aria-label="Collapse sidebar"
                className="animate-in fade-in duration-300"
              >
                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M10 4L6 8L10 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              </Button>
            )}
          </div>
        </div>

        {/* User Profile Section */}
        <div className="p-4 border-b">
          <div className={cn("flex items-center gap-3", collapsed && "flex-col gap-2")}>
            <Avatar className="ring-2 ring-background">
              <AvatarImage src={demoUser?.image || "/avatar.png"} />
              <AvatarFallback>{demoUser?.name?.[0] || 'U'}</AvatarFallback>
            </Avatar>
            {!collapsed && (
              <div className="flex-1 animate-in slide-in-from-left duration-300">
                <p className="text-sm font-medium">{demoUser?.name || 'User Name'}</p>
                <p className="text-xs text-muted-foreground">{demoUser?.email || 'user@example.com'}</p>
              </div>
            )}
            {!collapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="ml-auto"
                    aria-label="Settings"
                    onClick={() => setSettingsOpen(true)}
                  >
                    <Settings className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">
                  <p>Settings</p>
                </TooltipContent>
              </Tooltip>
            ) : (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    aria-label="Settings"
                    onClick={() => setSettingsOpen(true)}
                  >
                    <Settings className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">
                  <p>Settings</p>
                </TooltipContent>
              </Tooltip>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        {!collapsed && (
          <div className="p-4 flex gap-2 animate-in slide-in-from-left duration-300">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button size="icon" variant="outline" aria-label="Command palette">
                  <Command className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Command palette (⌘K)</p>
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button size="icon" variant="outline" aria-label="Search" onClick={onSearchClick}>
                  <Search className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Search messages</p>
              </TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button size="icon" variant="outline" aria-label="Notifications">
                  <Bell className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>
                <p>Notifications</p>
              </TooltipContent>
            </Tooltip>
          </div>
        )}

        {/* Channels Section */}
        <ScrollArea className="flex-1">
          <div className={cn("p-4", collapsed && "p-2 py-4")}>
            {!collapsed && (
              <div className="flex items-center justify-between mb-4 animate-in slide-in-from-left duration-300">
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                  Channels
                </h2>
                <Button variant="ghost" size="icon" className="h-6 w-6">
                  <Plus className="h-3 w-3" />
                </Button>
              </div>
            )}

            {/* All Messages */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={selectedChannel === 'all' ? 'secondary' : 'ghost'}
                  className={cn(
                    "w-full justify-start mb-2 group",
                    collapsed && "justify-center px-0 h-10 w-10 mx-auto"
                  )}
                  onClick={() => setSelectedChannel('all')}
                  aria-label="All messages"
                  aria-current={selectedChannel === 'all' ? 'page' : undefined}
                >
                  <WorkspaceFlowIcon className="h-4 w-4 flex-shrink-0" />
                  {!collapsed && (
                    <>
                      <span className="ml-2">All Messages</span>
                      <Badge variant="secondary" className="ml-auto">
                        20
                      </Badge>
                    </>
                  )}
                </Button>
              </TooltipTrigger>
              {collapsed && (
                <TooltipContent side="right">
                  <p>All Messages (20)</p>
                </TooltipContent>
              )}
            </Tooltip>

            {/* Individual Channels */}
            {channels.map((channel) => {
              const Icon = channel.icon
              const isSelected = selectedChannel === channel.id

              return (
                <Tooltip key={channel.id}>
                  <TooltipTrigger asChild>
                    <Button
                      variant={isSelected ? 'secondary' : 'ghost'}
                      className={cn(
                        "w-full justify-start mb-1 group relative",
                        collapsed && "justify-center px-0 h-10 w-10 mx-auto"
                      )}
                      onClick={() => setSelectedChannel(channel.id)}
                      aria-label={`${channel.name} - ${channel.description}`}
                      aria-current={isSelected ? 'page' : undefined}
                    >
                      <div className="relative flex items-center justify-center">
                        <Icon className="h-4 w-4 flex-shrink-0" />
                        {channel.status === 'syncing' && (
                          <PriorityPulseIcon
                            size={8}
                            className="absolute -top-1 -right-1 text-primary"
                          />
                        )}
                      </div>
                      {!collapsed && (
                        <>
                          <span className="ml-2">{channel.name}</span>
                          {channel.count > 0 && (
                            <Badge
                              variant={isSelected ? "default" : "outline"}
                              className="ml-auto"
                            >
                              {channel.count}
                            </Badge>
                          )}
                        </>
                      )}
                    </Button>
                  </TooltipTrigger>
                  {collapsed && (
                    <TooltipContent side="right">
                      <p>{channel.name} ({channel.count})</p>
                      <p className="text-xs text-muted-foreground">{channel.description}</p>
                    </TooltipContent>
                  )}
                </Tooltip>
              )
            })}
          </div>
        </ScrollArea>

        {/* Add Channel Button */}
        <div className={cn("p-4 border-t", collapsed && "flex justify-center p-2")}>
          {collapsed ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon"
                  variant="outline"
                  onClick={() => setCollapsed(false)}
                  aria-label="Expand sidebar"
                  className="h-10 w-10"
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M6 4L10 8L6 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">
                <p>Expand sidebar</p>
              </TooltipContent>
            </Tooltip>
          ) : (
            <Button className="w-full" variant="outline">
              <Plus className="h-4 w-4 mr-2" />
              Add Channel
            </Button>
          )}
        </div>
      </aside>

      {/* Settings Modal */}
      <SettingsModal open={settingsOpen} onOpenChange={setSettingsOpen} />
    </TooltipProvider>
  )
}