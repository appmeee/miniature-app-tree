'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from 'react';

interface UserPreferencesContextValue {
  // High Contrast mode
  highContrast: boolean;
  setHighContrast: (enabled: boolean) => void;
  toggleHighContrast: () => void;

  // Sound effects
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;

  // Sync settings
  autoSync: boolean;
  setAutoSync: (enabled: boolean) => void;
  syncInterval: number; // minutes
  setSyncInterval: (interval: number) => void;
}

const UserPreferencesContext = createContext<UserPreferencesContextValue | null>(
  null
);

const STORAGE_KEYS = {
  highContrast: 'appmeee-high-contrast',
  soundEnabled: 'appmeee-sound-enabled',
  autoSync: 'appmeee-auto-sync',
  syncInterval: 'appmeee-sync-interval',
} as const;

export function UserPreferencesProvider({ children }: { children: ReactNode }) {
  const [highContrast, setHighContrastState] = useState(false);
  const [soundEnabled, setSoundEnabledState] = useState(true);
  const [autoSync, setAutoSyncState] = useState(true);
  const [syncInterval, setSyncIntervalState] = useState(5);
  const [mounted, setMounted] = useState(false);

  // Load persisted values on mount
  useEffect(() => {
    setMounted(true);

    const savedHighContrast = localStorage.getItem(STORAGE_KEYS.highContrast);
    const savedSoundEnabled = localStorage.getItem(STORAGE_KEYS.soundEnabled);
    const savedAutoSync = localStorage.getItem(STORAGE_KEYS.autoSync);
    const savedSyncInterval = localStorage.getItem(STORAGE_KEYS.syncInterval);

    if (savedHighContrast === 'true') {
      setHighContrastState(true);
    }

    if (savedSoundEnabled === 'false') {
      setSoundEnabledState(false);
    }

    if (savedAutoSync === 'false') {
      setAutoSyncState(false);
    }

    if (savedSyncInterval) {
      const interval = parseInt(savedSyncInterval, 10);
      if (!isNaN(interval) && interval > 0) {
        setSyncIntervalState(interval);
      }
    }
  }, []);

  // Apply high contrast class to document
  useEffect(() => {
    if (!mounted) return;

    const root = document.documentElement;
    if (highContrast) {
      root.classList.add('high-contrast');
    } else {
      root.classList.remove('high-contrast');
    }
  }, [highContrast, mounted]);

  const setHighContrast = useCallback((enabled: boolean) => {
    setHighContrastState(enabled);
    localStorage.setItem(STORAGE_KEYS.highContrast, String(enabled));
  }, []);

  const toggleHighContrast = useCallback(() => {
    setHighContrastState((prev) => {
      const newValue = !prev;
      localStorage.setItem(STORAGE_KEYS.highContrast, String(newValue));
      return newValue;
    });
  }, []);

  const setSoundEnabled = useCallback((enabled: boolean) => {
    setSoundEnabledState(enabled);
    localStorage.setItem(STORAGE_KEYS.soundEnabled, String(enabled));
  }, []);

  const setAutoSync = useCallback((enabled: boolean) => {
    setAutoSyncState(enabled);
    localStorage.setItem(STORAGE_KEYS.autoSync, String(enabled));
  }, []);

  const setSyncInterval = useCallback((interval: number) => {
    setSyncIntervalState(interval);
    localStorage.setItem(STORAGE_KEYS.syncInterval, String(interval));
  }, []);

  return (
    <UserPreferencesContext.Provider
      value={{
        highContrast,
        setHighContrast,
        toggleHighContrast,
        soundEnabled,
        setSoundEnabled,
        autoSync,
        setAutoSync,
        syncInterval,
        setSyncInterval,
      }}
    >
      {children}
    </UserPreferencesContext.Provider>
  );
}

export function useUserPreferences() {
  const context = useContext(UserPreferencesContext);
  if (!context) {
    throw new Error(
      'useUserPreferences must be used within a UserPreferencesProvider'
    );
  }
  return context;
}
