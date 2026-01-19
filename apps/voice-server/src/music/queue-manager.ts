/**
 * Music Queue Manager
 *
 * Handles per-guild song queues with play, pause, skip, shuffle, and loop functionality.
 */

import { GuildQueue, Song, LoopMode, NowPlayingInfo } from './types.js';

export class QueueManager {
  private queues: Map<string, GuildQueue> = new Map();

  /**
   * Get or create a queue for a guild
   */
  getQueue(guildId: string): GuildQueue | undefined {
    return this.queues.get(guildId);
  }

  /**
   * Create a new queue for a guild
   */
  createQueue(guildId: string, voiceChannelId: string, textChannelId: string): GuildQueue {
    const queue: GuildQueue = {
      guildId,
      textChannelId,
      voiceChannelId,
      songs: [],
      currentIndex: 0,
      isPlaying: false,
      isPaused: false,
      volume: 80,
      loopMode: LoopMode.OFF,
    };
    this.queues.set(guildId, queue);
    return queue;
  }

  /**
   * Delete a guild's queue
   */
  deleteQueue(guildId: string): void {
    this.queues.delete(guildId);
  }

  /**
   * Add a song to the queue
   */
  addSong(guildId: string, song: Song): number {
    const queue = this.queues.get(guildId);
    if (!queue) throw new Error('Queue not found');

    queue.songs.push(song);
    return queue.songs.length;
  }

  /**
   * Add multiple songs to the queue (for playlists)
   */
  addSongs(guildId: string, songs: Song[]): number {
    const queue = this.queues.get(guildId);
    if (!queue) throw new Error('Queue not found');

    queue.songs.push(...songs);
    return queue.songs.length;
  }

  /**
   * Get the current song
   */
  getCurrentSong(guildId: string): Song | undefined {
    const queue = this.queues.get(guildId);
    if (!queue) return undefined;
    return queue.songs[queue.currentIndex];
  }

  /**
   * Move to the next song
   * Returns the next song or undefined if queue ended
   */
  nextSong(guildId: string): Song | undefined {
    const queue = this.queues.get(guildId);
    if (!queue) return undefined;

    if (queue.loopMode === LoopMode.SONG) {
      // Repeat same song
      return queue.songs[queue.currentIndex];
    }

    queue.currentIndex++;

    if (queue.currentIndex >= queue.songs.length) {
      if (queue.loopMode === LoopMode.QUEUE) {
        // Loop back to start
        queue.currentIndex = 0;
      } else {
        // Queue ended
        return undefined;
      }
    }

    return queue.songs[queue.currentIndex];
  }

  /**
   * Move to the previous song
   */
  previousSong(guildId: string): Song | undefined {
    const queue = this.queues.get(guildId);
    if (!queue) return undefined;

    queue.currentIndex = Math.max(0, queue.currentIndex - 1);
    return queue.songs[queue.currentIndex];
  }

  /**
   * Skip to a specific index in the queue
   */
  skipTo(guildId: string, index: number): Song | undefined {
    const queue = this.queues.get(guildId);
    if (!queue) return undefined;

    if (index < 0 || index >= queue.songs.length) {
      throw new Error('Invalid queue index');
    }

    queue.currentIndex = index;
    return queue.songs[queue.currentIndex];
  }

  /**
   * Remove a song from the queue by index
   */
  removeSong(guildId: string, index: number): Song | undefined {
    const queue = this.queues.get(guildId);
    if (!queue) return undefined;

    if (index < 0 || index >= queue.songs.length) {
      return undefined;
    }

    const [removed] = queue.songs.splice(index, 1);

    // Adjust current index if needed
    if (index < queue.currentIndex) {
      queue.currentIndex--;
    } else if (index === queue.currentIndex && queue.currentIndex >= queue.songs.length) {
      queue.currentIndex = Math.max(0, queue.songs.length - 1);
    }

    return removed;
  }

  /**
   * Clear the queue but keep the current song
   */
  clearQueue(guildId: string): void {
    const queue = this.queues.get(guildId);
    if (!queue) return;

    const currentSong = queue.songs[queue.currentIndex];
    queue.songs = currentSong ? [currentSong] : [];
    queue.currentIndex = 0;
  }

  /**
   * Shuffle the queue (excluding current song)
   */
  shuffle(guildId: string): void {
    const queue = this.queues.get(guildId);
    if (!queue || queue.songs.length <= 2) return;

    // Get songs after current
    const currentSong = queue.songs[queue.currentIndex];
    const beforeCurrent = queue.songs.slice(0, queue.currentIndex);
    const afterCurrent = queue.songs.slice(queue.currentIndex + 1);

    // Fisher-Yates shuffle
    for (let i = afterCurrent.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [afterCurrent[i], afterCurrent[j]] = [afterCurrent[j], afterCurrent[i]];
    }

    queue.songs = [...beforeCurrent, currentSong, ...afterCurrent];
  }

  /**
   * Set loop mode
   */
  setLoopMode(guildId: string, mode: LoopMode): void {
    const queue = this.queues.get(guildId);
    if (queue) {
      queue.loopMode = mode;
    }
  }

  /**
   * Cycle through loop modes: off -> song -> queue -> off
   */
  cycleLoopMode(guildId: string): LoopMode {
    const queue = this.queues.get(guildId);
    if (!queue) return LoopMode.OFF;

    switch (queue.loopMode) {
      case LoopMode.OFF:
        queue.loopMode = LoopMode.SONG;
        break;
      case LoopMode.SONG:
        queue.loopMode = LoopMode.QUEUE;
        break;
      case LoopMode.QUEUE:
        queue.loopMode = LoopMode.OFF;
        break;
    }

    return queue.loopMode;
  }

  /**
   * Set volume
   */
  setVolume(guildId: string, volume: number): void {
    const queue = this.queues.get(guildId);
    if (queue) {
      queue.volume = Math.max(0, Math.min(100, volume));
    }
  }

  /**
   * Set playing state
   */
  setPlaying(guildId: string, isPlaying: boolean): void {
    const queue = this.queues.get(guildId);
    if (queue) {
      queue.isPlaying = isPlaying;
    }
  }

  /**
   * Set paused state
   */
  setPaused(guildId: string, isPaused: boolean): void {
    const queue = this.queues.get(guildId);
    if (queue) {
      queue.isPaused = isPaused;
    }
  }

  /**
   * Get now playing info
   */
  getNowPlaying(guildId: string, position: number = 0): NowPlayingInfo | undefined {
    const queue = this.queues.get(guildId);
    if (!queue) return undefined;

    const song = queue.songs[queue.currentIndex];
    if (!song) return undefined;

    return {
      song,
      position,
      duration: song.duration,
      isPlaying: queue.isPlaying,
      isPaused: queue.isPaused,
      loopMode: queue.loopMode,
      queueLength: queue.songs.length,
    };
  }

  /**
   * Get upcoming songs in queue
   */
  getUpcoming(guildId: string, limit: number = 10): Song[] {
    const queue = this.queues.get(guildId);
    if (!queue) return [];

    return queue.songs.slice(queue.currentIndex + 1, queue.currentIndex + 1 + limit);
  }

  /**
   * Check if queue exists
   */
  hasQueue(guildId: string): boolean {
    return this.queues.has(guildId);
  }

  /**
   * Get queue length
   */
  getQueueLength(guildId: string): number {
    const queue = this.queues.get(guildId);
    return queue?.songs.length ?? 0;
  }
}

// Singleton instance
export const queueManager = new QueueManager();
