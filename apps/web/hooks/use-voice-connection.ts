'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import {
  Room,
  RoomEvent,
  ConnectionState,
  Track,
  RemoteTrack,
  RemoteTrackPublication,
  RemoteParticipant,
} from 'livekit-client';

export interface VoiceParticipant {
  id: string;
  name: string;
  isSpeaking: boolean;
  isMuted: boolean;
  isLocal: boolean;
}

export interface VoiceConnectionState {
  isConnected: boolean;
  isConnecting: boolean;
  connectionState: ConnectionState | null;
  sessionId: string | null;
  roomName: string | null;
  participants: VoiceParticipant[];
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
 * Handles:
 * - Connecting to voice-server API
 * - LiveKit room connections
 * - Audio track management
 * - Participant state tracking
 */
export function useVoiceConnection(options: UseVoiceConnectionOptions) {
  const { voiceServerUrl } = options;

  const [state, setState] = useState<VoiceConnectionState>({
    isConnected: false,
    isConnecting: false,
    connectionState: null,
    sessionId: null,
    roomName: null,
    participants: [],
    localMuted: false,
    localDeafened: false,
    error: null,
  });

  const roomRef = useRef<Room | null>(null);
  const sessionIdRef = useRef<string | null>(null);

  // Update participant list from room
  const updateParticipants = useCallback(() => {
    const room = roomRef.current;
    if (!room) return;

    const participants: VoiceParticipant[] = [];

    // Add local participant
    const local = room.localParticipant;
    participants.push({
      id: local.identity,
      name: local.name || local.identity,
      isSpeaking: local.isSpeaking,
      isMuted: local.isMicrophoneEnabled === false,
      isLocal: true,
    });

    // Add remote participants
    for (const [, participant] of room.remoteParticipants) {
      participants.push({
        id: participant.identity,
        name: participant.name || participant.identity,
        isSpeaking: participant.isSpeaking,
        isMuted: participant.isMicrophoneEnabled === false,
        isLocal: false,
      });
    }

    setState((prev) => ({ ...prev, participants }));
  }, []);

  // Join a voice channel
  const join = useCallback(
    async (userId: string, guildId: string, channelId: string) => {
      if (state.isConnected || state.isConnecting) {
        console.warn('[VoiceConnection] Already connected or connecting');
        return;
      }

      setState((prev) => ({ ...prev, isConnecting: true, error: null }));

      try {
        // First, cleanup any existing sessions for this user (handles stale sessions from page refreshes)
        console.log('[VoiceConnection] Cleaning up any existing sessions before joining...');
        try {
          await fetch('/api/integrations/discord/voice/leave', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ forceCleanup: true }),
          });
        } catch {
          // Ignore cleanup errors - just proceed with join
        }

        // Request voice session through Vercel API (avoids CORS)
        console.log('[VoiceConnection] Joining voice channel:', { guildId, channelId });

        const response = await fetch('/api/integrations/discord/voice/join', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ guildId, channelId }),
        });

        console.log('[VoiceConnection] Join response status:', response.status);
        const data: JoinVoiceResponse = await response.json();
        console.log('[VoiceConnection] Join response data:', data);

        if (!data.success || !data.livekit) {
          throw new Error(data.error || 'Failed to join voice channel');
        }

        sessionIdRef.current = data.sessionId ?? null;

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

        roomRef.current = room;

        // Set up event handlers
        room.on(RoomEvent.ConnectionStateChanged, (connectionState) => {
          setState((prev) => ({
            ...prev,
            connectionState,
            isConnected: connectionState === ConnectionState.Connected,
            isConnecting: connectionState === ConnectionState.Connecting,
          }));
        });

        room.on(RoomEvent.ParticipantConnected, () => updateParticipants());
        room.on(RoomEvent.ParticipantDisconnected, () => updateParticipants());

        // Handle audio track subscription - MUST attach for playback
        room.on(RoomEvent.TrackSubscribed, (
          track: RemoteTrack,
          publication: RemoteTrackPublication,
          participant: RemoteParticipant
        ) => {
          console.log(`[VoiceConnection] Track subscribed: ${track.kind} from ${participant.identity}`);
          if (track.kind === Track.Kind.Audio) {
            // Attach audio track to DOM for playback
            const audioElement = track.attach();
            audioElement.id = `audio-${participant.identity}-${track.sid}`;
            document.body.appendChild(audioElement);
            console.log(`[VoiceConnection] Audio track attached for ${participant.identity}`);
          }
          updateParticipants();
        });

        // Handle audio track unsubscription - cleanup audio element
        room.on(RoomEvent.TrackUnsubscribed, (
          track: RemoteTrack,
          publication: RemoteTrackPublication,
          participant: RemoteParticipant
        ) => {
          console.log(`[VoiceConnection] Track unsubscribed: ${track.kind} from ${participant.identity}`);
          if (track.kind === Track.Kind.Audio) {
            // Detach and remove audio element
            track.detach().forEach((el) => el.remove());
            console.log(`[VoiceConnection] Audio track detached for ${participant.identity}`);
          }
          updateParticipants();
        });
        room.on(RoomEvent.ActiveSpeakersChanged, () => updateParticipants());
        room.on(RoomEvent.LocalTrackPublished, () => updateParticipants());
        room.on(RoomEvent.LocalTrackUnpublished, () => updateParticipants());

        room.on(RoomEvent.Disconnected, () => {
          setState((prev) => ({
            ...prev,
            isConnected: false,
            isConnecting: false,
            connectionState: ConnectionState.Disconnected,
            participants: [],
          }));
        });

        // Connect to LiveKit
        await room.connect(data.livekit.serverUrl, data.livekit.token);

        // Enable microphone
        await room.localParticipant.setMicrophoneEnabled(true);

        setState((prev) => ({
          ...prev,
          isConnected: true,
          isConnecting: false,
          sessionId: data.sessionId ?? null,
          roomName: data.livekit?.roomName ?? null,
        }));

        updateParticipants();
      } catch (error) {
        console.error('[VoiceConnection] Failed to join:', error);
        setState((prev) => ({
          ...prev,
          isConnecting: false,
          error: error instanceof Error ? error.message : 'Failed to join voice',
        }));

        // Cleanup on failure
        if (roomRef.current) {
          roomRef.current.disconnect();
          roomRef.current = null;
        }
      }
    },
    [state.isConnected, state.isConnecting, voiceServerUrl, updateParticipants]
  );

  // Leave voice channel
  const leave = useCallback(async () => {
    const room = roomRef.current;
    const sessionId = sessionIdRef.current;

    console.log('[VoiceConnection] Leaving voice channel, sessionId:', sessionId);

    if (room) {
      room.disconnect();
      roomRef.current = null;
    }

    // Notify server through Vercel API (avoids CORS)
    if (sessionId) {
      try {
        console.log('[VoiceConnection] Sending leave request to server...');
        const response = await fetch('/api/integrations/discord/voice/leave', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ sessionId }),
        });
        const data = await response.json();
        console.log('[VoiceConnection] Leave response:', data);

        if (!response.ok || !data.success) {
          console.error('[VoiceConnection] Leave failed:', data.error || response.status);
        }
      } catch (error) {
        console.error('[VoiceConnection] Failed to notify leave:', error);
      }
      sessionIdRef.current = null;
    } else {
      console.warn('[VoiceConnection] No sessionId to leave - was session stored correctly?');
    }

    setState({
      isConnected: false,
      isConnecting: false,
      connectionState: null,
      sessionId: null,
      roomName: null,
      participants: [],
      localMuted: false,
      localDeafened: false,
      error: null,
    });
  }, []);

  // Toggle local mute
  const toggleMute = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;

    const newMuted = !state.localMuted;

    try {
      await room.localParticipant.setMicrophoneEnabled(!newMuted);
      setState((prev) => ({ ...prev, localMuted: newMuted }));

      // Notify server of state change
      if (sessionIdRef.current) {
        await fetch(`${voiceServerUrl}/api/voice/session/${sessionIdRef.current}/state`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ muted: newMuted }),
        });
      }
    } catch (error) {
      console.error('[VoiceConnection] Failed to toggle mute:', error);
    }

    updateParticipants();
  }, [state.localMuted, voiceServerUrl, updateParticipants]);

  // Toggle local deafen
  const toggleDeafen = useCallback(async () => {
    const room = roomRef.current;
    if (!room) return;

    const newDeafened = !state.localDeafened;

    try {
      // Mute all remote audio tracks by toggling subscription
      for (const [, participant] of room.remoteParticipants) {
        for (const publication of participant.audioTrackPublications.values()) {
          // Toggle subscription to effectively deafen/undeafen
          publication.setSubscribed(!newDeafened);
        }
      }

      setState((prev) => ({ ...prev, localDeafened: newDeafened }));

      // Notify server of state change
      if (sessionIdRef.current) {
        await fetch(`${voiceServerUrl}/api/voice/session/${sessionIdRef.current}/state`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ deafened: newDeafened }),
        });
      }
    } catch (error) {
      console.error('[VoiceConnection] Failed to toggle deafen:', error);
    }
  }, [state.localDeafened, voiceServerUrl]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (roomRef.current) {
        roomRef.current.disconnect();
      }
    };
  }, []);

  return {
    ...state,
    join,
    leave,
    toggleMute,
    toggleDeafen,
  };
}
