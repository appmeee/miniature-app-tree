"use client";

import { useState, useCallback, useEffect, useRef, useMemo } from "react";
import type { NudgeVariant } from "@/lib/autocomplete";

// =============================================================================
// TYPES
// =============================================================================

/**
 * Configuration for nudge fatigue controls.
 */
export interface NudgeFatigueConfig {
  /** Cooldown period between nudges for the same thread (minutes) */
  perThreadCooldownMinutes: number;

  /** Maximum nudges allowed per session */
  maxNudgesPerSession: number;

  /** Maximum nudges allowed per hour */
  maxNudgesPerHour: number;

  /** Number of dismissals before auto-disabling a nudge type */
  dismissalThresholdToDisable: number;

  /** Nudge types that users can manually disable */
  userDisableableTypes: NudgeVariant[];
}

/**
 * Default configuration values.
 */
export const DEFAULT_NUDGE_FATIGUE_CONFIG: NudgeFatigueConfig = {
  perThreadCooldownMinutes: 5,
  maxNudgesPerSession: 20,
  maxNudgesPerHour: 5,
  dismissalThresholdToDisable: 3,
  userDisableableTypes: [
    "missing_element",
    "confirm_assumption",
    "tone_drift",
    "slot_needed",
  ],
};

/**
 * Reason for nudge dismissal.
 */
export type NudgeDismissalReason =
  | "user_dismissed"
  | "user_clicked_away"
  | "timeout"
  | "replaced_by_new_nudge"
  | "navigation"
  | "other";

/**
 * Action taken on a nudge.
 */
export type NudgeActionType =
  | "accepted"
  | "applied_suggestion"
  | "provided_input"
  | "show_options"
  | "corrected";

/**
 * Record of a nudge display event.
 */
interface NudgeDisplayRecord {
  threadId: string;
  nudgeType: NudgeVariant;
  timestamp: number;
}

/**
 * Record of a nudge dismissal event.
 */
interface NudgeDismissalRecord {
  threadId: string;
  nudgeType: NudgeVariant;
  reason: NudgeDismissalReason;
  timestamp: number;
}

/**
 * Record of a nudge action event.
 */
interface NudgeActionRecord {
  threadId: string;
  nudgeType: NudgeVariant;
  action: NudgeActionType;
  timestamp: number;
}

/**
 * Per-nudge-type statistics.
 */
interface NudgeTypeStats {
  shown: number;
  dismissed: number;
  actioned: number;
  dismissalRate: number;
  actionRate: number;
}

/**
 * Overall nudge statistics.
 */
export interface NudgeStats {
  /** Total nudges shown this session */
  totalShownThisSession: number;

  /** Total nudges shown in the last hour */
  totalShownLastHour: number;

  /** Nudges shown by type */
  byType: Record<NudgeVariant, NudgeTypeStats>;

  /** Nudge types disabled by user */
  disabledTypes: NudgeVariant[];

  /** Nudge types auto-disabled from dismissals */
  autoDisabledTypes: NudgeVariant[];

  /** Session start timestamp */
  sessionStartedAt: number;

  /** Dismissal counts by type (for threshold tracking) */
  dismissalCountsByType: NudgeVariantCounts;
}

/**
 * localStorage key for persisted data.
 */
const STORAGE_KEY = "nudge-fatigue-settings";
const SESSION_KEY = "nudge-fatigue-session";

/**
 * Partial record of nudge variant to number (counts).
 * Using Partial since not all types may have been encountered yet.
 */
export type NudgeVariantCounts = Partial<Record<NudgeVariant, number>>;

/**
 * Structure of persisted settings (survives sessions).
 */
interface PersistedSettings {
  /** Nudge types manually disabled by user */
  userDisabledTypes: NudgeVariant[];

  /** Nudge types auto-disabled from repeated dismissals */
  autoDisabledTypes: NudgeVariant[];

  /** Cumulative dismissal counts for auto-disable threshold tracking */
  cumulativeDismissalCounts: NudgeVariantCounts;
}

/**
 * Structure of session data (resets on new session).
 */
