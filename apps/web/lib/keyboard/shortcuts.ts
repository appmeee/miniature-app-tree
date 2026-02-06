/**
 * Keyboard Shortcuts System
 *
 * Centralized keyboard shortcuts configuration with registration,
 * category grouping, and key combination parsing utilities.
 */

import { z } from "zod";

// ═══════════════════════════════════════════════════════════════════════════
// TYPES & INTERFACES
// ═══════════════════════════════════════════════════════════════════════════

export interface Shortcut {
  /** The key(s) to press (e.g., 'k', 'Enter', 'ArrowDown') */
  keys: string[];
  /** Unique action identifier */
  action: string;
  /** Human-readable description */
  description: string;
  /** Category for grouping in UI */
  category: ShortcutCategory;
  /** Use Cmd on Mac, Ctrl on Windows/Linux */
  cmd?: boolean;
  /** Require Ctrl on all platforms */
  ctrl?: boolean;
  /** Require Shift key */
  shift?: boolean;
  /** Require Alt/Option key */
  alt?: boolean;
  /** Whether this shortcut is disabled */
  disabled?: boolean;
  /** Allow shortcut when user is typing in input/textarea */
  allowInInput?: boolean;
}

export type ShortcutCategory =
  | "navigation"
  | "email"
  | "compose"
  | "search"
  | "view"
  | "general";

export interface ShortcutOverride {
  action: string;
  keys?: string[];
  cmd?: boolean;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
  disabled?: boolean;
}

export interface ParsedKeyCombo {
  key: string;
  cmd: boolean;
  ctrl: boolean;
  shift: boolean;
  alt: boolean;
}

// ═══════════════════════════════════════════════════════════════════════════
// ZOD SCHEMAS
// ═══════════════════════════════════════════════════════════════════════════

export const shortcutOverrideSchema = z.object({
  action: z.string().min(1),
  keys: z.array(z.string()).optional(),
  cmd: z.boolean().optional(),
  ctrl: z.boolean().optional(),
  shift: z.boolean().optional(),
  alt: z.boolean().optional(),
  disabled: z.boolean().optional(),
});

export const shortcutOverridesSchema = z.array(shortcutOverrideSchema);

// ═══════════════════════════════════════════════════════════════════════════
// DEFAULT SHORTCUTS
// ═══════════════════════════════════════════════════════════════════════════

