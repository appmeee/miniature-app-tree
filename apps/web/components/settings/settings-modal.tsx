"use client"

import React from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Separator } from '@/components/ui/separator'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  User,
  Bell,
  Shield,
  Palette,
  Globe,
  Key,
  Link2,
  Trash2,
  Moon,
  Sun,
  Monitor,
  MessageSquare,
  BellOff,
  BellRing,
  Volume2,
  VolumeX,
  Clock,
  AlertCircle,
  Zap,
  Mail,
  Tag,
  FileEdit,
  Plus,
  X,
  Sparkles,
} from 'lucide-react'
import {
  SlackIcon,
  DiscordIcon,
  WhatsAppIcon,
  GmailIcon,
  OutlookIcon,
  SignalIcon,
  IMessageIcon
} from '@/components/icons/channel-icons'
import { useSession } from 'next-auth/react'
import { useTheme } from 'next-themes'
import { useMatrixCore } from '@/components/providers/matrix/core-provider'
import { useMatrixBridges } from '@/components/providers/matrix/providers/matrix-bridges-provider'
import type { BridgeType } from '@/lib/matrix/client'
import { IntegrationsModal } from '@/components/integrations/integrations-modal'
import { useTranslation } from '@/lib/i18n'
import { usePreferences, type CustomLabel } from '@/hooks/use-preferences'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { toast } from 'sonner'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '@/lib/utils'
import { LocaleSwitcher } from '@/components/i18n/locale-switcher'
import { useNotifications } from '@/hooks/use-notifications'

interface SettingsModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialTab?: 'profile' | 'channels' | 'preferences' | 'notifications' | 'security' | 'automation'
}

// ═══════════════════════════════════════════════════════════════════════════
// LABEL COLORS FOR CUSTOM LABELS
// ═══════════════════════════════════════════════════════════════════════════

const LABEL_COLORS = [
  '#ef4444', '#f97316', '#eab308', '#22c55e',
  '#14b8a6', '#06b6d4', '#3b82f6', '#8b5cf6',
  '#ec4899', '#6b7280',
]

// Channel configuration - these are the available integrations
const availableChannels = [
  {
    id: 'imessage',
    name: 'iMessage',
    icon: IMessageIcon,
    bridgeType: 'imessage' as const,
    description: 'Apple iMessage (requires desktop app)'
  },
  {
    id: 'whatsapp',
    name: 'WhatsApp',
    icon: WhatsAppIcon,
    bridgeType: 'whatsapp' as const,
    description: 'Connect via QR code'
  },
  {
    id: 'discord',
    name: 'Discord',
    icon: DiscordIcon,
    bridgeType: 'discord' as const,
    description: 'Connect your Discord account'
  },
  {
    id: 'slack',
    name: 'Slack',
    icon: SlackIcon,
    bridgeType: 'slack' as const,
    description: 'Connect your Slack workspace'
  },
  {
    id: 'signal',
    name: 'Signal',
    icon: SignalIcon,
    bridgeType: 'signal' as const,
    description: 'Secure messaging'
  },
  {
    id: 'gmail',
    name: 'Gmail',
    icon: GmailIcon,
    bridgeType: 'gmail' as const,
    description: 'Google email'
  },
  {
    id: 'outlook',
    name: 'Outlook',
    icon: OutlookIcon,
    bridgeType: 'outlook' as const,
    description: 'Microsoft email'
  },
  {
    id: 'matrix',
    name: 'Matrix',
    icon: MessageSquare,
    bridgeType: null,
    description: 'Direct Matrix protocol'
  },
]

// ═══════════════════════════════════════════════════════════════════════════
// AUTOMATION TAB COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

