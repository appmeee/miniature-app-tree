"use client";

import { useCallback, useEffect, useRef } from "react";
import {
  Room,
  RoomEvent,
  ConnectionState,
  Track,
  RemoteTrack,
  RemoteTrackPublication,
  RemoteParticipant,
} from "livekit-client";
import {
  useVoiceState,
  useVoiceConnectionActions,
  attachAudioElement,
  detachAudioElement,
  cleanupAllAudioElements,
} from "@/stores/voice-connection-store";

// Re-export types for consumers
export type { VoiceParticipant } from "@/stores/voice-connection-store";

export interface VoiceConnectionState {
  isConnected: boolean;
  isConnecting: boolean;
  connectionState: ConnectionState | null;
  sessionId: string | null;
  roomName: string | null;
  participants: import("@/stores/voice-connection-store").VoiceParticipant[];
  localMuted: boolean;
  localDeafened: boolean;
  error: string | null;
}

interface JoinVoiceResponse {
  success: boolean;
  sessionId?: string;
  livekit?: {
    serverUrl: string;
    token: string;
    roomName: string;
  };
  error?: string;
}

interface UseVoiceConnectionOptions {
  voiceServerUrl: string;
}

/**
 * Hook for managing WebRTC voice connections via LiveKit.
 *
 * Uses a global store so voice connections persist across navigation.
 * The connection will only be closed when explicitly calling leave().
 *
 * Handles:
 * - Connecting to voice-server API
 * - LiveKit room connections
 * - Audio track management
 * - Participant state tracking
 */
