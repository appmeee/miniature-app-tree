'use client';

import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import type { NudgeVariant } from '@/lib/autocomplete';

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
    'missing_element',
    'confirm_assumption',
    'tone_drift',
    'slot_needed',
  ],
};

/**
 * Reason for nudge dismissal.
 */
export type NudgeDismissalReason =
  | 'user_dismissed'
  | 'user_clicked_away'
  | 'timeout'
  | 'replaced_by_new_nudge'
  | 'navigation'
  | 'other';

/**
 * Nudge component's dismiss reason type (from nudge.tsx).
 * Used to map between component-level and hook-level reason types.
 */
export type NudgeComponentDismissReason = 'timeout' | 'escape' | 'click_outside' | 'action';

/**
 * Maps Nudge component dismiss reasons to fatigue tracking reasons.
 * Call this when bridging Nudge's onDismiss callback to trackNudgeDismissed.
 */
export function mapDismissReason(componentReason: NudgeComponentDismissReason): NudgeDismissalReason {
  switch (componentReason) {
    case 'timeout':
      return 'timeout';
    case 'escape':
      return 'user_dismissed';
    case 'click_outside':
      return 'user_clicked_away';
    case 'action':
      // Action taken means the nudge served its purpose, not really a dismissal
      return 'other';
    default:
      return 'other';
  }
}

/**
 * Action taken on a nudge.
 */
