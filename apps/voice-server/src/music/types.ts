/**
 * Music System Types
 */

export interface Song {
  title: string;
  url: string;
  duration: number; // seconds
  thumbnail?: string;
  requestedBy: string; // Discord user ID
  source: 'youtube' | 'spotify' | 'soundcloud' | 'direct';
}

export interface GuildQueue {
  guildId: string;
  textChannelId: string;
  voiceChannelId: string;
  songs: Song[];
  currentIndex: number;
  isPlaying: boolean;
  isPaused: boolean;
  volume: number; // 0-100
  loopMode: LoopMode;
}

export enum LoopMode {
  OFF = 'off',
  SONG = 'song',
  QUEUE = 'queue',
}

export interface NowPlayingInfo {
  song: Song;
  position: number; // seconds into the song
  duration: number;
  isPlaying: boolean;
  isPaused: boolean;
  loopMode: LoopMode;
  queueLength: number;
}

export interface SearchResult {
  title: string;
  url: string;
  duration: number;
  thumbnail?: string;
  source: Song['source'];
}
