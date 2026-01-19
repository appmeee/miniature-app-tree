/**
 * Music Player
 *
 * Handles audio streaming from various sources (YouTube, Spotify, SoundCloud)
 * using play-dl and discord.js voice.
 */

import {
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  VoiceConnection,
  NoSubscriberBehavior,
  type AudioPlayer,
  type AudioResource,
} from '@discordjs/voice';
import play from 'play-dl';
import { EventEmitter } from 'events';
import { queueManager } from './queue-manager.js';
import { Song, SearchResult } from './types.js';

/**
 * Initialize play-dl with YouTube cookies to avoid bot detection.
 * Call this once at startup.
 */
export async function initializePlayDl(): Promise<void> {
  const cookies = process.env.YOUTUBE_COOKIES;
  if (cookies) {
    try {
      // play-dl expects cookies in Netscape format or as an array
      // For simplicity, we'll use the authorization token method
      await play.setToken({
        youtube: {
          cookie: cookies,
        },
      });
      console.log('[MusicPlayer] YouTube cookies configured');
    } catch (error) {
      console.error('[MusicPlayer] Failed to set YouTube cookies:', error);
    }
  } else {
    console.log('[MusicPlayer] No YOUTUBE_COOKIES env var - YouTube may block requests from datacenters');
  }
}

export interface MusicPlayerEvents {
  trackStart: (guildId: string, song: Song) => void;
  trackEnd: (guildId: string, song: Song) => void;
  queueEnd: (guildId: string) => void;
  error: (guildId: string, error: Error) => void;
}

interface GuildPlayer {
  player: AudioPlayer;
  connection: VoiceConnection;
  currentResource: AudioResource | null;
  startedAt: number;
}

/**
 * Music player that handles audio playback for Discord voice channels.
 */
export class MusicPlayer extends EventEmitter {
  private players: Map<string, GuildPlayer> = new Map();

  constructor() {
    super();
  }

  /**
   * Search for songs on YouTube
   */
  async search(query: string, limit: number = 5): Promise<SearchResult[]> {
    try {
      // Check if it's a URL
      if (play.yt_validate(query) === 'video') {
        const info = await play.video_basic_info(query);
        return [{
          title: info.video_details.title || 'Unknown',
          url: query,
          duration: info.video_details.durationInSec || 0,
          thumbnail: info.video_details.thumbnails?.[0]?.url,
          source: 'youtube',
        }];
      }

      if (play.yt_validate(query) === 'playlist') {
        // Return first video from playlist for now
        const playlist = await play.playlist_info(query, { incomplete: true });
        const videos = await playlist.all_videos();
        return videos.slice(0, limit).map((v: { title?: string; url: string; durationInSec?: number; thumbnails?: { url: string }[] }) => ({
          title: v.title || 'Unknown',
          url: v.url,
          duration: v.durationInSec || 0,
          thumbnail: v.thumbnails?.[0]?.url,
          source: 'youtube' as const,
        }));
      }

      // Search YouTube
      const results = await play.search(query, { limit, source: { youtube: 'video' } });
      return results.map((r: { title?: string; url: string; durationInSec?: number; thumbnails?: { url: string }[] }) => ({
        title: r.title || 'Unknown',
        url: r.url,
        duration: r.durationInSec || 0,
        thumbnail: r.thumbnails?.[0]?.url,
        source: 'youtube' as const,
      }));
    } catch (error) {
      console.error('[MusicPlayer] Search error:', error);
      return [];
    }
  }

  /**
   * Get song info from a URL
   */
  async getSongInfo(url: string, requestedBy: string): Promise<Song | null> {
    try {
      const type = play.yt_validate(url);
      if (type === 'video') {
        const info = await play.video_basic_info(url);
        return {
          title: info.video_details.title || 'Unknown',
          url,
          duration: info.video_details.durationInSec || 0,
          thumbnail: info.video_details.thumbnails?.[0]?.url,
          requestedBy,
          source: 'youtube',
        };
      }
      return null;
    } catch (error) {
      console.error('[MusicPlayer] getSongInfo error:', error);
      return null;
    }
  }

  /**
   * Get songs from a playlist URL
   */
  async getPlaylistSongs(url: string, requestedBy: string): Promise<Song[]> {
    try {
      const playlist = await play.playlist_info(url, { incomplete: true });
      const videos = await playlist.all_videos();
      return videos.map((v: { title?: string; url: string; durationInSec?: number; thumbnails?: { url: string }[] }) => ({
        title: v.title || 'Unknown',
        url: v.url,
        duration: v.durationInSec || 0,
        thumbnail: v.thumbnails?.[0]?.url,
        requestedBy,
        source: 'youtube' as const,
      }));
    } catch (error) {
      console.error('[MusicPlayer] getPlaylistSongs error:', error);
      return [];
    }
  }

