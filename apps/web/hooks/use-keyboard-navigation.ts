import { useEffect, useCallback } from 'react'

interface KeyboardShortcut {
  key: string
  ctrl?: boolean
  cmd?: boolean
  shift?: boolean
  alt?: boolean
  action: () => void
  description: string
}

export function useKeyboardNavigation(shortcuts: KeyboardShortcut[]) {
  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    for (const shortcut of shortcuts) {
      const isCtrlPressed = shortcut.ctrl ? (event.ctrlKey || event.metaKey) : true
      const isCmdPressed = shortcut.cmd ? event.metaKey : true
      const isShiftPressed = shortcut.shift ? event.shiftKey : !shortcut.shift || event.shiftKey
      const isAltPressed = shortcut.alt ? event.altKey : !shortcut.alt || event.altKey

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
  }, [shortcuts])

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  return shortcuts
}