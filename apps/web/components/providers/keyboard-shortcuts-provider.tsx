"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { KeyboardShortcutsDialog } from "@/components/ui/keyboard-shortcuts-dialog";

interface KeyboardShortcutsContextValue {
  isEnabled: boolean;
  disable: () => void;
  enable: () => void;
}

const KeyboardShortcutsContext =
  createContext<KeyboardShortcutsContextValue | null>(null);

export function useKeyboardShortcutsContext() {
  const context = useContext(KeyboardShortcutsContext);
  if (!context) {
    throw new Error(
      "useKeyboardShortcutsContext must be used within KeyboardShortcutsProvider",
    );
  }
  return context;
}

interface KeyboardShortcutsProviderProps {
  children: ReactNode;
}

/**
 * KeyboardShortcutsProvider
 *
 * Provides global keyboard shortcut functionality:
 * - Renders the shortcuts dialog (opens with ? key)
 * - Provides context to enable/disable shortcuts globally
 */
export function KeyboardShortcutsProvider({
  children,
}: KeyboardShortcutsProviderProps) {
  const [isEnabled, setIsEnabled] = useState(true);

  const contextValue: KeyboardShortcutsContextValue = {
    isEnabled,
    disable: () => setIsEnabled(false),
    enable: () => setIsEnabled(true),
  };

  return (
    <KeyboardShortcutsContext.Provider value={contextValue}>
      {children}
      {/* Dialog handles its own ? key shortcut internally */}
      <KeyboardShortcutsDialog />
    </KeyboardShortcutsContext.Provider>
  );
}
