/**
 * Soundscape Module
 *
 * Collaborative ambient soundscape generator for Discord voice channels.
 */

export { soundscapeManager, SoundscapeManager } from './soundscape-manager.js';
export { freesoundClient, FreesoundClient } from './freesound-client.js';
export { SOUNDSCAPE_PRESETS, getPreset, searchPresets, getPresetsByUse, getPresetCategories } from './presets.js';
export type {
  SoundLayer,
  SoundCategory,
  Soundscape,
  SoundscapePreset,
  PresetLayer,
  FreesoundResult,
  FreesoundSearchResponse,
  SoundscapeEvents,
  SoundscapeStats,
} from './types.js';
