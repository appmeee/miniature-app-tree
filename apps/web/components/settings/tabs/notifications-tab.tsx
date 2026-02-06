"use client";

import { useCallback, ChangeEvent } from "react";
import { TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import {
  CuteBellIcon,
  CuteBellOffIcon,
  CuteBellRingIcon,
  CuteVolumeIcon,
  CuteVolumeOffIcon,
  CuteClockIcon,
  CuteAlertIcon,
} from "@/components/icons/cute-icons";
import { useNotifications } from "@/hooks/use-notifications";
import { availableChannels } from "../constants";

export function NotificationsTab() {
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
  } = useNotifications();

  // Memoized handlers for "Notify me about" switches
  const handleAllMessagesChange = useCallback(
    (checked: boolean) => setNotifyFor("allMessages", checked),
    [setNotifyFor],
  );

  const handleDirectMessagesChange = useCallback(
    (checked: boolean) => setNotifyFor("directMessages", checked),
    [setNotifyFor],
  );

  const handleMentionsChange = useCallback(
    (checked: boolean) => setNotifyFor("mentions", checked),
    [setNotifyFor],
  );

  const handlePriorityChange = useCallback(
    (checked: boolean) => setNotifyFor("priority", checked),
    [setNotifyFor],
  );

  // Memoized handlers for Do Not Disturb
  const handleDndEnabledChange = useCallback(
    (checked: boolean) => setDoNotDisturb({ enabled: checked }),
    [setDoNotDisturb],
  );

  const handleDndStartTimeChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) =>
      setDoNotDisturb({ startTime: e.target.value }),
    [setDoNotDisturb],
  );

  const handleDndEndTimeChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) =>
      setDoNotDisturb({ endTime: e.target.value }),
    [setDoNotDisturb],
  );

  // Memoized handler for channel notification toggle
  const handleChannelNotificationChange = useCallback(
    (channelId: string, checked: boolean) =>
      setChannelNotificationEnabled(channelId, checked),
    [setChannelNotificationEnabled],
  );

  return (
    <TabsContent value="notifications" className="space-y-6">
      {/* Permission Banner */}
      {notificationsSupported && notificationPermission !== "granted" && (
        <div
          className={`p-4 rounded-xl border ${
            notificationPermission === "denied"
              ? "bg-destructive/10 border-destructive/20"
              : "bg-primary/10 border-primary/20"
          }`}
        >
          <div className="flex items-start gap-3">
            {notificationPermission === "denied" ? (
              <CuteBellOffIcon className="h-5 w-5 text-destructive mt-0.5" />
            ) : (
              <CuteBellRingIcon className="h-5 w-5 text-primary mt-0.5" />
            )}
            <div className="flex-1">
              <p className="font-medium">
                {notificationPermission === "denied"
                  ? "Notifications Blocked"
                  : "Enable Browser Notifications"}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                {notificationPermission === "denied"
                  ? "You have blocked notifications. Please enable them in your browser settings to receive alerts."
                  : "Get notified when you receive new messages, even when the app is in the background."}
              </p>
              {notificationPermission === "default" && (
                <Button size="sm" className="mt-3" onClick={requestPermission}>
                  <CuteBellIcon className="h-4 w-4 mr-2" />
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
            <CuteAlertIcon className="h-5 w-5 text-muted-foreground mt-0.5" />
            <div>
              <p className="font-medium">Notifications Not Supported</p>
              <p className="text-sm text-muted-foreground mt-1">
                Your browser doesn&apos;t support notifications. Try using a
                modern browser like Chrome, Firefox, or Safari.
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
              <CuteBellIcon className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="font-medium">Enable Notifications</p>
                <p className="text-sm text-muted-foreground">
                  Receive notifications for new messages
                </p>
              </div>
            </div>
            <Switch
              checked={notificationPrefs.enabled}
              onCheckedChange={setNotificationsEnabled}
              disabled={notificationPermission !== "granted"}
            />
          </div>

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {notificationPrefs.soundEnabled ? (
                <CuteVolumeIcon className="h-5 w-5 text-muted-foreground" />
              ) : (
                <CuteVolumeOffIcon className="h-5 w-5 text-muted-foreground" />
              )}
              <div>
                <p className="font-medium">Notification Sound</p>
                <p className="text-sm text-muted-foreground">
                  Play a sound when notifications arrive
                </p>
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
                onCheckedChange={handleAllMessagesChange}
                disabled={!notificationPrefs.enabled}
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">Direct messages</span>
              <Switch
                checked={notificationPrefs.notifyFor.directMessages}
                onCheckedChange={handleDirectMessagesChange}
                disabled={!notificationPrefs.enabled}
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">Mentions</span>
              <Switch
                checked={notificationPrefs.notifyFor.mentions}
                onCheckedChange={handleMentionsChange}
                disabled={!notificationPrefs.enabled}
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm">Priority messages</span>
              <Switch
                checked={notificationPrefs.notifyFor.priority}
                onCheckedChange={handlePriorityChange}
                disabled={!notificationPrefs.enabled}
              />
            </div>
          </div>

          <Separator />

          <div>
            <div className="flex items-center gap-3 mb-4">
              <CuteClockIcon className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="font-medium">Do Not Disturb</p>
                <p className="text-sm text-muted-foreground">
                  Pause notifications during specific hours
                </p>
              </div>
              <div className="ml-auto">
                <Switch
                  checked={notificationPrefs.doNotDisturb.enabled}
                  onCheckedChange={handleDndEnabledChange}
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
                    onChange={handleDndStartTimeChange}
                    className="bg-background border rounded px-2 py-1 text-sm"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-muted-foreground">to</span>
                  <input
                    type="time"
                    value={notificationPrefs.doNotDisturb.endTime}
                    onChange={handleDndEndTimeChange}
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
              const Icon = channel.icon;
              const isEnabled = notificationPrefs.channels[channel.id] ?? true;
              return (
                <div
                  key={channel.id}
                  className="flex items-center justify-between"
                >
                  <div className="flex items-center gap-2">
                    <Icon className="h-4 w-4" />
                    <span className="text-sm">{channel.name}</span>
                  </div>
                  <Switch
                    checked={isEnabled}
                    onCheckedChange={(checked) =>
                      handleChannelNotificationChange(channel.id, checked)
                    }
                    disabled={!notificationPrefs.enabled}
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </TabsContent>
  );
}
