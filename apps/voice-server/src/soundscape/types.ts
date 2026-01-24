/**
 * Soundscape Types
 *
 * Type definitions for the collaborative soundscape generator.
 */

export interface SoundLayer {
  id: string;
  name: string;
  query: string;
  soundId: number;
  soundUrl: string;
  previewUrl: string;
  volume: number; // 0-100
  addedBy: string;
  addedAt: Date;
  isLooping: boolean;
  category: SoundCategory;
}

export type SoundCategory =
  | 'nature'
  | 'weather'
  | 'urban'
  | 'interior'
  | 'music'
  | 'ambient'
  | 'mechanical'
  | 'water'
  | 'fire'
  | 'animals'
  | 'other';

export interface Soundscape {
  guildId: string;
  channelId: string;
  textChannelId: string;
  layers: Map<string, SoundLayer>;
  masterVolume: number;
  isPlaying: boolean;
  createdAt: Date;
  activePreset: string | null;
}

export interface SoundscapePreset {
  id: string;
  name: string;
  description: string;
  emoji: string;
  layers: PresetLayer[];
  suggestedFor: string[];
}

export interface PresetLayer {
  query: string;
  volume: number;
  category: SoundCategory;
}

export interface FreesoundResult {
  id: number;
  name: string;
  description: string;
  tags: string[];
  duration: number;
  previews: {
    'preview-hq-mp3': string;
    'preview-lq-mp3': string;
    'preview-hq-ogg': string;
    'preview-lq-ogg': string;
  };
  username: string;
  license: string;
  avgRating: number;
  numRatings: number;
}

export interface FreesoundSearchResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: FreesoundResult[];
}

export interface SoundscapeEvents {
  layerAdded: (guildId: string, layer: SoundLayer) => void;
  layerRemoved: (guildId: string, layerId: string) => void;
  layerVolumeChanged: (guildId: string, layerId: string, volume: number) => void;
  masterVolumeChanged: (guildId: string, volume: number) => void;
  presetLoaded: (guildId: string, preset: SoundscapePreset) => void;
  soundscapeStarted: (guildId: string) => void;
  soundscapeStopped: (guildId: string) => void;
  error: (guildId: string, error: Error) => void;
}

export interface SoundscapeStats {
  activeSoundscapes: number;
  totalLayers: number;
  totalPresetLoads: number;
  popularSounds: { query: string; count: number }[];
}
