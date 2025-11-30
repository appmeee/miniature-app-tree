"use client"

import React from 'react'
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  Search,
  User,
  MessageSquare,
  Calendar,
  Hash,
  AtSign,
  Filter,
  X,
  ChevronRight
} from 'lucide-react'
import { GmailIcon, SlackIcon, DiscordIcon } from '@/components/icons/channel-icons'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'

interface SearchModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

// Mock search results
const mockResults = {
  messages: [
    {
      id: '1',
      content: 'Hey team, the Q4 budget review meeting has been rescheduled to Thursday at 2 PM. Please update your calendars accordingly.',
      author: 'Sarah Chen',
      channel: 'slack',
      channelName: '#general',
      timestamp: new Date(2025, 0, 14, 9, 30),
      hasAttachment: true
    },
    {
      id: '2',
      content: 'Just pushed the latest updates to the staging environment. The new dashboard features are ready for testing!',
      author: 'Mike Johnson',
      channel: 'discord',
      channelName: 'dev-chat',
      timestamp: new Date(2025, 0, 13, 16, 45)
    },
    {
      id: '3',
      content: "Thanks for the quick turnaround on the proposal. I've reviewed it and left some comments in the document.",
      author: 'John Doe',
      channel: 'gmail',
      channelName: 'Email',
      timestamp: new Date(2025, 0, 12, 11, 20)
    }
  ],
  people: [
    {
      id: '1',
      name: 'Sarah Chen',
      email: 'sarah@team.slack',
      avatar: '/avatar-sarah.png',
      lastActive: 'Active now',
      channels: ['slack', 'discord']
    },
    {
      id: '2',
      name: 'Mike Johnson',
      email: 'mike#1234',
      avatar: '/avatar-mike.png',
      lastActive: '2 hours ago',
      channels: ['discord']
    },
    {
      id: '3',
      name: 'John Doe',
      email: 'john@example.com',
      avatar: '/avatar-john.png',
      lastActive: 'Yesterday',
      channels: ['gmail', 'slack']
    }
  ],
  channels: [
    {
      id: '1',
      name: '#general',
      platform: 'slack',
      description: 'Company-wide announcements and discussions',
      memberCount: 245,
      lastActivity: '5 min ago'
    },
    {
      id: '2',
      name: 'dev-chat',
      platform: 'discord',
      description: 'Development team discussions',
      memberCount: 32,
      lastActivity: '1 hour ago'
    },
    {
      id: '3',
      name: 'project-apollo',
      platform: 'slack',
      description: 'Apollo project coordination',
      memberCount: 18,
      lastActivity: '3 hours ago'
    }
  ]
}

