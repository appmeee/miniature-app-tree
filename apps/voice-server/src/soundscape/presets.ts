/**
 * Soundscape Presets
 *
 * Curated ambient environments for different moods and activities.
 */

import type { SoundscapePreset } from './types.js';

export const SOUNDSCAPE_PRESETS: SoundscapePreset[] = [
  // === Relaxation & Focus ===
  {
    id: 'cozy-cabin',
    name: 'Cozy Cabin',
    description: 'Warm fireplace with rain outside',
    emoji: '🏠',
    layers: [
      { query: 'fireplace crackling', volume: 70, category: 'fire' },
      { query: 'rain on window', volume: 50, category: 'weather' },
      { query: 'wind howling', volume: 30, category: 'weather' },
    ],
    suggestedFor: ['relaxation', 'reading', 'sleep'],
  },
  {
    id: 'coffee-shop',
    name: 'Coffee Shop',
    description: 'Busy cafe with soft background chatter',
    emoji: '☕',
    layers: [
      { query: 'cafe ambience', volume: 60, category: 'interior' },
      { query: 'coffee machine', volume: 30, category: 'mechanical' },
      { query: 'jazz piano soft', volume: 40, category: 'music' },
    ],
    suggestedFor: ['focus', 'work', 'study'],
  },
  {
    id: 'library',
    name: 'Library',
    description: 'Quiet library with occasional page turns',
    emoji: '📚',
    layers: [
      { query: 'library ambience quiet', volume: 40, category: 'interior' },
      { query: 'clock ticking', volume: 20, category: 'mechanical' },
      { query: 'pages turning', volume: 25, category: 'other' },
    ],
    suggestedFor: ['study', 'focus', 'reading'],
  },
  {
    id: 'spa',
    name: 'Spa Retreat',
    description: 'Peaceful water sounds and soft ambience',
    emoji: '🧘',
    layers: [
      { query: 'water fountain indoor', volume: 50, category: 'water' },
      { query: 'soft wind chimes', volume: 30, category: 'music' },
      { query: 'ambient drone relaxing', volume: 35, category: 'ambient' },
    ],
    suggestedFor: ['meditation', 'relaxation', 'yoga'],
  },

  // === Nature ===
  {
    id: 'forest',
    name: 'Forest Morning',
    description: 'Birds singing, gentle breeze, distant stream',
    emoji: '🌲',
    layers: [
      { query: 'forest birds morning', volume: 60, category: 'nature' },
      { query: 'wind through trees', volume: 40, category: 'nature' },
      { query: 'stream water flowing', volume: 35, category: 'water' },
    ],
    suggestedFor: ['relaxation', 'meditation', 'nature'],
  },
  {
    id: 'beach',
    name: 'Beach Day',
    description: 'Ocean waves and seagulls',
    emoji: '🏖️',
    layers: [
      { query: 'ocean waves beach', volume: 70, category: 'water' },
      { query: 'seagulls distant', volume: 30, category: 'animals' },
      { query: 'beach wind', volume: 25, category: 'nature' },
    ],
    suggestedFor: ['relaxation', 'summer', 'beach'],
  },
  {
    id: 'rainforest',
    name: 'Rainforest',
    description: 'Tropical rain with exotic birds and insects',
    emoji: '🌴',
    layers: [
      { query: 'tropical rain', volume: 55, category: 'weather' },
      { query: 'exotic birds rainforest', volume: 45, category: 'animals' },
      { query: 'insects jungle', volume: 35, category: 'animals' },
    ],
    suggestedFor: ['nature', 'exotic', 'relaxation'],
  },
  {
    id: 'mountain',
    name: 'Mountain Peak',
    description: 'High altitude wind and distant eagle calls',
    emoji: '🏔️',
    layers: [
      { query: 'mountain wind strong', volume: 60, category: 'weather' },
      { query: 'eagle cry distant', volume: 25, category: 'animals' },
      { query: 'rocks falling distant', volume: 15, category: 'nature' },
    ],
    suggestedFor: ['adventure', 'epic', 'nature'],
  },
  {
    id: 'night-forest',
    name: 'Forest Night',
    description: 'Crickets, owls, and mysterious ambience',
    emoji: '🌙',
    layers: [
      { query: 'crickets night', volume: 55, category: 'animals' },
      { query: 'owl hooting', volume: 30, category: 'animals' },
      { query: 'wind rustling leaves', volume: 35, category: 'nature' },
    ],
    suggestedFor: ['night', 'mystery', 'sleep'],
  },

  // === Weather ===
  {
    id: 'thunderstorm',
    name: 'Thunderstorm',
    description: 'Heavy rain with thunder and lightning',
    emoji: '⛈️',
    layers: [
      { query: 'heavy rain storm', volume: 65, category: 'weather' },
      { query: 'thunder rumble distant', volume: 50, category: 'weather' },
      { query: 'wind storm', volume: 40, category: 'weather' },
    ],
    suggestedFor: ['sleep', 'dramatic', 'weather'],
  },
  {
    id: 'gentle-rain',
    name: 'Gentle Rain',
    description: 'Soft rain falling on leaves',
    emoji: '🌧️',
    layers: [
      { query: 'gentle rain', volume: 60, category: 'weather' },
      { query: 'dripping water', volume: 25, category: 'water' },
    ],
    suggestedFor: ['sleep', 'focus', 'relaxation'],
  },
  {
    id: 'winter-blizzard',
    name: 'Winter Blizzard',
    description: 'Howling wind and snow',
    emoji: '❄️',
    layers: [
      { query: 'blizzard wind', volume: 65, category: 'weather' },
      { query: 'snow falling', volume: 30, category: 'weather' },
      { query: 'creaking house wind', volume: 20, category: 'interior' },
    ],
    suggestedFor: ['winter', 'dramatic', 'cozy'],
  },

  // === Urban ===
  {
    id: 'city-night',
    name: 'City Night',
    description: 'Urban ambience after dark',
    emoji: '🌃',
    layers: [
      { query: 'city traffic distant', volume: 45, category: 'urban' },
      { query: 'sirens distant', volume: 20, category: 'urban' },
      { query: 'neon hum', volume: 15, category: 'mechanical' },
    ],
    suggestedFor: ['urban', 'noir', 'cyberpunk'],
  },
  {
    id: 'train-journey',
    name: 'Train Journey',
    description: 'Rhythmic train sounds and countryside views',
    emoji: '🚂',
    layers: [
      { query: 'train tracks rhythm', volume: 55, category: 'mechanical' },
      { query: 'train whistle distant', volume: 25, category: 'mechanical' },
      { query: 'countryside ambience', volume: 30, category: 'nature' },
    ],
    suggestedFor: ['travel', 'focus', 'nostalgic'],
  },
  {
    id: 'airplane',
    name: 'Airplane Cabin',
    description: 'White noise of airplane cabin',
    emoji: '✈️',
    layers: [
      { query: 'airplane cabin noise', volume: 60, category: 'mechanical' },
      { query: 'airplane engine hum', volume: 40, category: 'mechanical' },
    ],
    suggestedFor: ['white noise', 'sleep', 'travel'],
  },

  // === Fantasy / RPG ===
  {
    id: 'tavern',
    name: 'Medieval Tavern',
    description: 'Bustling tavern with lute music',
    emoji: '🍺',
    layers: [
      { query: 'tavern ambience crowd', volume: 55, category: 'interior' },
      { query: 'medieval lute music', volume: 45, category: 'music' },
      { query: 'fire crackling tavern', volume: 35, category: 'fire' },
    ],
    suggestedFor: ['rpg', 'fantasy', 'dnd'],
  },
  {
    id: 'dungeon',
    name: 'Dark Dungeon',
    description: 'Dripping water and ominous echoes',
    emoji: '🏰',
    layers: [
      { query: 'dungeon ambience dark', volume: 50, category: 'ambient' },
      { query: 'water dripping cave', volume: 40, category: 'water' },
      { query: 'chains rattling distant', volume: 25, category: 'other' },
    ],
    suggestedFor: ['rpg', 'horror', 'dnd'],
  },
  {
    id: 'enchanted-forest',
    name: 'Enchanted Forest',
    description: 'Magical forest with mystical sounds',
    emoji: '✨',
    layers: [
      { query: 'magical forest ambience', volume: 50, category: 'nature' },
      { query: 'fairy wind chimes', volume: 35, category: 'music' },
      { query: 'mystical drone ambient', volume: 40, category: 'ambient' },
    ],
    suggestedFor: ['fantasy', 'rpg', 'magical'],
  },
  {
    id: 'space-station',
    name: 'Space Station',
    description: 'Sci-fi ambience with hums and beeps',
    emoji: '🛸',
    layers: [
      { query: 'spaceship ambience hum', volume: 55, category: 'mechanical' },
      { query: 'computer beeps sci-fi', volume: 25, category: 'mechanical' },
      { query: 'air ventilation', volume: 30, category: 'mechanical' },
    ],
    suggestedFor: ['sci-fi', 'space', 'futuristic'],
  },
  {
    id: 'haunted-house',
    name: 'Haunted House',
    description: 'Creepy creaking and distant whispers',
    emoji: '👻',
    layers: [
      { query: 'haunted house ambience', volume: 50, category: 'ambient' },
      { query: 'creaking floorboards', volume: 35, category: 'interior' },
      { query: 'wind howling eerie', volume: 40, category: 'weather' },
    ],
    suggestedFor: ['horror', 'halloween', 'spooky'],
  },

  // === Productivity ===
  {
    id: 'white-noise',
    name: 'White Noise',
    description: 'Pure white noise for focus',
    emoji: '📻',
    layers: [{ query: 'white noise clean', volume: 60, category: 'ambient' }],
    suggestedFor: ['focus', 'sleep', 'tinnitus'],
  },
  {
    id: 'brown-noise',
    name: 'Brown Noise',
    description: 'Deep brown noise for concentration',
    emoji: '🟤',
    layers: [{ query: 'brown noise deep', volume: 60, category: 'ambient' }],
    suggestedFor: ['focus', 'sleep', 'adhd'],
  },
  {
    id: 'pink-noise',
    name: 'Pink Noise',
    description: 'Balanced pink noise',
    emoji: '🩷',
    layers: [{ query: 'pink noise balanced', volume: 60, category: 'ambient' }],
    suggestedFor: ['focus', 'sleep', 'relaxation'],
  },

  // === Seasonal ===
  {
    id: 'spring-garden',
    name: 'Spring Garden',
    description: 'Birds, bees, and gentle breeze',
    emoji: '🌸',
    layers: [
      { query: 'garden birds spring', volume: 55, category: 'animals' },
      { query: 'bees buzzing', volume: 25, category: 'animals' },
      { query: 'gentle breeze', volume: 30, category: 'nature' },
    ],
    suggestedFor: ['spring', 'garden', 'peaceful'],
  },
  {
    id: 'summer-night',
    name: 'Summer Night',
    description: 'Warm summer evening sounds',
    emoji: '🌻',
    layers: [
      { query: 'summer night crickets', volume: 55, category: 'animals' },
      { query: 'distant frogs', volume: 35, category: 'animals' },
      { query: 'warm wind', volume: 25, category: 'nature' },
    ],
    suggestedFor: ['summer', 'night', 'nostalgic'],
  },
  {
    id: 'autumn-leaves',
    name: 'Autumn Leaves',
    description: 'Rustling leaves and crisp air',
    emoji: '🍂',
    layers: [
      { query: 'autumn leaves rustling', volume: 55, category: 'nature' },
      { query: 'crows cawing', volume: 30, category: 'animals' },
      { query: 'wind autumn', volume: 40, category: 'weather' },
    ],
    suggestedFor: ['autumn', 'fall', 'cozy'],
  },
  {
    id: 'christmas',
    name: 'Christmas Eve',
    description: 'Cozy fireplace and distant carolers',
    emoji: '🎄',
    layers: [
      { query: 'fireplace crackling', volume: 55, category: 'fire' },
      { query: 'christmas bells distant', volume: 30, category: 'music' },
      { query: 'snow falling soft', volume: 25, category: 'weather' },
    ],
    suggestedFor: ['christmas', 'holiday', 'cozy'],
  },
];

/**
 * Get a preset by ID
 */
export function getPreset(id: string): SoundscapePreset | undefined {
  return SOUNDSCAPE_PRESETS.find((p) => p.id === id);
}

/**
 * Search presets by keyword
 */
export function searchPresets(query: string): SoundscapePreset[] {
  const lowerQuery = query.toLowerCase();
  return SOUNDSCAPE_PRESETS.filter(
    (p) =>
      p.name.toLowerCase().includes(lowerQuery) ||
      p.description.toLowerCase().includes(lowerQuery) ||
      p.suggestedFor.some((tag) => tag.includes(lowerQuery))
  );
}

/**
 * Get presets by suggested use
 */
export function getPresetsByUse(use: string): SoundscapePreset[] {
  return SOUNDSCAPE_PRESETS.filter((p) => p.suggestedFor.includes(use.toLowerCase()));
}

/**
 * Get all preset categories
 */
export function getPresetCategories(): string[] {
  const uses = new Set<string>();
  for (const preset of SOUNDSCAPE_PRESETS) {
    for (const use of preset.suggestedFor) {
      uses.add(use);
    }
  }
  return Array.from(uses).sort();
}
