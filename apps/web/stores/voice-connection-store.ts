import { create } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import type { Room, ConnectionState } from 'livekit-client'

// ============================================
// Security Note: NO PERSISTENCE
// ============================================
// Voice connection state is transient by nature - kept in-memory only.
// The LiveKit room instance and audio are active in memory.
// Cleared on page close/refresh, no residual data.
// ============================================

// ============================================
// Types
// ============================================

export interface VoiceParticipant {
  id: string
  name: string
  isSpeaking: boolean
  isMuted: boolean
  isLocal: boolean
}

interface VoiceConnectionState {
  // Connection state
  isConnected: boolean
  isConnecting: boolean
  connectionState: ConnectionState | null
  sessionId: string | null
  roomName: string | null
  channelName: string | null
  guildId: string | null
  channelId: string | null

  // Participants
  participants: VoiceParticipant[]

  // Local user state
  localMuted: boolean
  localDeafened: boolean

  // Error state
  error: string | null
}

interface VoiceConnectionActions {
  // Room management (internal - room instance stored separately)
  setRoom: (room: Room | null) => void
  getRoom: () => Room | null

  // Connection state
  setConnecting: (connecting: boolean) => void
  setConnected: (connected: boolean, sessionId?: string, roomName?: string) => void
  setConnectionState: (state: ConnectionState) => void
  setChannelInfo: (guildId: string, channelId: string, channelName?: string) => void
  setError: (error: string | null) => void

  // Participants
  setParticipants: (participants: VoiceParticipant[]) => void
  updateParticipantsFromRoom: () => void

  // Local state
  setLocalMuted: (muted: boolean) => void
  setLocalDeafened: (deafened: boolean) => void

  // Reset (on disconnect)
  reset: () => void
}

// ============================================
// Initial State
// ============================================

const initialState: VoiceConnectionState = {
  isConnected: false,
  isConnecting: false,
  connectionState: null,
  sessionId: null,
  roomName: null,
  channelName: null,
  guildId: null,
  channelId: null,
  participants: [],
  localMuted: false,
  localDeafened: false,
  error: null,
}

// ============================================
// Room Instance (stored outside Zustand for performance)
// ============================================
// We store the Room instance outside of Zustand state because:
// 1. Room is a complex object with methods/event handlers
// 2. Storing in Zustand would cause unnecessary re-renders
// 3. We only need to track connection state in React
let roomInstance: Room | null = null

// ============================================
// Audio element tracking (for cleanup)
// ============================================
const audioElements = new Map<string, HTMLAudioElement>()

export function attachAudioElement(participantId: string, trackSid: string, element: HTMLAudioElement): void {
  const key = `${participantId}-${trackSid}`
  audioElements.set(key, element)
}

export function detachAudioElement(participantId: string, trackSid: string): void {
  const key = `${participantId}-${trackSid}`
  const element = audioElements.get(key)
  if (element) {
    element.remove()
    audioElements.delete(key)
  }
}

export function cleanupAllAudioElements(): void {
  audioElements.forEach((element) => element.remove())
  audioElements.clear()
}

// ============================================
// Store
// ============================================

