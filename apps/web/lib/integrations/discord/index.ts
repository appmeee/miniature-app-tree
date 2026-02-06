export {
  DiscordClient,
  type DiscordMessageData,
  type DiscordChannelData,
} from "./client";
export { DiscordSyncService } from "./sync";

// Normalizer (new adapter architecture)
export {
  DiscordNormalizer,
  getDiscordNormalizer,
} from "../normalizers/discord";

// Voice (Phase 1: Presence only)
export { DiscordVoiceService, createVoiceService } from "./voice-service";
export type {
  DiscordVoiceState,
  VoiceParticipant,
  VoiceChannel,
  GuildVoiceState,
  VoiceStateUpdateEvent,
  VoiceStateUpdateHandler,
} from "./voice";
export {
  getDiscordVoiceLink,
  getDiscordVoiceWebLink,
  getVoiceStateChangeType,
} from "./voice";
