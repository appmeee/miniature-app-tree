/**
 * useKeyboardShortcuts Hook
 *
 * React hook for registering and handling keyboard shortcuts.
 * Supports modifiers (Cmd/Ctrl, Shift, Alt), context-awareness,
 * and disabling when typing in inputs.
 */

'use client'

import { useEffect, useCallback, useMemo, useState, useRef } from 'react'
import {
  shortcutRegistry,
  type Shortcut,
  type ShortcutCategory,
  formatShortcut,
} from '@/lib/keyboard/shortcuts'

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

export interface ShortcutConfig {
  action: string
  handler: () => void
  /** Override the default enabled state */
  enabled?: boolean
}

export interface UseKeyboardShortcutsOptions {
  /** Shortcuts to register */
  shortcuts: ShortcutConfig[]
  /** Globally enable/disable all shortcuts */
  enabled?: boolean
  /** Allow shortcuts when focused on inputs (overrides individual shortcut settings) */
  allowInInputs?: boolean
  /** Context identifier for scoped shortcuts */
  context?: string
}

export interface UseKeyboardShortcutsReturn {
  /** All registered shortcuts */
  shortcuts: Shortcut[]
  /** Shortcuts grouped by category */
  shortcutsByCategory: Record<ShortcutCategory, Shortcut[]>
  /** Whether shortcuts are currently enabled */
  isEnabled: boolean
  /** Temporarily disable all shortcuts */
  disable: () => void
  /** Re-enable shortcuts */
  enable: () => void
  /** Check if running on Mac */
  isMac: boolean
  /** Format a shortcut for display */
  formatShortcut: (shortcut: Shortcut) => string
}

// ═══════════════════════════════════════════════════════════════════════════
// MODAL/OVERLAY DETECTION
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Check if any modal, dialog, popover, or menu overlay is currently open.
 * Use this to disable keyboard shortcuts when overlays are active.
 */
export function isOverlayOpen(): boolean {
  if (typeof window === 'undefined') return false

  // Check for Radix UI popovers (they use data-radix-popper-content-wrapper)
  const radixPopovers = document.querySelectorAll('[data-radix-popper-content-wrapper]')
  if (radixPopovers.length > 0) return true

  // Check for Radix UI dialogs with data-state="open"
  const radixDialogs = document.querySelectorAll('[data-state="open"][role="dialog"]')
  if (radixDialogs.length > 0) return true

  // Check for any Radix popover/menu content that's open
  const radixOpenContent = document.querySelectorAll(
    '[data-radix-menu-content], [data-radix-select-content], [data-radix-dropdown-menu-content]'
  )
  if (radixOpenContent.length > 0) return true

  // Check for any element with role="dialog" that's visible
  const dialogs = document.querySelectorAll('[role="dialog"]')
  for (const dialog of dialogs) {
    const style = window.getComputedStyle(dialog)
    if (style.display !== 'none' && style.visibility !== 'hidden') {
      return true
    }
  }

  // Check for common modal indicators
  const modals = document.querySelectorAll(
    '[data-radix-portal], .modal-open, [aria-modal="true"]'
  )
  if (modals.length > 0) return true

  return false
}

// ═══════════════════════════════════════════════════════════════════════════
// PLATFORM DETECTION
// ═══════════════════════════════════════════════════════════════════════════

