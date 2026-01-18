/**
 * Voice Server Types
 *
 * Defines the interfaces for voice relay between Discord and WebRTC clients.
 */

/** Voice session representing a user connected to a voice channel */
export interface VoiceSession {
  /** Unique session ID */
  sessionId: string;
  /** User ID from AppMeee */
  userId: string;
  /** Discord guild ID */
  guildId: string;
  /** Discord voice channel ID */
  channelId: string;
  /** LiveKit room name */
  livekitRoom: string;
  /** When the session was created */
  createdAt: Date;
  /** Whether the user is muted */
  muted: boolean;
  /** Whether the user is deafened */
  deafened: boolean;
}

/** Participant in a voice channel */
export interface VoiceParticipant {
  /** User ID (Discord user ID or AppMeee user ID) */
  id: string;
  /** Display name */
  name: string;
  /** Avatar URL */
  avatar: string | null;
  /** Source: 'discord' or 'appmeee' */
  source: 'discord' | 'appmeee';
  /** Whether currently speaking */
  speaking: boolean;
  /** Whether muted */
  muted: boolean;
  /** Whether deafened */
  deafened: boolean;
}

/** Voice channel state */
export interface VoiceChannelState {
  guildId: string;
  guildName: string;
  channelId: string;
  channelName: string;
  participants: VoiceParticipant[];
  /** Whether the bot is connected to this channel */
  botConnected: boolean;
}

/** Request to join a voice channel */
export interface JoinVoiceRequest {
  /** AppMeee user ID */
  userId: string;
  /** Discord guild ID */
  guildId: string;
  /** Discord voice channel ID */
  channelId: string;
}

/** Response from joining a voice channel */
export interface JoinVoiceResponse {
  success: boolean;
  error?: string;
  /** LiveKit connection details */
  livekit?: {
    /** LiveKit server URL */
    serverUrl: string;
    /** JWT token for LiveKit */
    token: string;
    /** Room name */
    roomName: string;
  };
  /** Session ID for this voice connection */
  sessionId?: string;
}

/** Request to leave a voice channel */
export interface LeaveVoiceRequest {
  sessionId: string;
}

/** Voice state update event */
export interface VoiceStateUpdate {
  type: 'participant_joined' | 'participant_left' | 'participant_updated' | 'bot_connected' | 'bot_disconnected';
  guildId: string;
  channelId: string;
  participant?: VoiceParticipant;
}

/** Server configuration */
export interface ServerConfig {
  /** Port for the HTTP/WebSocket server */
  port: number;
  /** Discord bot token */
  discordBotToken: string;
  /** LiveKit API key */
  livekitApiKey: string;
  /** LiveKit API secret */
  livekitApiSecret: string;
  /** LiveKit server URL (internal, for server-to-server communication) */
  livekitServerUrl: string;
  /** LiveKit public URL (for browser clients). Falls back to livekitServerUrl if not set */
  livekitPublicUrl: string;
  /** Allowed origins for CORS */
  allowedOrigins: string[];
}
