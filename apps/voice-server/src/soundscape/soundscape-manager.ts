/**
 * Soundscape Manager
 *
 * Manages soundscape state per guild - layers, volumes, mixing.
 */

import { EventEmitter } from 'events';
import {
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  NoSubscriberBehavior,
  StreamType,
  type AudioPlayer,
  type VoiceConnection,
} from '@discordjs/voice';
import { spawn, type ChildProcess } from 'child_process';
import { Readable } from 'stream';
import type { Soundscape, SoundLayer, SoundscapePreset, SoundCategory, SoundscapeStats } from './types.js';
import { freesoundClient } from './freesound-client.js';
import { getPreset, SOUNDSCAPE_PRESETS } from './presets.js';

interface GuildSoundscape {
  soundscape: Soundscape;
  player: AudioPlayer;
  connection: VoiceConnection;
  mixerProcess: ChildProcess | null;
  activeStreams: Map<string, { url: string; volume: number }>;
}

export class SoundscapeManager extends EventEmitter {
  private soundscapes: Map<string, GuildSoundscape> = new Map();
  private stats = {
    totalPresetLoads: 0,
    soundUsage: new Map<string, number>(),
  };

  constructor() {
    super();
  }

  /**
   * Initialize soundscape for a guild
   */
  initSoundscape(guildId: string, channelId: string, textChannelId: string, connection: VoiceConnection): void {
    if (this.soundscapes.has(guildId)) {
      return;
    }

    const player = createAudioPlayer({
      behaviors: {
        noSubscriber: NoSubscriberBehavior.Play,
      },
    });

    connection.subscribe(player);

    const soundscape: Soundscape = {
      guildId,
      channelId,
      textChannelId,
      layers: new Map(),
      masterVolume: 80,
      isPlaying: false,
      createdAt: new Date(),
      activePreset: null,
    };

    this.soundscapes.set(guildId, {
      soundscape,
      player,
      connection,
      mixerProcess: null,
      activeStreams: new Map(),
    });

    // Handle player errors
    player.on('error', (error) => {
      console.error(`[Soundscape] Player error for ${guildId}:`, error);
      this.emit('error', guildId, error);
    });

    // Loop playback when idle (for continuous soundscapes)
    player.on(AudioPlayerStatus.Idle, () => {
      const guild = this.soundscapes.get(guildId);
      if (guild && guild.soundscape.isPlaying && guild.soundscape.layers.size > 0) {
        // Restart the mix
        this.startMixing(guildId).catch((err) => {
          console.error(`[Soundscape] Failed to restart mix:`, err);
        });
      }
    });

    console.log(`[Soundscape] Initialized for guild ${guildId}`);
  }