function detectPlatform(): boolean {
  if (typeof window === 'undefined') return false
  return /Mac|iPhone|iPad/.test(navigator.platform)
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN HOOK
// ═══════════════════════════════════════════════════════════════════════════

export function useKeyboardShortcuts(
  options: UseKeyboardShortcutsOptions
): UseKeyboardShortcutsReturn {
  const {
    shortcuts: shortcutConfigs,
    enabled: globalEnabled = true,
    allowInInputs = false,
    context,
  } = options

  const [isEnabled, setIsEnabled] = useState(globalEnabled)
  const [isMac, setIsMac] = useState(false)
  const activeContextRef = useRef<string | undefined>(context)

  // Detect platform after mount to avoid SSR mismatch
  useEffect(() => {
    setIsMac(detectPlatform())
  }, [])

  // Update enabled state when global prop changes
  useEffect(() => {
    setIsEnabled(globalEnabled)
  }, [globalEnabled])

  // Update context ref
  useEffect(() => {
    activeContextRef.current = context
  }, [context])

  // Register all shortcut handlers
  useEffect(() => {
    const unsubscribers: Array<() => void> = []

    shortcutConfigs.forEach(({ action, handler, enabled = true }) => {
      if (enabled) {
        const unsubscribe = shortcutRegistry.registerShortcut(action, handler)
        unsubscribers.push(unsubscribe)
      }
    })

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe())
    }
  }, [shortcutConfigs])

  // Check if user is typing in an input
  const isTypingInInput = useCallback((event: KeyboardEvent): boolean => {
    const target = event.target as HTMLElement

    // Check if target is an input element
    if (
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.isContentEditable
    ) {
      return true
    }

    // Check for contenteditable ancestor
    if (target.closest('[contenteditable="true"]')) {
      return true
    }

    return false
  }, [])

  // Check if a modal/dialog/popover is open (use shared utility)
  const isModalOpen = useCallback((): boolean => {
    return isOverlayOpen()
  }, [])

  // Main keyboard event handler
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      // Skip if disabled
      if (!isEnabled) return

      // Skip if a modal/dialog is open (let the modal handle its own shortcuts)
      if (isModalOpen()) return

      // Check if typing in input
      const inInput = isTypingInInput(event)

      // Find matching shortcut
      const matchedShortcut = shortcutRegistry.findMatchingShortcut(event)

      if (!matchedShortcut) return

      // Check if shortcut allows input context
      if (inInput && !allowInInputs && !matchedShortcut.allowInInput) {
        return
      }

      // Get handler
      const handler = shortcutRegistry.getHandler(matchedShortcut.action)

      if (handler) {
        event.preventDefault()
        event.stopPropagation()
        handler()
      }
    },
    [isEnabled, allowInInputs, isTypingInInput, isModalOpen]
  )

  // Attach global event listener
  useEffect(() => {
    if (!isEnabled) return

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown, isEnabled])

  // Get all shortcuts
  const shortcuts = useMemo(() => {
    return shortcutRegistry.getAllShortcuts()
  }, [])

  // Get shortcuts by category
  const shortcutsByCategory = useMemo(() => {
    return shortcutRegistry.getShortcutsByCategory()
  }, [])

  // Format shortcut helper
  const formatShortcutMemo = useCallback(
    (shortcut: Shortcut) => formatShortcut(shortcut, isMac),
    [isMac]
  )

  return {
    shortcuts,
    shortcutsByCategory,
    isEnabled,
    disable: () => setIsEnabled(false),
    enable: () => setIsEnabled(true),
    isMac,
    formatShortcut: formatShortcutMemo,
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// CONVENIENCE HOOKS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Hook to register a single shortcut
 */
export function useShortcut(
  action: string,
  handler: () => void,
  enabled: boolean = true
): void {
  useKeyboardShortcuts({
    shortcuts: [{ action, handler, enabled }],
    enabled,
  })
}

/**
 * Hook to get platform modifier symbols
 */
export function useModifierSymbols(): {
  cmd: string
  alt: string
  shift: string
  ctrl: string
} {
  const [isMac, setIsMac] = useState(false)

  useEffect(() => {
    setIsMac(detectPlatform())
  }, [])

  return useMemo(
    () => ({
      cmd: isMac ? '\u2318' : 'Ctrl',
      alt: isMac ? '\u2325' : 'Alt',
      shift: isMac ? '\u21E7' : 'Shift',
      ctrl: 'Ctrl',
    }),
    [isMac]
  )
}

/**
 * Hook to detect if user is in an input context
 */
export function useInputContext(): boolean {
  const [isInInput, setIsInInput] = useState(false)

  useEffect(() => {
    const checkFocus = () => {
      const active = document.activeElement
      if (!active) {
        setIsInInput(false)
        return
      }

      const inInput =
        active.tagName === 'INPUT' ||
        active.tagName === 'TEXTAREA' ||
        (active as HTMLElement).isContentEditable ||
        !!active.closest('[contenteditable="true"]')

      setIsInInput(inInput)
    }

    // Check on focus changes
    document.addEventListener('focusin', checkFocus)
    document.addEventListener('focusout', checkFocus)

    // Initial check
    checkFocus()

    return () => {
      document.removeEventListener('focusin', checkFocus)
      document.removeEventListener('focusout', checkFocus)
    }
  }, [])

  return isInInput
}

/**
 * Hook for the keyboard shortcuts dialog trigger
 */
export function useKeyboardShortcutsDialog(): {
  isOpen: boolean
  open: () => void
  close: () => void
  toggle: () => void
} {
  const [isOpen, setIsOpen] = useState(false)

  // Register the ? shortcut to open the dialog
  useShortcut('general.help', () => setIsOpen(true))

  // Register Cmd+L shortcut to open the dialog
  useShortcut('general.shortcuts', () => setIsOpen(true))

  return {
    isOpen,
    open: () => setIsOpen(true),
    close: () => setIsOpen(false),
    toggle: () => setIsOpen((prev) => !prev),
  }
}
