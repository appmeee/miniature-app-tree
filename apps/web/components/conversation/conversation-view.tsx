"use client"

import React from 'react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import { Send, Paperclip, Smile, Sparkles } from 'lucide-react'
import { format } from 'date-fns'

// Mock messages - will be replaced with real data
const mockMessages = [
  {
    id: '1',
    from: 'John Doe',
    email: 'john@example.com',
    content: 'Hey, I wanted to update you on the latest progress with the project. We\'ve completed the initial design phase and are moving into development.',
    timestamp: new Date(2024, 0, 15, 14, 30),
    isOutbound: false,
  },
  {
    id: '2',
    from: 'You',
    email: 'me@example.com',
    content: 'That sounds great! Can you share the design mockups? I\'d like to review them before we proceed.',
    timestamp: new Date(2024, 0, 15, 14, 35),
    isOutbound: true,
  },
  {
    id: '3',
    from: 'John Doe',
    email: 'john@example.com',
    content: 'Absolutely! I\'ll send them over in the next hour. We\'re really excited about the direction this is taking.',
    timestamp: new Date(2024, 0, 15, 14, 40),
    isOutbound: false,
  },
]

interface ConversationViewProps {
  conversationId?: string
  className?: string
}

export function ConversationView({ conversationId, className }: ConversationViewProps) {
  const [message, setMessage] = React.useState('')
  const [showSmartReply, setShowSmartReply] = React.useState(false)

  // Mock smart reply suggestions
  const smartReplies = [
    "Thanks for the update! Looking forward to seeing the mockups.",
    "Great progress! Let me know if you need any feedback.",
    "Sounds good. What's the timeline for the development phase?",
  ]

  if (!conversationId) {
    return (
      <div className={cn("flex items-center justify-center h-full bg-muted/10", className)}>
        <p className="text-muted-foreground">Select a conversation to start messaging</p>
      </div>
    )
  }

  return (
    <div className={cn("flex flex-col h-full", className)}>
      {/* Header */}
      <div className="p-4 border-b bg-background">
        <div className="flex items-center gap-3">
          <Avatar>
            <AvatarImage src="/avatar-1.png" />
            <AvatarFallback>JD</AvatarFallback>
          </Avatar>
          <div>
            <p className="font-medium">John Doe</p>
            <p className="text-sm text-muted-foreground">john@example.com</p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-4">
          {mockMessages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                "flex gap-3",
                msg.isOutbound && "flex-row-reverse"
              )}
            >
              <Avatar className="h-8 w-8">
                <AvatarImage src={msg.isOutbound ? "/avatar-me.png" : "/avatar-1.png"} />
                <AvatarFallback>{msg.from[0]}</AvatarFallback>
              </Avatar>
              <div className={cn(
                "flex-1 max-w-[70%]",
                msg.isOutbound && "items-end"
              )}>
                <div className={cn(
                  "rounded-lg p-3",
                  msg.isOutbound
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted"
                )}>
                  <p className="text-sm">{msg.content}</p>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  {format(msg.timestamp, 'h:mm a')}
                </p>
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>

      {/* Smart Reply Suggestions */}
      {showSmartReply && (
        <div className="p-3 border-t bg-muted/30">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="h-4 w-4 text-primary" />
            <p className="text-sm font-medium">Smart Reply Suggestions</p>
          </div>
          <div className="space-y-2">
            {smartReplies.map((reply, index) => (
              <button
                key={index}
                onClick={() => {
                  setMessage(reply)
                  setShowSmartReply(false)
                }}
                className="block w-full text-left text-sm p-2 rounded-md hover:bg-accent transition-colors"
              >
                {reply}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Message Input */}
      <div className="p-4 border-t bg-background">
        <div className="flex gap-2">
          <Button variant="ghost" size="icon">
            <Paperclip className="h-4 w-4" />
          </Button>
          <div className="flex-1 relative">
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              onFocus={() => setShowSmartReply(true)}
              placeholder="Type a message..."
              className="w-full min-h-[40px] max-h-[120px] px-3 py-2 rounded-md border bg-background resize-none focus:outline-none focus:ring-2 focus:ring-ring"
              rows={1}
            />
          </div>
          <Button variant="ghost" size="icon">
            <Smile className="h-4 w-4" />
          </Button>
          <Button size="icon" disabled={!message.trim()}>
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}