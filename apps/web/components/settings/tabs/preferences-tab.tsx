"use client"

import React from 'react'
import { TabsContent } from '@/components/ui/tabs'
import { Switch } from '@/components/ui/switch'
import { Separator } from '@/components/ui/separator'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  CuteSunIcon,
  CuteMoonIcon,
  CuteMonitorIcon,
} from '@/components/icons/cute-icons'
import { useTheme } from 'next-themes'

export function PreferencesTab() {
  const { theme, setTheme } = useTheme()

  const [preferences, setPreferences] = React.useState({
    soundEnabled: true,
    autoSync: true,
    syncInterval: '5',
    ambientMode: 'focus',
    highContrast: false,
  })

  return (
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
                    <CuteSunIcon className="h-4 w-4" />
                    Light
                  </div>
                </SelectItem>
                <SelectItem value="dark">
                  <div className="flex items-center gap-2">
                    <CuteMoonIcon className="h-4 w-4" />
                    Dark
                  </div>
                </SelectItem>
                <SelectItem value="system">
                  <div className="flex items-center gap-2">
                    <CuteMonitorIcon className="h-4 w-4" />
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
            <Select
              value={preferences.ambientMode}
              onValueChange={(value) => setPreferences({ ...preferences, ambientMode: value })}
            >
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
              onCheckedChange={(checked) =>
                setPreferences({ ...preferences, highContrast: checked })
              }
            />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Sound Effects</p>
              <p className="text-sm text-muted-foreground">Play sounds for actions</p>
            </div>
            <Switch
              checked={preferences.soundEnabled}
              onCheckedChange={(checked) =>
                setPreferences({ ...preferences, soundEnabled: checked })
              }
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
  )
}