export const DEFAULT_SHORTCUTS: Record<string, Shortcut> = {
  // Navigation
  "nav.inbox": {
    keys: ["g", "i"],
    action: "nav.inbox",
    description: "Go to Inbox",
    category: "navigation",
  },
  "nav.sent": {
    keys: ["g", "s"],
    action: "nav.sent",
    description: "Go to Sent",
    category: "navigation",
  },
  "nav.drafts": {
    keys: ["g", "d"],
    action: "nav.drafts",
    description: "Go to Drafts",
    category: "navigation",
  },
  "nav.starred": {
    keys: ["g", "t"],
    action: "nav.starred",
    description: "Go to Starred",
    category: "navigation",
  },
  "nav.archive": {
    keys: ["g", "a"],
    action: "nav.archive",
    description: "Go to Archive",
    category: "navigation",
  },
  "nav.settings": {
    keys: [","],
    action: "nav.settings",
    description: "Open Settings",
    category: "navigation",
    cmd: true,
  },

  // Email Actions
  "email.compose": {
    keys: ["c"],
    action: "email.compose",
    description: "Compose new email",
    category: "email",
  },
  "email.reply": {
    keys: ["r"],
    action: "email.reply",
    description: "Reply to email",
    category: "email",
  },
  "email.replyAll": {
    keys: ["a"],
    action: "email.replyAll",
    description: "Reply all",
    category: "email",
  },
  "email.forward": {
    keys: ["f"],
    action: "email.forward",
    description: "Forward email",
    category: "email",
  },
  "email.archive": {
    keys: ["e"],
    action: "email.archive",
    description: "Archive email",
    category: "email",
  },
  "email.delete": {
    keys: ["#"],
    action: "email.delete",
    description: "Delete email",
    category: "email",
  },
  "email.star": {
    keys: ["s"],
    action: "email.star",
    description: "Star/unstar email",
    category: "email",
  },
  "email.markRead": {
    keys: ["i"],
    action: "email.markRead",
    description: "Mark as read",
    category: "email",
    shift: true,
  },
  "email.markUnread": {
    keys: ["u"],
    action: "email.markUnread",
    description: "Mark as unread",
    category: "email",
    shift: true,
  },
  "email.snooze": {
    keys: ["b"],
    action: "email.snooze",
    description: "Snooze email",
    category: "email",
  },
  "email.mute": {
    keys: ["m"],
    action: "email.mute",
    description: "Mute conversation",
    category: "email",
  },
  "email.selectAll": {
    keys: ["a"],
    action: "email.selectAll",
    description: "Select all emails",
    category: "email",
    cmd: true,
  },
  "email.open": {
    keys: ["Enter"],
    action: "email.open",
    description: "Open email",
    category: "email",
  },
  "email.escape": {
    keys: ["Escape"],
    action: "email.escape",
    description: "Close / Go back",
    category: "email",
  },

  // Compose Actions
  "compose.send": {
    keys: ["Enter"],
    action: "compose.send",
    description: "Send email",
    category: "compose",
    cmd: true,
  },
  "compose.discard": {
    keys: ["d"],
    action: "compose.discard",
    description: "Discard draft",
    category: "compose",
    cmd: true,
    shift: true,
  },
  "compose.save": {
    keys: ["s"],
    action: "compose.save",
    description: "Save draft",
    category: "compose",
    cmd: true,
  },
  "compose.attach": {
    keys: ["a"],
    action: "compose.attach",
    description: "Add attachment",
    category: "compose",
    cmd: true,
    shift: true,
  },
  "compose.cc": {
    keys: ["c"],
    action: "compose.cc",
    description: "Add CC recipients",
    category: "compose",
    cmd: true,
    shift: true,
  },
  "compose.bcc": {
    keys: ["b"],
    action: "compose.bcc",
    description: "Add BCC recipients",
    category: "compose",
    cmd: true,
    shift: true,
  },

  // Search
  "search.open": {
    keys: ["/"],
    action: "search.open",
    description: "Open search",
    category: "search",
  },
  "search.focus": {
    keys: ["k"],
    action: "search.focus",
    description: "Focus search / Command palette",
    category: "search",
    cmd: true,
  },
  "search.close": {
    keys: ["Escape"],
    action: "search.close",
    description: "Close search",
    category: "search",
  },

  // View
  "view.refresh": {
    keys: ["r"],
    action: "view.refresh",
    description: "Refresh inbox",
    category: "view",
    cmd: true,
  },
  "view.togglePreview": {
    keys: ["p"],
    action: "view.togglePreview",
    description: "Toggle preview pane",
    category: "view",
  },
  "view.toggleSidebar": {
    keys: ["["],
    action: "view.toggleSidebar",
    description: "Toggle sidebar",
    category: "view",
    cmd: true,
  },
  "view.focusMode": {
    keys: ["f"],
    action: "view.focusMode",
    description: "Toggle focus mode",
    category: "view",
    cmd: true,
    shift: true,
  },
  "view.nextMessage": {
    keys: ["j"],
    action: "view.nextMessage",
    description: "Next message",
    category: "view",
  },
  "view.prevMessage": {
    keys: ["k"],
    action: "view.prevMessage",
    description: "Previous message",
    category: "view",
  },
  "view.newerConversation": {
    keys: ["n"],
    action: "view.newerConversation",
    description: "Newer conversation",
    category: "view",
  },
  "view.olderConversation": {
    keys: ["o"],
    action: "view.olderConversation",
    description: "Older conversation",
    category: "view",
  },

  // General
  "general.help": {
    keys: ["?"],
    action: "general.help",
    description: "Show keyboard shortcuts",
    category: "general",
  },
  "general.shortcuts": {
    keys: ["l"],
    action: "general.shortcuts",
    description: "Show keyboard shortcuts",
    category: "general",
    cmd: true,
  },
  "general.undo": {
    keys: ["z"],
    action: "general.undo",
    description: "Undo last action",
    category: "general",
    cmd: true,
  },
  "general.redo": {
    keys: ["z"],
    action: "general.redo",
    description: "Redo last action",
    category: "general",
    cmd: true,
    shift: true,
  },
};

// ═══════════════════════════════════════════════════════════════════════════
// SHORTCUT REGISTRY
// ═══════════════════════════════════════════════════════════════════════════

type ShortcutHandler = () => void;

class ShortcutRegistry {
  private shortcuts: Map<string, Shortcut> = new Map();
  private handlers: Map<string, ShortcutHandler> = new Map();
  private overrides: Map<string, ShortcutOverride> = new Map();

  constructor() {
    // Initialize with defaults
    Object.entries(DEFAULT_SHORTCUTS).forEach(([action, shortcut]) => {
      this.shortcuts.set(action, shortcut);
    });
  }

  /**
   * Register a shortcut handler for an action
   */
  registerShortcut(action: string, handler: ShortcutHandler): () => void {
    this.handlers.set(action, handler);
    return () => this.unregisterShortcut(action);
  }

  /**
   * Unregister a shortcut handler
   */
  unregisterShortcut(action: string): void {
    this.handlers.delete(action);
  }

  /**
   * Get handler for an action
   */
  getHandler(action: string): ShortcutHandler | undefined {
    return this.handlers.get(action);
  }

  /**
   * Get a shortcut by action, applying any overrides
   */
  getShortcut(action: string): Shortcut | undefined {
    const base = this.shortcuts.get(action);
    if (!base) return undefined;

    const override = this.overrides.get(action);
    if (!override) return base;

    return {
      ...base,
      ...override,
      keys: override.keys ?? base.keys,
    };
  }

  /**
   * Get all shortcuts, applying overrides
   */
  getAllShortcuts(): Shortcut[] {
    return Array.from(this.shortcuts.keys()).map(
      (action) => this.getShortcut(action)!,
    );
  }

