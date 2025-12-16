'use client';

import { createContext, useContext, useState, useEffect, useCallback, ReactNode, useRef } from 'react';
import type { BridgeType, BridgeStatus, MatrixClient, MatrixBridgesContextValue, Room } from '../types';
import { useBridgeBase } from '../hooks/bridges/use-bridge-base';
import {
  WhatsAppBridgeContext,
  DiscordBridgeContext,
  SlackBridgeContext,
  SignalBridgeContext,
  IMessageBridgeContext,
} from '../hooks/bridges';

// Combined bridges context (for backwards compatibility)
const MatrixBridgesContext = createContext<MatrixBridgesContextValue | null>(null);

interface MatrixBridgesProviderProps {
  children: ReactNode;
  client: MatrixClient | null;
  isConnected: boolean;
  getOrCreateDMRoom: (targetUserId: string) => Promise<string>;
  ensureRoomCryptoRegistered: (room: Room) => Promise<void>;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  loadSdk: () => Promise<any>;
  reconnect: () => Promise<void>;
}

export function MatrixBridgesProvider({
  children,
  client,
  isConnected,
  getOrCreateDMRoom,
  ensureRoomCryptoRegistered,
  loadSdk,
  reconnect,
}: MatrixBridgesProviderProps) {
  const [bridgeStatuses, setBridgeStatuses] = useState<Record<BridgeType, BridgeStatus | null>>({
    whatsapp: null,
    discord: null,
    slack: null,
    signal: null,
    imessage: null,
  });

  // Track if we've already loaded statuses to prevent loops
  const hasLoadedStatusesRef = useRef(false);

  // Create individual bridge hooks
  const whatsappBridge = useBridgeBase({
    bridge: 'whatsapp',
    client,
    bridgeStatuses,
    getOrCreateDMRoom,
    ensureRoomCryptoRegistered,
    loadSdk,
    setBridgeStatuses,
    reconnect,
  });

  const discordBridge = useBridgeBase({
    bridge: 'discord',
    client,
    bridgeStatuses,
    getOrCreateDMRoom,
    ensureRoomCryptoRegistered,
    loadSdk,
    setBridgeStatuses,
    reconnect,
  });

  const slackBridge = useBridgeBase({
    bridge: 'slack',
    client,
    bridgeStatuses,
    getOrCreateDMRoom,
    ensureRoomCryptoRegistered,
    loadSdk,
    setBridgeStatuses,
    reconnect,
  });

  const signalBridge = useBridgeBase({
    bridge: 'signal',
    client,
    bridgeStatuses,
    getOrCreateDMRoom,
    ensureRoomCryptoRegistered,
    loadSdk,
    setBridgeStatuses,
    reconnect,
  });

  const imessageBridge = useBridgeBase({
    bridge: 'imessage',
    client,
    bridgeStatuses,
    getOrCreateDMRoom,
    ensureRoomCryptoRegistered,
    loadSdk,
    setBridgeStatuses,
    reconnect,
  });

  // Load stored bridge statuses from database
  const loadStoredBridgeStatuses = useCallback(async () => {
    try {
      const response = await fetch('/api/matrix/bridge-status');
      if (response.ok) {
        const data = await response.json();
        if (data.bridges) {
          console.log('[Matrix] Loaded stored bridge statuses:', data.bridges);
          const newStatuses: Record<BridgeType, BridgeStatus | null> = {
            whatsapp: null,
            discord: null,
            slack: null,
            signal: null,
            imessage: null,
          };
          for (const [key, status] of Object.entries(data.bridges)) {
            const bridgeKey = key as BridgeType;
            if (bridgeKey in newStatuses) {
              newStatuses[bridgeKey] = status as BridgeStatus;
            }
          }
          setBridgeStatuses(newStatuses);
        }
      }
    } catch (err) {
      console.error('[Matrix] Failed to load stored bridge statuses:', err);
    }
  }, []);

  // Store refs to bridge refresh functions to avoid dependency loops
  const bridgeRefreshRef = useRef({
    whatsapp: whatsappBridge.refreshStatus,
    discord: discordBridge.refreshStatus,
    slack: slackBridge.refreshStatus,
    signal: signalBridge.refreshStatus,
    imessage: imessageBridge.refreshStatus,
  });
  bridgeRefreshRef.current = {
    whatsapp: whatsappBridge.refreshStatus,
    discord: discordBridge.refreshStatus,
    slack: slackBridge.refreshStatus,
    signal: signalBridge.refreshStatus,
    imessage: imessageBridge.refreshStatus,
  };

  // Load stored statuses when connected, then refresh from room state
  // Only runs once when first connected (hasLoadedStatusesRef prevents loops)
  useEffect(() => {
    if (isConnected && client && !hasLoadedStatusesRef.current) {
      hasLoadedStatusesRef.current = true;

      // Load stored statuses first, THEN refresh from room state
      // This ensures database status is loaded before room state detection runs
      const initBridgeStatuses = async () => {
        await loadStoredBridgeStatuses();
        console.log('[Matrix] Stored bridge statuses loaded, waiting before room state refresh...');

        // Wait a bit for React state to settle, then refresh from room state
        // Room state refresh won't overwrite connected statuses (see use-bridge-base.ts)
        setTimeout(() => {
          console.log('[Matrix] Refreshing all bridge statuses from room state...');
          bridgeRefreshRef.current.whatsapp();
          bridgeRefreshRef.current.discord();
          bridgeRefreshRef.current.slack();
          bridgeRefreshRef.current.signal();
          bridgeRefreshRef.current.imessage();
        }, 2000);
      };

      initBridgeStatuses();
    }
  }, [isConnected, client, loadStoredBridgeStatuses]);

  // Reset the flag when disconnected so we reload on reconnect
  useEffect(() => {
    if (!isConnected) {
      hasLoadedStatusesRef.current = false;
    }
  }, [isConnected]);

  // Combined context value for backwards compatibility
  const sendBridgeCommand = useCallback(async (bridge: BridgeType, command: string): Promise<string> => {
    switch (bridge) {
      case 'whatsapp': return whatsappBridge.sendCommand(command);
      case 'discord': return discordBridge.sendCommand(command);
      case 'slack': return slackBridge.sendCommand(command);
      case 'signal': return signalBridge.sendCommand(command);
      case 'imessage': return imessageBridge.sendCommand(command);
      default: throw new Error(`Unknown bridge type: ${bridge}`);
    }
  }, [whatsappBridge, discordBridge, slackBridge, signalBridge, imessageBridge]);

  const refreshBridgeStatus = useCallback(async (bridge: BridgeType): Promise<void> => {
    switch (bridge) {
      case 'whatsapp': return whatsappBridge.refreshStatus();
      case 'discord': return discordBridge.refreshStatus();
      case 'slack': return slackBridge.refreshStatus();
      case 'signal': return signalBridge.refreshStatus();
      case 'imessage': return imessageBridge.refreshStatus();
    }
  }, [whatsappBridge, discordBridge, slackBridge, signalBridge, imessageBridge]);

  const setBridgeConnected = useCallback((bridge: BridgeType, connected: boolean, username?: string): void => {
    switch (bridge) {
      case 'whatsapp': return whatsappBridge.setConnected(connected, username);
      case 'discord': return discordBridge.setConnected(connected, username);
      case 'slack': return slackBridge.setConnected(connected, username);
      case 'signal': return signalBridge.setConnected(connected, username);
      case 'imessage': return imessageBridge.setConnected(connected, username);
    }
  }, [whatsappBridge, discordBridge, slackBridge, signalBridge, imessageBridge]);

  const disconnectBridge = useCallback(async (bridge: BridgeType): Promise<boolean> => {
    // iMessage uses REST API (client-side integration, not Matrix bridge)
    if (bridge === 'imessage') {
      try {
        console.log('[Matrix] Disconnecting iMessage via REST API...');
        const response = await fetch('/api/integrations/imessage/disconnect', {
          method: 'POST',
          credentials: 'include',
        });

        if (!response.ok) {
          const data = await response.json();
          console.error('[Matrix] iMessage disconnect failed:', data.error);
          // Still update local state even if API fails
        }

        imessageBridge.setConnected(false);
        console.log('[Matrix] iMessage disconnected successfully');
        return true;
      } catch (err) {
        console.error('[Matrix] iMessage disconnect error:', err);
        imessageBridge.setConnected(false);
        return false;
      }
    }

    // Other bridges use Matrix bridge commands
    switch (bridge) {
      case 'whatsapp': return whatsappBridge.disconnect();
      case 'discord': return discordBridge.disconnect();
      case 'slack': return slackBridge.disconnect();
      case 'signal': return signalBridge.disconnect();
      default: return false;
    }
  }, [whatsappBridge, discordBridge, slackBridge, signalBridge, imessageBridge]);

  const createBridgeDM = useCallback(async (bridge: BridgeType): Promise<string> => {
    switch (bridge) {
      case 'whatsapp': return whatsappBridge.createDM();
      case 'discord': return discordBridge.createDM();
      case 'slack': return slackBridge.createDM();
      case 'signal': return signalBridge.createDM();
      case 'imessage': return imessageBridge.createDM();
      default: throw new Error(`Unknown bridge type: ${bridge}`);
    }
  }, [whatsappBridge, discordBridge, slackBridge, signalBridge, imessageBridge]);

  const recreateBridgeRoom = useCallback(async (bridge: BridgeType): Promise<string> => {
    switch (bridge) {
      case 'whatsapp': return whatsappBridge.recreateRoom();
      case 'discord': return discordBridge.recreateRoom();
      case 'slack': return slackBridge.recreateRoom();
      case 'signal': return signalBridge.recreateRoom();
      case 'imessage': return imessageBridge.recreateRoom();
      default: throw new Error(`Unknown bridge type: ${bridge}`);
    }
  }, [whatsappBridge, discordBridge, slackBridge, signalBridge, imessageBridge]);

  const combinedValue: MatrixBridgesContextValue = {
    sendBridgeCommand,
    bridgeStatuses,
    refreshBridgeStatus,
    setBridgeConnected,
    disconnectBridge,
    createBridgeDM,
    recreateBridgeRoom,
  };

  return (
    <MatrixBridgesContext.Provider value={combinedValue}>
      <WhatsAppBridgeContext.Provider value={whatsappBridge}>
        <DiscordBridgeContext.Provider value={discordBridge}>
          <SlackBridgeContext.Provider value={slackBridge}>
            <SignalBridgeContext.Provider value={signalBridge}>
              <IMessageBridgeContext.Provider value={imessageBridge}>
                {children}
              </IMessageBridgeContext.Provider>
            </SignalBridgeContext.Provider>
          </SlackBridgeContext.Provider>
        </DiscordBridgeContext.Provider>
      </WhatsAppBridgeContext.Provider>
    </MatrixBridgesContext.Provider>
  );
}

/**
 * Hook to access all bridge functionality (backwards compatible)
 */
export function useMatrixBridges(): MatrixBridgesContextValue {
  const context = useContext(MatrixBridgesContext);
  if (!context) {
    throw new Error('useMatrixBridges must be used within a MatrixBridgesProvider');
  }
  return context;
}

export { MatrixBridgesContext };
