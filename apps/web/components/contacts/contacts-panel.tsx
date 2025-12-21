'use client'

import React, { useEffect, useState, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import {
  Users,
  Search,
  RefreshCw,
  ChevronLeft,
  MessageSquare,
  MoreHorizontal,
  SortAsc,
  Clock,
  Loader2,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  GmailIcon,
  SlackIcon,
  DiscordIcon,
  IMessageIcon,
  WhatsAppIcon,
} from '@/components/icons/channel-icons'

interface Contact {
  id: string
  name: string | null
  email: string | null
  avatarUrl: string | null
  metadata: {
    platforms?: string[]
    autoCreated?: boolean
  } | null
  conversationCount: number
  createdAt: string
  updatedAt: string
}

interface ContactsPanelProps {
  isOpen: boolean
  onClose: () => void
  onSelectContact?: (contact: Contact) => void
  className?: string
}

const platformIcons: Record<string, React.ComponentType<{ className?: string }>> = {
  GMAIL: GmailIcon,
  SLACK: SlackIcon,
  DISCORD: DiscordIcon,
  IMESSAGE: IMessageIcon,
  WHATSAPP: WhatsAppIcon,
  MATRIX: MessageSquare,
}

const platformColors: Record<string, string> = {
  GMAIL: '#ea4335',
  SLACK: '#4a154b',
  DISCORD: '#5865f2',
  IMESSAGE: '#34c759',
  WHATSAPP: '#25d366',
  MATRIX: '#0dbd8b',
}

export function ContactsPanel({ isOpen, onClose, onSelectContact, className }: ContactsPanelProps) {
  const [contacts, setContacts] = useState<Contact[]>([])
  const [loading, setLoading] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<'name' | 'recent'>('name')
  const [total, setTotal] = useState(0)

  const fetchContacts = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        sortBy,
        limit: '100',
        ...(search && { search }),
      })
      const response = await fetch(`/api/contacts?${params}`)
      if (!response.ok) throw new Error('Failed to fetch contacts')

      const data = await response.json()
      setContacts(data.contacts)
      setTotal(data.total)
    } catch (error) {
      console.error('Error fetching contacts:', error)
      toast.error('Failed to load contacts')
    } finally {
      setLoading(false)
    }
  }, [search, sortBy])

  // Fetch contacts when panel opens or filters change
  useEffect(() => {
    if (isOpen) {
      fetchContacts()
    }
  }, [isOpen, fetchContacts])

  // Debounced search
  useEffect(() => {
    if (!isOpen) return
    const timer = setTimeout(() => {
      fetchContacts()
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  const handleSync = async () => {
    setSyncing(true)
    try {
      const response = await fetch('/api/contacts/sync', { method: 'POST' })
      if (!response.ok) throw new Error('Sync failed')

      const data = await response.json()
      toast.success(`Synced contacts`, {
        description: `${data.stats.created} new, ${data.stats.updated} updated`,
      })
      fetchContacts()
    } catch (error) {
      console.error('Sync error:', error)
      toast.error('Failed to sync contacts')
    } finally {
      setSyncing(false)
    }
  }

  const getInitials = (name: string | null, email: string | null) => {
    if (name) {
      return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
    }
    if (email) {
      return email.substring(0, 2).toUpperCase()
    }
    return '?'
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ width: 0, opacity: 0 }}
          animate={{ width: 360, opacity: 1 }}
          exit={{ width: 0, opacity: 0 }}
          transition={{ type: 'spring', damping: 20 }}
          className={cn(
            'relative border-l border-border bg-background flex-shrink-0 overflow-hidden h-full',
            className
          )}
        >
          <div className="h-full flex flex-col">
            {/* Header */}
            <div className="flex-shrink-0 p-4 border-b border-border">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Users className="h-5 w-5 text-teal-500" />
                  <h2 className="font-semibold">Contacts</h2>
                  <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                    {total}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleSync}
                    disabled={syncing}
                    className="h-8 w-8"
                    title="Sync contacts from messages"
                  >
                    <RefreshCw className={cn('h-4 w-4', syncing && 'animate-spin')} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={onClose}
                    className="h-8 w-8"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search contacts..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9 bg-muted/50 border-border"
                />
              </div>

              {/* Sort */}
              <div className="flex items-center gap-2 mt-3">
                <span className="text-xs text-muted-foreground">Sort by:</span>
                <div className="flex gap-1">
                  {[
                    { value: 'name', label: 'Name', icon: SortAsc },
                    { value: 'recent', label: 'Recent', icon: Clock },
                  ].map(({ value, label, icon: Icon }) => (
                    <Button
                      key={value}
                      variant={sortBy === value ? 'secondary' : 'ghost'}
                      size="sm"
                      onClick={() => setSortBy(value as typeof sortBy)}
                      className="h-7 px-2 text-xs"
                    >
                      <Icon className="h-3 w-3 mr-1" />
                      {label}
                    </Button>
                  ))}
                </div>
              </div>
            </div>

            {/* Contact List */}
            <ScrollArea className="flex-1">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : contacts.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                  <Users className="h-12 w-12 text-muted-foreground/50 mb-3" />
                  <p className="text-sm text-muted-foreground mb-2">
                    {search ? 'No contacts match your search' : 'No contacts yet'}
                  </p>
                  {!search && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleSync}
                      disabled={syncing}
                      className="mt-2"
                    >
                      <RefreshCw className={cn('h-4 w-4 mr-2', syncing && 'animate-spin')} />
                      Sync from messages
                    </Button>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-border/50">
                  {contacts.map((contact, index) => (
                    <motion.div
                      key={contact.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: index * 0.02 }}
                      className="p-3 hover:bg-muted/50 cursor-pointer group"
                      onClick={() => onSelectContact?.(contact)}
                    >
                      <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10">
                          {contact.avatarUrl && <AvatarImage src={contact.avatarUrl} />}
                          <AvatarFallback className="bg-muted text-muted-foreground text-sm">
                            {getInitials(contact.name, contact.email)}
                          </AvatarFallback>
                        </Avatar>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="font-medium text-sm truncate">
                              {contact.name || contact.email || 'Unknown'}
                            </p>
                            {/* Platform badges */}
                            {contact.metadata?.platforms && (
                              <div className="flex -space-x-1">
                                {contact.metadata.platforms.slice(0, 3).map((platform) => {
                                  const Icon = platformIcons[platform] || MessageSquare
                                  const color = platformColors[platform] || '#888'
                                  return (
                                    <div
                                      key={platform}
                                      className="w-4 h-4 rounded-full bg-muted flex items-center justify-center"
                                      title={platform}
                                      style={{ color }}
                                    >
                                      <Icon className="h-2.5 w-2.5" />
                                    </div>
                                  )
                                })}
                              </div>
                            )}
                          </div>
                          {contact.conversationCount > 0 && (
                            <p className="text-xs text-muted-foreground/70">
                              {contact.conversationCount} conversation{contact.conversationCount !== 1 ? 's' : ''}
                            </p>
                          )}
                        </div>

                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 opacity-0 group-hover:opacity-100"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem>
                              <MessageSquare className="h-4 w-4 mr-2" />
                              Start conversation
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem className="text-red-400">
                              Delete contact
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </ScrollArea>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
