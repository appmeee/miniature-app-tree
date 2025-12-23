'use client'

import React, { useEffect, useState, useCallback, useMemo } from 'react'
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
  ChevronDown,
  ChevronRight,
  MessageSquare,
  MoreHorizontal,
  SortAsc,
  Clock,
  Loader2,
  Phone,
  Mail,
  UsersRound,
  Bot,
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
    phone?: string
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

// Category definitions
type CategoryKey = 'phone' | 'email' | 'slack' | 'discord' | 'groups' | 'system'

interface Category {
  key: CategoryKey
  label: string
  icon: React.ComponentType<{ className?: string }>
  color: string
  description: string
}

const CATEGORIES: Category[] = [
  { key: 'phone', label: 'Phone', icon: Phone, color: '#34c759', description: 'iMessage & SMS contacts' },
  { key: 'email', label: 'Email', icon: Mail, color: '#ea4335', description: 'Email contacts' },
  { key: 'slack', label: 'Slack', icon: SlackIcon, color: '#4a154b', description: 'Slack channels & DMs' },
  { key: 'discord', label: 'Discord', icon: DiscordIcon, color: '#5865f2', description: 'Discord servers & DMs' },
  { key: 'groups', label: 'Groups', icon: UsersRound, color: '#f59e0b', description: 'Group chats' },
]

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

// Patterns to identify system entries
const BRIDGE_BOT_PATTERNS = [/@.*bot:/i, /^bridge$/i, /^system$/i]
const SHORT_CODE_PATTERN = /^\d{4,6}$/

function isSystemContact(contact: Contact): boolean {
  const name = contact.name || ''
  const email = contact.email || ''

  // Check for bridge bots
  if (BRIDGE_BOT_PATTERNS.some(p => p.test(name) || p.test(email))) return true

  // Check for short codes (e.g., 22000, 242733)
  if (SHORT_CODE_PATTERN.test(name)) return true

  return false
}

function categorizeContact(contact: Contact): CategoryKey {
  const platforms = contact.metadata?.platforms || []
  const name = contact.name || ''
  const phone = contact.metadata?.phone

  // System contacts
  if (isSystemContact(contact)) return 'system'

  // Groups (names starting with # or containing "group")
  if (name.startsWith('#') || name.toLowerCase().includes('group')) return 'groups'

  // Slack channels
  if (name.startsWith('#') || platforms.includes('SLACK')) return 'slack'

  // Discord
  if (platforms.includes('DISCORD')) return 'discord'

  // Phone-based (iMessage, WhatsApp, SMS)
  if (phone || platforms.includes('IMESSAGE') || platforms.includes('WHATSAPP')) return 'phone'

  // Email
  if (contact.email || platforms.includes('GMAIL')) return 'email'

  // Default to phone if has a phone-like name
  if (/^\+?\d[\d\s-]{7,}$/.test(name)) return 'phone'

  return 'email' // Fallback
}

