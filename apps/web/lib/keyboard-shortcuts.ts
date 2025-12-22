/**
 * Centralized keyboard shortcuts configuration
 *
 * All app-wide keyboard shortcuts should be defined here for consistency.
 * Use the `cmd` modifier for cross-platform shortcuts (Cmd on Mac, Ctrl on Windows/Linux).
 */

export interface ShortcutDefinition {
  /** The key to press (lowercase) */
  key: string
  /** Use Cmd on Mac, Ctrl on Windows/Linux (standard cross-platform pattern) */
  cmd?: boolean
  /** Require Ctrl on all platforms */
  ctrl?: boolean
  /** Require Shift key */
  shift?: boolean
  /** Require Alt/Option key */
  alt?: boolean
  /** Human-readable description */
  description: string
  /** Unique identifier for the shortcut */
  id: string
}

/**
 * Global keyboard shortcuts for the app
 * These are used in the main app page via useKeyboardNavigation
 */
export const APP_SHORTCUTS = {
  // Command & Search
  commandPalette: {
    id: 'command-palette',
    key: 'k',
    cmd: true,
    description: 'Open command palette',
  },
  search: {
    id: 'search',
    key: 'f',
    cmd: true,
    description: 'Open search',
  },

  // View Toggles
  togglePriorityPanel: {
    id: 'toggle-priority',
    key: 'p',
    cmd: true,
    description: 'Toggle priority panel',
  },
  toggleFocusMode: {
    id: 'toggle-focus',
    key: 'f',
    cmd: true,
    shift: true,
    description: 'Toggle focus mode',
  },

  // Navigation (single key - no modifier)
  slashSearch: {
    id: 'slash-search',
    key: '/',
    description: 'Quick search',
  },
} as const satisfies Record<string, ShortcutDefinition>

/**
 * Email-specific keyboard shortcuts
 */
export const EMAIL_SHORTCUTS = {
  reply: {
    id: 'email-reply',
    key: 'r',
    description: 'Reply to email',
  },
  replyAll: {
    id: 'email-reply-all',
    key: 'a',
    description: 'Reply all',
  },
  forward: {
    id: 'email-forward',
    key: 'f',
    description: 'Forward email',
  },
  archive: {
    id: 'email-archive',
    key: 'e',
    description: 'Archive email',
  },
  delete: {
    id: 'email-delete',
    key: '#',
    description: 'Delete email',
  },
  star: {
    id: 'email-star',
    key: 's',
    description: 'Star/unstar email',
  },
  markRead: {
    id: 'email-mark-read',
    key: 'i',
    shift: true,
    description: 'Mark as read',
  },
  markUnread: {
    id: 'email-mark-unread',
    key: 'u',
    shift: true,
    description: 'Mark as unread',
  },
} as const satisfies Record<string, ShortcutDefinition>

/**
 * Format a shortcut for display
 * @param shortcut The shortcut definition
 * @param cmdSymbol Platform-specific modifier symbol (⌘ or Ctrl)
 * @param altSymbol Platform-specific alt symbol (⌥ or Alt)
 */
export function formatShortcut(
  shortcut: ShortcutDefinition,
  cmdSymbol: string = '⌘',
  altSymbol: string = '⌥'
): string {
  const parts: string[] = []

  if (shortcut.ctrl) {
    parts.push('Ctrl')
  }
  if (shortcut.cmd) {
    parts.push(cmdSymbol)
  }
  if (shortcut.alt) {
    parts.push(altSymbol)
  }
  if (shortcut.shift) {
    parts.push('Shift')
  }

  // Special display for certain keys
  const keyDisplay = shortcut.key === ' ' ? 'Space' : shortcut.key.toUpperCase()
  parts.push(keyDisplay)

  return parts.join('+')
}

/**
 * Get all shortcuts as an array for display purposes
 */
export function getAllShortcuts(): ShortcutDefinition[] {
  return [
    ...Object.values(APP_SHORTCUTS),
    ...Object.values(EMAIL_SHORTCUTS),
  ]
}

export type AppShortcutId = keyof typeof APP_SHORTCUTS
export type EmailShortcutId = keyof typeof EMAIL_SHORTCUTS
