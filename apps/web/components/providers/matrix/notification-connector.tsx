"use client";

import { useEffect, useRef } from "react";
import { useMatrixCore } from "./core-provider";
import { useElectronNotifications } from "@/hooks/use-electron";
import { notificationService } from "@/lib/notifications";
import type { NewMessageNotification } from "./types";

/**
 * Connects Matrix message events to desktop notifications.
 * Uses Electron notifications when available, falls back to browser Web Notifications API.
 */
export function NotificationConnector() {
  const { onNewMessageNotification } = useMatrixCore();
  const electron = useElectronNotifications();
  const permissionRequested = useRef(false);

  useEffect(() => {
    const useElectron = electron.isAvailable && electron.isSupported;
    const useBrowser = !useElectron && notificationService.isSupported();

    if (!useElectron && !useBrowser) {
      console.log("[Notifications] No notification backend available");
      return;
    }

    // Request browser notification permission once
    if (useBrowser && !permissionRequested.current) {
      permissionRequested.current = true;
      if (notificationService.getPermission() === "default") {
        notificationService.requestPermission();
      }
    }

    // Check Electron preferences
    if (useElectron && electron.preferences && !electron.preferences.enabled) {
      console.log("[Notifications] Disabled in Electron preferences");
      return;
    }

    console.log(
      "[Notifications] Registering callback (backend:",
      useElectron ? "electron" : "browser",
      ")",
    );

    onNewMessageNotification((notification: NewMessageNotification) => {
      // Shared filtering logic for DND
      const preferences = useElectron
        ? electron.preferences
        : {
            enabled: notificationService.getPreferences().enabled,
            doNotDisturb: notificationService.getPreferences().doNotDisturb,
            channels: notificationService.getPreferences().channels,
            notifyFor: notificationService.getPreferences().notifyFor,
          };

      if (preferences?.doNotDisturb?.enabled) {
        const now = new Date();
        const currentTime = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}`;
        const { startTime, endTime } = preferences.doNotDisturb;

        if (startTime && endTime) {
          if (startTime <= endTime) {
            if (currentTime >= startTime && currentTime <= endTime) return;
          } else {
            if (currentTime >= startTime || currentTime <= endTime) return;
          }
        }
      }

      // Channel-specific filter
      const channelType = notification.bridgeType?.toUpperCase() || "MATRIX";
      if (
        preferences?.channels &&
        preferences.channels[channelType] === false
      ) {
        return;
      }

      // notifyFor filter
      const notifyFor = preferences?.notifyFor;
      if (notifyFor && !notifyFor.allMessages) {
        const shouldNotify =
          (notification.isMention && notifyFor.mentions) ||
          (notification.isDirectMessage && notifyFor.directMessages);
        if (!shouldNotify) return;
      }

      // Build display strings
      const senderName =
        notification.senderDisplayName ||
        notification.sender.split(":")[0].replace("@", "");
      const displayName = notification.roomName
        ? `${senderName} in ${notification.roomName}`
        : senderName;
      const message =
        notification.content.length > 150
          ? notification.content.substring(0, 147) + "..."
          : notification.content;

      if (useElectron) {
        electron
          .showMessageNotification({
            senderName: displayName,
            message,
            conversationId: notification.roomId,
            channelType,
          })
          .catch((err) => {
            console.error("[Notifications] Electron notification failed:", err);
          });
      } else {
        notificationService
          .showMessageNotification({
            senderName: displayName,
            message,
            conversationId: notification.roomId,
            channelType,
          })
          .catch((err) => {
            console.error("[Notifications] Browser notification failed:", err);
          });
      }
    });

    return () => {
      onNewMessageNotification(null);
    };
  }, [
    electron.isAvailable,
    electron.isSupported,
    electron.preferences,
    electron.showMessageNotification,
    onNewMessageNotification,
  ]);

  return null;
}
