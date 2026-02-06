"use client";

import { useEffect } from "react";
import { useMatrixCore } from "./core-provider";
import { useElectronNotifications } from "@/hooks/use-electron";
import type { NewMessageNotification } from "./types";

/**
 * Component that connects Matrix message events to Electron notifications.
 * Must be rendered inside MatrixCoreProvider and when running in Electron.
 */
export function NotificationConnector() {
  const { onNewMessageNotification } = useMatrixCore();
  const { isAvailable, isSupported, preferences, showMessageNotification } =
    useElectronNotifications();

  useEffect(() => {
    // Don't register if not in Electron or notifications not supported
    if (!isAvailable || !isSupported) {
      console.log(
        "[Notifications] Not available (isAvailable:",
        isAvailable,
        ", isSupported:",
        isSupported,
        ")",
      );
      return;
    }

    // Don't register if notifications are disabled
    if (preferences && !preferences.enabled) {
      console.log("[Notifications] Disabled in preferences");
      return;
    }

    console.log("[Notifications] Registering notification callback");

    // Register notification handler
    onNewMessageNotification((notification: NewMessageNotification) => {
      console.log("[Notifications] New message notification:", notification);

      // Check DND settings
      if (preferences?.doNotDisturb?.enabled) {
        const now = new Date();
        const currentTime = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;
        const { startTime, endTime } = preferences.doNotDisturb;

        // Check if current time is within DND window
        if (startTime && endTime) {
          if (startTime <= endTime) {
            // Normal range (e.g., 22:00 to 06:00 doesn't wrap)
            if (currentTime >= startTime && currentTime <= endTime) {
              console.log("[Notifications] In DND window, skipping");
              return;
            }
          } else {
            // Wrapping range (e.g., 22:00 to 06:00 wraps around midnight)
            if (currentTime >= startTime || currentTime <= endTime) {
              console.log("[Notifications] In DND window, skipping");
              return;
            }
          }
        }
      }

      // Check channel-specific settings
      const channelType = notification.bridgeType?.toUpperCase() || "MATRIX";
      if (
        preferences?.channels &&
        preferences.channels[channelType] === false
      ) {
        console.log("[Notifications] Channel disabled:", channelType);
        return;
      }

      // Check notifyFor preferences
      // These settings allow users to filter which messages trigger notifications
      const notifyFor = preferences?.notifyFor;
      if (notifyFor && !notifyFor.allMessages) {
        // If allMessages is disabled, check specific conditions
        const shouldNotify =
          (notification.isMention && notifyFor.mentions) ||
          (notification.isDirectMessage && notifyFor.directMessages);

        if (!shouldNotify) {
          console.log("[Notifications] Filtered by notifyFor settings:", {
            isMention: notification.isMention,
            isDirectMessage: notification.isDirectMessage,
            mentionsEnabled: notifyFor.mentions,
            directMessagesEnabled: notifyFor.directMessages,
          });
          return;
        }
      }

      // Determine sender name
      const senderName =
        notification.senderDisplayName ||
        notification.sender.split(":")[0].replace("@", "");
      const displayName = notification.roomName
        ? `${senderName} in ${notification.roomName}`
        : senderName;

      // Truncate message for notification
      const message =
        notification.content.length > 150
          ? notification.content.substring(0, 147) + "..."
          : notification.content;

      // Show the notification
      showMessageNotification({
        senderName: displayName,
        message,
        conversationId: notification.roomId,
        channelType,
      }).catch((err) => {
        console.error("[Notifications] Failed to show notification:", err);
      });
    });

    // Cleanup: unregister on unmount
    return () => {
      onNewMessageNotification(null);
    };
  }, [
    isAvailable,
    isSupported,
    preferences,
    onNewMessageNotification,
    showMessageNotification,
  ]);

  // This component doesn't render anything
  return null;
}