export function SearchModal({ open, onOpenChange }: SearchModalProps) {
  const [search, setSearch] = React.useState('')
  const [activeTab, setActiveTab] = React.useState('all')
  const [filters, setFilters] = React.useState({
    channel: 'all',
    dateRange: 'all',
    hasAttachment: false
  })
  const [showFilters, setShowFilters] = React.useState(false)
  const inputRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    if (open) {
      setSearch('')
      setActiveTab('all')
      setTimeout(() => inputRef.current?.focus(), 100)
    }
  }, [open])

  const getChannelIcon = (channel: string) => {
    switch (channel) {
      case 'gmail': return GmailIcon
      case 'slack': return SlackIcon
      case 'discord': return DiscordIcon
      default: return MessageSquare
    }
  }

  const highlightMatch = (text: string, query: string) => {
    if (!query) return text
    const parts = text.split(new RegExp(`(${query})`, 'gi'))
    return (
      <>
        {parts.map((part, i) =>
          part.toLowerCase() === query.toLowerCase() ? (
            <mark key={i} className="bg-yellow-200 dark:bg-yellow-900/50 text-inherit rounded-sm px-0.5">
              {part}
            </mark>
          ) : (
            part
          )
        )}
      </>
    )
  }

  const filteredResults = React.useMemo(() => {
    if (!search) return { messages: [], people: [], channels: [] }

    const searchLower = search.toLowerCase()
    return {
      messages: mockResults.messages.filter(msg =>
        msg.content.toLowerCase().includes(searchLower) ||
        msg.author.toLowerCase().includes(searchLower)
      ),
      people: mockResults.people.filter(person =>
        person.name.toLowerCase().includes(searchLower) ||
        person.email.toLowerCase().includes(searchLower)
      ),
      channels: mockResults.channels.filter(channel =>
        channel.name.toLowerCase().includes(searchLower) ||
        channel.description.toLowerCase().includes(searchLower)
      )
    }
  }, [search])

  const totalResults = filteredResults.messages.length + filteredResults.people.length + filteredResults.channels.length

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] p-0">
        <DialogTitle className="sr-only">Search Messages</DialogTitle>

        {/* Search Header */}
        <div className="p-4 border-b">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              ref={inputRef}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search messages, people, or channels..."
              className="pl-10 pr-10 h-11"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Filter Toggle */}
          <Button
            variant="outline"
            size="sm"
            className="mt-3 gap-2"
            onClick={() => setShowFilters(!showFilters)}
          >
            <Filter className="h-3 w-3" />
            Filters
            {(filters.channel !== 'all' || filters.dateRange !== 'all' || filters.hasAttachment) && (
              <Badge variant="secondary" className="ml-1 h-5 px-1">
                {Object.values(filters).filter(v => v !== 'all' && v !== false).length}
              </Badge>
            )}
          </Button>

          {/* Filters */}
          {showFilters && (
            <div className="mt-3 p-3 bg-muted/50 rounded-lg space-y-3">
              <div className="flex gap-3">
                <select
                  className="flex-1 px-3 py-1.5 text-sm rounded-md border bg-background"
                  value={filters.channel}
                  onChange={(e) => setFilters({ ...filters, channel: e.target.value })}
                >
                  <option value="all">All Channels</option>
                  <option value="gmail">Gmail</option>
                  <option value="slack">Slack</option>
                  <option value="discord">Discord</option>
                </select>

                <select
                  className="flex-1 px-3 py-1.5 text-sm rounded-md border bg-background"
                  value={filters.dateRange}
                  onChange={(e) => setFilters({ ...filters, dateRange: e.target.value })}
                >
                  <option value="all">Any Time</option>
                  <option value="today">Today</option>
                  <option value="week">This Week</option>
                  <option value="month">This Month</option>
                </select>
              </div>

              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  className="rounded"
                  checked={filters.hasAttachment}
                  onChange={(e) => setFilters({ ...filters, hasAttachment: e.target.checked })}
                />
                Has attachments
              </label>
            </div>
          )}
        </div>

        {/* Search Results */}
        {search ? (
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1">
            <div className="px-4 pt-2">
              <TabsList className="w-full justify-start">
                <TabsTrigger value="all" className="gap-2">
                  All
                  {totalResults > 0 && (
                    <Badge variant="secondary" className="h-5 px-1">
                      {totalResults}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="messages" className="gap-2">
                  Messages
                  {filteredResults.messages.length > 0 && (
                    <Badge variant="secondary" className="h-5 px-1">
                      {filteredResults.messages.length}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="people" className="gap-2">
                  People
                  {filteredResults.people.length > 0 && (
                    <Badge variant="secondary" className="h-5 px-1">
                      {filteredResults.people.length}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="channels" className="gap-2">
                  Channels
                  {filteredResults.channels.length > 0 && (
                    <Badge variant="secondary" className="h-5 px-1">
                      {filteredResults.channels.length}
                    </Badge>
                  )}
                </TabsTrigger>
              </TabsList>
            </div>

            <ScrollArea className="flex-1 max-h-[calc(85vh-200px)]">
              <div className="p-4">
                {/* All Results */}
                <TabsContent value="all" className="mt-0 space-y-6">
                  {filteredResults.messages.length > 0 && (
                    <div>
                      <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center justify-between">
                        Messages
                        <span className="text-xs">{filteredResults.messages.length} results</span>
                      </h3>
                      <div className="space-y-2">
                        {filteredResults.messages.slice(0, 3).map((msg) => {
                          const Icon = getChannelIcon(msg.channel)
                          return (
                            <button
                              key={msg.id}
                              type="button"
                              className="w-full p-3 rounded-lg border hover:bg-accent/50 transition-colors text-left group"
                            >
                              <div className="flex items-start gap-3">
                                <Icon size={16} className="mt-0.5 text-muted-foreground" />
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2 mb-1">
                                    <span className="font-medium text-sm">{msg.author}</span>
                                    <span className="text-xs text-muted-foreground">{msg.channelName}</span>
                                    <span className="text-xs text-muted-foreground">
                                      {msg.timestamp.toLocaleDateString()}
                                    </span>
                                  </div>
                                  <p className="text-sm text-muted-foreground line-clamp-2">
                                    {highlightMatch(msg.content, search)}
                                  </p>
                                </div>
                                <ChevronRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                              </div>
                            </button>
                          )
                        })}
                      </div>
                      {filteredResults.messages.length > 3 && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('messages')}
                          className="text-sm text-primary hover:underline mt-2"
                        >
                          View all {filteredResults.messages.length} messages
                        </button>
                      )}
                    </div>
                  )}

                  {filteredResults.people.length > 0 && (
                    <div>
                      <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center justify-between">
                        People
                        <span className="text-xs">{filteredResults.people.length} results</span>
                      </h3>
                      <div className="space-y-2">
                        {filteredResults.people.slice(0, 3).map((person) => (
                          <button
                            key={person.id}
                            type="button"
                            className="w-full p-3 rounded-lg border hover:bg-accent/50 transition-colors text-left group"
                          >
                            <div className="flex items-center gap-3">
                              <Avatar className="h-10 w-10">
                                <AvatarImage src={person.avatar} />
                                <AvatarFallback>{person.name[0]}</AvatarFallback>
                              </Avatar>
                              <div className="flex-1">
                                <p className="font-medium text-sm">
                                  {highlightMatch(person.name, search)}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  {highlightMatch(person.email, search)}
                                </p>
                              </div>
                              <span className="text-xs text-muted-foreground">{person.lastActive}</span>
                              <ChevronRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {filteredResults.channels.length > 0 && (
                    <div>
                      <h3 className="text-sm font-medium text-muted-foreground mb-3 flex items-center justify-between">
                        Channels
                        <span className="text-xs">{filteredResults.channels.length} results</span>
                      </h3>
                      <div className="space-y-2">
                        {filteredResults.channels.map((channel) => {
                          const Icon = getChannelIcon(channel.platform)
                          return (
                            <button
                              key={channel.id}
                              type="button"
                              className="w-full p-3 rounded-lg border hover:bg-accent/50 transition-colors text-left group"
                            >
                              <div className="flex items-center gap-3">
                                <Icon size={16} className="text-muted-foreground" />
                                <div className="flex-1">
                                  <p className="font-medium text-sm">
                                    {highlightMatch(channel.name, search)}
                                  </p>
                                  <p className="text-xs text-muted-foreground">
                                    {highlightMatch(channel.description, search)}
                                  </p>
                                </div>
                                <div className="text-right">
                                  <p className="text-xs text-muted-foreground">{channel.memberCount} members</p>
                                  <p className="text-xs text-muted-foreground">{channel.lastActivity}</p>
                                </div>
                                <ChevronRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </TabsContent>

                {/* Messages Tab */}
                <TabsContent value="messages" className="mt-0">
                  {filteredResults.messages.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      No messages found for &ldquo;{search}&rdquo;
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredResults.messages.map((msg) => {
                        const Icon = getChannelIcon(msg.channel)
                        return (
                          <button
                            key={msg.id}
                            type="button"
                            className="w-full p-4 rounded-lg border hover:bg-accent/50 transition-colors text-left group"
                          >
                            <div className="flex items-start gap-3">
                              <Icon size={20} className="mt-0.5 text-muted-foreground" />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-2">
                                  <span className="font-medium">{msg.author}</span>
                                  <span className="text-sm text-muted-foreground">{msg.channelName}</span>
                                  <span className="text-sm text-muted-foreground">
                                    {msg.timestamp.toLocaleDateString()}
                                  </span>
                                  {msg.hasAttachment && (
                                    <Badge variant="outline" className="text-xs">
                                      Has attachment
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-sm text-muted-foreground">
                                  {highlightMatch(msg.content, search)}
                                </p>
                              </div>
                              <ChevronRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </TabsContent>

                {/* People Tab */}
                <TabsContent value="people" className="mt-0">
                  {filteredResults.people.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      No people found for &ldquo;{search}&rdquo;
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredResults.people.map((person) => (
                        <button
                          key={person.id}
                          type="button"
                          className="w-full p-4 rounded-lg border hover:bg-accent/50 transition-colors text-left group"
                        >
                          <div className="flex items-center gap-4">
                            <Avatar className="h-12 w-12">
                              <AvatarImage src={person.avatar} />
                              <AvatarFallback>{person.name[0]}</AvatarFallback>
                            </Avatar>
                            <div className="flex-1">
                              <p className="font-medium">
                                {highlightMatch(person.name, search)}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                {highlightMatch(person.email, search)}
                              </p>
                              <div className="flex gap-2 mt-1">
                                {person.channels.map(channel => {
                                  const Icon = getChannelIcon(channel)
                                  return <Icon key={channel} size={14} className="text-muted-foreground" />
                                })}
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="text-sm text-muted-foreground">{person.lastActive}</p>
                            </div>
                            <ChevronRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </TabsContent>

                {/* Channels Tab */}
                <TabsContent value="channels" className="mt-0">
                  {filteredResults.channels.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      No channels found for &ldquo;{search}&rdquo;
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {filteredResults.channels.map((channel) => {
                        const Icon = getChannelIcon(channel.platform)
                        return (
                          <button
                            key={channel.id}
                            type="button"
                            className="w-full p-4 rounded-lg border hover:bg-accent/50 transition-colors text-left group"
                          >
                            <div className="flex items-center gap-4">
                              <div className="h-10 w-10 rounded-lg bg-accent flex items-center justify-center">
                                <Icon size={20} />
                              </div>
                              <div className="flex-1">
                                <p className="font-medium">
                                  {highlightMatch(channel.name, search)}
                                </p>
                                <p className="text-sm text-muted-foreground">
                                  {highlightMatch(channel.description, search)}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="text-sm font-medium">{channel.memberCount} members</p>
                                <p className="text-xs text-muted-foreground">{channel.lastActivity}</p>
                              </div>
                              <ChevronRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </TabsContent>
              </div>
            </ScrollArea>
          </Tabs>
        ) : (
          /* Recent Searches / Quick Access */
          <div className="p-4">
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-3">Recent Searches</h3>
                <div className="space-y-1">
                  {['Q4 budget', 'staging deployment', 'team meeting', 'project apollo'].map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setSearch(term)}
                      className="w-full px-3 py-2 text-sm text-left rounded-md hover:bg-accent transition-colors flex items-center gap-2"
                    >
                      <Search className="h-3 w-3 text-muted-foreground" />
                      {term}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-medium text-muted-foreground mb-3">Search Tips</h3>
                <div className="space-y-2 text-sm text-muted-foreground">
                  <div className="flex items-center gap-2">
                    <AtSign className="h-4 w-4" />
                    <span>Use @ to search for people</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Hash className="h-4 w-4" />
                    <span>Use # to search for channels</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4" />
                    <span>Use filters to search by date</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Footer Shortcuts */}
        <div className="p-4 border-t bg-muted/30">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 bg-background border rounded text-[10px]">↑↓</kbd>
                <span>Navigate</span>
              </div>
              <div className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 bg-background border rounded text-[10px]">↵</kbd>
                <span>Open</span>
              </div>
              <div className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 bg-background border rounded text-[10px]">ESC</kbd>
                <span>Close</span>
              </div>
            </div>
            <div>
              Press <kbd className="px-1.5 py-0.5 bg-background border rounded text-[10px]">/</kbd> to search anytime
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}