import { useEffect, useCallback, useMemo, useState } from 'react'
import { isOverlayOpen } from './use-keyboard-shortcuts'

interface KeyboardShortcut {
  key: string
  ctrl?: boolean
  cmd?: boolean  // Cross-platform: ⌘ on Mac, Ctrl on Windows/Linux
  shift?: boolean
  alt?: boolean
  action: () => void
  description: string
}

// Detect platform for keyboard shortcuts
function isMacOS(): boolean {
  if (typeof window === 'undefined') return false
  return navigator.platform.toUpperCase().indexOf('MAC') >= 0 ||
         navigator.userAgent.toUpperCase().indexOf('MAC') >= 0
}

export function useKeyboardNavigation(shortcuts: KeyboardShortcut[]) {
  const isMac = useMemo(() => isMacOS(), [])

  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    // Skip if any overlay (dialog, popover, menu) is open
    if (isOverlayOpen()) return

    // Check if user is typing in an input field
    const target = event.target as HTMLElement
    const isTyping = target.tagName === 'INPUT' ||
                     target.tagName === 'TEXTAREA' ||
                     target.isContentEditable

    for (const shortcut of shortcuts) {
      // For shortcuts without modifier keys (like "/"), skip if user is typing
      const hasModifier = shortcut.ctrl || shortcut.cmd || shortcut.alt
      if (!hasModifier && isTyping) {
        continue
      }

      // ctrl: true -> requires Ctrl on all platforms (or Cmd on Mac as alternative)
      const isCtrlPressed = shortcut.ctrl ? (event.ctrlKey || event.metaKey) : true

      // cmd: true -> requires Cmd (⌘) on Mac, Ctrl on Windows/Linux
      // This is the standard cross-platform pattern (like ⌘K / Ctrl+K)
      const isCmdPressed = shortcut.cmd
        ? (isMac ? event.metaKey : event.ctrlKey)
        : true

      const isShiftPressed = shortcut.shift ? event.shiftKey : !shortcut.shift || event.shiftKey
      const isAltPressed = shortcut.alt ? event.altKey : !shortcut.alt || event.altKey

      // Prevent firing if wrong modifier is pressed (avoid Ctrl+K on Mac triggering ⌘K shortcut)
      if (shortcut.cmd && !shortcut.ctrl) {
        const wrongModifier = isMac ? event.ctrlKey : event.metaKey
        if (wrongModifier && !event.metaKey && !event.ctrlKey) continue
      }

      if (
        event.key.toLowerCase() === shortcut.key.toLowerCase() &&
        isCtrlPressed &&
        isCmdPressed &&
        isShiftPressed &&
        isAltPressed
      ) {
        event.preventDefault()
        shortcut.action()
        break
      }
    }
  }, [shortcuts, isMac])

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  return shortcuts
}

// Export helper for UI to show correct modifier symbol
// Uses useState + useEffect to avoid SSR hydration mismatch
export function useModifierSymbol(): { cmd: string; alt: string } {
  // Default to non-Mac values (matches SSR output)
  const [isMac, setIsMac] = useState(false)

  useEffect(() => {
    // Only update after hydration to avoid mismatch
    setIsMac(isMacOS())
  }, [])

  return {
    cmd: isMac ? '⌘' : 'Ctrl',
    alt: isMac ? '⌥' : 'Alt',
  }
}