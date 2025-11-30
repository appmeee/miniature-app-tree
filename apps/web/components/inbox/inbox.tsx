"use client"

import React from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { format } from 'date-fns'
import { GmailIcon, SlackIcon, DiscordIcon } from '@/components/icons/channel-icons'

// Mock data - will be replaced with real data from database
const conversations = [
  {
    id: '1',
    channel: 'gmail',
    channelIcon: GmailIcon,
    from: 'John Doe',
    email: 'john@example.com',
    subject: 'Project Update',
    preview: 'Hey, I wanted to update you on the latest progress with the project...',
    timestamp: new Date(2024, 0, 15, 14, 30),
    unread: true,
  },
  {
    id: '2',
    channel: 'slack',
    channelIcon: SlackIcon,
    from: 'Sarah Smith',
    email: 'sarah@team.slack',
    subject: '#general',
    preview: 'Has anyone seen the latest design mockups? I think we need to...',
    timestamp: new Date(2024, 0, 15, 13, 15),
    unread: true,
  },
  {
    id: '3',
    channel: 'discord',
    channelIcon: DiscordIcon,
    from: 'Mike Johnson',
    email: 'mike#1234',
    subject: 'dev-chat',
    preview: 'Just pushed the new feature to staging. Can someone review?',
    timestamp: new Date(2024, 0, 15, 11, 0),
    unread: false,
  },
]

interface InboxProps {
  onSelectConversation?: (id: string) => void
  selectedId?: string
  className?: string
  showPriorityToggle?: boolean
  onTogglePriority?: () => void
}

export function Inbox({ onSelectConversation, selectedId, className, showPriorityToggle, onTogglePriority }: InboxProps) {
  return (
    <div className={cn("flex flex-col h-full border-r", className)}>
      {/* Header */}
      <div className="p-4 border-b bg-muted/10">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">Inbox</h2>
            <p className="text-sm text-muted-foreground">All messages across channels</p>
          </div>
          <div className="flex items-center gap-2">
            {showPriorityToggle && (
              <Button
                variant="outline"
                size="sm"
                onClick={onTogglePriority}
                className="text-xs"
              >
                Show Priority
              </Button>
            )}
            <Badge variant="secondary">
              {conversations.filter(c => c.unread).length} new
            </Badge>
          </div>
        </div>
      </div>

      {/* Conversations List */}
      <ScrollArea className="flex-1">
        <div className="p-2">
          {conversations.map((conversation) => {
            const Icon = conversation.channelIcon
            return (
              <div
                key={conversation.id}
                onClick={() => onSelectConversation?.(conversation.id)}
                className={cn(
                  "relative p-4 rounded-lg cursor-pointer transition-all duration-200 mb-2 group",
                  "hover:bg-accent hover:shadow-sm",
                  selectedId === conversation.id && "bg-accent shadow-sm ring-1 ring-primary/10",
                  conversation.unread && "font-medium"
                )}
              >
                {/* Top Row */}
                <div className="flex items-start gap-3 mb-1">
                  <Avatar className="h-10 w-10">
                    <AvatarImage src={`/avatar-${conversation.id}.png`} />
                    <AvatarFallback>{conversation.from[0]}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium truncate">{conversation.from}</p>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {format(conversation.timestamp, 'MMM d')}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <Icon size={14} />
                      <p className="text-xs text-muted-foreground">{conversation.subject}</p>
                    </div>
                  </div>
                </div>

                {/* Message Preview */}
                <p className={cn(
                  "text-sm line-clamp-2 ml-[52px]",
                  conversation.unread ? "text-foreground" : "text-muted-foreground"
                )}>
                  {conversation.preview}
                </p>

                {/* Unread Indicator */}
                {conversation.unread && (
                  <div className="absolute left-0 top-0 bottom-0 w-0.5 bg-primary rounded-r" />
                )}

                {/* Hover effect line */}
                <div className="absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-primary/20 to-transparent transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300" />
              </div>
            )
          })}
        </div>
      </ScrollArea>
    </div>
  )
}