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

// Placeholder search results - will be populated from real data
const mockResults = {
  messages: [
    {
      id: '1',
      content: 'Sample message content. Connect your channels to search real messages.',
      author: 'User A',
      channel: 'slack',
      channelName: '#channel',
      timestamp: new Date(),
      hasAttachment: false
    },
    {
      id: '2',
      content: 'Another sample message for search demonstration purposes.',
      author: 'User B',
      channel: 'discord',
      channelName: 'server',
      timestamp: new Date(Date.now() - 86400000)
    },
    {
      id: '3',
      content: 'Third sample message. Your real messages will appear here after connecting accounts.',
      author: 'User C',
      channel: 'gmail',
      channelName: 'Email',
      timestamp: new Date(Date.now() - 172800000)
    }
  ],
  people: [
    {
      id: '1',
      name: 'Contact 1',
      email: 'contact1@example.com',
      avatar: undefined as string | undefined,
      lastActive: 'Active now',
      channels: ['slack', 'discord']
    },
    {
      id: '2',
      name: 'Contact 2',
      email: 'contact2@example.com',
      avatar: undefined as string | undefined,
      lastActive: '2 hours ago',
      channels: ['discord']
    },
    {
      id: '3',
      name: 'Contact 3',
      email: 'contact3@example.com',
      avatar: undefined as string | undefined,
      lastActive: 'Yesterday',
      channels: ['gmail', 'slack']
    }
  ],
  channels: [
    {
      id: '1',
      name: '#general',
      platform: 'slack',
      description: 'General channel placeholder',
      memberCount: 0,
      lastActivity: 'Recently'
    },
    {
      id: '2',
      name: 'server',
      platform: 'discord',
      description: 'Discord server placeholder',
      memberCount: 0,
      lastActivity: 'Recently'
    },
    {
      id: '3',
      name: 'inbox',
      platform: 'gmail',
      description: 'Email inbox placeholder',
      memberCount: 0,
      lastActivity: 'Recently'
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
      <DialogContent className="max-w-3xl h-[85vh] p-0 !grid-rows-[auto_1fr_auto] overflow-hidden">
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
          <Tabs value={activeTab} onValueChange={setActiveTab} className="overflow-hidden flex flex-col">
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

            <ScrollArea className="flex-1 overflow-auto">
              <div className="p-4 pb-6">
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
                              className={cn(
                                "w-full p-3 rounded-lg border hover:bg-accent/50 transition-colors text-left group"
                              )}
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
                                <AvatarFallback>
                                  {person.name[0] || <User className="h-5 w-5" />}
                                </AvatarFallback>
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
                              <AvatarFallback>
                                {person.avatar ? person.name[0] : <User className="h-6 w-6" />}
                              </AvatarFallback>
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
          <ScrollArea className="overflow-auto">
            <div className="p-4 space-y-4">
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
          </ScrollArea>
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
            <div className="flex items-center gap-1">
              Press <kbd className="px-1.5 py-0.5 bg-background border rounded text-[10px]">⌘</kbd><kbd className="px-1.5 py-0.5 bg-background border rounded text-[10px]">F</kbd> to search anytime
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}