export function useVoiceConnection(options: UseVoiceConnectionOptions) {
  const { voiceServerUrl } = options;

  // Get state from global store
  const state = useVoiceState();
  const actions = useVoiceConnectionActions();

  // Track if event listeners are set up
  const listenersSetup = useRef(false);

  // Set up room event listeners (only once when room exists)
  useEffect(() => {
    const room = actions.getRoom();
    if (!room || listenersSetup.current) return;

    listenersSetup.current = true;

    // Connection state changes
    room.on(
      RoomEvent.ConnectionStateChanged,
      (connectionState: ConnectionState) => {
        actions.setConnectionState(connectionState);
        if (connectionState === ConnectionState.Connected) {
          actions.setConnected(true);
        } else if (connectionState === ConnectionState.Disconnected) {
          actions.reset();
          listenersSetup.current = false;
        }
      },
    );

    // Participant changes
    room.on(RoomEvent.ParticipantConnected, () =>
      actions.updateParticipantsFromRoom(),
    );
    room.on(RoomEvent.ParticipantDisconnected, () =>
      actions.updateParticipantsFromRoom(),
    );
    room.on(RoomEvent.ActiveSpeakersChanged, () =>
      actions.updateParticipantsFromRoom(),
    );
    room.on(RoomEvent.LocalTrackPublished, () =>
      actions.updateParticipantsFromRoom(),
    );
    room.on(RoomEvent.LocalTrackUnpublished, () =>
      actions.updateParticipantsFromRoom(),
    );

    // Audio track subscription - attach for playback
    room.on(
      RoomEvent.TrackSubscribed,
      (
        track: RemoteTrack,
        _publication: RemoteTrackPublication,
        participant: RemoteParticipant,
      ) => {
        console.log(
          `[VoiceConnection] Track subscribed: ${track.kind} from ${participant.identity}`,
        );
        if (track.kind === Track.Kind.Audio) {
          const trackSid = track.sid || `track-${Date.now()}`;
          const audioElement = track.attach();
          audioElement.id = `audio-${participant.identity}-${trackSid}`;
          document.body.appendChild(audioElement);
          attachAudioElement(participant.identity, trackSid, audioElement);
          console.log(
            `[VoiceConnection] Audio track attached for ${participant.identity}`,
          );
        }
        actions.updateParticipantsFromRoom();
      },
    );

    // Audio track unsubscription - cleanup
    room.on(
      RoomEvent.TrackUnsubscribed,
      (
        track: RemoteTrack,
        _publication: RemoteTrackPublication,
        participant: RemoteParticipant,
      ) => {
        console.log(
          `[VoiceConnection] Track unsubscribed: ${track.kind} from ${participant.identity}`,
        );
        if (track.kind === Track.Kind.Audio) {
          track.detach().forEach((el) => el.remove());
          if (track.sid) {
            detachAudioElement(participant.identity, track.sid);
          }
          console.log(
            `[VoiceConnection] Audio track detached for ${participant.identity}`,
          );
        }
        actions.updateParticipantsFromRoom();
      },
    );

    room.on(RoomEvent.Disconnected, () => {
      console.log("[VoiceConnection] Room disconnected");
      actions.reset();
      listenersSetup.current = false;
    });

    // Initial participant update
    actions.updateParticipantsFromRoom();
  }, [state.isConnected, actions]);

  // Join a voice channel
  const join = useCallback(
    async (userId: string, guildId: string, channelId: string) => {
      // Check if already connected to THIS channel
      const currentRoom = actions.getRoom();
      if (
        currentRoom &&
        state.guildId === guildId &&
        state.channelId === channelId
      ) {
        console.warn("[VoiceConnection] Already connected to this channel");
        return;
      }

      // If connected to a different channel, leave first
      if (currentRoom || state.isConnected) {
        console.log(
          "[VoiceConnection] Leaving current channel before joining new one",
        );
        await leaveInternal();
      }

      if (state.isConnecting) {
        console.warn("[VoiceConnection] Already connecting");
        return;
      }

      actions.setConnecting(true);
      actions.setChannelInfo(guildId, channelId);

      try {
        // First, cleanup any existing sessions for this user
        console.log(
          "[VoiceConnection] Cleaning up any existing sessions before joining...",
        );
        try {
          await fetch("/api/integrations/discord/voice/leave", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ forceCleanup: true }),
          });
        } catch {
          // Ignore cleanup errors
        }

        // Request voice session through Vercel API
        console.log("[VoiceConnection] Joining voice channel:", {
          guildId,
          channelId,
        });

        const response = await fetch("/api/integrations/discord/voice/join", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ guildId, channelId }),
        });

        console.log("[VoiceConnection] Join response status:", response.status);
        const data: JoinVoiceResponse = await response.json();
        console.log("[VoiceConnection] Join response data:", data);

        if (!data.success || !data.livekit) {
          throw new Error(data.error || "Failed to join voice channel");
        }

        // Create LiveKit room
        const room = new Room({
          adaptiveStream: true,
          dynacast: true,
          audioCaptureDefaults: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });

        // Store room in global store BEFORE connecting
        actions.setRoom(room);
        listenersSetup.current = false; // Reset to allow listeners to be set up

        // Connect to LiveKit
        await room.connect(data.livekit.serverUrl, data.livekit.token);

        // Enable microphone
        await room.localParticipant.setMicrophoneEnabled(true);

        actions.setConnected(true, data.sessionId, data.livekit.roomName);
        actions.updateParticipantsFromRoom();

        console.log("[VoiceConnection] Successfully joined voice channel");
      } catch (error) {
        console.error("[VoiceConnection] Failed to join:", error);
        actions.setError(
          error instanceof Error ? error.message : "Failed to join voice",
        );

        // Cleanup on failure
        const room = actions.getRoom();
        if (room) {
          room.disconnect();
          actions.setRoom(null);
        }
        actions.reset();
      }
    },
    [
      state.isConnected,
      state.isConnecting,
      state.guildId,
      state.channelId,
      actions,
    ],
  );

  // Internal leave function (doesn't check state)
  const leaveInternal = async () => {
    const room = actions.getRoom();
    const sessionId = state.sessionId;

    console.log(
      "[VoiceConnection] Leaving voice channel, sessionId:",
      sessionId,
    );

    if (room) {
      room.disconnect();
      actions.setRoom(null);
    }

    // Clean up all audio elements
    cleanupAllAudioElements();

    // Notify server
    if (sessionId) {
      try {
        console.log("[VoiceConnection] Sending leave request to server...");
        const response = await fetch("/api/integrations/discord/voice/leave", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ sessionId }),
        });
        const data = await response.json();
        console.log("[VoiceConnection] Leave response:", data);
      } catch (error) {
        console.error("[VoiceConnection] Failed to notify leave:", error);
      }
    }

    listenersSetup.current = false;
    actions.reset();
  };

  // Public leave function
  const leave = useCallback(async () => {
    await leaveInternal();
  }, [state.sessionId, actions]);

  // Toggle local mute
  const toggleMute = useCallback(async () => {
    const room = actions.getRoom();
    if (!room) return;

    const newMuted = !state.localMuted;

    try {
      await room.localParticipant.setMicrophoneEnabled(!newMuted);
      actions.setLocalMuted(newMuted);

      // Notify server of state change
      if (state.sessionId) {
        await fetch(
          `${voiceServerUrl}/api/voice/session/${state.sessionId}/state`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ muted: newMuted }),
          },
        );
      }
    } catch (error) {
      console.error("[VoiceConnection] Failed to toggle mute:", error);
    }

    actions.updateParticipantsFromRoom();
  }, [state.localMuted, state.sessionId, voiceServerUrl, actions]);

  // Toggle local deafen
  const toggleDeafen = useCallback(async () => {
    const room = actions.getRoom();
    if (!room) return;

    const newDeafened = !state.localDeafened;

    try {
      // Toggle subscription for all remote audio tracks
      for (const [, participant] of room.remoteParticipants) {
        for (const publication of participant.audioTrackPublications.values()) {
          publication.setSubscribed(!newDeafened);
        }
      }

      actions.setLocalDeafened(newDeafened);

      // Notify server of state change
      if (state.sessionId) {
        await fetch(
          `${voiceServerUrl}/api/voice/session/${state.sessionId}/state`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ deafened: newDeafened }),
          },
        );
      }
    } catch (error) {
      console.error("[VoiceConnection] Failed to toggle deafen:", error);
    }
  }, [state.localDeafened, state.sessionId, voiceServerUrl, actions]);

  // NOTE: No cleanup on unmount! Voice connections persist across navigation.
  // The only way to disconnect is by calling leave() explicitly.

  return {
    isConnected: state.isConnected,
    isConnecting: state.isConnecting,
    connectionState: state.connectionState,
    sessionId: state.sessionId,
    roomName: state.roomName,
    participants: state.participants,
    localMuted: state.localMuted,
    localDeafened: state.localDeafened,
    error: state.error,
    join,
    leave,
    toggleMute,
    toggleDeafen,
  };
}
