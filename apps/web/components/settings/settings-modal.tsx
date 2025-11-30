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
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  User,
  Bell,
  Shield,
  Palette,
  Globe,
  Key,
  Link2,
  Plus,
  Trash2,
  CheckCircle,
  Clock,
  AlertCircle,
  Camera,
  Moon,
  Sun,
  Monitor
} from 'lucide-react'
import { GmailIcon, SlackIcon, DiscordIcon } from '@/components/icons/channel-icons'

interface SettingsModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

const connectedChannels = [
  {
    id: 'gmail',
    name: 'Gmail',
    icon: GmailIcon,
    email: 'user@gmail.com',
    status: 'connected' as const,
    lastSync: '2 minutes ago'
  },
  {
    id: 'slack',
    name: 'Slack',
    icon: SlackIcon,
    workspace: 'Workspace Name',
    status: 'connected' as const,
    lastSync: '5 minutes ago'
  },
  {
    id: 'discord',
    name: 'Discord',
    icon: DiscordIcon,
    username: 'User#1234',
    status: 'syncing' as const,
    lastSync: 'Syncing...'
  }
]

export function SettingsModal({ open, onOpenChange }: SettingsModalProps) {
  const [userData, setUserData] = React.useState({
    name: 'User Name',
    email: 'user@example.com',
    image: '/avatar.png'
  })

  const [preferences, setPreferences] = React.useState({
    theme: 'system',
    notifications: true,
    soundEnabled: true,
    autoSync: true,
    syncInterval: '5',
    ambientMode: 'focus',
    highContrast: false
  })

  React.useEffect(() => {
    const demoUser = localStorage.getItem('demoUser')
    if (demoUser) {
      const parsed = JSON.parse(demoUser)
      setUserData({
        name: parsed.name || 'User Name',
        email: parsed.email || 'user@example.com',
        image: parsed.image || '/avatar.png'
      })
    }
  }, [open])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] p-0">
        <DialogHeader className="p-6 pb-0">
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>
            Manage your account settings, connected channels, and preferences.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="profile" className="flex-1">
          <div className="px-6">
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

          <ScrollArea className="flex-1 max-h-[calc(90vh-200px)]">
            <div className="p-6">
              {/* Profile Tab */}
              <TabsContent value="profile" className="space-y-6">
                <div>
                  <h3 className="text-lg font-medium mb-4">Profile Information</h3>
                  <div className="space-y-4">
                    <div className="flex items-center gap-4">
                      <Avatar className="h-20 w-20 ring-4 ring-background">
                        <AvatarImage src={userData.image} />
                        <AvatarFallback>{userData.name[0]}</AvatarFallback>
                      </Avatar>
                      <Button variant="outline" size="sm" className="gap-2">
                        <Camera className="h-4 w-4" />
                        Change Photo
                      </Button>
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="name">Name</Label>
                      <Input
                        id="name"
                        value={userData.name}
                        onChange={(e) => setUserData({ ...userData, name: e.target.value })}
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        value={userData.email}
                        onChange={(e) => setUserData({ ...userData, email: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                <Separator />

                <div>
                  <h3 className="text-lg font-medium mb-4">Account Settings</h3>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">Language</p>
                        <p className="text-sm text-muted-foreground">Select your preferred language</p>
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
                  <h3 className="text-lg font-medium mb-4">Connected Channels</h3>
                  <div className="space-y-3">
                    {connectedChannels.map((channel) => {
                      const Icon = channel.icon
                      return (
                        <Card key={channel.id} className="p-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="h-10 w-10 rounded-lg bg-accent flex items-center justify-center">
                                <Icon size={20} />
                              </div>
                              <div>
                                <p className="font-medium">{channel.name}</p>
                                <p className="text-sm text-muted-foreground">
                                  {channel.email || channel.workspace || channel.username}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              <div className="text-right">
                                <Badge
                                  variant={channel.status === 'connected' ? 'default' : 'secondary'}
                                  className="gap-1"
                                >
                                  {channel.status === 'connected' ? (
                                    <CheckCircle className="h-3 w-3" />
                                  ) : (
                                    <Clock className="h-3 w-3 animate-spin" />
                                  )}
                                  {channel.status}
                                </Badge>
                                <p className="text-xs text-muted-foreground mt-1">
                                  {channel.lastSync}
                                </p>
                              </div>
                              <Button variant="ghost" size="icon">
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </Card>
                      )
                    })}
                  </div>
                </div>

                <div>
                  <Button className="w-full" variant="outline">
                    <Plus className="h-4 w-4 mr-2" />
                    Add New Channel
                  </Button>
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
                      <Select value={preferences.theme} onValueChange={(value) => setPreferences({ ...preferences, theme: value })}>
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
                      {connectedChannels.map((channel) => {
                        const Icon = channel.icon
                        return (
                          <div key={channel.id} className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <Icon size={16} />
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
                    <Card className="p-4 border-amber-200 bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/20">
                      <div className="flex items-start gap-3">
                        <AlertCircle className="h-5 w-5 text-amber-600 dark:text-amber-400 mt-0.5" />
                        <div>
                          <p className="font-medium text-amber-900 dark:text-amber-100">Demo Account</p>
                          <p className="text-sm text-amber-700 dark:text-amber-300 mt-1">
                            You're using a demo account. Sign in with OAuth to access full security features.
                          </p>
                        </div>
                      </div>
                    </Card>

                    <div className="space-y-4 opacity-50 pointer-events-none">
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
                        <div>
                          <p className="font-medium">API Keys</p>
                          <p className="text-sm text-muted-foreground">Manage API access tokens</p>
                        </div>
                        <Button variant="outline" size="sm">Manage Keys</Button>
                      </div>
                    </div>
                  </div>
                </div>

                <Separator />

                <div>
                  <h3 className="text-lg font-medium mb-4">Privacy</h3>
                  <div className="space-y-4">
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

        <DialogFooter className="p-6 pt-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => {
            // Save settings
            localStorage.setItem('demoUser', JSON.stringify(userData))
            localStorage.setItem('userPreferences', JSON.stringify(preferences))
            onOpenChange(false)
          }}>
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}