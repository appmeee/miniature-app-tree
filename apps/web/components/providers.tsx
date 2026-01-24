'use client';

import { SessionProvider } from 'next-auth/react';
import { ThemeProvider } from 'next-themes';
import { ReactNode } from 'react';
import { MatrixCoreProvider, useMatrixCore } from './providers/matrix/core-provider';
import { MatrixBridgesProvider } from './providers/matrix/providers/matrix-bridges-provider';
import { NotificationConnector } from './providers/matrix/notification-connector';
import { SecuritySetupWrapper } from './security/security-setup-wrapper';
import { AmbientModeProvider } from '@/contexts/ambient-mode-context';
import { UserPreferencesProvider } from '@/contexts/user-preferences-context';
import { PremiumThemeProvider } from '@/contexts/premium-theme-context';
import { FocusModeProvider } from '@/contexts/focus-mode-context';
import { PendingMessageSender } from './agent/pending-message-sender';
import { KeyboardShortcutsProvider } from './providers/keyboard-shortcuts-provider';
import { QuickComposeOverlay } from './compose/quick-compose-overlay';

// Polyfill for Promise.withResolvers (ES2024) - needed for matrix-js-sdk in older Chromium
if (typeof Promise.withResolvers === 'undefined') {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (Promise as any).withResolvers = function <T>() {
    let resolve: (value: T | PromiseLike<T>) => void;
    let reject: (reason?: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve: resolve!, reject: reject! };
  };
}

/**
 * Wrapper that passes core context values to the bridges provider
 */
function MatrixBridgesWrapper({ children }: { children: ReactNode }) {
  const core = useMatrixCore();

  return (
    <MatrixBridgesProvider
      client={core.client}
      isConnected={core.isConnected}
      getOrCreateDMRoom={core.getOrCreateDMRoom}
      ensureRoomCryptoRegistered={core.ensureRoomCryptoRegistered}
      loadSdk={core.loadSdk}
      reconnect={core.reconnect}
    >
      <NotificationConnector />
      <PendingMessageSender />
      {children}
    </MatrixBridgesProvider>
  );
}

export function Providers({ children }: { children: ReactNode }) {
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
                <MatrixCoreProvider>
                  <MatrixBridgesWrapper>
                    <KeyboardShortcutsProvider>
                      <SecuritySetupWrapper />
                      {children}
                      {/* Quick Compose Overlay - Global hotkey overlay for desktop app */}
                      <QuickComposeOverlay />
                    </KeyboardShortcutsProvider>
                  </MatrixBridgesWrapper>
                </MatrixCoreProvider>
              </AmbientModeProvider>
            </FocusModeProvider>
          </PremiumThemeProvider>
        </UserPreferencesProvider>
      </SessionProvider>
    </ThemeProvider>
  );
}