function AutomationTab() {
  const { preferences, isLoading, isSaving, updatePreferences } = usePreferences()
  const [newDomain, setNewDomain] = React.useState('')
  const [newEmail, setNewEmail] = React.useState('')
  const [newLabel, setNewLabel] = React.useState<Partial<CustomLabel>>({
    name: '',
    prompt: '',
    color: LABEL_COLORS[0],
  })
  const [showNewLabel, setShowNewLabel] = React.useState(false)

  const handleUpdate = async (updates: Parameters<typeof updatePreferences>[0]) => {
    try {
      await updatePreferences(updates)
      toast.success('Settings saved')
    } catch {
      toast.error('Failed to save settings')
    }
  }

  const handleAddDomain = () => {
    if (!newDomain.trim()) return
    const domain = newDomain.trim().toLowerCase().replace(/^@/, '')
    if (!domain.includes('.')) {
      toast.error('Please enter a valid domain')
      return
    }
    const current = preferences?.autoBccExcludeDomains || []
    if (current.includes(domain)) {
      toast.error('Domain already added')
      return
    }
    handleUpdate({ autoBccExcludeDomains: [...current, domain] })
    setNewDomain('')
  }

  const handleAddEmail = () => {
    if (!newEmail.trim() || !newEmail.includes('@')) return
    const email = newEmail.trim().toLowerCase()
    const current = preferences?.autoBccExcludeEmails || []
    if (current.includes(email)) {
      toast.error('Email already added')
      return
    }
    handleUpdate({ autoBccExcludeEmails: [...current, email] })
    setNewEmail('')
  }

  const handleAddCustomLabel = () => {
    if (!newLabel.name?.trim() || !newLabel.prompt?.trim()) {
      toast.error('Please fill in all fields')
      return
    }
    const current = (preferences?.customLabels as CustomLabel[] | null) || []
    handleUpdate({
      customLabels: [...current, {
        name: newLabel.name.trim(),
        prompt: newLabel.prompt.trim(),
        color: newLabel.color || LABEL_COLORS[0],
      }],
    })
    setNewLabel({ name: '', prompt: '', color: LABEL_COLORS[0] })
    setShowNewLabel(false)
  }

  if (isLoading) {
    return (
      <TabsContent value="automation" className="space-y-6">
        <div className="flex items-center justify-center py-12">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      </TabsContent>
    )
  }

  const builtInLabels = [
    { key: 'autoLabelMarketing' as const, name: 'Marketing', description: 'Newsletters, promotions' },
    { key: 'autoLabelNews' as const, name: 'News', description: 'News updates, alerts' },
    { key: 'autoLabelPitch' as const, name: 'Pitch', description: 'Sales pitches' },
    { key: 'autoLabelSocial' as const, name: 'Social', description: 'Social notifications' },
  ]

  const draftStyles = [
    { value: 'professional' as const, label: 'Professional' },
    { value: 'casual' as const, label: 'Casual' },
    { value: 'formal' as const, label: 'Formal' },
  ]

  return (
    <TabsContent value="automation" className="space-y-6">
      {/* Auto Bcc */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <Mail className="h-5 w-5 text-blue-400" />
          <h3 className="text-lg font-medium">Auto Bcc</h3>
        </div>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Enable Auto Bcc</p>
              <p className="text-sm text-muted-foreground">BCC your CRM on outgoing emails</p>
            </div>
            <Switch
              checked={preferences?.autoBccEnabled ?? false}
              onCheckedChange={(checked) => handleUpdate({ autoBccEnabled: checked })}
              disabled={isSaving}
            />
          </div>

          <AnimatePresence>
            {preferences?.autoBccEnabled && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="space-y-4 overflow-hidden"
              >
                <div>
                  <p className="text-sm font-medium mb-1">CRM Email Address</p>
                  <Input
                    type="email"
                    placeholder="crm@your-company.com"
                    value={preferences?.autoBccEmail || ''}
                    onChange={(e) => handleUpdate({ autoBccEmail: e.target.value || null })}
                    className="max-w-sm"
                  />
                </div>

                <div>
                  <p className="text-sm font-medium mb-1">Exclude Domains</p>
                  <div className="flex gap-2 max-w-sm">
                    <Input
                      placeholder="internal-domain.com"
                      value={newDomain}
                      onChange={(e) => setNewDomain(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddDomain()}
                    />
                    <Button variant="outline" size="icon" onClick={handleAddDomain}>
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                  {(preferences?.autoBccExcludeDomains?.length ?? 0) > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {preferences?.autoBccExcludeDomains?.map((domain) => (
                        <span key={domain} className="flex items-center gap-1 px-2 py-1 bg-muted rounded-md text-xs">
                          @{domain}
                          <button onClick={() => handleUpdate({
                            autoBccExcludeDomains: preferences.autoBccExcludeDomains.filter(d => d !== domain)
                          })}>
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <p className="text-sm font-medium mb-1">Exclude Specific Emails</p>
                  <div className="flex gap-2 max-w-sm">
                    <Input
                      type="email"
                      placeholder="no-reply@example.com"
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleAddEmail()}
                    />
                    <Button variant="outline" size="icon" onClick={handleAddEmail} disabled={!newEmail.includes('@')}>
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                  {(preferences?.autoBccExcludeEmails?.length ?? 0) > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2">
                      {preferences?.autoBccExcludeEmails?.map((email) => (
                        <span key={email} className="flex items-center gap-1 px-2 py-1 bg-muted rounded-md text-xs">
                          {email}
                          <button onClick={() => handleUpdate({
                            autoBccExcludeEmails: preferences.autoBccExcludeEmails.filter(e => e !== email)
                          })}>
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <Separator />

      {/* Auto Labels */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <Tag className="h-5 w-5 text-purple-400" />
          <h3 className="text-lg font-medium">Auto Labels</h3>
        </div>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Enable Auto Labels</p>
              <p className="text-sm text-muted-foreground">Automatically categorize emails</p>
            </div>
            <Switch
              checked={preferences?.autoLabelsEnabled ?? true}
              onCheckedChange={(checked) => handleUpdate({ autoLabelsEnabled: checked })}
              disabled={isSaving}
            />
          </div>

          <AnimatePresence>
            {preferences?.autoLabelsEnabled && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="space-y-3 overflow-hidden"
              >
                <p className="text-sm font-medium">Built-in Labels</p>
                <div className="grid grid-cols-2 gap-2">
                  {builtInLabels.map((label) => (
                    <div key={label.key} className="flex items-center justify-between p-2 rounded-lg bg-muted/30">
                      <span className="text-sm">{label.name}</span>
                      <Switch
                        checked={preferences?.[label.key] ?? true}
                        onCheckedChange={(checked) => handleUpdate({ [label.key]: checked })}
                        disabled={isSaving}
                      />
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between mt-4">
                  <p className="text-sm font-medium flex items-center gap-1">
                    <Sparkles className="h-3 w-3" />
                    Custom AI Labels
                  </p>
                  <Button variant="ghost" size="sm" onClick={() => setShowNewLabel(true)}>
                    <Plus className="h-3 w-3 mr-1" />
                    Add
                  </Button>
                </div>

                {((preferences?.customLabels as CustomLabel[] | null) || []).map((label, idx) => (
                  <div key={idx} className="flex items-center justify-between p-2 rounded-lg bg-muted/30">
                    <div className="flex items-center gap-2">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: label.color }} />
                      <span className="text-sm">{label.name}</span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => handleUpdate({
                        customLabels: ((preferences?.customLabels as CustomLabel[] | null) || []).filter((_, i) => i !== idx)
                      })}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                ))}

                {showNewLabel && (
                  <div className="p-3 rounded-lg border bg-background/50 space-y-2">
                    <div className="flex gap-2">
                      <Input
                        placeholder="Label name"
                        value={newLabel.name}
                        onChange={(e) => setNewLabel({ ...newLabel, name: e.target.value })}
                        className="flex-1"
                      />
                      <div className="flex gap-1">
                        {LABEL_COLORS.slice(0, 5).map((color) => (
                          <button
                            key={color}
                            onClick={() => setNewLabel({ ...newLabel, color })}
                            className={cn(
                              "w-6 h-6 rounded-full",
                              newLabel.color === color && "ring-2 ring-white ring-offset-1 ring-offset-background"
                            )}
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </div>
                    </div>
                    <Textarea
                      placeholder="AI prompt: e.g., 'Apply to emails about invoices'"
                      value={newLabel.prompt}
                      onChange={(e) => setNewLabel({ ...newLabel, prompt: e.target.value })}
                      rows={2}
                    />
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="sm" onClick={() => setShowNewLabel(false)}>Cancel</Button>
                      <Button size="sm" onClick={handleAddCustomLabel}>Add Label</Button>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <Separator />

      {/* Auto Reminders */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <Bell className="h-5 w-5 text-amber-400" />
          <h3 className="text-lg font-medium">Auto Reminders</h3>
        </div>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Enable Auto Reminders</p>
              <p className="text-sm text-muted-foreground">Get reminded to follow up</p>
            </div>
            <Switch
              checked={preferences?.autoRemindersEnabled ?? true}
              onCheckedChange={(checked) => handleUpdate({ autoRemindersEnabled: checked })}
              disabled={isSaving}
            />
          </div>

          <AnimatePresence>
            {preferences?.autoRemindersEnabled && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="space-y-2 overflow-hidden"
              >
                <div className="flex items-center gap-2">
                  <p className="text-sm">Remind after</p>
                  <Input
                    type="number"
                    min={1}
                    max={30}
                    value={preferences?.defaultReminderDays ?? 3}
                    onChange={(e) => handleUpdate({ defaultReminderDays: parseInt(e.target.value) || 3 })}
                    className="w-16"
                  />
                  <p className="text-sm text-muted-foreground">days without reply</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <Separator />

      {/* Auto Drafts */}
      <div>
        <div className="flex items-center gap-2 mb-4">
          <FileEdit className="h-5 w-5 text-teal-400" />
          <h3 className="text-lg font-medium">Auto Drafts</h3>
        </div>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Enable Auto Drafts</p>
              <p className="text-sm text-muted-foreground">AI-generated follow-up drafts</p>
            </div>
            <Switch
              checked={preferences?.autoDraftsEnabled ?? false}
              onCheckedChange={(checked) => handleUpdate({ autoDraftsEnabled: checked })}
              disabled={isSaving}
            />
          </div>

          <AnimatePresence>
            {preferences?.autoDraftsEnabled && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="space-y-3 overflow-hidden"
              >
                <div>
                  <p className="text-sm font-medium mb-2">Writing Style</p>
                  <div className="flex gap-2">
                    {draftStyles.map((style) => (
                      <Button
                        key={style.value}
                        variant={preferences?.autoDraftStyle === style.value ? "default" : "outline"}
                        size="sm"
                        onClick={() => handleUpdate({ autoDraftStyle: style.value })}
                      >
                        {style.label}
                      </Button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-sm font-medium mb-1">Custom Signature</p>
                  <Textarea
                    placeholder="Your signature for auto-drafted emails..."
                    value={preferences?.autoDraftSignature || ''}
                    onChange={(e) => handleUpdate({ autoDraftSignature: e.target.value || null })}
                    rows={2}
                    className="max-w-sm"
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </TabsContent>
  )
}

export function SettingsModal({ open, onOpenChange, initialTab = 'profile' }: SettingsModalProps) {
  const { data: session } = useSession()
  const { theme, setTheme } = useTheme()
  const { isConnected: matrixConnected, readReceiptPrivacy, setReadReceiptPrivacy } = useMatrixCore()
  const { bridgeStatuses, disconnectBridge } = useMatrixBridges()
  const [disconnectingBridge, setDisconnectingBridge] = React.useState<string | null>(null)
  const [activeTab, setActiveTab] = React.useState(initialTab)
  const [integrationsOpen, setIntegrationsOpen] = React.useState(false)
  const [selectedIntegration, setSelectedIntegration] = React.useState<string | undefined>()
  const { t } = useTranslation()

  // Gmail status (non-Matrix integration)
  const [gmailStatus, setGmailStatus] = React.useState<{ connected: boolean; username?: string } | null>(null)

  // Fetch Gmail status when modal opens
  React.useEffect(() => {
    if (open) {
      fetch('/api/integrations/gmail/status')
        .then(res => res.ok ? res.json() : null)
        .then(data => {
          if (data) setGmailStatus({ connected: data.connected, username: data.username })
        })
        .catch(() => {})
    }
  }, [open])

  // Handle Gmail disconnect
  const handleGmailDisconnect = async () => {
    setDisconnectingBridge('gmail')
    try {
      const res = await fetch('/api/integrations/gmail/disconnect', { method: 'POST' })
      if (res.ok) {
        setGmailStatus({ connected: false })
      }
    } finally {
      setDisconnectingBridge(null)
    }
  }
  const {
    permission: notificationPermission,
    isSupported: notificationsSupported,
    preferences: notificationPrefs,
    requestPermission,
    setEnabled: setNotificationsEnabled,
    setSoundEnabled: setNotificationSoundEnabled,
    setChannelEnabled: setChannelNotificationEnabled,
    setNotifyFor,
    setDoNotDisturb,
  } = useNotifications()

  // Reset to initialTab when modal opens
  React.useEffect(() => {
    if (open) {
      setActiveTab(initialTab)
    }
  }, [open, initialTab])

  const [preferences, setPreferences] = React.useState({
    notifications: true,
    soundEnabled: true,
    autoSync: true,
    syncInterval: '5',
    ambientMode: 'focus',
    highContrast: false
  })

  // Get user data from session
  const userData = {
    name: session?.user?.name || '',
    email: session?.user?.email || '',
    image: session?.user?.image || ''
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl h-[90vh] p-0 flex flex-col overflow-hidden">
        <DialogHeader className="p-6 pb-0 shrink-0">
          <DialogTitle>{t('settings.title')}</DialogTitle>
          <DialogDescription>
            Manage your account settings, connected channels, and preferences.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)} className="flex-1 flex flex-col min-h-0">
          <div className="px-6 shrink-0">
            <TabsList className="w-full justify-start">
              <TabsTrigger value="profile" className="gap-2">
                <User className="h-4 w-4" />
                {t('common.profile')}
              </TabsTrigger>
              <TabsTrigger value="channels" className="gap-2">
                <Link2 className="h-4 w-4" />
                Channels
              </TabsTrigger>
              <TabsTrigger value="preferences" className="gap-2">
                <Palette className="h-4 w-4" />
                Preferences
              </TabsTrigger>
              <TabsTrigger value="notifications" className="gap-2">
                <Bell className="h-4 w-4" />
                {t('settings.notifications')}
              </TabsTrigger>
              <TabsTrigger value="security" className="gap-2">
                <Shield className="h-4 w-4" />
                Security
              </TabsTrigger>
              <TabsTrigger value="automation" className="gap-2">
                <Zap className="h-4 w-4" />
                Automation
              </TabsTrigger>
            </TabsList>
          </div>

          <ScrollArea className="flex-1 min-h-0 mt-4">
            <div className="p-6">
              {/* Profile Tab */}
              <TabsContent value="profile" className="space-y-6">
                <div>
                  <h3 className="text-lg font-medium mb-4">Profile Information</h3>
                  <div className="space-y-4">
                    <div className="flex items-center gap-4">
                      <Avatar className="h-20 w-20 ring-4 ring-background">
                        {userData.image && <AvatarImage src={userData.image} />}
                        <AvatarFallback className="text-2xl">
                          {userData.name?.[0]?.toUpperCase() || userData.email?.[0]?.toUpperCase() || 'U'}
                        </AvatarFallback>
                      </Avatar>
                      <div className="space-y-1">
                        <p className="text-lg font-medium">{userData.name || userData.email?.split('@')[0] || 'User'}</p>
                        <p className="text-sm text-muted-foreground">{userData.email}</p>
                      </div>
                    </div>
                  </div>
                </div>

                <Separator />

                <div>
                  <h3 className="text-lg font-medium mb-4">Account Settings</h3>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Globe className="h-5 w-5 text-muted-foreground" />
                        <div>
                          <p className="font-medium">Language</p>
                          <p className="text-sm text-muted-foreground">Select your preferred language</p>
                        </div>
                      </div>
                      <LocaleSwitcher showIcon={false} />
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Timezone</p>
                        <p className="text-sm text-muted-foreground">Set your local timezone</p>
                      </div>
                      <Select value="utc-8">
                        <SelectTrigger className="w-40">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="utc-8">PST (UTC-8)</SelectItem>
                          <SelectItem value="utc-5">EST (UTC-5)</SelectItem>
                          <SelectItem value="utc">UTC</SelectItem>
                          <SelectItem value="utc+1">CET (UTC+1)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* Channels Tab */}
              <TabsContent value="channels" className="space-y-6">
                <div>
                  <h3 className="text-lg font-medium mb-4">Integrations</h3>
                  <div className="space-y-3">
                    {availableChannels.map((channel) => {
                      const Icon = channel.icon
                      // Get actual connection status
                      const isMatrix = channel.id === 'matrix'
                      const isGmail = channel.id === 'gmail'
                      // Check bridgeStatuses for all supported bridge types
                      const supportedBridges = ['whatsapp', 'discord', 'slack', 'signal', 'imessage'] as const
                      const isSupportedBridge = channel.bridgeType && supportedBridges.includes(channel.bridgeType as any)
                      const bridgeStatus = isSupportedBridge ? bridgeStatuses[channel.bridgeType as keyof typeof bridgeStatuses] : null
                      // Gmail uses separate status check (non-Matrix integration)
                      const isConnected = isMatrix
                        ? matrixConnected
                        : isGmail
                          ? gmailStatus?.connected ?? false
                          : bridgeStatus?.connected ?? false
                      const connectedUsername = isGmail ? gmailStatus?.username : bridgeStatus?.username
                      const statusText = isConnected
                        ? (connectedUsername ? `Connected as ${connectedUsername}` : 'Connected')
                        : 'Not connected'

                      return (
                        <div
                          key={channel.id}
                          className="flex items-center justify-between p-4 rounded-2xl border bg-card hover:bg-accent/50 transition-colors"
                        >
                          <div className="flex items-center gap-4">
                            <div className="h-12 w-12 rounded-xl bg-muted flex items-center justify-center">
                              <Icon className="h-6 w-6" />
                            </div>
                            <div>
                              <p className="font-medium">{channel.name}</p>
                              <p className="text-sm text-muted-foreground">
                                {channel.description}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            {isConnected ? (
                              <>
                                <div className="flex items-center gap-2">
                                  <div className="h-2 w-2 rounded-full bg-green-500" />
                                  <span className="text-sm text-muted-foreground">{statusText}</span>
                                </div>
                                {(isSupportedBridge || isGmail) && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="rounded-xl h-9 w-9 hover:bg-destructive/10 hover:text-destructive"
                                    disabled={disconnectingBridge === channel.id}
                                    onClick={async () => {
                                      if (isGmail) {
                                        await handleGmailDisconnect()
                                      } else {
                                        setDisconnectingBridge(channel.id)
                                        try {
                                          await disconnectBridge(channel.bridgeType as BridgeType)
                                        } finally {
                                          setDisconnectingBridge(null)
                                        }
                                      }
                                    }}
                                  >
                                    {disconnectingBridge === channel.id ? (
                                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                                    ) : (
                                      <Trash2 className="h-4 w-4 text-muted-foreground" />
                                    )}
                                  </Button>
                                )}
                              </>
                            ) : (
                              <Button
                                variant="outline"
                                size="sm"
                                className="rounded-xl"
                                onClick={() => {
                                  setSelectedIntegration(channel.id)
                                  setIntegrationsOpen(true)
                                }}
                              >
                                Connect
                              </Button>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </TabsContent>

              {/* Preferences Tab */}
              <TabsContent value="preferences" className="space-y-6">
                <div>
                  <h3 className="text-lg font-medium mb-4">Appearance</h3>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Theme</p>
                        <p className="text-sm text-muted-foreground">Select your preferred theme</p>
                      </div>
                      <Select value={theme} onValueChange={setTheme}>
                        <SelectTrigger className="w-40">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="light">
                            <div className="flex items-center gap-2">
                              <Sun className="h-4 w-4" />
                              Light
                            </div>
                          </SelectItem>
                          <SelectItem value="dark">
                            <div className="flex items-center gap-2">
                              <Moon className="h-4 w-4" />
                              Dark
                            </div>
                          </SelectItem>
                          <SelectItem value="system">
                            <div className="flex items-center gap-2">
                              <Monitor className="h-4 w-4" />
                              System
                            </div>
                          </SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Ambient Mode</p>
                        <p className="text-sm text-muted-foreground">Choose your workspace style</p>
                      </div>
                      <Select value={preferences.ambientMode} onValueChange={(value) => setPreferences({ ...preferences, ambientMode: value })}>
                        <SelectTrigger className="w-40">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="focus">Focus</SelectItem>
                          <SelectItem value="flow">Flow</SelectItem>
                          <SelectItem value="zen">Zen</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">High Contrast</p>
                        <p className="text-sm text-muted-foreground">Improve visibility</p>
                      </div>
                      <Switch
                        checked={preferences.highContrast}
                        onCheckedChange={(checked) => setPreferences({ ...preferences, highContrast: checked })}
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Sound Effects</p>
                        <p className="text-sm text-muted-foreground">Play sounds for actions</p>
                      </div>
                      <Switch
                        checked={preferences.soundEnabled}
                        onCheckedChange={(checked) => setPreferences({ ...preferences, soundEnabled: checked })}
                      />
                    </div>
                  </div>
                </div>

                <Separator />

                <div>
                  <h3 className="text-lg font-medium mb-4">Sync Settings</h3>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Auto Sync</p>
                        <p className="text-sm text-muted-foreground">Automatically sync messages</p>
                      </div>
                      <Switch
                        checked={preferences.autoSync}
                        onCheckedChange={(checked) => setPreferences({ ...preferences, autoSync: checked })}
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Sync Interval</p>
                        <p className="text-sm text-muted-foreground">How often to check for new messages</p>
                      </div>
                      <Select
                        value={preferences.syncInterval}
                        onValueChange={(value) => setPreferences({ ...preferences, syncInterval: value })}
                        disabled={!preferences.autoSync}
                      >
                        <SelectTrigger className="w-40">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1">Every minute</SelectItem>
                          <SelectItem value="5">Every 5 minutes</SelectItem>
                          <SelectItem value="15">Every 15 minutes</SelectItem>
                          <SelectItem value="30">Every 30 minutes</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* Notifications Tab */}
              <TabsContent value="notifications" className="space-y-6">
                {/* Permission Banner */}
                {notificationsSupported && notificationPermission !== 'granted' && (
                  <div className={`p-4 rounded-xl border ${
                    notificationPermission === 'denied'
                      ? 'bg-destructive/10 border-destructive/20'
                      : 'bg-primary/10 border-primary/20'
                  }`}>
                    <div className="flex items-start gap-3">
                      {notificationPermission === 'denied' ? (
                        <BellOff className="h-5 w-5 text-destructive mt-0.5" />
                      ) : (
                        <BellRing className="h-5 w-5 text-primary mt-0.5" />
                      )}
                      <div className="flex-1">
                        <p className="font-medium">
                          {notificationPermission === 'denied'
                            ? 'Notifications Blocked'
                            : 'Enable Browser Notifications'}
                        </p>
                        <p className="text-sm text-muted-foreground mt-1">
                          {notificationPermission === 'denied'
                            ? 'You have blocked notifications. Please enable them in your browser settings to receive alerts.'
                            : 'Get notified when you receive new messages, even when the app is in the background.'}
                        </p>
                        {notificationPermission === 'default' && (
                          <Button
                            size="sm"
                            className="mt-3"
                            onClick={requestPermission}
                          >
                            <Bell className="h-4 w-4 mr-2" />
                            Enable Notifications
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {!notificationsSupported && (
                  <div className="p-4 rounded-xl border bg-muted/50">
                    <div className="flex items-start gap-3">
                      <AlertCircle className="h-5 w-5 text-muted-foreground mt-0.5" />
                      <div>
                        <p className="font-medium">Notifications Not Supported</p>
                        <p className="text-sm text-muted-foreground mt-1">
                          Your browser doesn&apos;t support notifications. Try using a modern browser like Chrome, Firefox, or Safari.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <h3 className="text-lg font-medium mb-4">Notification Preferences</h3>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Bell className="h-5 w-5 text-muted-foreground" />
                        <div>
                          <p className="font-medium">Enable Notifications</p>
                          <p className="text-sm text-muted-foreground">Receive notifications for new messages</p>
                        </div>
                      </div>
                      <Switch
                        checked={notificationPrefs.enabled}
                        onCheckedChange={setNotificationsEnabled}
                        disabled={notificationPermission !== 'granted'}
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {notificationPrefs.soundEnabled ? (
                          <Volume2 className="h-5 w-5 text-muted-foreground" />
                        ) : (
                          <VolumeX className="h-5 w-5 text-muted-foreground" />
                        )}
                        <div>
                          <p className="font-medium">Notification Sound</p>
                          <p className="text-sm text-muted-foreground">Play a sound when notifications arrive</p>
                        </div>
                      </div>
                      <Switch
                        checked={notificationPrefs.soundEnabled}
                        onCheckedChange={setNotificationSoundEnabled}
                        disabled={!notificationPrefs.enabled}
                      />
                    </div>

                    <Separator />

                    <div className="space-y-3">
                      <p className="text-sm font-medium">Notify me about:</p>
                      <div className="flex items-center justify-between">
                        <span className="text-sm">All messages</span>
                        <Switch
                          checked={notificationPrefs.notifyFor.allMessages}
                          onCheckedChange={(checked) => setNotifyFor('allMessages', checked)}
                          disabled={!notificationPrefs.enabled}
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm">Direct messages</span>
                        <Switch
                          checked={notificationPrefs.notifyFor.directMessages}
                          onCheckedChange={(checked) => setNotifyFor('directMessages', checked)}
                          disabled={!notificationPrefs.enabled}
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm">Mentions</span>
                        <Switch
                          checked={notificationPrefs.notifyFor.mentions}
                          onCheckedChange={(checked) => setNotifyFor('mentions', checked)}
                          disabled={!notificationPrefs.enabled}
                        />
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm">Priority messages</span>
                        <Switch
                          checked={notificationPrefs.notifyFor.priority}
                          onCheckedChange={(checked) => setNotifyFor('priority', checked)}
                          disabled={!notificationPrefs.enabled}
                        />
                      </div>
                    </div>

                    <Separator />

                    <div>
                      <div className="flex items-center gap-3 mb-4">
                        <Clock className="h-5 w-5 text-muted-foreground" />
                        <div>
                          <p className="font-medium">Do Not Disturb</p>
                          <p className="text-sm text-muted-foreground">Pause notifications during specific hours</p>
                        </div>
                        <div className="ml-auto">
                          <Switch
                            checked={notificationPrefs.doNotDisturb.enabled}
                            onCheckedChange={(checked) => setDoNotDisturb({ enabled: checked })}
                            disabled={!notificationPrefs.enabled}
                          />
                        </div>
                      </div>
                      {notificationPrefs.doNotDisturb.enabled && (
                        <div className="flex items-center gap-4 pl-8">
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-muted-foreground">From</span>
                            <input
                              type="time"
                              value={notificationPrefs.doNotDisturb.startTime}
                              onChange={(e) => setDoNotDisturb({ startTime: e.target.value })}
                              className="bg-background border rounded px-2 py-1 text-sm"
                            />
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-muted-foreground">to</span>
                            <input
                              type="time"
                              value={notificationPrefs.doNotDisturb.endTime}
                              onChange={(e) => setDoNotDisturb({ endTime: e.target.value })}
                              className="bg-background border rounded px-2 py-1 text-sm"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <Separator />

                    <div className="space-y-3">
                      <p className="text-sm font-medium">Notification channels:</p>
                      {availableChannels.map((channel) => {
                        const Icon = channel.icon
                        const isEnabled = notificationPrefs.channels[channel.id] ?? true
                        return (
                          <div key={channel.id} className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Icon className="h-4 w-4" />
                              <span className="text-sm">{channel.name}</span>
                            </div>
                            <Switch
                              checked={isEnabled}
                              onCheckedChange={(checked) => setChannelNotificationEnabled(channel.id, checked)}
                              disabled={!notificationPrefs.enabled}
                            />
                          </div>
                        )
                      })}
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* Security Tab */}
              <TabsContent value="security" className="space-y-6">
                <div>
                  <h3 className="text-lg font-medium mb-4">Security Settings</h3>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Two-Factor Authentication</p>
                        <p className="text-sm text-muted-foreground">Add an extra layer of security</p>
                      </div>
                      <Button variant="outline" size="sm">Enable</Button>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Session Management</p>
                        <p className="text-sm text-muted-foreground">View and manage active sessions</p>
                      </div>
                      <Button variant="outline" size="sm">View Sessions</Button>
                    </div>

                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Key className="h-5 w-5 text-muted-foreground" />
                        <div>
                          <p className="font-medium">API Keys</p>
                          <p className="text-sm text-muted-foreground">Manage API access tokens</p>
                        </div>
                      </div>
                      <Button variant="outline" size="sm">Manage Keys</Button>
                    </div>
                  </div>
                </div>

                <Separator />

                <div>
                  <h3 className="text-lg font-medium mb-4">Privacy</h3>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Private Read Receipts</p>
                        <p className="text-sm text-muted-foreground">
                          Hide when you&apos;ve read messages from other users
                        </p>
                      </div>
                      <Switch
                        checked={readReceiptPrivacy}
                        onCheckedChange={setReadReceiptPrivacy}
                      />
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Data Collection</p>
                        <p className="text-sm text-muted-foreground">Allow anonymous usage statistics</p>
                      </div>
                      <Switch defaultChecked />
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Message History</p>
                        <p className="text-sm text-muted-foreground">Days to keep message history</p>
                      </div>
                      <Select value="30">
                        <SelectTrigger className="w-40">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="7">7 days</SelectItem>
                          <SelectItem value="30">30 days</SelectItem>
                          <SelectItem value="90">90 days</SelectItem>
                          <SelectItem value="365">1 year</SelectItem>
                          <SelectItem value="forever">Forever</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* Automation Tab */}
              <AutomationTab />
            </div>
          </ScrollArea>
        </Tabs>

        <DialogFooter className="p-6 border-t shrink-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          <Button onClick={() => {
            // Save preferences to localStorage
            localStorage.setItem('userPreferences', JSON.stringify(preferences))
            onOpenChange(false)
          }}>
            Save Preferences
          </Button>
        </DialogFooter>
      </DialogContent>

      {/* Integrations Modal for connecting channels */}
      <IntegrationsModal
        open={integrationsOpen}
        onOpenChange={(open) => {
          setIntegrationsOpen(open)
          if (!open) setSelectedIntegration(undefined)
        }}
        initialPlatform={selectedIntegration}
      />
    </Dialog>
  )
}