export const useVoiceConnectionStore = create<VoiceConnectionState & VoiceConnectionActions>()(
  (set, get) => ({
    ...initialState,

    setRoom: (room) => {
      roomInstance = room
    },

    getRoom: () => roomInstance,

    setConnecting: (connecting) =>
      set({ isConnecting: connecting, error: null }),

    setConnected: (connected, sessionId, roomName) =>
      set({
        isConnected: connected,
        isConnecting: false,
        sessionId: sessionId ?? get().sessionId,
        roomName: roomName ?? get().roomName,
      }),

    setConnectionState: (connectionState) =>
      set({ connectionState }),

    setChannelInfo: (guildId, channelId, channelName) =>
      set({ guildId, channelId, channelName }),

    setError: (error) =>
      set({ error, isConnecting: false }),

    setParticipants: (participants) =>
      set({ participants }),

    updateParticipantsFromRoom: () => {
      const room = roomInstance
      if (!room) return

      const participants: VoiceParticipant[] = []

      // Add local participant
      const local = room.localParticipant
      participants.push({
        id: local.identity,
        name: local.name || local.identity,
        isSpeaking: local.isSpeaking,
        isMuted: local.isMicrophoneEnabled === false,
        isLocal: true,
      })

      // Add remote participants
      for (const [, participant] of room.remoteParticipants) {
        participants.push({
          id: participant.identity,
          name: participant.name || participant.identity,
          isSpeaking: participant.isSpeaking,
          isMuted: participant.isMicrophoneEnabled === false,
          isLocal: false,
        })
      }

      set({ participants })
    },

    setLocalMuted: (localMuted) =>
      set({ localMuted }),

    setLocalDeafened: (localDeafened) =>
      set({ localDeafened }),

    reset: () => {
      // Clean up audio elements
      cleanupAllAudioElements()
      // Clear room instance
      roomInstance = null
      // Reset state
      set(initialState)
    },
  })
)

// ============================================
// Selectors (optimized re-renders)
// ============================================

// Connection status
export const useVoiceConnected = () =>
  useVoiceConnectionStore((s) => s.isConnected)

export const useVoiceConnecting = () =>
  useVoiceConnectionStore((s) => s.isConnecting)

export const useVoiceConnectionStatus = () =>
  useVoiceConnectionStore(
    useShallow((s) => ({
      isConnected: s.isConnected,
      isConnecting: s.isConnecting,
      error: s.error,
    }))
  )

// Session info
export const useVoiceSessionInfo = () =>
  useVoiceConnectionStore(
    useShallow((s) => ({
      sessionId: s.sessionId,
      roomName: s.roomName,
      channelName: s.channelName,
      guildId: s.guildId,
      channelId: s.channelId,
    }))
  )

// Participants
export const useVoiceParticipants = () =>
  useVoiceConnectionStore((s) => s.participants)

// Local participant (the current user)
// Uses useShallow for stable reference when participant data hasn't changed
export const useLocalParticipant = () =>
  useVoiceConnectionStore(
    useShallow((s) => s.participants.find((p) => p.isLocal) ?? null)
  )

// Remote participants (everyone else in the call)
// Uses useShallow for shallow comparison to prevent re-renders when array contents are equal
export const useRemoteParticipants = () =>
  useVoiceConnectionStore(
    useShallow((s) => s.participants.filter((p) => !p.isLocal))
  )

// Local state
export const useVoiceLocalState = () =>
  useVoiceConnectionStore(
    useShallow((s) => ({
      localMuted: s.localMuted,
      localDeafened: s.localDeafened,
    }))
  )

// All state (for components that need everything)
export const useVoiceState = () =>
  useVoiceConnectionStore(
    useShallow((s) => ({
      isConnected: s.isConnected,
      isConnecting: s.isConnecting,
      connectionState: s.connectionState,
      sessionId: s.sessionId,
      roomName: s.roomName,
      channelName: s.channelName,
      guildId: s.guildId,
      channelId: s.channelId,
      participants: s.participants,
      localMuted: s.localMuted,
      localDeafened: s.localDeafened,
      error: s.error,
    }))
  )

// Actions (stable references)
export const useVoiceConnectionActions = () =>
  useVoiceConnectionStore(
    useShallow((s) => ({
      setRoom: s.setRoom,
      getRoom: s.getRoom,
      setConnecting: s.setConnecting,
      setConnected: s.setConnected,
      setConnectionState: s.setConnectionState,
      setChannelInfo: s.setChannelInfo,
      setError: s.setError,
      setParticipants: s.setParticipants,
      updateParticipantsFromRoom: s.updateParticipantsFromRoom,
      setLocalMuted: s.setLocalMuted,
      setLocalDeafened: s.setLocalDeafened,
      reset: s.reset,
    }))
  )
