"use client"

import { TabsContent } from '@/components/ui/tabs'
import { Separator } from '@/components/ui/separator'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { CuteGlobeIcon } from '@/components/icons/cute-icons'
import { LocaleSwitcher } from '@/components/i18n/locale-switcher'
import { useSession } from 'next-auth/react'

export function ProfileTab() {
  const { data: session } = useSession()

  const userData = {
    name: session?.user?.name || '',
    email: session?.user?.email || '',
    image: session?.user?.image || '',
  }

  return (
    <TabsContent value="profile" className="space-y-6">
      <div>
        <h3 className="text-lg font-medium mb-4">Profile Information</h3>
        <div className="space-y-4">
          <div className="flex items-center gap-4">
            <Avatar className="h-20 w-20 ring-4 ring-background">
              {userData.image && <AvatarImage src={userData.image} />}
              <AvatarFallback className="text-2xl">
                {userData.name?.[0]?.toUpperCase() ||
                  userData.email?.[0]?.toUpperCase() ||
                  'U'}
              </AvatarFallback>
            </Avatar>
            <div className="space-y-1">
              <p className="text-lg font-medium">
                {userData.name || userData.email?.split('@')[0] || 'User'}
              </p>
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
              <CuteGlobeIcon className="h-5 w-5 text-muted-foreground" />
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
  )
}