  /**
   * Get shortcuts grouped by category
   */
  getShortcutsByCategory(): Record<ShortcutCategory, Shortcut[]> {
    const shortcuts = this.getAllShortcuts();
    const grouped: Record<ShortcutCategory, Shortcut[]> = {
      navigation: [],
      email: [],
      compose: [],
      search: [],
      view: [],
      general: [],
    };

    shortcuts.forEach((shortcut) => {
      grouped[shortcut.category].push(shortcut);
    });

    return grouped;
  }

  /**
   * Apply user overrides
   */
  applyOverrides(overrides: ShortcutOverride[]): void {
    this.overrides.clear();
    overrides.forEach((override) => {
      this.overrides.set(override.action, override);
    });
  }

  /**
   * Clear all overrides
   */
  clearOverrides(): void {
    this.overrides.clear();
  }

  /**
   * Find shortcut matching a keyboard event
   */
  findMatchingShortcut(event: KeyboardEvent): Shortcut | undefined {
    const shortcuts = this.getAllShortcuts();

    for (const shortcut of shortcuts) {
      if (shortcut.disabled) continue;
      if (this.matchesEvent(shortcut, event)) {
        return shortcut;
      }
    }

    return undefined;
  }

  /**
   * Check if a shortcut matches a keyboard event
   */
  private matchesEvent(shortcut: Shortcut, event: KeyboardEvent): boolean {
    const isMac =
      typeof navigator !== "undefined" &&
      /Mac|iPhone|iPad/.test(navigator.platform);

    // Check modifier keys
    const cmdPressed = shortcut.cmd
      ? isMac
        ? event.metaKey
        : event.ctrlKey
      : !event.metaKey && !event.ctrlKey;
    const ctrlPressed = shortcut.ctrl ? event.ctrlKey : true;
    const shiftPressed = shortcut.shift ? event.shiftKey : !event.shiftKey;
    const altPressed = shortcut.alt ? event.altKey : !event.altKey;

    if (!cmdPressed || !ctrlPressed || !shiftPressed || !altPressed) {
      return false;
    }

    // Check key(s) - for now just check first key
    const key = shortcut.keys[0];
    // Guard against undefined event.key (can happen with some special events)
    if (!event.key || !key) {
      return false;
    }
    const eventKey = event.key.toLowerCase();
    const shortcutKey = key.toLowerCase();

    return eventKey === shortcutKey;
  }
}

// Export singleton instance
export const shortcutRegistry = new ShortcutRegistry();

// ═══════════════════════════════════════════════════════════════════════════
// UTILITY FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Register a shortcut handler (convenience function)
 */
export function registerShortcut(
  action: string,
  handler: () => void,
): () => void {
  return shortcutRegistry.registerShortcut(action, handler);
}

/**
 * Unregister a shortcut handler (convenience function)
 */
export function unregisterShortcut(action: string): void {
  shortcutRegistry.unregisterShortcut(action);
}

/**
 * Parse a key combination string into components
 * Examples: "Cmd+K", "Ctrl+Shift+A", "?", "g i"
 */
export function parseKeyCombo(combo: string): ParsedKeyCombo {
  const parts = combo.split("+").map((p) => p.trim().toLowerCase());

  const result: ParsedKeyCombo = {
    key: "",
    cmd: false,
    ctrl: false,
    shift: false,
    alt: false,
  };

  for (const part of parts) {
    switch (part) {
      case "cmd":
      case "command":
      case "meta":
        result.cmd = true;
        break;
      case "ctrl":
      case "control":
        result.ctrl = true;
        break;
      case "shift":
        result.shift = true;
        break;
      case "alt":
      case "option":
        result.alt = true;
        break;
      default:
        result.key = part;
    }
  }

  return result;
}

/**
 * Format a shortcut for display
 */
export function formatShortcut(
  shortcut: Shortcut,
  isMac: boolean = true,
): string {
  const parts: string[] = [];

  if (shortcut.ctrl) {
    parts.push("Ctrl");
  }
  if (shortcut.cmd) {
    parts.push(isMac ? "\u2318" : "Ctrl");
  }
  if (shortcut.alt) {
    parts.push(isMac ? "\u2325" : "Alt");
  }
  if (shortcut.shift) {
    parts.push(isMac ? "\u21E7" : "Shift");
  }

  // Handle special keys
  const keyDisplay = shortcut.keys
    .map((key) => {
      switch (key.toLowerCase()) {
        case "enter":
          return "\u21B5";
        case "escape":
          return "Esc";
        case "arrowup":
          return "\u2191";
        case "arrowdown":
          return "\u2193";
        case "arrowleft":
          return "\u2190";
        case "arrowright":
          return "\u2192";
        case " ":
          return "Space";
        default:
          return key.toUpperCase();
      }
    })
    .join(" ");

  parts.push(keyDisplay);

  return parts.join(isMac ? "" : "+");
}

/**
 * Get category display name
 */
export function getCategoryDisplayName(category: ShortcutCategory): string {
  const names: Record<ShortcutCategory, string> = {
    navigation: "Navigation",
    email: "Email Actions",
    compose: "Compose",
    search: "Search",
    view: "View",
    general: "General",
  };
  return names[category];
}
