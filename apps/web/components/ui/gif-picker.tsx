'use client'

import { useState, useCallback, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import { CuteSearchIcon, CuteXIcon, CuteLoaderIcon } from '@/components/icons/cute-icons'

interface GifPickerProps {
  onSelect: (gifUrl: string) => void
  onClose: () => void
  className?: string
  tenorApiKey?: string
}

interface TenorGif {
  id: string
  title: string
  media_formats: {
    gif: { url: string }
    tinygif: { url: string }
    nanogif: { url: string }
  }
}

// Popular GIF categories for quick access
const TRENDING_CATEGORIES = [
  'trending', 'reactions', 'happy', 'sad', 'angry',
  'love', 'excited', 'confused', 'thank you', 'yes',
  'no', 'thumbs up', 'facepalm', 'laugh', 'cry'
]

export function GifPicker({ onSelect, onClose, className, tenorApiKey }: GifPickerProps) {
  const [search, setSearch] = useState('')
  const [gifs, setGifs] = useState<TenorGif[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Fetch GIFs from Tenor API
  const fetchGifs = useCallback(async (query: string) => {
    if (!tenorApiKey) {
      setError('GIF search requires a Tenor API key. Add NEXT_PUBLIC_TENOR_API_KEY to your environment.')
      return
    }

    setLoading(true)
    setError(null)

    try {
      const endpoint = query === 'trending'
        ? `https://tenor.googleapis.com/v2/featured?key=${tenorApiKey}&client_key=appmeee&limit=30`
        : `https://tenor.googleapis.com/v2/search?key=${tenorApiKey}&client_key=appmeee&q=${encodeURIComponent(query)}&limit=30`

      const response = await fetch(endpoint)
      if (!response.ok) {
        throw new Error('Failed to fetch GIFs')
      }

      const data = await response.json()
      setGifs(data.results || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load GIFs')
    } finally {
      setLoading(false)
    }
  }, [tenorApiKey])

  // Load trending on mount
  useEffect(() => {
    if (tenorApiKey) {
      fetchGifs('trending')
    }
  }, [fetchGifs, tenorApiKey])

  // Search with debounce
  useEffect(() => {
    if (!search.trim()) {
      if (tenorApiKey) {
        fetchGifs('trending')
      }
      return
    }

    const timeout = setTimeout(() => {
      fetchGifs(search)
    }, 300)

    return () => clearTimeout(timeout)
  }, [search, fetchGifs, tenorApiKey])

  const handleCategoryClick = (category: string) => {
    setSearch(category)
    fetchGifs(category)
  }

  return (
    <div className={cn(
      "bg-white dark:bg-gray-900 rounded-xl border border-slate-200 dark:border-gray-700 shadow-xl w-[360px]",
      className
    )}>
      {/* Header */}
      <div className="p-3 border-b border-slate-200 dark:border-gray-700 flex items-center gap-2">
        <div className="relative flex-1">
          <CuteSearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search GIFs..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <Button variant="ghost" size="icon" className="h-9 w-9" onClick={onClose}>
          <CuteXIcon className="h-4 w-4" />
        </Button>
      </div>

      {/* Quick categories */}
      <div className="px-3 py-2 flex gap-1 flex-wrap border-b border-slate-200 dark:border-gray-700">
        {TRENDING_CATEGORIES.slice(0, 6).map((category) => (
          <button
            key={category}
            onClick={() => handleCategoryClick(category)}
            className={cn(
              "px-2 py-1 text-xs rounded-full transition-colors",
              search === category
                ? "bg-teal-500 text-white"
                : "bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 dark:hover:bg-gray-700"
            )}
          >
            {category}
          </button>
        ))}
      </div>

      {/* GIF Grid */}
      <ScrollArea className="h-[280px]">
        {!tenorApiKey ? (
          <div className="p-6 text-center">
            <p className="text-sm text-muted-foreground mb-2">
              GIF search requires a Tenor API key
            </p>
            <p className="text-xs text-muted-foreground">
              Add NEXT_PUBLIC_TENOR_API_KEY to enable GIF search
            </p>
          </div>
        ) : loading ? (
          <div className="flex items-center justify-center py-12">
            <CuteLoaderIcon className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : error ? (
          <div className="p-6 text-center">
            <p className="text-sm text-red-500">{error}</p>
          </div>
        ) : gifs.length === 0 ? (
          <div className="p-6 text-center">
            <p className="text-sm text-muted-foreground">No GIFs found</p>
          </div>
        ) : (
          <div className="p-2 grid grid-cols-2 gap-2">
            {gifs.map((gif) => (
              <button
                key={gif.id}
                onClick={() => onSelect(gif.media_formats.gif?.url || gif.media_formats.tinygif?.url)}
                className="relative overflow-hidden rounded-lg hover:ring-2 hover:ring-teal-500 transition-all aspect-video bg-slate-100 dark:bg-gray-800"
              >
                <img
                  src={gif.media_formats.nanogif?.url || gif.media_formats.tinygif?.url}
                  alt={gif.title}
                  className="w-full h-full object-cover"
                  loading="lazy"
                />
              </button>
            ))}
          </div>
        )}
      </ScrollArea>

      {/* Tenor attribution */}
      {tenorApiKey && (
        <div className="p-2 border-t border-slate-200 dark:border-gray-700 flex justify-center">
          <span className="text-[10px] text-muted-foreground">Powered by Tenor</span>
        </div>
      )}
    </div>
  )
}
