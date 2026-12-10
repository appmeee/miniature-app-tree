"use client";

import { useCallback, ChangeEvent } from "react";
import { TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import {
  CuteBellIcon,
  CuteBellOffIcon,
  CuteBellRingIcon,
  CuteAlertIcon,
} from "@/components/icons/cute-icons";
import { useNotifications } from "@/hooks/use-notifications";
import { availableChannels } from "../constants";
import { SettingsRow } from "../settings-row";
import { SettingsSection } from "../settings-section";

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
  const handleChannelNotificationChange = useCallback(
    (channelId: string, checked: boolean) =>
      setChannelNotificationEnabled(channelId, checked),
    [setChannelNotificationEnabled],
  );

  return (
    <TabsContent value="notifications" className="space-y-8">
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

      <SettingsSection title="Notification Preferences">
        <SettingsRow
          label="Enable Notifications"
          description="Receive notifications for new messages"
        >
          <Switch
            checked={notificationPrefs.enabled}
            onCheckedChange={setNotificationsEnabled}
            disabled={notificationPermission !== "granted"}
          />
        </SettingsRow>

        <SettingsRow
          label="Notification Sound"
          description="Play a sound when notifications arrive"
        >
          <Switch
            checked={notificationPrefs.soundEnabled}
            onCheckedChange={setNotificationSoundEnabled}
            disabled={!notificationPrefs.enabled}
          />
        </SettingsRow>
      </SettingsSection>

      <SettingsSection title="Notify me about">
        <SettingsRow label="All messages">
          <Switch
            checked={notificationPrefs.notifyFor.allMessages}
            onCheckedChange={handleAllMessagesChange}
            disabled={!notificationPrefs.enabled}
          />
        </SettingsRow>
        <SettingsRow label="Direct messages">
          <Switch
            checked={notificationPrefs.notifyFor.directMessages}
            onCheckedChange={handleDirectMessagesChange}
            disabled={!notificationPrefs.enabled}
          />
        </SettingsRow>
        <SettingsRow label="Mentions">
          <Switch
            checked={notificationPrefs.notifyFor.mentions}
            onCheckedChange={handleMentionsChange}
            disabled={!notificationPrefs.enabled}
          />
        </SettingsRow>
        <SettingsRow label="Priority messages">
          <Switch
            checked={notificationPrefs.notifyFor.priority}
            onCheckedChange={handlePriorityChange}
            disabled={!notificationPrefs.enabled}
          />
        </SettingsRow>
      </SettingsSection>

      <SettingsSection title="Do Not Disturb">
        <SettingsRow
          label="Pause notifications"
          description="Pause notifications during specific hours"
        >
          <Switch
            checked={notificationPrefs.doNotDisturb.enabled}
            onCheckedChange={handleDndEnabledChange}
            disabled={!notificationPrefs.enabled}
          />
        </SettingsRow>
        {notificationPrefs.doNotDisturb.enabled && (
          <div className="flex flex-wrap items-center gap-4 py-3">
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              From
              <Input
                type="time"
                value={notificationPrefs.doNotDisturb.startTime}
                onChange={handleDndStartTimeChange}
                className="w-32"
              />
            </label>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              to
              <Input
                type="time"
                value={notificationPrefs.doNotDisturb.endTime}
                onChange={handleDndEndTimeChange}
                className="w-32"
              />
            </label>
          </div>
        )}
      </SettingsSection>

      <SettingsSection title="Notification channels">
        {availableChannels.map((channel) => {
          const Icon = channel.icon;
          const isEnabled = notificationPrefs.channels[channel.id] ?? true;
          return (
            <SettingsRow
              key={channel.id}
              label={
                <span className="flex items-center gap-2">
                  <Icon className="h-4 w-4 shrink-0" />
                  {channel.name}
                </span>
              }
            >
              <Switch
                checked={isEnabled}
                onCheckedChange={(checked) =>
                  handleChannelNotificationChange(channel.id, checked)
                }
                disabled={!notificationPrefs.enabled}
              />
            </SettingsRow>
          );
        })}
      </SettingsSection>
    </TabsContent>
  );
}
