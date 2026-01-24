/**
 * Freesound.org API Client
 *
 * Provides access to Freesound's massive library of CC-licensed sounds.
 * No YouTube, no restrictions, just pure audio goodness.
 */

import type { FreesoundResult, FreesoundSearchResponse, SoundCategory } from './types.js';

const FREESOUND_API_URL = 'https://freesound.org/apiv2';

// Category-specific search filters for better results
const CATEGORY_FILTERS: Record<SoundCategory, string[]> = {
  nature: ['field-recording', 'nature', 'outdoor', 'forest', 'birds', 'wind'],
  weather: ['rain', 'thunder', 'storm', 'wind', 'weather'],
  urban: ['city', 'traffic', 'street', 'urban', 'crowd'],
  interior: ['room', 'house', 'indoor', 'cafe', 'restaurant'],
  music: ['ambient', 'drone', 'pad', 'musical', 'instrument'],
  ambient: ['atmosphere', 'ambient', 'background', 'drone', 'texture'],
  mechanical: ['machine', 'engine', 'industrial', 'mechanical', 'hum'],
  water: ['water', 'ocean', 'river', 'stream', 'waves', 'rain'],
  fire: ['fire', 'flame', 'burning', 'fireplace', 'crackling'],
  animals: ['animal', 'bird', 'insect', 'dog', 'cat', 'wildlife'],
  other: [],
};

// Sound duration preferences (in seconds) - prefer loopable lengths
const IDEAL_DURATION = { min: 30, max: 300 };

export class FreesoundClient {
  private apiKey: string;
  private cache: Map<string, { results: FreesoundResult[]; timestamp: number }> = new Map();
  private readonly CACHE_TTL = 1000 * 60 * 30; // 30 minutes

  constructor(apiKey?: string) {
    this.apiKey = apiKey || process.env.FREESOUND_API_KEY || '';
    if (!this.apiKey) {
      console.warn('[Freesound] No API key configured - using fallback sounds');
    }
  }

  /**
   * Search for sounds matching a query
   */
  async search(
    query: string,
    options: {
      category?: SoundCategory;
      limit?: number;
      minDuration?: number;
      maxDuration?: number;
    } = {}
  ): Promise<FreesoundResult[]> {
    const { category, limit = 5, minDuration = IDEAL_DURATION.min, maxDuration = IDEAL_DURATION.max } = options;

    // Build search query with category filters
    let searchQuery = query;
    if (category && CATEGORY_FILTERS[category].length > 0) {
      const categoryTerms = CATEGORY_FILTERS[category].slice(0, 2).join(' OR ');
      searchQuery = `${query} (${categoryTerms})`;
    }

    // Check cache
    const cacheKey = `${searchQuery}-${limit}-${minDuration}-${maxDuration}`;
    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < this.CACHE_TTL) {
      return cached.results;
    }

    if (!this.apiKey) {
      return this.getFallbackSounds(query, category);
    }