interface SessionData {
  sessionId: string;
  startedAt: number;
  displayRecords: NudgeDisplayRecord[];
  dismissalRecords: NudgeDismissalRecord[];
  actionRecords: NudgeActionRecord[];
}

// =============================================================================
// HELPER FUNCTIONS
// =============================================================================

/**
 * Generate a unique session ID.
 */
function generateSessionId(): string {
  return `session_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
}

/**
 * Create empty default persisted settings.
 */
function createDefaultPersistedSettings(): PersistedSettings {
  return {
    userDisabledTypes: [],
    autoDisabledTypes: [],
    cumulativeDismissalCounts: {},
  };
}

/**
 * Load persisted settings from localStorage.
 */
function loadPersistedSettings(): PersistedSettings {
  if (typeof window === "undefined") {
    return createDefaultPersistedSettings();
  }

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored) as PersistedSettings;
      return {
        userDisabledTypes: parsed.userDisabledTypes ?? [],
        autoDisabledTypes: parsed.autoDisabledTypes ?? [],
        cumulativeDismissalCounts: parsed.cumulativeDismissalCounts ?? {},
      };
    }
  } catch {
    // Ignore parse errors, return defaults
  }

  return createDefaultPersistedSettings();
}

/**
 * Save persisted settings to localStorage.
 */
function savePersistedSettings(settings: PersistedSettings): void {
  if (typeof window === "undefined") return;

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Load session data from sessionStorage.
 */
function loadSessionData(): SessionData | null {
  if (typeof window === "undefined") return null;

  try {
    const stored = sessionStorage.getItem(SESSION_KEY);
    if (stored) {
      return JSON.parse(stored) as SessionData;
    }
  } catch {
    // Ignore parse errors
  }

  return null;
}

/**
 * Save session data to sessionStorage.
 */
function saveSessionData(data: SessionData): void {
  if (typeof window === "undefined") return;

  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage errors
  }
}

/**
 * Initialize or restore session data.
 */
function initializeSessionData(): SessionData {
  const existing = loadSessionData();
  if (existing) {
    return existing;
  }

  return {
    sessionId: generateSessionId(),
    startedAt: Date.now(),
    displayRecords: [],
    dismissalRecords: [],
    actionRecords: [],
  };
}

// =============================================================================
// HOOK
// =============================================================================

export interface UseNudgeFatigueOptions {
  config?: Partial<NudgeFatigueConfig>;
}

export interface UseNudgeFatigueReturn {
  /** Check if a nudge can be shown for a given thread and type */
  canShowNudge: (threadId: string, nudgeType: NudgeVariant) => boolean;

  /** Track that a nudge was shown */
  trackNudgeShown: (threadId: string, nudgeType: NudgeVariant) => void;

  /** Track that a nudge was dismissed */
  trackNudgeDismissed: (
    threadId: string,
    nudgeType: NudgeVariant,
    reason: NudgeDismissalReason,
  ) => void;

  /** Track that a nudge was actioned */
  trackNudgeActioned: (
    threadId: string,
    nudgeType: NudgeVariant,
    action: NudgeActionType,
  ) => void;

  /** Manually disable a nudge type */
  disableNudgeType: (nudgeType: NudgeVariant) => void;

  /** Re-enable a previously disabled nudge type */
  enableNudgeType: (nudgeType: NudgeVariant) => void;

  /** Check if a nudge type is disabled */
  isNudgeTypeDisabled: (nudgeType: NudgeVariant) => boolean;

  /** Get analytics and statistics */
  getNudgeStats: () => NudgeStats;

  /** Reset all session counters (call on new session) */
  resetSession: () => void;

  /** Clear all persisted settings */
  clearAllSettings: () => void;
}

export function useNudgeFatigue(
  options: UseNudgeFatigueOptions = {},
): UseNudgeFatigueReturn {
  const config: NudgeFatigueConfig = useMemo(
    () => ({
      ...DEFAULT_NUDGE_FATIGUE_CONFIG,
      ...options.config,
    }),
    [options.config],
  );

  // Persisted settings (survives sessions)
  const [persistedSettings, setPersistedSettings] = useState<PersistedSettings>(
    loadPersistedSettings,
  );

  // Session data (resets on new session)
  const [sessionData, setSessionData] = useState<SessionData>(
    initializeSessionData,
  );

  // Track last nudge per thread for cooldown
  const lastNudgeByThread = useRef<Map<string, NudgeDisplayRecord>>(new Map());

  // Persist settings whenever they change
  useEffect(() => {
    savePersistedSettings(persistedSettings);
  }, [persistedSettings]);

  // Persist session data whenever it changes
  useEffect(() => {
    saveSessionData(sessionData);
  }, [sessionData]);

  // Build thread cooldown map from session data on mount
  useEffect(() => {
    const map = new Map<string, NudgeDisplayRecord>();
    for (const record of sessionData.displayRecords) {
      const existing = map.get(record.threadId);
      if (!existing || record.timestamp > existing.timestamp) {
        map.set(record.threadId, record);
      }
    }
    lastNudgeByThread.current = map;
  }, [sessionData.displayRecords]);

  /**
   * Check if showing a nudge is allowed.
   */
  const canShowNudge = useCallback(
    (threadId: string, nudgeType: NudgeVariant): boolean => {
      const now = Date.now();

      // Check if nudge type is disabled (user or auto)
      if (
        persistedSettings.userDisabledTypes.includes(nudgeType) ||
        persistedSettings.autoDisabledTypes.includes(nudgeType)
      ) {
        return false;
      }

      // Check per-thread cooldown
      const lastNudge = lastNudgeByThread.current.get(threadId);
      if (lastNudge) {
        const cooldownMs = config.perThreadCooldownMinutes * 60 * 1000;
        if (now - lastNudge.timestamp < cooldownMs) {
          return false;
        }
      }

      // Check per-session cap
      if (sessionData.displayRecords.length >= config.maxNudgesPerSession) {
        return false;
      }

      // Check per-hour cap
      const oneHourAgo = now - 60 * 60 * 1000;
      const nudgesLastHour = sessionData.displayRecords.filter(
        (r) => r.timestamp > oneHourAgo,
      ).length;
      if (nudgesLastHour >= config.maxNudgesPerHour) {
        return false;
      }

      return true;
    },
    [
      config.maxNudgesPerHour,
      config.maxNudgesPerSession,
      config.perThreadCooldownMinutes,
      persistedSettings.autoDisabledTypes,
      persistedSettings.userDisabledTypes,
      sessionData.displayRecords,
    ],
  );

  /**
   * Track that a nudge was displayed.
   */
  const trackNudgeShown = useCallback(
    (threadId: string, nudgeType: NudgeVariant): void => {
      const record: NudgeDisplayRecord = {
        threadId,
        nudgeType,
        timestamp: Date.now(),
      };

      // Update thread cooldown map
      lastNudgeByThread.current.set(threadId, record);

      // Add to session records
      setSessionData((prev) => ({
        ...prev,
        displayRecords: [...prev.displayRecords, record],
      }));
    },
    [],
  );

  /**
   * Track that a nudge was dismissed.
   */
  const trackNudgeDismissed = useCallback(
    (
      threadId: string,
      nudgeType: NudgeVariant,
      reason: NudgeDismissalReason,
    ): void => {
      const record: NudgeDismissalRecord = {
        threadId,
        nudgeType,
        reason,
        timestamp: Date.now(),
      };

      // Add to session records
      setSessionData((prev) => ({
        ...prev,
        dismissalRecords: [...prev.dismissalRecords, record],
      }));

      // Only count user-initiated dismissals toward auto-disable threshold
      if (reason === "user_dismissed" || reason === "user_clicked_away") {
        setPersistedSettings((prev) => {
          const currentCount =
            (prev.cumulativeDismissalCounts[nudgeType] ?? 0) + 1;

          const newCounts = {
            ...prev.cumulativeDismissalCounts,
            [nudgeType]: currentCount,
          };

          // Check if we hit the threshold to auto-disable
          if (
            currentCount >= config.dismissalThresholdToDisable &&
            !prev.autoDisabledTypes.includes(nudgeType)
          ) {
            return {
              ...prev,
              cumulativeDismissalCounts: newCounts,
              autoDisabledTypes: [...prev.autoDisabledTypes, nudgeType],
            };
          }

          return {
            ...prev,
            cumulativeDismissalCounts: newCounts,
          };
        });
      }
    },
    [config.dismissalThresholdToDisable],
  );

  /**
   * Track that a nudge was actioned (user took action).
   */
  const trackNudgeActioned = useCallback(
    (
      threadId: string,
      nudgeType: NudgeVariant,
      action: NudgeActionType,
    ): void => {
      const record: NudgeActionRecord = {
        threadId,
        nudgeType,
        action,
        timestamp: Date.now(),
      };

      // Add to session records
      setSessionData((prev) => ({
        ...prev,
        actionRecords: [...prev.actionRecords, record],
      }));

      // Reset dismissal count for this type when user takes positive action
      setPersistedSettings((prev) => {
        if (
          prev.cumulativeDismissalCounts[nudgeType] &&
          prev.cumulativeDismissalCounts[nudgeType] > 0
        ) {
          return {
            ...prev,
            cumulativeDismissalCounts: {
              ...prev.cumulativeDismissalCounts,
              [nudgeType]: 0,
            },
            // Also re-enable if it was auto-disabled
            autoDisabledTypes: prev.autoDisabledTypes.filter(
              (t) => t !== nudgeType,
            ),
          };
        }
        return prev;
      });
    },
    [],
  );

  /**
   * Manually disable a nudge type.
   */
  const disableNudgeType = useCallback(
    (nudgeType: NudgeVariant): void => {
      if (!config.userDisableableTypes.includes(nudgeType)) {
        return; // Not allowed to disable this type
      }

      setPersistedSettings((prev) => {
        if (prev.userDisabledTypes.includes(nudgeType)) {
          return prev; // Already disabled
        }
        return {
          ...prev,
          userDisabledTypes: [...prev.userDisabledTypes, nudgeType],
        };
      });
    },
    [config.userDisableableTypes],
  );

  /**
   * Re-enable a previously disabled nudge type.
   */
  const enableNudgeType = useCallback((nudgeType: NudgeVariant): void => {
    setPersistedSettings((prev) => ({
      ...prev,
      userDisabledTypes: prev.userDisabledTypes.filter((t) => t !== nudgeType),
      autoDisabledTypes: prev.autoDisabledTypes.filter((t) => t !== nudgeType),
      // Reset dismissal count when re-enabling
      cumulativeDismissalCounts: {
        ...prev.cumulativeDismissalCounts,
        [nudgeType]: 0,
      },
    }));
  }, []);

  /**
   * Check if a nudge type is disabled.
   */
  const isNudgeTypeDisabled = useCallback(
    (nudgeType: NudgeVariant): boolean => {
      return (
        persistedSettings.userDisabledTypes.includes(nudgeType) ||
        persistedSettings.autoDisabledTypes.includes(nudgeType)
      );
    },
    [persistedSettings.autoDisabledTypes, persistedSettings.userDisabledTypes],
  );

  // ==========================================================================
  // PRE-COMPUTED STATS BY TYPE FOR O(1) LOOKUPS
  // ==========================================================================

  /**
   * All nudge types for iteration.
   */
  const allNudgeTypes: NudgeVariant[] = useMemo(
    () => [
      "missing_element",
      "confirm_assumption",
      "tone_drift",
      "slot_needed",
    ],
    [],
  );

  /**
   * Pre-computed counts grouped by nudge type.
   * Avoids repeated O(n) Array.filter() operations on each getNudgeStats call.
   */
  const preComputedStatsByType = useMemo(() => {
    // Initialize counts for each type
    const shownByType = new Map<NudgeVariant, number>();
    const dismissedByType = new Map<NudgeVariant, number>();
    const actionedByType = new Map<NudgeVariant, number>();

    for (const type of allNudgeTypes) {
      shownByType.set(type, 0);
      dismissedByType.set(type, 0);
      actionedByType.set(type, 0);
    }

    // Single pass through display records
    for (const record of sessionData.displayRecords) {
      const current = shownByType.get(record.nudgeType) ?? 0;
      shownByType.set(record.nudgeType, current + 1);
    }

    // Single pass through dismissal records
    for (const record of sessionData.dismissalRecords) {
      const current = dismissedByType.get(record.nudgeType) ?? 0;
      dismissedByType.set(record.nudgeType, current + 1);
    }

    // Single pass through action records
    for (const record of sessionData.actionRecords) {
      const current = actionedByType.get(record.nudgeType) ?? 0;
      actionedByType.set(record.nudgeType, current + 1);
    }

    // Build the stats record
    const byType: Record<NudgeVariant, NudgeTypeStats> = {} as Record<
      NudgeVariant,
      NudgeTypeStats
    >;

    for (const type of allNudgeTypes) {
      const shown = shownByType.get(type) ?? 0;
      const dismissed = dismissedByType.get(type) ?? 0;
      const actioned = actionedByType.get(type) ?? 0;

      byType[type] = {
        shown,
        dismissed,
        actioned,
        dismissalRate: shown > 0 ? dismissed / shown : 0,
        actionRate: shown > 0 ? actioned / shown : 0,
      };
    }

    return byType;
  }, [
    allNudgeTypes,
    sessionData.displayRecords,
    sessionData.dismissalRecords,
    sessionData.actionRecords,
  ]);

  /**
   * Get comprehensive statistics.
   * Uses pre-computed stats for O(1) access instead of filtering on each call.
   */
  const getNudgeStats = useCallback((): NudgeStats => {
    const now = Date.now();
    const oneHourAgo = now - 60 * 60 * 1000;

    const dismissalCountsByType: NudgeVariantCounts = {};
    for (const type of allNudgeTypes) {
      dismissalCountsByType[type] =
        persistedSettings.cumulativeDismissalCounts[type] ?? 0;
    }

    return {
      totalShownThisSession: sessionData.displayRecords.length,
      totalShownLastHour: sessionData.displayRecords.filter(
        (r) => r.timestamp > oneHourAgo,
      ).length,
      byType: preComputedStatsByType,
      disabledTypes: [...persistedSettings.userDisabledTypes],
      autoDisabledTypes: [...persistedSettings.autoDisabledTypes],
      sessionStartedAt: sessionData.startedAt,
      dismissalCountsByType,
    };
  }, [
    allNudgeTypes,
    persistedSettings.autoDisabledTypes,
    persistedSettings.cumulativeDismissalCounts,
    persistedSettings.userDisabledTypes,
    preComputedStatsByType,
    sessionData.displayRecords,
    sessionData.startedAt,
  ]);

  /**
   * Reset session counters (call on new session).
   */
  const resetSession = useCallback((): void => {
    const newSession: SessionData = {
      sessionId: generateSessionId(),
      startedAt: Date.now(),
      displayRecords: [],
      dismissalRecords: [],
      actionRecords: [],
    };

    setSessionData(newSession);
    lastNudgeByThread.current.clear();

    if (typeof window !== "undefined") {
      sessionStorage.removeItem(SESSION_KEY);
      saveSessionData(newSession);
    }
  }, []);

  /**
   * Clear all persisted settings.
   */
  const clearAllSettings = useCallback((): void => {
    const defaultSettings = createDefaultPersistedSettings();

    setPersistedSettings(defaultSettings);

    if (typeof window !== "undefined") {
      localStorage.removeItem(STORAGE_KEY);
    }

    resetSession();
  }, [resetSession]);

  return {
    canShowNudge,
    trackNudgeShown,
    trackNudgeDismissed,
    trackNudgeActioned,
    disableNudgeType,
    enableNudgeType,
    isNudgeTypeDisabled,
    getNudgeStats,
    resetSession,
    clearAllSettings,
  };
}

export default useNudgeFatigue;
