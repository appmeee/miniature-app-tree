/**
 * Error codes for hooks that map to translation keys in errors.hooks.*
 *
 * Since hooks cannot directly use useTranslation (they may be called outside React context),
 * we export error codes that components can translate when displaying errors.
 *
 * Usage pattern:
 * 1. Hook throws/sets error using ErrorCode constant
 * 2. Component receives error code
 * 3. Component uses t(`errors.hooks.${errorCode}`) to display translated message
 *
 * Example:
 * ```tsx
 * // In hook:
 * setError(HOOK_ERROR_CODES.PREFERENCES.FETCH_FAILED);
 *
 * // In component:
 * const { error } = usePreferences();
 * if (error) {
 *   toast.error(t(`errors.hooks.${error}`));
 * }
 * ```
 */

export const HOOK_ERROR_CODES = {
  // Generic
  UNKNOWN: "unknown",

  // Preferences hook
  PREFERENCES: {
    FETCH_FAILED: "preferences.fetchFailed",
    UPDATE_FAILED: "preferences.updateFailed",
  },

  // Signatures hook
  SIGNATURES: {
    FETCH_FAILED: "signatures.fetchFailed",
    CREATE_FAILED: "signatures.createFailed",
    UPDATE_FAILED: "signatures.updateFailed",
    DELETE_FAILED: "signatures.deleteFailed",
  },

  // AI hook
  AI: {
    PRIORITIZE_FAILED: "ai.prioritizeFailed",
    PRIORITIZATION_FAILED: "ai.prioritizationFailed",
    SUMMARIZE_FAILED: "ai.summarizeFailed",
    SUMMARIZATION_FAILED: "ai.summarizationFailed",
    EXTRACT_FAILED: "ai.extractFailed",
    EXTRACTION_FAILED: "ai.extractionFailed",
    REPLY_FAILED: "ai.replyFailed",
    REPLY_GENERATION_FAILED: "ai.replyGenerationFailed",
    DASHBOARD_FAILED: "ai.dashboardFailed",
    DASHBOARD_GENERATION_FAILED: "ai.dashboardGenerationFailed",
  },

  // Background sync hook
  SYNC: {
    FAILED: "sync.failed",
    GMAIL_FAILED: "sync.gmailFailed",
    CONTACTS_FAILED: "sync.contactsFailed",
  },

  // Meeting detection hook
  MEETING: {
    DETECTION_FAILED: "meeting.detectionFailed",
  },

  // Agent hooks
  AGENT: {
    FETCH_SETTINGS_FAILED: "agent.fetchSettingsFailed",
    UPDATE_SETTINGS_FAILED: "agent.updateSettingsFailed",
    UPDATE_FEATURE_FAILED: "agent.updateFeatureFailed",
    PAUSE_FAILED: "agent.pauseFailed",
    RESUME_FAILED: "agent.resumeFailed",
    INITIALIZE_FAILED: "agent.initializeFailed",
    FETCH_ACTIVITY_FAILED: "agent.fetchActivityFailed",
    FETCH_PENDING_FAILED: "agent.fetchPendingFailed",
    APPROVE_FAILED: "agent.approveFailed",
    REJECT_FAILED: "agent.rejectFailed",
    BATCH_APPROVE_FAILED: "agent.batchApproveFailed",
    BATCH_REJECT_FAILED: "agent.batchRejectFailed",
  },

  // Recovery key sync hook
  RECOVERY_KEY: {
    CHECK_FAILED: "recoveryKey.checkFailed",
    SAVE_FAILED: "recoveryKey.saveFailed",
    RETRIEVE_FAILED: "recoveryKey.retrieveFailed",
    DELETE_FAILED: "recoveryKey.deleteFailed",
    INVALID_PASSPHRASE: "recoveryKey.invalidPassphrase",
    NOT_FOUND: "recoveryKey.notFound",
  },

  // Calendar hook
  CALENDAR: {
    FETCH_EVENTS_FAILED: "calendar.fetchEventsFailed",
    FETCH_CALENDARS_FAILED: "calendar.fetchCalendarsFailed",
    CREATE_EVENT_FAILED: "calendar.createEventFailed",
    UPDATE_EVENT_FAILED: "calendar.updateEventFailed",
    DELETE_EVENT_FAILED: "calendar.deleteEventFailed",
  },

  // FaceTime hook
  FACETIME: {
    NOT_AVAILABLE: "facetime.notAvailable",
    CREATE_LINK_FAILED: "facetime.createLinkFailed",
    START_CALL_FAILED: "facetime.startCallFailed",
    ACCEPT_CALL_FAILED: "facetime.acceptCallFailed",
    DECLINE_CALL_FAILED: "facetime.declineCallFailed",
  },

  // Discord voice hook
  DISCORD: {
    FETCH_VOICE_CHANNELS_FAILED: "discord.fetchVoiceChannelsFailed",
    FETCH_VOICE_STATE_FAILED: "discord.fetchVoiceStateFailed",
    JOIN_VOICE_FAILED: "discord.joinVoiceFailed",
  },

  // Voice connection hook
  VOICE: {
    JOIN_FAILED: "voice.joinFailed",
  },

  // Mention autocomplete hook
  MENTIONS: {
    FETCH_FAILED: "mentions.fetchFailed",
    FETCH_MEMBERS_FAILED: "mentions.fetchMembersFailed",
  },

  // Snippets/Templates hook
  TEMPLATES: {
    FETCH_FAILED: "templates.fetchFailed",
    CREATE_FAILED: "templates.createFailed",
    UPDATE_FAILED: "templates.updateFailed",
    DELETE_FAILED: "templates.deleteFailed",
    LIMIT_REACHED: "templates.limitReached",
    SHORTCUT_EXISTS: "templates.shortcutExists",
  },

  // Subscription hook
  SUBSCRIPTION: {
    FETCH_FAILED: "subscription.fetchFailed",
  },

  // Matrix hook
  MATRIX: {
    CLIENT_NOT_INITIALIZED: "matrix.clientNotInitialized",
  },

  // OpenClaw hook
  OPENCLAW: {
    CONNECT_FAILED: "openclaw.connectFailed",
    DISCONNECT_FAILED: "openclaw.disconnectFailed",
    VERIFY_FAILED: "openclaw.verifyFailed",
    TEST_FAILED: "openclaw.testFailed",
    FETCH_STATUS_FAILED: "openclaw.fetchStatusFailed",
    RISK_NOT_ACKNOWLEDGED: "openclaw.riskNotAcknowledged",
  },

  // Electron hook
  ELECTRON: {
    MATRIX_API_NOT_AVAILABLE: "electron.matrixApiNotAvailable",
    BRIDGES_API_NOT_AVAILABLE: "electron.bridgesApiNotAvailable",
    QR_LOGIN_API_NOT_AVAILABLE: "electron.qrLoginApiNotAvailable",
    LOGOUT_API_NOT_AVAILABLE: "electron.logoutApiNotAvailable",
  },
} as const;

