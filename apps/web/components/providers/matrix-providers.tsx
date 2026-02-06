'use client';

import { ReactNode } from 'react';
import { MatrixCoreProvider, useMatrixCore } from './matrix/core-provider';
import { MatrixBridgesProvider } from './matrix/providers/matrix-bridges-provider';
import { NotificationConnector } from './matrix/notification-connector';
import { SecuritySetupWrapper } from '../security/security-setup-wrapper';
import { PendingMessageSender } from '../agent/pending-message-sender';
import { KeyboardShortcutsProvider } from './keyboard-shortcuts-provider';
import { QuickComposeOverlay } from '../compose/quick-compose-overlay';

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

/**
 * Matrix-specific providers for authenticated routes only.
 * These include the heavy Matrix SDK (~600KB) and related features.
 * Only loaded when user is authenticated.
 */
export function MatrixProviders({ children }: { children: ReactNode }) {
  return (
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
  );
}