  /**
   * Initialize player for a guild
   */
  initPlayer(guildId: string, connection: VoiceConnection): void {
    if (this.players.has(guildId)) return;

    const player = createAudioPlayer({
      behaviors: {
        noSubscriber: NoSubscriberBehavior.Pause,
      },
    });

    // Subscribe connection to player
    connection.subscribe(player);

    // Handle player state changes
    player.on(AudioPlayerStatus.Idle, () => {
      this.handleTrackEnd(guildId);
    });

    player.on('error', (error) => {
      console.error(`[MusicPlayer] Player error for ${guildId}:`, error);
      this.emit('error', guildId, error);
      // Try to play next song
      this.handleTrackEnd(guildId);
    });

    this.players.set(guildId, {
      player,
      connection,
      currentResource: null,
      startedAt: 0,
    });

    console.log(`[MusicPlayer] Initialized player for guild ${guildId}`);
  }

  /**
   * Play a song
   */
  async play(guildId: string): Promise<boolean> {
    const guildPlayer = this.players.get(guildId);
    if (!guildPlayer) {
      console.error(`[MusicPlayer] No player for guild ${guildId}`);
      return false;
    }

    const song = queueManager.getCurrentSong(guildId);
    if (!song) {
      console.log(`[MusicPlayer] No song to play for guild ${guildId}`);
      return false;
    }

    try {
      console.log(`[MusicPlayer] Playing: ${song.title}`);

      // Get audio stream from play-dl
      const stream = await play.stream(song.url);

      // Create audio resource
      const resource = createAudioResource(stream.stream, {
        inputType: stream.type,
        inlineVolume: true,
      });

      // Set volume
      const queue = queueManager.getQueue(guildId);
      if (resource.volume && queue) {
        resource.volume.setVolume(queue.volume / 100);
      }

      guildPlayer.currentResource = resource;
      guildPlayer.startedAt = Date.now();

      // Play the resource
      guildPlayer.player.play(resource);
      queueManager.setPlaying(guildId, true);
      queueManager.setPaused(guildId, false);

      this.emit('trackStart', guildId, song);
      return true;
    } catch (error) {
      console.error(`[MusicPlayer] Failed to play ${song.title}:`, error);
      this.emit('error', guildId, error instanceof Error ? error : new Error(String(error)));
      return false;
    }
  }

  /**
   * Handle track end - play next or emit queue end
   */
  private handleTrackEnd(guildId: string): void {
    const currentSong = queueManager.getCurrentSong(guildId);
    if (currentSong) {
      this.emit('trackEnd', guildId, currentSong);
    }

    const nextSong = queueManager.nextSong(guildId);
    if (nextSong) {
      this.play(guildId).catch(err => {
        console.error(`[MusicPlayer] Failed to play next song:`, err);
      });
    } else {
      queueManager.setPlaying(guildId, false);
      this.emit('queueEnd', guildId);
    }
  }

  /**
   * Pause playback
   */
  pause(guildId: string): boolean {
    const guildPlayer = this.players.get(guildId);
    if (!guildPlayer) return false;

    const paused = guildPlayer.player.pause();
    if (paused) {
      queueManager.setPaused(guildId, true);
    }
    return paused;
  }

  /**
   * Resume playback
   */
  resume(guildId: string): boolean {
    const guildPlayer = this.players.get(guildId);
    if (!guildPlayer) return false;

    const resumed = guildPlayer.player.unpause();
    if (resumed) {
      queueManager.setPaused(guildId, false);
    }
    return resumed;
  }

  /**
   * Skip current song
   */
  skip(guildId: string): boolean {
    const guildPlayer = this.players.get(guildId);
    if (!guildPlayer) return false;

    // Force the player to idle, which triggers handleTrackEnd
    guildPlayer.player.stop();
    return true;
  }

  /**
   * Stop playback and clear queue
   */
  stop(guildId: string): void {
    const guildPlayer = this.players.get(guildId);
    if (guildPlayer) {
      guildPlayer.player.stop();
    }
    queueManager.deleteQueue(guildId);
  }

  /**
   * Set volume (0-100)
   */
  setVolume(guildId: string, volume: number): boolean {
    const guildPlayer = this.players.get(guildId);
    if (!guildPlayer?.currentResource?.volume) return false;

    const normalizedVolume = Math.max(0, Math.min(100, volume)) / 100;
    guildPlayer.currentResource.volume.setVolume(normalizedVolume);
    queueManager.setVolume(guildId, volume);
    return true;
  }

  /**
   * Get current playback position in seconds
   */
  getPosition(guildId: string): number {
    const guildPlayer = this.players.get(guildId);
    if (!guildPlayer || guildPlayer.startedAt === 0) return 0;

    const queue = queueManager.getQueue(guildId);
    if (queue?.isPaused) {
      // Return last known position when paused
      return Math.floor((Date.now() - guildPlayer.startedAt) / 1000);
    }

    return Math.floor((Date.now() - guildPlayer.startedAt) / 1000);
  }

  /**
   * Check if player exists for guild
   */
  hasPlayer(guildId: string): boolean {
    return this.players.has(guildId);
  }

  /**
   * Destroy player for a guild
   */
  destroyPlayer(guildId: string): void {
    const guildPlayer = this.players.get(guildId);
    if (guildPlayer) {
      guildPlayer.player.stop();
      this.players.delete(guildId);
      queueManager.deleteQueue(guildId);
      console.log(`[MusicPlayer] Destroyed player for guild ${guildId}`);
    }
  }

  /**
   * Format duration as mm:ss or hh:mm:ss
   */
  static formatDuration(seconds: number): string {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  }
}

// Singleton instance
export const musicPlayer = new MusicPlayer();
