"use client";

import { useState, useEffect, useCallback } from "react";
import { HOOK_ERROR_CODES } from "./error-codes";

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

export interface CustomLabel {
  name: string;
  prompt: string;
  color: string;
}

export interface NotificationPreferences {
  enabled: boolean;
  soundEnabled: boolean;
  notifyFor: {
    allMessages: boolean;
    directMessages: boolean;
    mentions: boolean;
    priority: boolean;
  };
  doNotDisturb: {
    enabled: boolean;
    startTime: string; // HH:MM format
    endTime: string;
  };
  channels: Record<string, boolean>;
}

export interface PrivacySettings {
  readReceipts: boolean;
  dataCollection: boolean;
  messageHistory: number; // days, 0 = forever
}

export interface UserPreferences {
  id: string;
  userId: string;
  createdAt: string;
  updatedAt: string;

  // ─────────────────────────────────────────────────────────────────────────
  // APP-WIDE PREFERENCES
  // ─────────────────────────────────────────────────────────────────────────

  // Appearance
  theme: "light" | "dark" | "system";
  ambientMode: "flow" | "focus" | "zen";
  highContrast: boolean;

  // Sound & Sync
  soundEnabled: boolean;
  autoSync: boolean;
  syncInterval: number; // minutes

  // Localization
  language: string | null; // Locale code (e.g., "en", "es")
  timezone: string | null; // IANA format (e.g., "America/Los_Angeles")

  // Notification & Privacy
  notificationPreferences: NotificationPreferences | null;
  privacySettings: PrivacySettings | null;

  // ─────────────────────────────────────────────────────────────────────────
  // EMAIL AUTOMATION
  // ─────────────────────────────────────────────────────────────────────────

  // Auto Bcc
  autoBccEnabled: boolean;
  autoBccEmail: string | null;
  autoBccExcludeDomains: string[];
  autoBccExcludeEmails: string[];

  // Auto Labels - Built-in
  autoLabelsEnabled: boolean;
  autoLabelMarketing: boolean;
  autoLabelNews: boolean;
  autoLabelPitch: boolean;
  autoLabelSocial: boolean;

  // Auto Labels - Custom
  customLabels: CustomLabel[] | null;

  // Auto Reminders
  autoRemindersEnabled: boolean;
  defaultReminderDays: number;

  // Auto Drafts
  autoDraftsEnabled: boolean;
  autoDraftStyle: "professional" | "casual" | "formal";
  autoDraftSignature: string | null;
  autoDraftSignatureId: string | null;
  signatureStyle: "minimal" | "professional" | "creative";
}

type PreferencesUpdate = Partial<
  Omit<UserPreferences, "id" | "userId" | "createdAt" | "updatedAt">
>;

export function usePreferences() {
  const [preferences, setPreferences] = useState<UserPreferences | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Fetch preferences with AbortController for cleanup
  const fetchPreferences = useCallback(async (signal?: AbortSignal) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/preferences", { signal });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || HOOK_ERROR_CODES.PREFERENCES.FETCH_FAILED,
        );
      }

      setPreferences(data.preferences);
    } catch (err) {
      // Ignore abort errors (component unmounted)
      if (err instanceof Error && err.name === "AbortError") return;
      setError(
        err instanceof Error
          ? err.message
          : HOOK_ERROR_CODES.PREFERENCES.FETCH_FAILED,
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Update preferences
  const updatePreferences = useCallback(async (updates: PreferencesUpdate) => {
    setIsSaving(true);
    setError(null);

    try {
      const response = await fetch("/api/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || HOOK_ERROR_CODES.PREFERENCES.UPDATE_FAILED,
        );
      }

      setPreferences(data.preferences);
      return data.preferences;
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : HOOK_ERROR_CODES.PREFERENCES.UPDATE_FAILED;
      setError(message);
      throw err;
    } finally {
      setIsSaving(false);
    }
  }, []);

  // Load preferences on mount with cleanup
  useEffect(() => {
    const controller = new AbortController();
    fetchPreferences(controller.signal);
    return () => controller.abort();
  }, [fetchPreferences]);

  return {
    preferences,
    isLoading,
    error,
    isSaving,
    updatePreferences,
    refetch: fetchPreferences,
  };
}
