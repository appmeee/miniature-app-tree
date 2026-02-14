/**
 * Matrix sync event handling hook
 *
 * Handles:
 * - Sync state changes (PREPARED, SYNCING, etc.)
 * - Room reconciliation with database
 * - Bridge room syncing
 * - Electron bridge initialization
 */

import { useCallback, useRef } from "react";
import { MATRIX_CONFIG } from "@/lib/matrix/client";
import { detectBridgeType } from "../utils/bridge-detection";
import type { MatrixClient, Room } from "../types";

export interface SyncCallbacks {
  onRoomsUpdated: (rooms: Room[]) => void;
  onConnectedChange: (connected: boolean) => void;
  onInitialSyncComplete?: (client: MatrixClient) => Promise<void>;
}

export interface UseMatrixSyncReturn {
  setupSyncHandlers: (
    client: MatrixClient,
    sdk: typeof import("matrix-js-sdk"),
    callbacks: SyncCallbacks,
  ) => void;
  reconcileRoomMappings: (client: MatrixClient) => Promise<void>;
  syncBridgeRooms: (client: MatrixClient) => Promise<void>;
}

export function useMatrixSync(): UseMatrixSyncReturn {
  const roomReconciliationDoneRef = useRef(false);
  const electronBridgesInitializedRef = useRef(false);
  const syncCycleCountRef = useRef(0);

  /**
   * Reconcile room mappings between Matrix client and database
   */
  const reconcileRoomMappings = useCallback(async (client: MatrixClient) => {
    try {
      console.log(
        "[Matrix] Reconciling room mappings with actual membership...",
      );

      const joinedRooms = client.getRooms();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const joinedRoomIds = new Set(joinedRooms.map((r: any) => r.roomId));
      console.log(`[Matrix] Client is joined to ${joinedRoomIds.size} rooms`);

      const response = await fetch("/api/matrix/rooms", {
        credentials: "include",
      });

      if (!response.ok) {
        console.error(
          "[Matrix] Failed to fetch room mappings:",
          await response.text(),
        );
        return;
      }

      const data = await response.json();
      const dbRooms: Array<{
        conversationId: string;
        matrixRoomId: string;
        title: string;
        bridgeType: string;
      }> = data.rooms || [];

      console.log(`[Matrix] Database has ${dbRooms.length} room mappings`);

      const staleRoomIds: string[] = [];
      const roomsRejoined: string[] = [];
      const roomsToVerify: string[] = [];

      for (const dbRoom of dbRooms) {
        if (!joinedRoomIds.has(dbRoom.matrixRoomId)) {
          console.log(
            `[Matrix] Stale mapping detected: ${dbRoom.title} (${dbRoom.matrixRoomId})`,
          );

          try {
            console.log(
              `[Matrix] Attempting to rejoin room ${dbRoom.matrixRoomId}...`,
            );
            await client.joinRoom(dbRoom.matrixRoomId);
            console.log(
              `[Matrix] Successfully rejoined room ${dbRoom.matrixRoomId}`,
            );
            roomsRejoined.push(dbRoom.matrixRoomId);
          } catch (joinErr: unknown) {
            const errMsg =
              (joinErr as { message?: string; data?: { error?: string } })
                ?.message ||
              (joinErr as { data?: { error?: string } })?.data?.error ||
              String(joinErr);
            console.log(
              `[Matrix] Cannot rejoin room ${dbRoom.matrixRoomId}: ${errMsg}`,
            );
            staleRoomIds.push(dbRoom.matrixRoomId);
          }
        } else {
          roomsToVerify.push(dbRoom.matrixRoomId);
        }
      }

      // Verify membership for rooms we think we're in
      console.log(
        `[Matrix] Verifying membership for ${roomsToVerify.length} rooms...`,
      );
      for (const roomId of roomsToVerify) {
        const room = client.getRoom(roomId);
        if (room) {
          const myMembership = room.getMyMembership();
          if (myMembership !== "join") {
            console.log(
              `[Matrix] Room ${roomId} has membership '${myMembership}', attempting to rejoin...`,
            );
            try {
              await client.joinRoom(roomId);
              console.log(`[Matrix] Successfully rejoined room ${roomId}`);
              roomsRejoined.push(roomId);
            } catch (joinErr: unknown) {
              const errMsg =
                (joinErr as { message?: string; data?: { error?: string } })
                  ?.message ||
                (joinErr as { data?: { error?: string } })?.data?.error ||
                String(joinErr);
              console.log(`[Matrix] Cannot rejoin room ${roomId}: ${errMsg}`);
              staleRoomIds.push(roomId);
            }
          }
        }
      }

      // Delete stale mappings
      if (staleRoomIds.length > 0) {
        console.log(
          `[Matrix] Deleting ${staleRoomIds.length} stale room mappings...`,
        );

        const deleteResponse = await fetch("/api/matrix/rooms", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ roomIds: staleRoomIds }),
        });

        if (deleteResponse.ok) {
          const result = await deleteResponse.json();
          console.log(
            `[Matrix] Cleaned up ${result.deleted} stale room mappings`,
          );
        } else {
          console.error(
            "[Matrix] Failed to delete stale mappings:",
            await deleteResponse.text(),
          );
        }
      }

      console.log(`[Matrix] Room reconciliation complete:`, {
        joinedRooms: joinedRoomIds.size,
        dbMappings: dbRooms.length,
        rejoinedRooms: roomsRejoined.length,
        deletedStale: staleRoomIds.length,
      });
    } catch (err) {
      console.error("[Matrix] Room reconciliation failed:", err);
    }
  }, []);

  /**
   * Accept pending invites from bridge bots
   * This runs on startup to ensure we join rooms we were invited to while offline
   */
  const acceptPendingBridgeInvites = useCallback(
    async (client: MatrixClient) => {
      const bridgeBotPrefixes = [
        "@discordbot:",
        "@whatsappbot:",
        "@slackbot:",
        "@signalbot:",
        "@telegrambot:",
        "@imessagebot:",
        "@gmessagesbot:",
        "@gvoicebot:",
        "@linkedinbot:",
      ];
      const myUserId = client.getUserId();

      console.log("[Matrix] Checking for pending bridge invites...");

      // Get all rooms including those we're invited to
      const allRooms = client.getRooms();
      let acceptedCount = 0;

      for (const room of allRooms) {
        const myMembership = room.getMyMembership();

        if (myMembership === "invite") {
          // Check who invited us by looking at the invite event

          const inviteEvent = room.currentState?.getMember?.(myUserId || "")
            ?.events?.member;
          const inviter = inviteEvent?.getSender?.() || "";

          const isBridgeInvite = bridgeBotPrefixes.some((prefix) =>
            inviter.startsWith(prefix),
          );

          if (isBridgeInvite) {
            console.log(
              `[Matrix] Accepting bridge invite from ${inviter} for room ${room.roomId}`,
            );
            try {
              await client.joinRoom(room.roomId);
              console.log(`[Matrix] Successfully joined room ${room.roomId}`);
              acceptedCount++;
            } catch (err) {
              console.error(
                `[Matrix] Failed to join room ${room.roomId}:`,
                err,
              );
            }
          }
        }
      }

      if (acceptedCount > 0) {
        console.log(
          `[Matrix] Accepted ${acceptedCount} pending bridge invites`,
        );
      }
      return acceptedCount;
    },
    [],
  );

  /**
   * Sync existing bridge rooms to database
   */
  const syncBridgeRooms = useCallback(async (client: MatrixClient) => {
    console.log("[Matrix] Syncing existing bridge rooms to database...");
    const allRooms = client.getRooms();
    console.log(`[Matrix] Client has ${allRooms.length} rooms`);

    let syncedCount = 0;

    for (const room of allRooms) {
      const members = (room.getJoinedMembers() || []).filter(Boolean);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const bridgeType = detectBridgeType(
        members.map((m: any) => ({ userId: m.userId, displayName: m.name || undefined })),
      );

      if (bridgeType) {
        try {
          await fetch("/api/matrix/sync", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({
              action: "syncRoom",
              data: {
                matrixRoomId: room.roomId,
                name: room.name || `${bridgeType} DM`,
                isDirect: room.getJoinedMemberCount() === 2,
                bridgeType,
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                members: members.map((m: any) => ({
                  userId: m.userId,
                  displayName: m.name || undefined,
                })),
              },
            }),
          });
          syncedCount++;
        } catch (err) {
          console.error(`[Matrix] Failed to sync room ${room.roomId}:`, err);
        }
      }
    }

    console.log(`[Matrix] Synced ${syncedCount} bridge rooms to database`);
  }, []);

  /**
   * Initialize Electron bridges when Matrix is ready
   */
  const initializeElectronBridges = useCallback((client: MatrixClient) => {
    if (electronBridgesInitializedRef.current) return;
    if (typeof window === "undefined" || !("electronAPI" in window)) return;

    electronBridgesInitializedRef.current = true;

    const electronApi = window.electronAPI as {
      mautrixImessage?: {
        initialize: (config: {
          homeserverUrl: string;
          userId: string;
          accessToken: string;
        }) => Promise<void>;
      };
    };

    const matrixUserId = client.getUserId();
    if (matrixUserId && electronApi.mautrixImessage) {
      console.log(
        "[Matrix] Initializing Electron bridges with Matrix config...",
      );
      electronApi.mautrixImessage
        .initialize({
          homeserverUrl: MATRIX_CONFIG.homeserverUrl,
          userId: matrixUserId,
          accessToken: client.getAccessToken() || "",
        })
        .then(() => {
          console.log("[Matrix] Electron iMessage bridge initialized");
        })
        .catch((err: Error) => {
          console.warn(
            "[Matrix] Failed to initialize Electron iMessage bridge:",
            err.message,
          );
        });
    }
  }, []);

  /**
   * Setup sync event handlers on the Matrix client
   */
  const setupSyncHandlers = useCallback(
    (
      client: MatrixClient,
      sdk: typeof import("matrix-js-sdk"),
      callbacks: SyncCallbacks,
    ) => {
      const { onRoomsUpdated, onConnectedChange } = callbacks;

      client.on(
        sdk.ClientEvent.Sync,
        (
          state: string,
          prevState: string | null,
          data?: { nextSyncToken?: string; catchingUp?: boolean },
        ) => {
          syncCycleCountRef.current++;
          console.log(
            `[Matrix Sync] ${prevState} -> ${state} (cycle #${syncCycleCountRef.current})`,
          );

          onConnectedChange(state === "PREPARED" || state === "SYNCING");

          if (state === "PREPARED") {
            onRoomsUpdated(client.getRooms());
            initializeElectronBridges(client);

            // Run room reconciliation, accept pending invites, and sync once
            if (!roomReconciliationDoneRef.current) {
              roomReconciliationDoneRef.current = true;
              (async () => {
                try {
                  // First accept any pending bridge invites
                  const acceptedInvites =
                    await acceptPendingBridgeInvites(client);
                  if (acceptedInvites > 0) {
                    // Update rooms list after accepting invites
                    onRoomsUpdated(client.getRooms());
                  }

                  // Then reconcile existing rooms
                  await reconcileRoomMappings(client);
                  await syncBridgeRooms(client);

                  // Re-trust bridge bots after sync — crypto is fully initialized now
                  // and device lists are fresh from the server. The pre-sync trust
                  // (in core-provider) is best-effort; this is the reliable pass.
                  if (callbacks.onInitialSyncComplete) {
                    await callbacks.onInitialSyncComplete(client);
                  }
                } catch (err) {
                  console.error("[Matrix] Room sync error:", err);
                }
              })();
            }
          }
        },
      );

      // Listen for new rooms
      client.on(sdk.ClientEvent.Room, () => {
        onRoomsUpdated([...client.getRooms()]);
      });
    },
    [
      initializeElectronBridges,
      acceptPendingBridgeInvites,
      reconcileRoomMappings,
      syncBridgeRooms,
    ],
  );

  return {
    setupSyncHandlers,
    reconcileRoomMappings,
    syncBridgeRooms,
  };
}