/**
 * Type for all hook error codes
 */
export type HookErrorCode =
  | typeof HOOK_ERROR_CODES.UNKNOWN
  | (typeof HOOK_ERROR_CODES.PREFERENCES)[keyof typeof HOOK_ERROR_CODES.PREFERENCES]
  | (typeof HOOK_ERROR_CODES.SIGNATURES)[keyof typeof HOOK_ERROR_CODES.SIGNATURES]
  | (typeof HOOK_ERROR_CODES.AI)[keyof typeof HOOK_ERROR_CODES.AI]
  | (typeof HOOK_ERROR_CODES.SYNC)[keyof typeof HOOK_ERROR_CODES.SYNC]
  | (typeof HOOK_ERROR_CODES.MEETING)[keyof typeof HOOK_ERROR_CODES.MEETING]
  | (typeof HOOK_ERROR_CODES.AGENT)[keyof typeof HOOK_ERROR_CODES.AGENT]
  | (typeof HOOK_ERROR_CODES.RECOVERY_KEY)[keyof typeof HOOK_ERROR_CODES.RECOVERY_KEY]
  | (typeof HOOK_ERROR_CODES.CALENDAR)[keyof typeof HOOK_ERROR_CODES.CALENDAR]
  | (typeof HOOK_ERROR_CODES.FACETIME)[keyof typeof HOOK_ERROR_CODES.FACETIME]
  | (typeof HOOK_ERROR_CODES.DISCORD)[keyof typeof HOOK_ERROR_CODES.DISCORD]
  | (typeof HOOK_ERROR_CODES.VOICE)[keyof typeof HOOK_ERROR_CODES.VOICE]
  | (typeof HOOK_ERROR_CODES.MENTIONS)[keyof typeof HOOK_ERROR_CODES.MENTIONS]
  | (typeof HOOK_ERROR_CODES.TEMPLATES)[keyof typeof HOOK_ERROR_CODES.TEMPLATES]
  | (typeof HOOK_ERROR_CODES.SUBSCRIPTION)[keyof typeof HOOK_ERROR_CODES.SUBSCRIPTION]
  | (typeof HOOK_ERROR_CODES.MATRIX)[keyof typeof HOOK_ERROR_CODES.MATRIX]
  | (typeof HOOK_ERROR_CODES.OPENCLAW)[keyof typeof HOOK_ERROR_CODES.OPENCLAW]
  | (typeof HOOK_ERROR_CODES.ELECTRON)[keyof typeof HOOK_ERROR_CODES.ELECTRON];

/**
 * Helper function to get the full translation key for an error code
 */
export function getErrorTranslationKey(code: HookErrorCode | string): string {
  if (code === "unknown") {
    return "errors.unknown";
  }
  return `errors.hooks.${code}`;
}

/**
 * Helper to extract error code from caught error, with fallback
 */
export function getErrorCode(
  error: unknown,
  fallbackCode: HookErrorCode,
): HookErrorCode {
  if (error instanceof Error) {
    // Check if the error message is already an error code
    const message = error.message;
    if (message.includes(".")) {
      // Looks like it might be an error code already
      return message as HookErrorCode;
    }
  }
  return fallbackCode;
}