  /**
   * Add a sound layer
   */
  async addLayer(
    guildId: string,
    query: string,
    addedBy: string,
    options: { volume?: number; category?: SoundCategory } = {}
  ): Promise<SoundLayer | null> {
    const guild = this.soundscapes.get(guildId);
    if (!guild) {
      return null;
    }

    const { volume = 70, category } = options;
    const detectedCategory = category || freesoundClient.detectCategory(query);

    // Search for sounds
    const results = await freesoundClient.search(query, {
      category: detectedCategory,
      limit: 1,
    });

    if (results.length === 0) {
      return null;
    }

    const sound = results[0];
    const previewUrl = freesoundClient.getPreviewUrl(sound);

    const layer: SoundLayer = {
      id: `layer-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: sound.name,
      query,
      soundId: sound.id,
      soundUrl: previewUrl,
      previewUrl,
      volume,
      addedBy,
      addedAt: new Date(),
      isLooping: true,
      category: detectedCategory,
    };

    guild.soundscape.layers.set(layer.id, layer);
    guild.activeStreams.set(layer.id, { url: previewUrl, volume });

    // Track usage
    const usageKey = query.toLowerCase();
    this.stats.soundUsage.set(usageKey, (this.stats.soundUsage.get(usageKey) || 0) + 1);

    this.emit('layerAdded', guildId, layer);

    // If playing, restart the mix to include new layer
    if (guild.soundscape.isPlaying) {
      await this.startMixing(guildId);
    }

    console.log(`[Soundscape] Added layer "${layer.name}" to ${guildId}`);
    return layer;
  }

  /**
   * Remove a sound layer
   */
  async removeLayer(guildId: string, layerId: string): Promise<boolean> {
    const guild = this.soundscapes.get(guildId);
    if (!guild) {
      return false;
    }

    const layer = guild.soundscape.layers.get(layerId);
    if (!layer) {
      return false;
    }

    guild.soundscape.layers.delete(layerId);
    guild.activeStreams.delete(layerId);

    this.emit('layerRemoved', guildId, layerId);

    // Restart mix or stop if no layers
    if (guild.soundscape.isPlaying) {
      if (guild.soundscape.layers.size === 0) {
        await this.stop(guildId);
      } else {
        await this.startMixing(guildId);
      }
    }

    console.log(`[Soundscape] Removed layer "${layer.name}" from ${guildId}`);
    return true;
  }

  /**
   * Set layer volume
   */
  async setLayerVolume(guildId: string, layerId: string, volume: number): Promise<boolean> {
    const guild = this.soundscapes.get(guildId);
    if (!guild) {
      return false;
    }

    const layer = guild.soundscape.layers.get(layerId);
    if (!layer) {
      return false;
    }

    layer.volume = Math.max(0, Math.min(100, volume));

    const stream = guild.activeStreams.get(layerId);
    if (stream) {
      stream.volume = layer.volume;
    }

    this.emit('layerVolumeChanged', guildId, layerId, layer.volume);

    // Restart mix with new volumes
    if (guild.soundscape.isPlaying) {
      await this.startMixing(guildId);
    }

    return true;
  }

  /**
   * Set master volume
   */
  setMasterVolume(guildId: string, volume: number): boolean {
    const guild = this.soundscapes.get(guildId);
    if (!guild) {
      return false;
    }

    guild.soundscape.masterVolume = Math.max(0, Math.min(100, volume));
    this.emit('masterVolumeChanged', guildId, volume);

    return true;
  }

  /**
   * Load a preset
   */
  async loadPreset(guildId: string, presetId: string, addedBy: string): Promise<SoundscapePreset | null> {
    const guild = this.soundscapes.get(guildId);
    if (!guild) {
      return null;
    }

    const preset = getPreset(presetId);
    if (!preset) {
      return null;
    }

    // Clear existing layers
    guild.soundscape.layers.clear();
    guild.activeStreams.clear();

    // Add preset layers
    for (const presetLayer of preset.layers) {
      await this.addLayer(guildId, presetLayer.query, addedBy, {
        volume: presetLayer.volume,
        category: presetLayer.category,
      });
    }

    guild.soundscape.activePreset = presetId;
    this.stats.totalPresetLoads++;

    this.emit('presetLoaded', guildId, preset);

    // Auto-start if not playing
    if (!guild.soundscape.isPlaying && guild.soundscape.layers.size > 0) {
      await this.play(guildId);
    }

    console.log(`[Soundscape] Loaded preset "${preset.name}" for ${guildId}`);
    return preset;
  }

  /**
   * Start playing the soundscape
   */
  async play(guildId: string): Promise<boolean> {
    const guild = this.soundscapes.get(guildId);
    if (!guild || guild.soundscape.layers.size === 0) {
      return false;
    }

    guild.soundscape.isPlaying = true;
    await this.startMixing(guildId);

    this.emit('soundscapeStarted', guildId);
    return true;
  }

  /**
   * Stop the soundscape
   */
  async stop(guildId: string): Promise<void> {
    const guild = this.soundscapes.get(guildId);
    if (!guild) {
      return;
    }

    guild.soundscape.isPlaying = false;

    // Kill mixer process
    if (guild.mixerProcess) {
      guild.mixerProcess.kill('SIGTERM');
      guild.mixerProcess = null;
    }

    guild.player.stop();
    this.emit('soundscapeStopped', guildId);
  }

  /**
   * Pause the soundscape
   */
  pause(guildId: string): boolean {
    const guild = this.soundscapes.get(guildId);
    if (!guild) {
      return false;
    }

    return guild.player.pause();
  }

  /**
   * Resume the soundscape
   */
  resume(guildId: string): boolean {
    const guild = this.soundscapes.get(guildId);
    if (!guild) {
      return false;
    }

    return guild.player.unpause();
  }

  /**
   * Clear all layers
   */
  async clear(guildId: string): Promise<void> {
    const guild = this.soundscapes.get(guildId);
    if (!guild) {
      return;
    }

    await this.stop(guildId);
    guild.soundscape.layers.clear();
    guild.activeStreams.clear();
    guild.soundscape.activePreset = null;
  }

  /**
   * Get soundscape state
   */
  getSoundscape(guildId: string): Soundscape | null {
    return this.soundscapes.get(guildId)?.soundscape || null;
  }

  /**
   * Get all layers
   */
  getLayers(guildId: string): SoundLayer[] {
    const guild = this.soundscapes.get(guildId);
    if (!guild) {
      return [];
    }
    return Array.from(guild.soundscape.layers.values());
  }

  /**
   * Get layer by query (for removing by name)
   */
  getLayerByQuery(guildId: string, query: string): SoundLayer | undefined {
    const guild = this.soundscapes.get(guildId);
    if (!guild) {
      return undefined;
    }

    const lowerQuery = query.toLowerCase();
    for (const layer of guild.soundscape.layers.values()) {
      if (layer.query.toLowerCase().includes(lowerQuery) || layer.name.toLowerCase().includes(lowerQuery)) {
        return layer;
      }
    }
    return undefined;
  }

  /**
   * Check if soundscape exists
   */
  hasSoundscape(guildId: string): boolean {
    return this.soundscapes.has(guildId);
  }

  /**
   * Check if playing
   */
  isPlaying(guildId: string): boolean {
    return this.soundscapes.get(guildId)?.soundscape.isPlaying || false;
  }

  /**
   * Destroy soundscape for a guild
   */
  destroy(guildId: string): void {
    const guild = this.soundscapes.get(guildId);
    if (guild) {
      if (guild.mixerProcess) {
        guild.mixerProcess.kill('SIGTERM');
      }
      guild.player.stop();
      this.soundscapes.delete(guildId);
      console.log(`[Soundscape] Destroyed for guild ${guildId}`);
    }
  }

  /**
   * Get all presets
   */
  getPresets(): SoundscapePreset[] {
    return SOUNDSCAPE_PRESETS;
  }

  /**
   * Get stats
   */
  getStats(): SoundscapeStats {
    const popularSounds = Array.from(this.stats.soundUsage.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([query, count]) => ({ query, count }));

    let totalLayers = 0;
    for (const guild of this.soundscapes.values()) {
      totalLayers += guild.soundscape.layers.size;
    }

    return {
      activeSoundscapes: this.soundscapes.size,
      totalLayers,
      totalPresetLoads: this.stats.totalPresetLoads,
      popularSounds,
    };
  }

  /**
   * Start the audio mixing process
   */
  private async startMixing(guildId: string): Promise<void> {
    const guild = this.soundscapes.get(guildId);
    if (!guild || guild.soundscape.layers.size === 0) {
      return;
    }

    // Kill existing mixer
    if (guild.mixerProcess) {
      guild.mixerProcess.kill('SIGTERM');
      guild.mixerProcess = null;
    }

    const layers = Array.from(guild.soundscape.layers.values());
    const masterVolume = guild.soundscape.masterVolume / 100;

    // Build FFmpeg command for mixing multiple audio streams
    const inputs: string[] = [];
    const filterParts: string[] = [];

    for (let i = 0; i < layers.length; i++) {
      const layer = layers[i];
      const volume = (layer.volume / 100) * masterVolume;

      inputs.push('-stream_loop', '-1', '-i', layer.previewUrl);
      filterParts.push(`[${i}:a]volume=${volume}[a${i}]`);
    }

    // Mix all streams
    const mixInputs = layers.map((_, i) => `[a${i}]`).join('');
    const filterComplex = `${filterParts.join(';')};${mixInputs}amix=inputs=${layers.length}:duration=longest[out]`;

    const args = [
      ...inputs,
      '-filter_complex',
      filterComplex,
      '-map',
      '[out]',
      '-ac',
      '2',
      '-ar',
      '48000',
      '-f',
      's16le',
      '-acodec',
      'pcm_s16le',
      'pipe:1',
    ];

    console.log(`[Soundscape] Starting FFmpeg mixer with ${layers.length} layers`);

    const ffmpeg = spawn('ffmpeg', args, {
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    guild.mixerProcess = ffmpeg;

    ffmpeg.stderr.on('data', (data) => {
      // FFmpeg logs to stderr, ignore unless error
      const msg = data.toString();
      if (msg.includes('Error') || msg.includes('error')) {
        console.error(`[Soundscape FFmpeg] ${msg}`);
      }
    });

    ffmpeg.on('error', (err) => {
      console.error(`[Soundscape] FFmpeg error:`, err);
      this.emit('error', guildId, err);
    });

    ffmpeg.on('close', (code) => {
      if (code !== 0 && code !== null) {
        console.log(`[Soundscape] FFmpeg exited with code ${code}`);
      }
    });

    // Create audio resource from FFmpeg output
    const resource = createAudioResource(ffmpeg.stdout as unknown as Readable, {
      inputType: StreamType.Raw,
      inlineVolume: false,
    });

    guild.player.play(resource);
  }
}

// Singleton instance
export const soundscapeManager = new SoundscapeManager();
