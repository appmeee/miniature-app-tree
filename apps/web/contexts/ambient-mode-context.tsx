"use client"

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react'

export type AmbientMode = 'focus' | 'flow' | 'zen'

interface AmbientModeContextValue {
  mode: AmbientMode
  setMode: (mode: AmbientMode) => void
}

const AmbientModeContext = createContext<AmbientModeContextValue | undefined>(undefined)

const STORAGE_KEY = 'appmeee-ambient-mode'

export function AmbientModeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<AmbientMode>('focus')

  // Load from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved && ['focus', 'flow', 'zen'].includes(saved)) {
      setModeState(saved as AmbientMode)
    }
  }, [])

  // Persist to localStorage
  const setMode = useCallback((newMode: AmbientMode) => {
    setModeState(newMode)
    localStorage.setItem(STORAGE_KEY, newMode)
  }, [])

  return (
    <AmbientModeContext.Provider value={{ mode, setMode }}>
      {children}
    </AmbientModeContext.Provider>
  )
}

export function useAmbientMode() {
  const context = useContext(AmbientModeContext)
  if (!context) {
    throw new Error('useAmbientMode must be used within AmbientModeProvider')
  }
  return context
}

// CSS class names for each mode
export const ambientModeStyles = {
  focus: {
    // Clean, sharp, minimal - default
    container: '',
    sidebar: '',
    card: '',
    transition: 'transition-all duration-200',
    blur: '',
    glow: '',
  },
  flow: {
    // Relaxed, ambient, smooth
    container: 'ambient-flow',
    sidebar: 'shadow-lg shadow-primary/5',
    card: 'shadow-md hover:shadow-lg',
    transition: 'transition-all duration-500 ease-out',
    blur: 'backdrop-blur-sm',
    glow: 'ring-1 ring-primary/10',
  },
  zen: {
    // Calm, muted, tranquil
    container: 'ambient-zen',
    sidebar: 'opacity-95',
    card: 'bg-opacity-95',
    transition: 'transition-all duration-700 ease-in-out',
    blur: 'backdrop-blur-md',
    glow: '',
  },
}
