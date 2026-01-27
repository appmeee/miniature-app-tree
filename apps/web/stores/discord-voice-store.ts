import { create } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import type {
  VoiceChannel,
  VoiceParticipant,
  GuildVoiceState,
  VoiceStateUpdateEvent,
} from '@/lib/integrations/discord/voice'

// ============================================
// Security Note: NO PERSISTENCE
// ============================================
// Voice state is transient by nature - kept in-memory only.
// Cleared on page close, no residual data.
// ============================================

// ============================================
// State Interface
// ============================================

interface ChannelIndexEntry {
  guildId: string
  channelIndex: number
}

interface DiscordVoiceState {
  // Voice channels by guild ID
  guildVoiceStates: Map<string, GuildVoiceState>

  // Quick lookup: userId -> channelId (for seeing where a user is)
  userChannelMap: Map<string, string>

  // O(1) channel lookup: channelId -> { guildId, channelIndex }
  channelIndex: Map<string, ChannelIndexEntry>

  // Speaking indicators (updated frequently via voice activity)
  speakingUsers: Set<string>

  // Connection status
  isConnected: boolean
  lastUpdated: Date | null
}

// ============================================
// Actions Interface
// ============================================

interface DiscordVoiceActions {
  // Bulk update (initial load or full sync)
  setGuildVoiceState: (guildId: string, state: GuildVoiceState) => void
  setAllGuildVoiceStates: (states: GuildVoiceState[]) => void

  // Incremental updates
  handleVoiceStateUpdate: (event: VoiceStateUpdateEvent, participant: VoiceParticipant) => void
  setSpeaking: (userId: string, speaking: boolean) => void

  // Helpers
  getVoiceChannel: (guildId: string, channelId: string) => VoiceChannel | undefined
  getParticipantsInChannel: (channelId: string) => VoiceParticipant[]
  getUserVoiceChannel: (userId: string) => string | undefined
  isUserSpeaking: (userId: string) => boolean

  // Connection management
  setConnected: (connected: boolean) => void
  reset: () => void
}

// ============================================
// Initial State
// ============================================

const initialState: DiscordVoiceState = {
  guildVoiceStates: new Map(),
  userChannelMap: new Map(),
  channelIndex: new Map(),
  speakingUsers: new Set(),
  isConnected: false,
  lastUpdated: null,
}

// ============================================
// Store
// ============================================