export function ContactsPanel({ isOpen, onClose, onSelectContact, className }: ContactsPanelProps) {
  const [contacts, setContacts] = useState<Contact[]>([])
  const [loading, setLoading] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<'name' | 'recent'>('name')
  const [collapsedCategories, setCollapsedCategories] = useState<Set<CategoryKey>>(new Set())
  const [activeFilter, setActiveFilter] = useState<CategoryKey | 'all'>('all')
  const [showSystem, setShowSystem] = useState(false)

  // Categorize and group contacts
  const categorizedContacts = useMemo(() => {
    const groups: Record<CategoryKey, Contact[]> = {
      phone: [],
      email: [],
      slack: [],
      discord: [],
      groups: [],
      system: [],
    }

    contacts.forEach(contact => {
      const category = categorizeContact(contact)
      groups[category].push(contact)
    })

    return groups
  }, [contacts])

  // Filter contacts based on active filter and search
  const filteredCategories = useMemo(() => {
    return CATEGORIES.filter(cat => {
      if (activeFilter !== 'all' && cat.key !== activeFilter) return false
      const categoryContacts = categorizedContacts[cat.key]
      return categoryContacts.length > 0
    })
  }, [categorizedContacts, activeFilter])

  // Total visible contacts (excluding system unless shown)
  const visibleTotal = useMemo(() => {
    return Object.entries(categorizedContacts)
      .filter(([key]) => key !== 'system' || showSystem)
      .reduce((sum, [, contacts]) => sum + contacts.length, 0)
  }, [categorizedContacts, showSystem])

  const toggleCategory = (key: CategoryKey) => {
    setCollapsedCategories(prev => {
      const next = new Set(prev)
      if (next.has(key)) {
        next.delete(key)
      } else {
        next.add(key)
      }
      return next
    })
  }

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
                  <Users className="h-5 w-5 text-teal-500" aria-hidden="true" />
                  <h2 className="font-semibold" id="contacts-panel-title">Contacts</h2>
                  <span
                    className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full"
                    aria-label={`${visibleTotal} contacts`}
                  >
                    {visibleTotal}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleSync}
                    disabled={syncing}
                    className="h-8 w-8"
                    aria-label="Sync contacts from messages"
                  >
                    <RefreshCw className={cn('h-4 w-4', syncing && 'animate-spin')} aria-hidden="true" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={onClose}
                    className="h-8 w-8"
                    aria-label="Close contacts panel"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>

              {/* Search */}
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <Input
                  placeholder="Search contacts..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-9 bg-muted/50 border-border"
                  aria-label="Search contacts"
                />
              </div>

              {/* Filter tabs */}
              <div className="flex items-center gap-1 mt-3 overflow-x-auto pb-1" role="tablist" aria-label="Filter contacts by category">
                <Button
                  variant={activeFilter === 'all' ? 'secondary' : 'ghost'}
                  size="sm"
                  onClick={() => setActiveFilter('all')}
                  className="h-7 px-2 text-xs flex-shrink-0"
                  role="tab"
                  aria-selected={activeFilter === 'all'}
                >
                  All
                </Button>
                {CATEGORIES.map(cat => {
                  const count = categorizedContacts[cat.key].length
                  if (count === 0) return null
                  const Icon = cat.icon
                  return (
                    <Button
                      key={cat.key}
                      variant={activeFilter === cat.key ? 'secondary' : 'ghost'}
                      size="sm"
                      onClick={() => setActiveFilter(cat.key)}
                      className="h-7 px-2 text-xs flex-shrink-0 gap-1"
                      role="tab"
                      aria-selected={activeFilter === cat.key}
                      title={cat.description}
                    >
                      <span style={{ color: cat.color }} aria-hidden="true">
                        <Icon className="h-3 w-3" />
                      </span>
                      <span>{cat.label}</span>
                      <span className="text-muted-foreground">({count})</span>
                    </Button>
                  )
                })}
              </div>

              {/* Sort & System toggle */}
              <div className="flex items-center justify-between mt-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">Sort:</span>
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
                        className="h-6 px-2 text-xs"
                      >
                        <Icon className="h-3 w-3 mr-1" aria-hidden="true" />
                        {label}
                      </Button>
                    ))}
                  </div>
                </div>
                {categorizedContacts.system.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowSystem(!showSystem)}
                    className={cn('h-6 px-2 text-xs', showSystem && 'text-amber-500')}
                    title="Show system contacts (bots, short codes)"
                  >
                    <Bot className="h-3 w-3 mr-1" aria-hidden="true" />
                    {showSystem ? 'Hide' : 'Show'} system ({categorizedContacts.system.length})
                  </Button>
                )}
              </div>
            </div>

            {/* Contact List */}
            <ScrollArea className="flex-1">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-label="Loading contacts" />
                </div>
              ) : visibleTotal === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
                  <Users className="h-12 w-12 text-muted-foreground/50 mb-3" aria-hidden="true" />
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
                      <RefreshCw className={cn('h-4 w-4 mr-2', syncing && 'animate-spin')} aria-hidden="true" />
                      Sync from messages
                    </Button>
                  )}
                </div>
              ) : (
                <div className="py-2" role="list" aria-label="Contacts grouped by category">
                  {filteredCategories.map(category => {
                    const categoryContacts = categorizedContacts[category.key]
                    const isCollapsed = collapsedCategories.has(category.key)
                    const Icon = category.icon

                    return (
                      <div key={category.key} className="mb-2">
                        {/* Category Header */}
                        <button
                          onClick={() => toggleCategory(category.key)}
                          className="w-full flex items-center gap-2 px-4 py-2 hover:bg-muted/50 transition-colors"
                          aria-expanded={!isCollapsed}
                          aria-controls={`category-${category.key}`}
                        >
                          {isCollapsed ? (
                            <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                          )}
                          <span style={{ color: category.color }} aria-hidden="true">
                            <Icon className="h-4 w-4" />
                          </span>
                          <h3 className="text-sm font-medium">{category.label}</h3>
                          <span className="text-xs text-muted-foreground ml-auto">
                            {categoryContacts.length}
                          </span>
                        </button>

                        {/* Category Contacts */}
                        <AnimatePresence>
                          {!isCollapsed && (
                            <motion.div
                              id={`category-${category.key}`}
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: 'auto', opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.2 }}
                              className="overflow-hidden"
                              role="group"
                              aria-label={`${category.label} contacts`}
                            >
                              <div className="divide-y divide-border/30">
                                {categoryContacts.map((contact, index) => (
                                  <motion.div
                                    key={contact.id}
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: index * 0.02 }}
                                    className="px-4 py-2 pl-10 hover:bg-muted/50 cursor-pointer group"
                                    onClick={() => onSelectContact?.(contact)}
                                    role="listitem"
                                    tabIndex={0}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault()
                                        onSelectContact?.(contact)
                                      }
                                    }}
                                  >
                                    <div className="flex items-center gap-3">
                                      <Avatar className="h-9 w-9">
                                        {contact.avatarUrl && <AvatarImage src={contact.avatarUrl} alt="" />}
                                        <AvatarFallback className="bg-muted text-muted-foreground text-xs">
                                          {getInitials(contact.name, contact.email)}
                                        </AvatarFallback>
                                      </Avatar>

                                      <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2">
                                          <p className="font-medium text-sm truncate">
                                            {contact.name || contact.email || 'Unknown'}
                                          </p>
                                          {/* Platform badges */}
                                          {contact.metadata?.platforms && contact.metadata.platforms.length > 1 && (
                                            <div className="flex -space-x-1" aria-label="Available on multiple platforms">
                                              {contact.metadata.platforms.slice(0, 3).map((platform) => {
                                                const PlatformIcon = platformIcons[platform] || MessageSquare
                                                const color = platformColors[platform] || '#888'
                                                return (
                                                  <div
                                                    key={platform}
                                                    className="w-4 h-4 rounded-full bg-muted flex items-center justify-center"
                                                    title={platform}
                                                    style={{ color }}
                                                  >
                                                    <PlatformIcon className="h-2.5 w-2.5" aria-hidden="true" />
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
                                            className="h-7 w-7 opacity-0 group-hover:opacity-100 focus:opacity-100"
                                            onClick={(e) => e.stopPropagation()}
                                            aria-label={`Actions for ${contact.name || contact.email || 'contact'}`}
                                          >
                                            <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                                          </Button>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent align="end">
                                          <DropdownMenuItem>
                                            <MessageSquare className="h-4 w-4 mr-2" aria-hidden="true" />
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
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )
                  })}

                  {/* System contacts (hidden by default) */}
                  {showSystem && categorizedContacts.system.length > 0 && (
                    <div className="mb-2 opacity-60">
                      <button
                        onClick={() => toggleCategory('system')}
                        className="w-full flex items-center gap-2 px-4 py-2 hover:bg-muted/50 transition-colors"
                        aria-expanded={!collapsedCategories.has('system')}
                        aria-controls="category-system"
                      >
                        {collapsedCategories.has('system') ? (
                          <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                        )}
                        <Bot className="h-4 w-4 text-amber-500" aria-hidden="true" />
                        <h3 className="text-sm font-medium text-muted-foreground">System</h3>
                        <span className="text-xs text-muted-foreground ml-auto">
                          {categorizedContacts.system.length}
                        </span>
                      </button>

                      <AnimatePresence>
                        {!collapsedCategories.has('system') && (
                          <motion.div
                            id="category-system"
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden"
                          >
                            <div className="divide-y divide-border/30">
                              {categorizedContacts.system.map((contact) => (
                                <div
                                  key={contact.id}
                                  className="px-4 py-2 pl-10 text-muted-foreground"
                                >
                                  <div className="flex items-center gap-3">
                                    <Avatar className="h-8 w-8">
                                      <AvatarFallback className="bg-muted text-muted-foreground text-xs">
                                        <Bot className="h-4 w-4" />
                                      </AvatarFallback>
                                    </Avatar>
                                    <p className="text-sm truncate">
                                      {contact.name || contact.email || 'Unknown'}
                                    </p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                </div>
              )}
            </ScrollArea>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
