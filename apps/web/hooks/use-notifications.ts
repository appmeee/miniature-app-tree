"use client";

import { useState, useEffect, useCallback } from "react";
import {
  notificationService,
  type NotificationPermission,
  type NotificationPreferences,
  type NotificationOptions,
} from "@/lib/notifications/notification-service";

export interface UseNotificationsReturn {
  // Permission state
  permission: NotificationPermission;
  isSupported: boolean;
  isEnabled: boolean;

  // Actions
  requestPermission: () => Promise<NotificationPermission>;
  showNotification: (
    options: NotificationOptions,
  ) => Promise<Notification | null>;
  showMessageNotification: (params: {
    senderName: string;
    message: string;
    channelType: string;
    conversationId: string;
    avatar?: string;
  }) => Promise<Notification | null>;

  // Preferences
  preferences: NotificationPreferences;
  setEnabled: (enabled: boolean) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setChannelEnabled: (channelType: string, enabled: boolean) => void;
  setNotifyFor: (
    key: keyof NotificationPreferences["notifyFor"],
    value: boolean,
  ) => void;
  setDoNotDisturb: (
    updates: Partial<NotificationPreferences["doNotDisturb"]>,
  ) => void;
  resetPreferences: () => void;
}

export function useNotifications(): UseNotificationsReturn {
  const [permission, setPermission] =
    useState<NotificationPermission>("default");
  const [preferences, setPreferences] = useState<NotificationPreferences>(
    notificationService.getPreferences(),
  );
  const [isSupported, setIsSupported] = useState(false);

  // Initialize on mount
  useEffect(() => {
    setIsSupported(notificationService.isSupported());
    setPermission(notificationService.getPermission());
    setPreferences(notificationService.getPreferences());
  }, []);

  // Request permission
  const requestPermission = useCallback(async () => {
    const result = await notificationService.requestPermission();
    setPermission(result);
    return result;
  }, []);

  // Show notification
  const showNotification = useCallback(async (options: NotificationOptions) => {
    return notificationService.show(options);
  }, []);

  // Show message notification
  const showMessageNotification = useCallback(
    async (params: {
      senderName: string;
      message: string;
      channelType: string;
      conversationId: string;
      avatar?: string;
    }) => {
      return notificationService.showMessageNotification(params);
    },
    [],
  );

  // Update preferences and sync state
  const updatePreferences = useCallback(
    (updates: Partial<NotificationPreferences>) => {
      notificationService.setPreferences(updates);
      setPreferences(notificationService.getPreferences());
    },
    [],
  );

  // Preference setters
  const setEnabled = useCallback(
    (enabled: boolean) => {
      updatePreferences({ enabled });
    },
    [updatePreferences],
  );

  const setSoundEnabled = useCallback(
    (soundEnabled: boolean) => {
      updatePreferences({ soundEnabled });
    },
    [updatePreferences],
  );

  const setChannelEnabled = useCallback(
    (channelType: string, enabled: boolean) => {
      notificationService.setChannelEnabled(channelType, enabled);
      setPreferences(notificationService.getPreferences());
    },
    [],
  );

  const setNotifyFor = useCallback(
    (key: keyof NotificationPreferences["notifyFor"], value: boolean) => {
      updatePreferences({
        notifyFor: {
          ...preferences.notifyFor,
          [key]: value,
        },
      });
    },
    [preferences.notifyFor, updatePreferences],
  );

  const setDoNotDisturb = useCallback(
    (updates: Partial<NotificationPreferences["doNotDisturb"]>) => {
      updatePreferences({
        doNotDisturb: {
          ...preferences.doNotDisturb,
          ...updates,
        },
      });
    },
    [preferences.doNotDisturb, updatePreferences],
  );

  const resetPreferences = useCallback(() => {
    notificationService.resetPreferences();
    setPreferences(notificationService.getPreferences());
  }, []);

  return {
    permission,
    isSupported,
    isEnabled: permission === "granted" && preferences.enabled,
    requestPermission,
    showNotification,
    showMessageNotification,
    preferences,
    setEnabled,
    setSoundEnabled,
    setChannelEnabled,
    setNotifyFor,
    setDoNotDisturb,
    resetPreferences,
  };
}
