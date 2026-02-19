"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
  useRef,
} from "react";
import type {
  BridgeType,
  BridgeStatus,
  BridgeCapabilities,
  MatrixClient,
  MatrixBridgesContextValue,
  Room,
  DiscordGuildInfo,
  AvailableDiscordGuild,
  SlackWorkspaceInfo,
} from "../types";
import { useBridgeBase } from "../hooks/bridges/use-bridge-base";
import { BRIDGE_BOTS } from "@/lib/matrix/client";
import {
  WhatsAppBridgeContext,
  DiscordBridgeContext,
  SlackBridgeContext,
  SignalBridgeContext,
  IMessageBridgeContext,
  TelegramBridgeContext,
  MessengerBridgeContext,
  InstagramBridgeContext,
} from "../hooks/bridges";
import {
  WHATSAPP_BRIDGE_CAPABILITIES,
  SIGNAL_BRIDGE_CAPABILITIES,
  DISCORD_BRIDGE_CAPABILITIES,
  SLACK_BRIDGE_CAPABILITIES,
  IMESSAGE_BRIDGE_CAPABILITIES,
  LINKEDIN_BRIDGE_CAPABILITIES,
  GOOGLEMESSAGES_BRIDGE_CAPABILITIES,
  GOOGLEVOICE_BRIDGE_CAPABILITIES,
  TELEGRAM_BRIDGE_CAPABILITIES,
  MESSENGER_BRIDGE_CAPABILITIES,
  INSTAGRAM_BRIDGE_CAPABILITIES,
} from "@/lib/integrations/types";
import { createDebugLogger } from "@/lib/debug";

/**
 * Map of bridge types to their capabilities.
 */
const BRIDGE_CAPABILITIES: Record<BridgeType, BridgeCapabilities> = {
  whatsapp: WHATSAPP_BRIDGE_CAPABILITIES,
  signal: SIGNAL_BRIDGE_CAPABILITIES,
  discord: DISCORD_BRIDGE_CAPABILITIES,
  slack: SLACK_BRIDGE_CAPABILITIES,
  imessage: IMESSAGE_BRIDGE_CAPABILITIES,
  googlemessages: GOOGLEMESSAGES_BRIDGE_CAPABILITIES,
  googlevoice: GOOGLEVOICE_BRIDGE_CAPABILITIES,
  linkedin: LINKEDIN_BRIDGE_CAPABILITIES,
  telegram: TELEGRAM_BRIDGE_CAPABILITIES,
  messenger: MESSENGER_BRIDGE_CAPABILITIES,
  instagram: INSTAGRAM_BRIDGE_CAPABILITIES,
};

const log = createDebugLogger("MatrixBridges");