export type NudgeActionType =
  | 'accepted'
  | 'applied_suggestion'
  | 'provided_input'
  | 'show_options'
  | 'corrected';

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
const STORAGE_KEY = 'nudge-fatigue-settings';
const SESSION_KEY = 'nudge-fatigue-session';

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
  if (typeof window === 'undefined') {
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
  if (typeof window === 'undefined') return;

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
  if (typeof window === 'undefined') return null;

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
  if (typeof window === 'undefined') return;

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
    reason: NudgeDismissalReason
  ) => void;

  /** Track that a nudge was actioned */
  trackNudgeActioned: (
    threadId: string,
    nudgeType: NudgeVariant,
    action: NudgeActionType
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
  options: UseNudgeFatigueOptions = {}
): UseNudgeFatigueReturn {
  const config: NudgeFatigueConfig = useMemo(
    () => ({
      ...DEFAULT_NUDGE_FATIGUE_CONFIG,
      ...options.config,
    }),
    [options.config]
  );

  // Persisted settings (survives sessions)
  const [persistedSettings, setPersistedSettings] = useState<PersistedSettings>(
    loadPersistedSettings
  );

  // Session data (resets on new session)
  const [sessionData, setSessionData] = useState<SessionData>(
    initializeSessionData
  );

  // Track last nudge per thread for cooldown
  const lastNudgeByThread = useRef<Map<string, NudgeDisplayRecord>>(new Map());

  // Track display timestamps immediately (refs) to prevent race conditions
  // State updates are async, but these refs are updated synchronously in trackNudgeShown
  const displayTimestampsRef = useRef<number[]>([]);

  // Persist settings whenever they change
  useEffect(() => {
    savePersistedSettings(persistedSettings);
  }, [persistedSettings]);

  // Persist session data whenever it changes
  useEffect(() => {
    saveSessionData(sessionData);
  }, [sessionData]);

  // Build thread cooldown map and display timestamps from session data on mount
  useEffect(() => {
    const map = new Map<string, NudgeDisplayRecord>();
    const timestamps: number[] = [];
    for (const record of sessionData.displayRecords) {
      const existing = map.get(record.threadId);
      if (!existing || record.timestamp > existing.timestamp) {
        map.set(record.threadId, record);
      }
      timestamps.push(record.timestamp);
    }
    lastNudgeByThread.current = map;
    displayTimestampsRef.current = timestamps;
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

      // Check per-session cap using ref (prevents race condition with async state updates)
      const currentTimestamps = displayTimestampsRef.current;
      if (currentTimestamps.length >= config.maxNudgesPerSession) {
        return false;
      }

      // Check per-hour cap using ref (prevents race condition with async state updates)
      const oneHourAgo = now - 60 * 60 * 1000;
      const nudgesLastHour = currentTimestamps.filter((ts) => ts > oneHourAgo).length;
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
      // Note: We don't depend on sessionData.displayRecords here
      // because we use displayTimestampsRef for immediate consistency
    ]
  );

  /**
   * Track that a nudge was displayed.
   */
  const trackNudgeShown = useCallback(
    (threadId: string, nudgeType: NudgeVariant): void => {
      const timestamp = Date.now();
      const record: NudgeDisplayRecord = {
        threadId,
        nudgeType,
        timestamp,
      };

      // Update thread cooldown map (synchronous - prevents race condition)
      lastNudgeByThread.current.set(threadId, record);

      // Update display timestamps ref immediately (synchronous - prevents race condition)
      // This ensures canShowNudge sees the updated count before async state update completes
      displayTimestampsRef.current = [...displayTimestampsRef.current, timestamp];

      // Add to session records (async - for persistence)
      setSessionData((prev) => ({
        ...prev,
        displayRecords: [...prev.displayRecords, record],
      }));
    },
    []
  );

  /**
   * Track that a nudge was dismissed.
   */
  const trackNudgeDismissed = useCallback(
    (
      threadId: string,
      nudgeType: NudgeVariant,
      reason: NudgeDismissalReason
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
      if (reason === 'user_dismissed' || reason === 'user_clicked_away') {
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
    [config.dismissalThresholdToDisable]
  );

  /**
   * Track that a nudge was actioned (user took action).
   */
  const trackNudgeActioned = useCallback(
    (
      threadId: string,
      nudgeType: NudgeVariant,
      action: NudgeActionType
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
              (t) => t !== nudgeType
            ),
          };
        }
        return prev;
      });
    },
    []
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
    [config.userDisableableTypes]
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
    [persistedSettings.autoDisabledTypes, persistedSettings.userDisabledTypes]
  );

  /**
   * Get comprehensive statistics.
   */
  const getNudgeStats = useCallback((): NudgeStats => {
    const now = Date.now();
    const oneHourAgo = now - 60 * 60 * 1000;

    const allTypes: NudgeVariant[] = [
      'missing_element',
      'confirm_assumption',
      'tone_drift',
      'slot_needed',
    ];

    const byType: Record<NudgeVariant, NudgeTypeStats> = {} as Record<
      NudgeVariant,
      NudgeTypeStats
    >;

    for (const type of allTypes) {
      const shown = sessionData.displayRecords.filter(
        (r) => r.nudgeType === type
      ).length;
      const dismissed = sessionData.dismissalRecords.filter(
        (r) => r.nudgeType === type
      ).length;
      const actioned = sessionData.actionRecords.filter(
        (r) => r.nudgeType === type
      ).length;

      byType[type] = {
        shown,
        dismissed,
        actioned,
        dismissalRate: shown > 0 ? dismissed / shown : 0,
        actionRate: shown > 0 ? actioned / shown : 0,
      };
    }

    const dismissalCountsByType: NudgeVariantCounts = {};
    for (const type of allTypes) {
      dismissalCountsByType[type] =
        persistedSettings.cumulativeDismissalCounts[type] ?? 0;
    }

    return {
      totalShownThisSession: sessionData.displayRecords.length,
      totalShownLastHour: sessionData.displayRecords.filter(
        (r) => r.timestamp > oneHourAgo
      ).length,
      byType,
      disabledTypes: [...persistedSettings.userDisabledTypes],
      autoDisabledTypes: [...persistedSettings.autoDisabledTypes],
      sessionStartedAt: sessionData.startedAt,
      dismissalCountsByType,
    };
  }, [
    persistedSettings.autoDisabledTypes,
    persistedSettings.cumulativeDismissalCounts,
    persistedSettings.userDisabledTypes,
    sessionData.actionRecords,
    sessionData.displayRecords,
    sessionData.dismissalRecords,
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

    if (typeof window !== 'undefined') {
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

    if (typeof window !== 'undefined') {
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