    try {
      const params = new URLSearchParams({
        query: searchQuery,
        page_size: String(limit * 2), // Fetch extra to filter
        fields: 'id,name,description,tags,duration,previews,username,license,avg_rating,num_ratings',
        filter: `duration:[${minDuration} TO ${maxDuration}]`,
        sort: 'rating_desc',
      });

      const response = await fetch(`${FREESOUND_API_URL}/search/text/?${params}`, {
        headers: {
          Authorization: `Token ${this.apiKey}`,
        },
      });

      if (!response.ok) {
        console.error(`[Freesound] API error: ${response.status}`);
        return this.getFallbackSounds(query, category);
      }

      const data = (await response.json()) as FreesoundSearchResponse;

      // Transform and filter results
      const results = data.results
        .map((r) => ({
          id: r.id,
          name: r.name,
          description: r.description || '',
          tags: r.tags || [],
          duration: r.duration,
          previews: r.previews,
          username: r.username,
          license: r.license,
          avgRating: r.avgRating || 0,
          numRatings: r.numRatings || 0,
        }))
        .slice(0, limit);

      // Cache results
      this.cache.set(cacheKey, { results, timestamp: Date.now() });

      return results;
    } catch (error) {
      console.error('[Freesound] Search error:', error);
      return this.getFallbackSounds(query, category);
    }
  }

  /**
   * Get a specific sound by ID
   */
  async getSound(soundId: number): Promise<FreesoundResult | null> {
    if (!this.apiKey) {
      return null;
    }

    try {
      const response = await fetch(
        `${FREESOUND_API_URL}/sounds/${soundId}/?fields=id,name,description,tags,duration,previews,username,license,avg_rating,num_ratings`,
        {
          headers: {
            Authorization: `Token ${this.apiKey}`,
          },
        }
      );

      if (!response.ok) {
        return null;
      }

      return (await response.json()) as FreesoundResult;
    } catch (error) {
      console.error('[Freesound] Get sound error:', error);
      return null;
    }
  }

  /**
   * Get the best preview URL for a sound
   */
  getPreviewUrl(sound: FreesoundResult): string {
    // Prefer HQ OGG for Discord compatibility
    return (
      sound.previews['preview-hq-ogg'] ||
      sound.previews['preview-hq-mp3'] ||
      sound.previews['preview-lq-ogg'] ||
      sound.previews['preview-lq-mp3']
    );
  }

  /**
   * Detect category from query
   */
  detectCategory(query: string): SoundCategory {
    const lowerQuery = query.toLowerCase();

    for (const [category, keywords] of Object.entries(CATEGORY_FILTERS)) {
      if (keywords.some((kw) => lowerQuery.includes(kw))) {
        return category as SoundCategory;
      }
    }

    return 'other';
  }

  /**
   * Fallback sounds when API is unavailable
   * These are curated public domain / CC0 audio URLs
   */
  private getFallbackSounds(query: string, category?: SoundCategory): FreesoundResult[] {
    const fallbacks: Record<string, FreesoundResult> = {
      rain: {
        id: 1,
        name: 'Rain on Roof',
        description: 'Gentle rain falling on a roof',
        tags: ['rain', 'weather', 'ambient'],
        duration: 120,
        previews: {
          'preview-hq-mp3': 'https://cdn.freesound.org/previews/531/531947_5674468-hq.mp3',
          'preview-lq-mp3': 'https://cdn.freesound.org/previews/531/531947_5674468-lq.mp3',
          'preview-hq-ogg': 'https://cdn.freesound.org/previews/531/531947_5674468-hq.ogg',
          'preview-lq-ogg': 'https://cdn.freesound.org/previews/531/531947_5674468-lq.ogg',
        },
        username: 'fallback',
        license: 'CC0',
        avgRating: 5,
        numRatings: 100,
      },
      fire: {
        id: 2,
        name: 'Fireplace Crackling',
        description: 'Cozy fireplace sounds',
        tags: ['fire', 'fireplace', 'crackling'],
        duration: 180,
        previews: {
          'preview-hq-mp3': 'https://cdn.freesound.org/previews/499/499031_4757918-hq.mp3',
          'preview-lq-mp3': 'https://cdn.freesound.org/previews/499/499031_4757918-lq.mp3',
          'preview-hq-ogg': 'https://cdn.freesound.org/previews/499/499031_4757918-hq.ogg',
          'preview-lq-ogg': 'https://cdn.freesound.org/previews/499/499031_4757918-lq.ogg',
        },
        username: 'fallback',
        license: 'CC0',
        avgRating: 5,
        numRatings: 100,
      },
      thunder: {
        id: 3,
        name: 'Thunderstorm',
        description: 'Distant thunder and rain',
        tags: ['thunder', 'storm', 'weather'],
        duration: 150,
        previews: {
          'preview-hq-mp3': 'https://cdn.freesound.org/previews/362/362614_6687700-hq.mp3',
          'preview-lq-mp3': 'https://cdn.freesound.org/previews/362/362614_6687700-lq.mp3',
          'preview-hq-ogg': 'https://cdn.freesound.org/previews/362/362614_6687700-hq.ogg',
          'preview-lq-ogg': 'https://cdn.freesound.org/previews/362/362614_6687700-lq.ogg',
        },
        username: 'fallback',
        license: 'CC0',
        avgRating: 5,
        numRatings: 100,
      },
      ocean: {
        id: 4,
        name: 'Ocean Waves',
        description: 'Waves crashing on shore',
        tags: ['ocean', 'waves', 'water', 'beach'],
        duration: 200,
        previews: {
          'preview-hq-mp3': 'https://cdn.freesound.org/previews/527/527661_5674468-hq.mp3',
          'preview-lq-mp3': 'https://cdn.freesound.org/previews/527/527661_5674468-lq.mp3',
          'preview-hq-ogg': 'https://cdn.freesound.org/previews/527/527661_5674468-hq.ogg',
          'preview-lq-ogg': 'https://cdn.freesound.org/previews/527/527661_5674468-lq.ogg',
        },
        username: 'fallback',
        license: 'CC0',
        avgRating: 5,
        numRatings: 100,
      },
      birds: {
        id: 5,
        name: 'Forest Birds',
        description: 'Birds singing in a forest',
        tags: ['birds', 'forest', 'nature'],
        duration: 180,
        previews: {
          'preview-hq-mp3': 'https://cdn.freesound.org/previews/531/531166_5674468-hq.mp3',
          'preview-lq-mp3': 'https://cdn.freesound.org/previews/531/531166_5674468-lq.mp3',
          'preview-hq-ogg': 'https://cdn.freesound.org/previews/531/531166_5674468-hq.ogg',
          'preview-lq-ogg': 'https://cdn.freesound.org/previews/531/531166_5674468-lq.ogg',
        },
        username: 'fallback',
        license: 'CC0',
        avgRating: 5,
        numRatings: 100,
      },
      wind: {
        id: 6,
        name: 'Wind Through Trees',
        description: 'Gentle wind rustling through leaves',
        tags: ['wind', 'trees', 'nature'],
        duration: 120,
        previews: {
          'preview-hq-mp3': 'https://cdn.freesound.org/previews/531/531459_5674468-hq.mp3',
          'preview-lq-mp3': 'https://cdn.freesound.org/previews/531/531459_5674468-lq.mp3',
          'preview-hq-ogg': 'https://cdn.freesound.org/previews/531/531459_5674468-hq.ogg',
          'preview-lq-ogg': 'https://cdn.freesound.org/previews/531/531459_5674468-lq.ogg',
        },
        username: 'fallback',
        license: 'CC0',
        avgRating: 5,
        numRatings: 100,
      },
      cafe: {
        id: 7,
        name: 'Coffee Shop Ambience',
        description: 'Busy cafe background noise',
        tags: ['cafe', 'coffee', 'ambient', 'crowd'],
        duration: 180,
        previews: {
          'preview-hq-mp3': 'https://cdn.freesound.org/previews/443/443164_5674468-hq.mp3',
          'preview-lq-mp3': 'https://cdn.freesound.org/previews/443/443164_5674468-lq.mp3',
          'preview-hq-ogg': 'https://cdn.freesound.org/previews/443/443164_5674468-hq.ogg',
          'preview-lq-ogg': 'https://cdn.freesound.org/previews/443/443164_5674468-lq.ogg',
        },
        username: 'fallback',
        license: 'CC0',
        avgRating: 5,
        numRatings: 100,
      },
      crickets: {
        id: 8,
        name: 'Night Crickets',
        description: 'Crickets chirping at night',
        tags: ['crickets', 'night', 'insects', 'nature'],
        duration: 150,
        previews: {
          'preview-hq-mp3': 'https://cdn.freesound.org/previews/531/531173_5674468-hq.mp3',
          'preview-lq-mp3': 'https://cdn.freesound.org/previews/531/531173_5674468-lq.mp3',
          'preview-hq-ogg': 'https://cdn.freesound.org/previews/531/531173_5674468-hq.ogg',
          'preview-lq-ogg': 'https://cdn.freesound.org/previews/531/531173_5674468-lq.ogg',
        },
        username: 'fallback',
        license: 'CC0',
        avgRating: 5,
        numRatings: 100,
      },
    };

    // Try exact match first
    const lowerQuery = query.toLowerCase();
    if (fallbacks[lowerQuery]) {
      return [fallbacks[lowerQuery]];
    }

    // Try partial match
    for (const [key, sound] of Object.entries(fallbacks)) {
      if (lowerQuery.includes(key) || key.includes(lowerQuery)) {
        return [sound];
      }
    }

    // Return default based on category
    if (category === 'weather') return [fallbacks.rain];
    if (category === 'fire') return [fallbacks.fire];
    if (category === 'water') return [fallbacks.ocean];
    if (category === 'nature') return [fallbacks.birds];
    if (category === 'animals') return [fallbacks.crickets];

    // Default to rain
    return [fallbacks.rain];
  }
}

// Singleton instance
export const freesoundClient = new FreesoundClient();