// Combined bridges context (for backwards compatibility)
const MatrixBridgesContext = createContext<MatrixBridgesContextValue | null>(
  null,
);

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
  const [bridgeStatuses, setBridgeStatuses] = useState<
    Record<BridgeType, BridgeStatus | null>
  >({
    whatsapp: null,
    discord: null,
    slack: null,
    signal: null,
    imessage: null,
    googlemessages: null,
    googlevoice: null,
    linkedin: null,
    telegram: null,
    messenger: null,
    instagram: null,
  });

  // Track if we've already loaded statuses to prevent loops
  const hasLoadedStatusesRef = useRef(false);

  // Create individual bridge hooks with their capabilities
  const whatsappBridge = useBridgeBase({
    bridge: "whatsapp",
    client,
    bridgeStatuses,
    capabilities: BRIDGE_CAPABILITIES.whatsapp,
    getOrCreateDMRoom,
    ensureRoomCryptoRegistered,
    loadSdk,
    setBridgeStatuses,
    reconnect,
  });

  const discordBridge = useBridgeBase({
    bridge: "discord",
    client,
    bridgeStatuses,
    capabilities: BRIDGE_CAPABILITIES.discord,
    getOrCreateDMRoom,
    ensureRoomCryptoRegistered,
    loadSdk,
    setBridgeStatuses,
    reconnect,
  });

  const slackBridge = useBridgeBase({
    bridge: "slack",
    client,
    bridgeStatuses,
    capabilities: BRIDGE_CAPABILITIES.slack,
    getOrCreateDMRoom,
    ensureRoomCryptoRegistered,
    loadSdk,
    setBridgeStatuses,
    reconnect,
  });

  const signalBridge = useBridgeBase({
    bridge: "signal",
    client,
    bridgeStatuses,
    capabilities: BRIDGE_CAPABILITIES.signal,
    getOrCreateDMRoom,
    ensureRoomCryptoRegistered,
    loadSdk,
    setBridgeStatuses,
    reconnect,
  });

  const imessageBridge = useBridgeBase({
    bridge: "imessage",
    client,
    bridgeStatuses,
    capabilities: BRIDGE_CAPABILITIES.imessage,
    getOrCreateDMRoom,
    ensureRoomCryptoRegistered,
    loadSdk,
    setBridgeStatuses,
    reconnect,
  });

  const googlemessagesBridge = useBridgeBase({
    bridge: "googlemessages",
    client,
    bridgeStatuses,
    capabilities: BRIDGE_CAPABILITIES.googlemessages,
    getOrCreateDMRoom,
    ensureRoomCryptoRegistered,
    loadSdk,
    setBridgeStatuses,
    reconnect,
  });

  const googlevoiceBridge = useBridgeBase({
    bridge: "googlevoice",
    client,
    bridgeStatuses,
    capabilities: BRIDGE_CAPABILITIES.googlevoice,
    getOrCreateDMRoom,
    ensureRoomCryptoRegistered,
    loadSdk,
    setBridgeStatuses,
    reconnect,
  });

  const linkedinBridge = useBridgeBase({
    bridge: "linkedin",
    client,
    bridgeStatuses,
    capabilities: BRIDGE_CAPABILITIES.linkedin,
    getOrCreateDMRoom,
    ensureRoomCryptoRegistered,
    loadSdk,
    setBridgeStatuses,
    reconnect,
  });

  const messengerBridge = useBridgeBase({
    bridge: "messenger",
    client,
    bridgeStatuses,
    capabilities: BRIDGE_CAPABILITIES.messenger,
    getOrCreateDMRoom,
    ensureRoomCryptoRegistered,
    loadSdk,
    setBridgeStatuses,
    reconnect,
  });

  const instagramBridge = useBridgeBase({
    bridge: "instagram",
    client,
    bridgeStatuses,
    capabilities: BRIDGE_CAPABILITIES.instagram,
    getOrCreateDMRoom,
    ensureRoomCryptoRegistered,
    loadSdk,
    setBridgeStatuses,
    reconnect,
  });

  const telegramBridge = useBridgeBase({
    bridge: "telegram",
    client,
    bridgeStatuses,
    capabilities: BRIDGE_CAPABILITIES.telegram,
    getOrCreateDMRoom,
    ensureRoomCryptoRegistered,
    loadSdk,
    setBridgeStatuses,
    reconnect,
  });

  // Load stored bridge statuses from database
  // Returns the loaded statuses for immediate use (state update is async)
  const loadStoredBridgeStatuses = useCallback(async (): Promise<
    Record<BridgeType, BridgeStatus | null>
  > => {
    const defaultStatuses: Record<BridgeType, BridgeStatus | null> = {
      whatsapp: null,
      discord: null,
      slack: null,
      signal: null,
      imessage: null,
      googlemessages: null,
      googlevoice: null,
      linkedin: null,
      telegram: null,
      messenger: null,
      instagram: null,
    };

    try {
      const response = await fetch("/api/matrix/bridge-status");
      if (response.ok) {
        const data = await response.json();
        if (data.bridges) {
          log.log(" Loaded stored bridge statuses:", data.bridges);
          const newStatuses: Record<BridgeType, BridgeStatus | null> = {
            ...defaultStatuses,
          };
          for (const [key, status] of Object.entries(data.bridges)) {
            const bridgeKey = key as BridgeType;
            if (bridgeKey in newStatuses) {
              newStatuses[bridgeKey] = status as BridgeStatus;
            }
          }
          setBridgeStatuses(newStatuses);
          return newStatuses; // Return for immediate use
        }
      }
    } catch (err) {
      log.error(" Failed to load stored bridge statuses:", err);
    }
    return defaultStatuses;
  }, []);

  // Store refs to bridge refresh functions to avoid dependency loops
  const bridgeRefreshRef = useRef({
    whatsapp: whatsappBridge.refreshStatus,
    discord: discordBridge.refreshStatus,
    slack: slackBridge.refreshStatus,
    signal: signalBridge.refreshStatus,
    imessage: imessageBridge.refreshStatus,
    googlemessages: googlemessagesBridge.refreshStatus,
    googlevoice: googlevoiceBridge.refreshStatus,
    linkedin: linkedinBridge.refreshStatus,
    telegram: telegramBridge.refreshStatus,
    messenger: messengerBridge.refreshStatus,
    instagram: instagramBridge.refreshStatus,
  });
  bridgeRefreshRef.current = {
    whatsapp: whatsappBridge.refreshStatus,
    discord: discordBridge.refreshStatus,
    slack: slackBridge.refreshStatus,
    signal: signalBridge.refreshStatus,
    imessage: imessageBridge.refreshStatus,
    googlemessages: googlemessagesBridge.refreshStatus,
    googlevoice: googlevoiceBridge.refreshStatus,
    linkedin: linkedinBridge.refreshStatus,
    telegram: telegramBridge.refreshStatus,
    messenger: messengerBridge.refreshStatus,
    instagram: instagramBridge.refreshStatus,
  };

  // Clean up orphan rooms for bridges that are not connected
  // This prevents "Cannot encrypt event in unconfigured room" errors
  const cleanupOrphanBridgeRooms = useCallback(
    async (bridgeType: BridgeType) => {
      if (!client) return;

      // Patterns to identify bridge users
      const bridgeUserPattern =
        bridgeType === "imessage"
          ? /^@imessage[_-]/i
          : new RegExp(`^@${bridgeType}[_-]`, "i");
      const bridgeBotPattern = new RegExp(`^@${bridgeType}bot:`, "i");

      const allRooms = client.getRooms();
      const orphanRooms: string[] = [];

      for (const room of allRooms) {
        const members = room.getJoinedMembers();
        const memberIds = members.map((m: { userId: string }) => m.userId);

        // Check if any member is a bridge puppet or the bridge bot
        const hasBridgeUser = memberIds.some(
          (id: string) =>
            bridgeUserPattern.test(id) || bridgeBotPattern.test(id),
        );

        if (hasBridgeUser) {
          orphanRooms.push(room.roomId);
        }
      }

      if (orphanRooms.length === 0) return;

      console.log(
        `[Matrix] Cleaning up ${orphanRooms.length} orphan ${bridgeType} rooms...`,
      );

      for (const roomId of orphanRooms) {
        try {
          console.log(`[Matrix] Leaving orphan ${bridgeType} room: ${roomId}`);
          await client.leave(roomId);
          try {
            await client.forget(roomId);
          } catch {
            // forget may fail if room is already gone
          }
        } catch (err) {
          console.warn(`[Matrix] Failed to leave orphan room ${roomId}:`, err);
        }
      }

      console.log(
        `[Matrix] Cleaned up ${orphanRooms.length} orphan ${bridgeType} rooms`,
      );
    },
    [client],
  );

  // Load stored statuses when connected, then verify "connected" bridges
  // Only runs once when first connected (hasLoadedStatusesRef prevents loops)
  useEffect(() => {
    if (isConnected && client && !hasLoadedStatusesRef.current) {
      hasLoadedStatusesRef.current = true;

      // Load stored statuses first, THEN verify connected bridges
      // This ensures database status is loaded before verification runs
      const initBridgeStatuses = async () => {
        // loadStoredBridgeStatuses returns the statuses for immediate use
        // (state update via setBridgeStatuses is async and won't be available yet)
        const loadedStatuses = await loadStoredBridgeStatuses();
        log.log(" Stored bridge statuses loaded:", loadedStatuses);

        // Clean up orphan rooms for bridges that are NOT connected
        // This handles the case where rooms exist from previous session but bridge is disconnected
        const bridgeTypes: BridgeType[] = [
          "discord",
          "slack",
          "whatsapp",
          "signal",
          "imessage",
          "googlemessages",
          "googlevoice",
          "linkedin",
          "telegram",
          "messenger",
          "instagram",
        ];
        for (const bridgeType of bridgeTypes) {
          // Skip iMessage - its status can only be verified from the desktop app.
          // Browser has no way to check if the bridge is running, so we must
          // never destroy rooms that the bridge may be actively managing.
          if (bridgeType === "imessage") continue;

          // Use the returned statuses directly (not bridgeStatuses state which may not be updated yet)
          // Only clean up rooms when bridge is EXPLICITLY disconnected (connected === false),
          // not when status is unknown/null. Destroying rooms is irreversible and the bridge
          // would need to re-sync them from scratch.
          const status = loadedStatuses[bridgeType];
          if (status && status.connected === false) {
            console.log(
              `[Matrix] Bridge ${bridgeType} explicitly disconnected, cleaning up orphan rooms...`,
            );
            await cleanupOrphanBridgeRooms(bridgeType);
          } else if (!status) {
            console.log(
              `[Matrix] Bridge ${bridgeType} status unknown, skipping orphan cleanup (will verify later)`,
            );
          } else {
            console.log(
              `[Matrix] Bridge ${bridgeType} is connected, skipping orphan cleanup`,
            );
          }
        }

        // Verify bridges that database says are "connected"
        // This catches stale database state (e.g., bridge disconnected but DB wasn't updated)
        // Only verify "connected" bridges - don't ping disconnected ones as it could
        // interfere with active login flows
        log.log(" Verifying connected bridge statuses...");
        const verifyPromises: Promise<void>[] = [];

        for (const bridgeType of bridgeTypes) {
          const status = loadedStatuses[bridgeType];
          if (status?.connected) {
            log.log(
              ` Queuing verification for ${bridgeType} (database says connected)`,
            );
            // Small delay between verifications to avoid overwhelming the bridges
            const delay = verifyPromises.length * 500;
            verifyPromises.push(
              new Promise((resolve) => setTimeout(resolve, delay)).then(() => {
                log.log(` Verifying ${bridgeType} connection status...`);
                return bridgeRefreshRef.current[bridgeType]?.();
              }),
            );
          }
        }

        if (verifyPromises.length > 0) {
          // Run verifications in background - don't block UI
          Promise.all(verifyPromises)
            .then(() => {
              log.log(" Bridge status verification complete");
            })
            .catch((err) => {
              log.warn(" Some bridge verifications failed:", err);
            });
        } else {
          log.log(" No connected bridges to verify");
        }
      };

      initBridgeStatuses();
    }
  }, [
    isConnected,
    client,
    loadStoredBridgeStatuses,
    bridgeStatuses,
    cleanupOrphanBridgeRooms,
  ]);

  // Reset the flag when disconnected so we reload on reconnect
  useEffect(() => {
    if (!isConnected) {
      hasLoadedStatusesRef.current = false;
    }
  }, [isConnected]);

  // LinkedIn auto-reconnect: detect BAD_CREDENTIALS and silently re-authenticate
  // using fresh cookies from the browser extension
  const linkedinReconnectCooldownRef = useRef<number>(0);
  const linkedinReconnectingRef = useRef(false);

  useEffect(() => {
    if (!client || !isConnected) return;

    const linkedinBotId = BRIDGE_BOTS.linkedin;

    const handleTimeline = async (
      event: { getSender?: () => string; getContent?: () => { body?: string }; getType?: () => string },
    ) => {
      const sender = event.getSender?.();
      if (sender !== linkedinBotId) return;
      if (event.getType?.() !== "m.room.message") return;

      const body = event.getContent?.()?.body || "";
      const lowerBody = body.toLowerCase();

      // Detect credential failures from bridge status updates
      if (
        !lowerBody.includes("bad_credentials") &&
        !lowerBody.includes("cookie was deleted") &&
        !lowerBody.includes("access token is no longer valid") &&
        !lowerBody.includes("li_at cookie")
      ) {
        return;
      }

      // Cooldown: don't retry more than once per 2 minutes
      const now = Date.now();
      if (now - linkedinReconnectCooldownRef.current < 120_000) {
        log.log(" LinkedIn BAD_CREDENTIALS detected, but cooldown active");
        return;
      }
      if (linkedinReconnectingRef.current) return;

      log.log(" LinkedIn BAD_CREDENTIALS detected, attempting auto-reconnect...");
      linkedinReconnectCooldownRef.current = now;
      linkedinReconnectingRef.current = true;

      try {
        // Request fresh cookies from the browser extension
        const credentials = await new Promise<{
          success: boolean;
          cookie_header?: string;
          x_li_track?: string;
          x_li_page_instance?: string;
          error?: string;
        }>((resolve, reject) => {
          const channel = new MessageChannel();
          const timeout = setTimeout(() => reject(new Error("Extension timeout")), 5000);

          channel.port1.onmessage = (e) => {
            clearTimeout(timeout);
            resolve(e.data);
          };

          window.postMessage(
            { type: "APPMEEE_REFRESH_CREDENTIALS", platform: "linkedin" },
            "*",
            [channel.port2],
          );
        });

        if (!credentials.success || !credentials.cookie_header) {
          log.warn(" Could not refresh LinkedIn cookies:", credentials.error);
          linkedinReconnectingRef.current = false;
          return;
        }

        if (!credentials.cookie_header.includes("JSESSIONID")) {
          log.warn(" Refreshed cookies missing JSESSIONID, skipping reconnect");
          linkedinReconnectingRef.current = false;
          return;
        }

        // Build JSON with full qualified field IDs
        const fields: Record<string, string> = {
          "fi.mau.linkedin.login.cookie_header": credentials.cookie_header,
        };
        if (credentials.x_li_track) {
          fields["fi.mau.linkedin.login.x_li_track"] = credentials.x_li_track;
        }
        if (credentials.x_li_page_instance) {
          fields["fi.mau.linkedin.login.x_li_page_instance"] = credentials.x_li_page_instance;
        }

        // Step 1: Start the login flow
        await linkedinBridge.sendCommand("login cookies");
        await new Promise((resolve) => setTimeout(resolve, 1500));

        // Step 2: Send fresh credentials
        const response = await linkedinBridge.sendCommand(JSON.stringify(fields));
        log.log(" LinkedIn auto-reconnect response:", response);

        if (response && !response.toLowerCase().includes("error")) {
          log.log(" LinkedIn auto-reconnect successful");
          linkedinBridge.setConnected(true);
        } else {
          log.warn(" LinkedIn auto-reconnect failed:", response);
          linkedinBridge.setConnected(false);
        }
      } catch (err) {
        log.warn(" LinkedIn auto-reconnect error:", err);
      } finally {
        linkedinReconnectingRef.current = false;
      }
    };

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (client as any).on?.("Room.timeline", handleTimeline);
    return () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (client as any).removeListener?.("Room.timeline", handleTimeline);
    };
  }, [client, isConnected, linkedinBridge]);

  // Combined context value for backwards compatibility
  const sendBridgeCommand = useCallback(
    async (bridge: BridgeType, command: string): Promise<string> => {
      switch (bridge) {
        case "whatsapp":
          return whatsappBridge.sendCommand(command);
        case "discord":
          return discordBridge.sendCommand(command);
        case "slack":
          return slackBridge.sendCommand(command);
        case "signal":
          return signalBridge.sendCommand(command);
        case "imessage":
          return imessageBridge.sendCommand(command);
        case "googlemessages":
          return googlemessagesBridge.sendCommand(command);
        case "googlevoice":
          return googlevoiceBridge.sendCommand(command);
        case "linkedin":
          return linkedinBridge.sendCommand(command);
        case "telegram":
          return telegramBridge.sendCommand(command);
        case "messenger":
          return messengerBridge.sendCommand(command);
        case "instagram":
          return instagramBridge.sendCommand(command);
        default:
          throw new Error(`Unknown bridge type: ${bridge}`);
      }
    },
    [
      whatsappBridge,
      discordBridge,
      slackBridge,
      signalBridge,
      imessageBridge,
      googlemessagesBridge,
      googlevoiceBridge,
      linkedinBridge,
      telegramBridge,
      messengerBridge,
      instagramBridge,
    ],
  );

  const refreshBridgeStatus = useCallback(
    async (bridge: BridgeType): Promise<void> => {
      switch (bridge) {
        case "whatsapp":
          return whatsappBridge.refreshStatus();
        case "discord":
          return discordBridge.refreshStatus();
        case "slack":
          return slackBridge.refreshStatus();
        case "signal":
          return signalBridge.refreshStatus();
        case "imessage":
          return imessageBridge.refreshStatus();
        case "googlemessages":
          return googlemessagesBridge.refreshStatus();
        case "googlevoice":
          return googlevoiceBridge.refreshStatus();
        case "linkedin":
          return linkedinBridge.refreshStatus();
        case "telegram":
          return telegramBridge.refreshStatus();
        case "messenger":
          return messengerBridge.refreshStatus();
        case "instagram":
          return instagramBridge.refreshStatus();
      }
    },
    [
      whatsappBridge,
      discordBridge,
      slackBridge,
      signalBridge,
      imessageBridge,
      googlemessagesBridge,
      googlevoiceBridge,
      linkedinBridge,
      telegramBridge,
      messengerBridge,
      instagramBridge,
    ],
  );

  const setBridgeConnected = useCallback(
    (bridge: BridgeType, connected: boolean, username?: string): void => {
      switch (bridge) {
        case "whatsapp":
          return whatsappBridge.setConnected(connected, username);
        case "discord":
          return discordBridge.setConnected(connected, username);
        case "slack":
          return slackBridge.setConnected(connected, username);
        case "signal":
          return signalBridge.setConnected(connected, username);
        case "imessage":
          return imessageBridge.setConnected(connected, username);
        case "googlemessages":
          return googlemessagesBridge.setConnected(connected, username);
        case "googlevoice":
          return googlevoiceBridge.setConnected(connected, username);
        case "linkedin":
          return linkedinBridge.setConnected(connected, username);
        case "telegram":
          return telegramBridge.setConnected(connected, username);
        case "messenger":
          return messengerBridge.setConnected(connected, username);
        case "instagram":
          return instagramBridge.setConnected(connected, username);
      }
    },
    [
      whatsappBridge,
      discordBridge,
      slackBridge,
      signalBridge,
      imessageBridge,
      googlemessagesBridge,
      googlevoiceBridge,
      linkedinBridge,
      telegramBridge,
      messengerBridge,
      instagramBridge,
    ],
  );

  const disconnectBridge = useCallback(
    async (bridge: BridgeType): Promise<boolean> => {
      // iMessage uses REST API (client-side integration, not Matrix bridge)
      if (bridge === "imessage") {
        try {
          log.log(" Disconnecting iMessage via REST API...");
          const response = await fetch(
            "/api/integrations/imessage/disconnect",
            {
              method: "POST",
              credentials: "include",
            },
          );

          if (!response.ok) {
            const data = await response.json();
            log.error(" iMessage disconnect failed:", data.error);
            // Still update local state even if API fails
          }

          imessageBridge.setConnected(false);
          log.log(" iMessage disconnected successfully");
          return true;
        } catch (err) {
          log.error(" iMessage disconnect error:", err);
          imessageBridge.setConnected(false);
          return false;
        }
      }

      // Other bridges use Matrix bridge commands
      switch (bridge) {
        case "whatsapp":
          return whatsappBridge.disconnect();
        case "discord":
          return discordBridge.disconnect();
        case "slack":
          return slackBridge.disconnect();
        case "signal":
          return signalBridge.disconnect();
        case "googlemessages":
          return googlemessagesBridge.disconnect();
        case "googlevoice":
          return googlevoiceBridge.disconnect();
        case "linkedin":
          return linkedinBridge.disconnect();
        case "telegram":
          return telegramBridge.disconnect();
        case "messenger":
          return messengerBridge.disconnect();
        case "instagram":
          return instagramBridge.disconnect();
        default:
          return false;
      }
    },
    [
      whatsappBridge,
      discordBridge,
      slackBridge,
      signalBridge,
      imessageBridge,
      googlemessagesBridge,
      googlevoiceBridge,
      linkedinBridge,
      telegramBridge,
      messengerBridge,
      instagramBridge,
    ],
  );

  const createBridgeDM = useCallback(
    async (bridge: BridgeType): Promise<string> => {
      switch (bridge) {
        case "whatsapp":
          return whatsappBridge.createDM();
        case "discord":
          return discordBridge.createDM();
        case "slack":
          return slackBridge.createDM();
        case "signal":
          return signalBridge.createDM();
        case "imessage":
          return imessageBridge.createDM();
        case "googlemessages":
          return googlemessagesBridge.createDM();
        case "googlevoice":
          return googlevoiceBridge.createDM();
        case "linkedin":
          return linkedinBridge.createDM();
        case "telegram":
          return telegramBridge.createDM();
        case "messenger":
          return messengerBridge.createDM();
        case "instagram":
          return instagramBridge.createDM();
        default:
          throw new Error(`Unknown bridge type: ${bridge}`);
      }
    },
    [
      whatsappBridge,
      discordBridge,
      slackBridge,
      signalBridge,
      imessageBridge,
      googlemessagesBridge,
      googlevoiceBridge,
      linkedinBridge,
      telegramBridge,
      messengerBridge,
      instagramBridge,
    ],
  );

  const recreateBridgeRoom = useCallback(
    async (bridge: BridgeType): Promise<string> => {
      switch (bridge) {
        case "whatsapp":
          return whatsappBridge.recreateRoom();
        case "discord":
          return discordBridge.recreateRoom();
        case "slack":
          return slackBridge.recreateRoom();
        case "signal":
          return signalBridge.recreateRoom();
        case "imessage":
          return imessageBridge.recreateRoom();
        case "googlemessages":
          return googlemessagesBridge.recreateRoom();
        case "googlevoice":
          return googlevoiceBridge.recreateRoom();
        case "linkedin":
          return linkedinBridge.recreateRoom();
        case "telegram":
          return telegramBridge.recreateRoom();
        case "messenger":
          return messengerBridge.recreateRoom();
        case "instagram":
          return instagramBridge.recreateRoom();
        default:
          throw new Error(`Unknown bridge type: ${bridge}`);
      }
    },
    [
      whatsappBridge,
      discordBridge,
      slackBridge,
      signalBridge,
      imessageBridge,
      googlemessagesBridge,
      googlevoiceBridge,
      linkedinBridge,
      telegramBridge,
      messengerBridge,
      instagramBridge,
    ],
  );

  // Get capabilities for a specific bridge type
  const getBridgeCapabilities = useCallback((bridge: BridgeType) => {
    return BRIDGE_CAPABILITIES[bridge];
  }, []);

  // Helper to convert mxc:// URL to authenticated HTTP URL (same pattern as inbox)
  const mxcToHttp = useCallback(
    (mxcUrl: string | undefined): string | undefined => {
      if (!mxcUrl || !mxcUrl.startsWith("mxc://")) return undefined;
      const homeserver =
        client?.getHomeserverUrl?.() ||
        process.env.NEXT_PUBLIC_MATRIX_HOMESERVER_URL ||
        "https://matrix.appmeee.com";
      const parts = mxcUrl.replace("mxc://", "").split("/");
      if (parts.length < 2) return undefined;
      const [server, mediaId] = parts;

      // Build base URL for thumbnail
      const baseUrl = `${homeserver}/_matrix/client/v1/media/thumbnail/${server}/${mediaId}?width=64&height=64`;

      // Add access token for authentication (required for Matrix media API)
      const accessToken = client?.getAccessToken?.();
      if (accessToken) {
        return `${baseUrl}&access_token=${encodeURIComponent(accessToken)}`;
      }
      return baseUrl;
    },
    [client],
  );

  // Get Discord guilds and channels directly from Matrix room state events
  // This avoids the need for bridge commands and works with the SDK directly
  const getDiscordGuilds = useCallback((): DiscordGuildInfo[] => {
    if (!client) {
      log.log(" getDiscordGuilds: No client");
      return [];
    }

    const allRooms = client.getRooms?.() || [];
    console.log(
      `[Matrix] getDiscordGuilds: Scanning ${allRooms.length} rooms for Discord bridges`,
    );

    // Maps for organizing data
    const guildsMap = new Map<string, DiscordGuildInfo>();
    const spaceIcons = new Map<string, string>(); // guildName -> iconUrl
    const categorySpaces = new Map<
      string,
      { name: string; guildName: string }
    >(); // spaceRoomId -> { name, guildName }
    const channelParents = new Map<string, string>(); // channelRoomId -> parentSpaceRoomId

    // First pass: collect all spaces (guild icons and category spaces)
    for (const room of allRooms) {
      try {
        const createEvent = room.currentState?.getStateEvents?.(
          "m.room.create",
          "",
        );
        const roomType = createEvent?.getContent?.()?.type;
        if (roomType !== "m.space") continue;

        // Get avatar for potential guild icon
        const mxcUrl = room.getMxcAvatarUrl?.();
        const avatarUrl = mxcToHttp(mxcUrl);
        if (avatarUrl && room.name) {
          spaceIcons.set(room.name, avatarUrl);
        }

        // Check if this space is a Discord category
        const timeline = room.getLiveTimeline?.();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const state = timeline?.getState?.("f" as any);
        const bridgeEvents = [
          ...(state?.getStateEvents?.("m.bridge") || []),
          ...(state?.getStateEvents?.("uk.half-shot.bridge") || []),
        ];

        for (const event of bridgeEvents) {
          const content = event.getContent?.();
          if (
            content?.protocol?.id === "discordgo" &&
            content.network?.displayname
          ) {
            // This is a Discord category space
            categorySpaces.set(room.roomId, {
              name:
                room.name || content.channel?.displayname || "Unknown Category",
              guildName: content.network.displayname,
            });
          }
        }
      } catch {
        // Skip
      }
    }

    // Second pass: collect channel parent relationships
    for (const room of allRooms) {
      try {
        const parentEvents =
          room.currentState?.getStateEvents?.("m.space.parent") || [];
        for (const pe of parentEvents) {
          const parentId = pe.getStateKey?.();
          const content = pe.getContent?.();
          if (content?.via && parentId) {
            channelParents.set(room.roomId, parentId);
            break; // Only need one parent
          }
        }
      } catch {
        // Skip
      }
    }

    // Third pass: collect channels and assign to guilds/categories
    for (const room of allRooms) {
      try {
        // Skip spaces
        const createEvent = room.currentState?.getStateEvents?.(
          "m.room.create",
          "",
        );
        if (createEvent?.getContent?.()?.type === "m.space") continue;

        // Only count joined rooms
        if (room.getMyMembership?.() !== "join") continue;

        const timeline = room.getLiveTimeline?.();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const state = timeline?.getState?.("f" as any);
        if (!state) continue;

        const bridgeEvents = [
          ...(state.getStateEvents?.("m.bridge") || []),
          ...(state.getStateEvents?.("uk.half-shot.bridge") || []),
        ];

        for (const event of bridgeEvents) {
          const content = event.getContent?.();
          if (content?.protocol?.id !== "discordgo") continue;

          const guildName = content.network?.displayname;
          if (!guildName || guildName === "Discord" || guildName === "")
            continue;

          const channelName =
            content.channel?.displayname || room.name || "Unknown Channel";
          const guildId = content.network?.id
            ? String(content.network.id)
            : undefined;
          const channelId = content.channel?.id
            ? String(content.channel.id)
            : undefined;

          // Find category for this channel
          const parentRoomId = channelParents.get(room.roomId);
          const category = parentRoomId
            ? categorySpaces.get(parentRoomId)
            : undefined;
          const categoryId =
            category?.guildName === guildName ? parentRoomId : undefined;

          // Initialize guild if needed
          if (!guildsMap.has(guildName)) {
            guildsMap.set(guildName, {
              guildName,
              guildId,
              icon: spaceIcons.get(guildName),
              channels: [],
              categories: [],
              uncategorizedChannels: [],
            });
          }

          const guild = guildsMap.get(guildName)!;
          if (guildId && !guild.guildId) guild.guildId = guildId;
          if (!guild.icon) guild.icon = spaceIcons.get(guildName);

          // Deduplicate by channelId
          if (
            channelId &&
            guild.channels.some((c) => c.channelId === channelId)
          )
            continue;

          const channelInfo = {
            roomId: room.roomId,
            channelName,
            channelId,
            categoryId,
          };
          guild.channels.push(channelInfo);

          // Also add to category or uncategorized
          if (categoryId && category) {
            let cat = guild.categories.find((c) => c.categoryId === categoryId);
            if (!cat) {
              cat = { categoryId, categoryName: category.name, channels: [] };
              guild.categories.push(cat);
            }
            if (!cat.channels.some((c) => c.channelId === channelId)) {
              cat.channels.push(channelInfo);
            }
          } else {
            if (
              !guild.uncategorizedChannels.some(
                (c) => c.channelId === channelId,
              )
            ) {
              guild.uncategorizedChannels.push(channelInfo);
            }
          }
        }
      } catch (err) {
        console.warn(
          `[Matrix] Failed to read state for room ${room.roomId}:`,
          err,
        );
      }
    }

    const guilds = Array.from(guildsMap.values());
    console.log(
      `[Matrix] getDiscordGuilds: Found ${guilds.length} guilds with ${guilds.reduce((acc, g) => acc + g.channels.length, 0)} total channels, ${guilds.reduce((acc, g) => acc + g.categories.length, 0)} categories`,
    );

    return guilds;
  }, [client, mxcToHttp]);

  // Fetch available Discord guilds via bridge command (includes unbridged ones)
  // Response format: "* Guild Name (`123456789`) - never bridge messages"
  const fetchAvailableDiscordGuilds = useCallback(async (): Promise<
    AvailableDiscordGuild[]
  > => {
    try {
      log.log(" Fetching available Discord guilds via bridge command...");
      const response = await discordBridge.sendCommand("guilds status");
      log.log(" Discord guilds status response:", response);

      const guilds: AvailableDiscordGuild[] = [];
      const lines = response.split("\n");

      for (const line of lines) {
        // Match mautrix-discord format: "* Guild Name (`123456789`) - bridging status"
        const match = line.match(/^\*\s+(.+?)\s+\(`(\d+)`\)\s+-\s+(.+)$/);
        if (match) {
          const bridgingStatus = match[3].toLowerCase();
          // "never bridge messages" = not bridged
          const bridged = !bridgingStatus.includes("never");
          guilds.push({
            name: match[1].trim(),
            id: match[2],
            bridged,
          });
        }
      }

      console.log(`[Matrix] Parsed ${guilds.length} available Discord guilds`);
      return guilds;
    } catch (err) {
      log.error(" Failed to fetch available Discord guilds:", err);
      throw err;
    }
  }, [discordBridge]);

  // Bridge a Discord guild using the bridge command
  const bridgeDiscordGuild = useCallback(
    async (guildId: string): Promise<string> => {
      console.log(`[Matrix] Bridging Discord guild ${guildId}...`);
      // Use --entire to bridge all channels in the guild
      const response = await discordBridge.sendCommand(
        `guilds bridge ${guildId} --entire`,
      );
      console.log(`[Matrix] Bridge guild response:`, response);
      return response;
    },
    [discordBridge],
  );

  // Get Slack workspaces and channels directly from Matrix room state events
  // Similar to getDiscordGuilds but for Slack bridge (mautrix-slack)
  const getSlackWorkspaces = useCallback((): SlackWorkspaceInfo[] => {
    if (!client) {
      log.log(" getSlackWorkspaces: No client");
      return [];
    }

    const allRooms = client.getRooms?.() || [];
    console.log(
      `[Matrix] getSlackWorkspaces: Scanning ${allRooms.length} rooms for Slack bridges`,
    );

    // Map for organizing workspaces
    const workspacesMap = new Map<string, SlackWorkspaceInfo>();
    const spaceIcons = new Map<string, string>(); // workspaceName -> iconUrl

    // First pass: collect workspace space icons
    for (const room of allRooms) {
      try {
        const createEvent = room.currentState?.getStateEvents?.(
          "m.room.create",
          "",
        );
        const roomType = createEvent?.getContent?.()?.type;
        if (roomType !== "m.space") continue;

        // Get avatar for potential workspace icon
        const mxcUrl = room.getMxcAvatarUrl?.();
        const avatarUrl = mxcToHttp(mxcUrl);
        if (avatarUrl && room.name) {
          spaceIcons.set(room.name, avatarUrl);
        }
      } catch {
        // Skip
      }
    }

    // Second pass: collect channels and assign to workspaces
    for (const room of allRooms) {
      try {
        // Skip spaces
        const createEvent = room.currentState?.getStateEvents?.(
          "m.room.create",
          "",
        );
        if (createEvent?.getContent?.()?.type === "m.space") continue;

        // Only count joined rooms
        if (room.getMyMembership?.() !== "join") continue;

        const timeline = room.getLiveTimeline?.();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const state = timeline?.getState?.("f" as any);
        if (!state) continue;

        const bridgeEvents = [
          ...(state.getStateEvents?.("m.bridge") || []),
          ...(state.getStateEvents?.("uk.half-shot.bridge") || []),
        ];

        for (const event of bridgeEvents) {
          const content = event.getContent?.();
          const protocolId = content?.protocol?.id || "";

          // Check for Slack protocol (mautrix-slack uses 'slack' in protocol ID)
          if (!protocolId.includes("slack")) continue;

          const workspaceName =
            content.network?.displayname || content.network?.name;
          if (
            !workspaceName ||
            workspaceName === "Slack" ||
            workspaceName === ""
          )
            continue;

          const channelName =
            content.channel?.displayname ||
            content.channel?.name ||
            room.name ||
            "Unknown Channel";
          const workspaceId = content.network?.id
            ? String(content.network.id)
            : undefined;
          const channelId = content.channel?.id
            ? String(content.channel.id)
            : undefined;

          // Determine if this is a DM or a channel
          // DMs typically don't have '#' prefix and may have 'dm' in channel type
          const channelType = content.channel?.type || "";
          const isDirect =
            channelType.includes("dm") ||
            channelType.includes("im") ||
            (!channelName.startsWith("#") && !channelName.startsWith("C"));

          // Initialize workspace if needed
          if (!workspacesMap.has(workspaceName)) {
            workspacesMap.set(workspaceName, {
              workspaceName,
              workspaceId,
              icon: spaceIcons.get(workspaceName),
              channels: [],
              directMessages: [],
            });
          }

          const workspace = workspacesMap.get(workspaceName)!;
          if (workspaceId && !workspace.workspaceId)
            workspace.workspaceId = workspaceId;
          if (!workspace.icon) workspace.icon = spaceIcons.get(workspaceName);

          // Deduplicate by channelId or roomId
          const existingChannel = workspace.channels.find(
            (c) =>
              (channelId && c.channelId === channelId) ||
              c.roomId === room.roomId,
          );
          const existingDM = workspace.directMessages.find(
            (c) =>
              (channelId && c.channelId === channelId) ||
              c.roomId === room.roomId,
          );

          if (existingChannel || existingDM) continue;

          const channelInfo = {
            roomId: room.roomId,
            channelName: channelName.startsWith("#")
              ? channelName
              : isDirect
                ? channelName
                : `#${channelName}`,
            channelId,
            isDirect,
          };

          if (isDirect) {
            workspace.directMessages.push(channelInfo);
          } else {
            workspace.channels.push(channelInfo);
          }
        }
      } catch (err) {
        console.warn(
          `[Matrix] Failed to read Slack state for room ${room.roomId}:`,
          err,
        );
      }
    }

    const workspaces = Array.from(workspacesMap.values());
    const totalChannels = workspaces.reduce(
      (acc, w) => acc + w.channels.length,
      0,
    );
    const totalDMs = workspaces.reduce(
      (acc, w) => acc + w.directMessages.length,
      0,
    );
    console.log(
      `[Matrix] getSlackWorkspaces: Found ${workspaces.length} workspaces with ${totalChannels} channels and ${totalDMs} DMs`,
    );

    return workspaces;
  }, [client, mxcToHttp]);

  const combinedValue: MatrixBridgesContextValue = {
    sendBridgeCommand,
    bridgeStatuses,
    refreshBridgeStatus,
    setBridgeConnected,
    disconnectBridge,
    createBridgeDM,
    recreateBridgeRoom,
    getBridgeCapabilities,
    getDiscordGuilds,
    fetchAvailableDiscordGuilds,
    bridgeDiscordGuild,
    getSlackWorkspaces,
  };

  return (
    <MatrixBridgesContext.Provider value={combinedValue}>
      <WhatsAppBridgeContext.Provider value={whatsappBridge}>
        <DiscordBridgeContext.Provider value={discordBridge}>
          <SlackBridgeContext.Provider value={slackBridge}>
            <SignalBridgeContext.Provider value={signalBridge}>
              <IMessageBridgeContext.Provider value={imessageBridge}>
                <TelegramBridgeContext.Provider value={telegramBridge}>
                  <MessengerBridgeContext.Provider value={messengerBridge}>
                    <InstagramBridgeContext.Provider value={instagramBridge}>
                      {children}
                    </InstagramBridgeContext.Provider>
                  </MessengerBridgeContext.Provider>
                </TelegramBridgeContext.Provider>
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
    throw new Error(
      "useMatrixBridges must be used within a MatrixBridgesProvider",
    );
  }
  return context;
}

export { MatrixBridgesContext };
