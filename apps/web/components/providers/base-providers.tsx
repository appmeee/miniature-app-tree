'use client';

import { SessionProvider } from 'next-auth/react';
import { ThemeProvider } from 'next-themes';
import { ReactNode } from 'react';
import { AmbientModeProvider } from '@/contexts/ambient-mode-context';
import { UserPreferencesProvider } from '@/contexts/user-preferences-context';
import { PremiumThemeProvider } from '@/contexts/premium-theme-context';
import { FocusModeProvider } from '@/contexts/focus-mode-context';

/**
 * Base providers for all routes - lightweight, no heavy SDK dependencies.
 * Matrix providers are loaded separately in authenticated routes only.
 */
export function BaseProviders({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <SessionProvider>
        <UserPreferencesProvider>
          <PremiumThemeProvider>
            <FocusModeProvider>
              <AmbientModeProvider>
                {children}
              </AmbientModeProvider>
            </FocusModeProvider>
          </PremiumThemeProvider>
        </UserPreferencesProvider>
      </SessionProvider>
    </ThemeProvider>
  );
}