export const useDiscordVoiceStore = create<DiscordVoiceState & DiscordVoiceActions>()(
  (set, get) => ({
    ...initialState,

    setGuildVoiceState: (guildId, state) =>
      set((prev) => {
        const newMap = new Map(prev.guildVoiceStates)
        newMap.set(guildId, state)

        // Update user->channel map and channel index
        const newUserMap = new Map(prev.userChannelMap)
        const newChannelIndex = new Map(prev.channelIndex)

        // Remove old channel entries for this guild
        for (const [channelId, entry] of newChannelIndex) {
          if (entry.guildId === guildId) {
            newChannelIndex.delete(channelId)
          }
        }

        // Add new channel entries
        state.channels.forEach((channel, index) => {
          newChannelIndex.set(channel.id, { guildId, channelIndex: index })
          for (const participant of channel.participants) {
            newUserMap.set(participant.userId, channel.id)
          }
        })

        return {
          guildVoiceStates: newMap,
          userChannelMap: newUserMap,
          channelIndex: newChannelIndex,
          lastUpdated: new Date(),
        }
      }),

    setAllGuildVoiceStates: (states) =>
      set(() => {
        const guildMap = new Map<string, GuildVoiceState>()
        const userMap = new Map<string, string>()
        const channelIdx = new Map<string, ChannelIndexEntry>()

        for (const state of states) {
          guildMap.set(state.guildId, state)
          state.channels.forEach((channel, index) => {
            channelIdx.set(channel.id, { guildId: state.guildId, channelIndex: index })
            for (const participant of channel.participants) {
              userMap.set(participant.userId, channel.id)
            }
          })
        }

        return {
          guildVoiceStates: guildMap,
          userChannelMap: userMap,
          channelIndex: channelIdx,
          lastUpdated: new Date(),
        }
      }),

    handleVoiceStateUpdate: (event, participant) =>
      set((prev) => {
        const guildState = prev.guildVoiceStates.get(event.guildId)
        if (!guildState) return prev

        const newGuildMap = new Map(prev.guildVoiceStates)
        const newUserMap = new Map(prev.userChannelMap)
        const updatedGuildState = { ...guildState, channels: [...guildState.channels] }

        // Helper for O(1) channel lookup
        const getChannelIdx = (channelId: string): number => {
          const entry = prev.channelIndex.get(channelId)
          if (entry && entry.guildId === event.guildId) {
            return entry.channelIndex
          }
          return -1
        }

        switch (event.type) {
          case 'join': {
            if (!event.newChannelId) break
            const channelIdx = getChannelIdx(event.newChannelId)
            if (channelIdx !== -1) {
              const channel = { ...updatedGuildState.channels[channelIdx] }
              channel.participants = [...channel.participants, participant]
              updatedGuildState.channels[channelIdx] = channel
              newUserMap.set(event.userId, event.newChannelId)
            }
            break
          }

          case 'leave': {
            if (!event.oldChannelId) break
            const channelIdx = getChannelIdx(event.oldChannelId)
            if (channelIdx !== -1) {
              const channel = { ...updatedGuildState.channels[channelIdx] }
              channel.participants = channel.participants.filter(
                (p) => p.userId !== event.userId
              )
              updatedGuildState.channels[channelIdx] = channel
              newUserMap.delete(event.userId)
            }
            break
          }

          case 'move': {
            // Remove from old channel
            if (event.oldChannelId) {
              const oldIdx = getChannelIdx(event.oldChannelId)
              if (oldIdx !== -1) {
                const channel = { ...updatedGuildState.channels[oldIdx] }
                channel.participants = channel.participants.filter(
                  (p) => p.userId !== event.userId
                )
                updatedGuildState.channels[oldIdx] = channel
              }
            }
            // Add to new channel
            if (event.newChannelId) {
              const newIdx = getChannelIdx(event.newChannelId)
              if (newIdx !== -1) {
                const channel = { ...updatedGuildState.channels[newIdx] }
                channel.participants = [...channel.participants, participant]
                updatedGuildState.channels[newIdx] = channel
                newUserMap.set(event.userId, event.newChannelId)
              }
            }
            break
          }

          case 'update': {
            // Update voice state (mute/deafen/etc) for existing participant
            const channelId = prev.userChannelMap.get(event.userId)
            if (channelId) {
              const channelIdx = getChannelIdx(channelId)
              if (channelIdx !== -1) {
                const channel = { ...updatedGuildState.channels[channelIdx] }
                channel.participants = channel.participants.map((p) =>
                  p.userId === event.userId ? { ...p, ...participant } : p
                )
                updatedGuildState.channels[channelIdx] = channel
              }
            }
            break
          }
        }

        newGuildMap.set(event.guildId, updatedGuildState)

        return {
          guildVoiceStates: newGuildMap,
          userChannelMap: newUserMap,
          lastUpdated: new Date(),
        }
      }),

    setSpeaking: (userId, speaking) =>
      set((prev) => {
        const newSpeaking = new Set(prev.speakingUsers)
        if (speaking) {
          newSpeaking.add(userId)
        } else {
          newSpeaking.delete(userId)
        }
        return { speakingUsers: newSpeaking }
      }),

    getVoiceChannel: (guildId, channelId) => {
      const state = get()
      const guildState = state.guildVoiceStates.get(guildId)
      return guildState?.channels.find((c) => c.id === channelId)
    },

    getParticipantsInChannel: (channelId) => {
      const state = get()
      for (const guildState of state.guildVoiceStates.values()) {
        const channel = guildState.channels.find((c) => c.id === channelId)
        if (channel) return channel.participants
      }
      return []
    },

    getUserVoiceChannel: (userId) => {
      return get().userChannelMap.get(userId)
    },

    isUserSpeaking: (userId) => {
      return get().speakingUsers.has(userId)
    },

    setConnected: (connected) => set({ isConnected: connected }),

    reset: () =>
      set({
        ...initialState,
        guildVoiceStates: new Map(),
        userChannelMap: new Map(),
        channelIndex: new Map(),
        speakingUsers: new Set(),
      }),
  })
)

// ============================================
// Selectors (optimized re-renders)
// ============================================

// Get all guilds with voice channels
export const useGuildVoiceStates = () =>
  useDiscordVoiceStore(useShallow((s) => Array.from(s.guildVoiceStates.values())))

// Get voice state for a specific guild
export const useGuildVoiceState = (guildId: string) =>
  useDiscordVoiceStore((s) => s.guildVoiceStates.get(guildId))

// Get voice channels for a specific guild
export const useVoiceChannels = (guildId: string) =>
  useDiscordVoiceStore(useShallow((s) => s.guildVoiceStates.get(guildId)?.channels ?? []))

// Check if user is in a voice channel
export const useUserVoiceChannel = (userId: string) =>
  useDiscordVoiceStore((s) => s.userChannelMap.get(userId))

// Check if user is speaking
export const useIsSpeaking = (userId: string) =>
  useDiscordVoiceStore((s) => s.speakingUsers.has(userId))

// Connection status
export const useVoiceConnected = () => useDiscordVoiceStore((s) => s.isConnected)

// Actions (stable references)
export const useDiscordVoiceActions = () =>
  useDiscordVoiceStore(
    useShallow((s) => ({
      setGuildVoiceState: s.setGuildVoiceState,
      setAllGuildVoiceStates: s.setAllGuildVoiceStates,
      handleVoiceStateUpdate: s.handleVoiceStateUpdate,
      setSpeaking: s.setSpeaking,
      setConnected: s.setConnected,
      reset: s.reset,
    }))
  )
