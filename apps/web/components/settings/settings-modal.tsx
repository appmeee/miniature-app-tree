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
  MessageSquare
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

interface SettingsModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialTab?: 'profile' | 'channels' | 'preferences' | 'notifications' | 'security'
}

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

export function SettingsModal({ open, onOpenChange, initialTab = 'profile' }: SettingsModalProps) {
  const { data: session } = useSession()
  const { theme, setTheme } = useTheme()
  const { isConnected: matrixConnected, readReceiptPrivacy, setReadReceiptPrivacy } = useMatrixCore()
  const { bridgeStatuses, disconnectBridge } = useMatrixBridges()
  const [disconnectingBridge, setDisconnectingBridge] = React.useState<string | null>(null)
  const [activeTab, setActiveTab] = React.useState(initialTab)
  const [integrationsOpen, setIntegrationsOpen] = React.useState(false)
  const [selectedIntegration, setSelectedIntegration] = React.useState<string | undefined>()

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
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>
            Manage your account settings, connected channels, and preferences.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)} className="flex-1 flex flex-col min-h-0">
          <div className="px-6 shrink-0">
            <TabsList className="w-full justify-start">
              <TabsTrigger value="profile" className="gap-2">
                <User className="h-4 w-4" />
                Profile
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
                Notifications
              </TabsTrigger>
              <TabsTrigger value="security" className="gap-2">
                <Shield className="h-4 w-4" />
                Security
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
                      <Select value="en">
                        <SelectTrigger className="w-40">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="en">English</SelectItem>
                          <SelectItem value="es">Español</SelectItem>
                          <SelectItem value="fr">Français</SelectItem>
                          <SelectItem value="de">Deutsch</SelectItem>
                        </SelectContent>
                      </Select>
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
                      // Check bridgeStatuses for all supported bridge types
                      const supportedBridges = ['whatsapp', 'discord', 'slack', 'signal', 'imessage'] as const
                      const isSupportedBridge = channel.bridgeType && supportedBridges.includes(channel.bridgeType as any)
                      const bridgeStatus = isSupportedBridge ? bridgeStatuses[channel.bridgeType as keyof typeof bridgeStatuses] : null
                      const isConnected = isMatrix ? matrixConnected : bridgeStatus?.connected ?? false
                      const connectedUsername = bridgeStatus?.username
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
                                {isSupportedBridge && channel.bridgeType && (
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="rounded-xl h-9 w-9 hover:bg-destructive/10 hover:text-destructive"
                                    disabled={disconnectingBridge === channel.id}
                                    onClick={async () => {
                                      setDisconnectingBridge(channel.id)
                                      try {
                                        await disconnectBridge(channel.bridgeType as BridgeType)
                                      } finally {
                                        setDisconnectingBridge(null)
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
                <div>
                  <h3 className="text-lg font-medium mb-4">Notification Preferences</h3>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Enable Notifications</p>
                        <p className="text-sm text-muted-foreground">Receive notifications for new messages</p>
                      </div>
                      <Switch
                        checked={preferences.notifications}
                        onCheckedChange={(checked) => setPreferences({ ...preferences, notifications: checked })}
                      />
                    </div>

                    <Separator />

                    <div className="space-y-3">
                      <p className="text-sm font-medium">Notify me about:</p>
                      {['All messages', 'Direct messages only', 'Mentions only', 'Priority messages'].map((option) => (
                        <label key={option} className="flex items-center gap-2 cursor-pointer">
                          <input type="checkbox" className="rounded" defaultChecked={option === 'All messages'} />
                          <span className="text-sm">{option}</span>
                        </label>
                      ))}
                    </div>

                    <Separator />

                    <div className="space-y-3">
                      <p className="text-sm font-medium">Notification channels:</p>
                      {availableChannels.map((channel) => {
                        const Icon = channel.icon
                        return (
                          <div key={channel.id} className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Icon className="h-4 w-4" />
                              <span className="text-sm">{channel.name}</span>
                            </div>
                            <Switch defaultChecked />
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