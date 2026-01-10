'use client'

import { useState, useCallback, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
import { CuteSearchIcon, CuteXIcon } from '@/components/icons/cute-icons'

// Common emoji categories
const EMOJI_CATEGORIES = {
  recent: { name: 'Recent', emojis: [] as string[] },
  smileys: {
    name: 'Smileys',
    emojis: ['😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '😊', '😇', '🥰', '😍', '🤩', '😘', '😗', '😚', '😙', '🥲', '😋', '😛', '😜', '🤪', '😝', '🤑', '🤗', '🤭', '🤫', '🤔', '🤐', '🤨', '😐', '😑', '😶', '😏', '😒', '🙄', '😬', '😮‍💨', '🤥', '😌', '😔', '😪', '🤤', '😴', '😷', '🤒', '🤕', '🤢', '🤮', '🤧', '🥵', '🥶', '🥴', '😵', '🤯', '🤠', '🥳', '🥸', '😎', '🤓', '🧐']
  },
  gestures: {
    name: 'Gestures',
    emojis: ['👋', '🤚', '🖐️', '✋', '🖖', '👌', '🤌', '🤏', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '🖕', '👇', '☝️', '👍', '👎', '✊', '👊', '🤛', '🤜', '👏', '🙌', '👐', '🤲', '🤝', '🙏', '✍️', '💪', '🦾', '🦿']
  },
  hearts: {
    name: 'Hearts',
    emojis: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❤️‍🔥', '❤️‍🩹', '💖', '💗', '💓', '💞', '💕', '💟', '❣️', '💌', '💘', '💝']
  },
  objects: {
    name: 'Objects',
    emojis: ['📱', '💻', '🖥️', '🖨️', '⌨️', '🖱️', '🖲️', '💾', '💿', '📀', '📷', '📸', '📹', '🎥', '📽️', '🎬', '📺', '📻', '🎙️', '🎚️', '🎛️', '⏰', '⌚', '📡', '🔋', '🔌', '💡', '🔦', '📚', '📖', '📝', '✏️', '📌', '📎', '✂️', '📁', '📂', '🗂️']
  },
  symbols: {
    name: 'Symbols',
    emojis: ['✅', '❌', '❓', '❗', '‼️', '⁉️', '💯', '🔴', '🟠', '🟡', '🟢', '🔵', '🟣', '⚫', '⚪', '🟤', '🔶', '🔷', '🔸', '🔹', '▪️', '▫️', '◾', '◽', '◼️', '◻️', '🔲', '🔳', '⬛', '⬜', '🔈', '🔇', '🔉', '🔊', '🔔', '🔕', '🎵', '🎶', '💲', '💱']
  },
  nature: {
    name: 'Nature',
    emojis: ['🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🐔', '🐧', '🐦', '🐤', '🦆', '🦅', '🦉', '🦇', '🐺', '🐗', '🐴', '🦄', '🐝', '🐛', '🦋', '🐌', '🐞', '🐜', '🦟', '🦗', '🌸', '💮', '🏵️', '🌹', '🥀', '🌺', '🌻', '🌼', '🌷', '🌱', '🪴', '🌲', '🌳', '🌴', '🌵', '🌾', '🌿', '☘️', '🍀', '🍁', '🍂', '🍃']
  },
  food: {
    name: 'Food',
    emojis: ['🍎', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🫐', '🍈', '🍒', '🍑', '🥭', '🍍', '🥥', '🥝', '🍅', '🍆', '🥑', '🥦', '🥬', '🥒', '🌶️', '🫑', '🌽', '🥕', '🧄', '🧅', '🥔', '🍠', '🥐', '🥯', '🍞', '🥖', '🥨', '🧀', '🥚', '🍳', '🧈', '🥞', '🧇', '🥓', '🥩', '🍗', '🍖', '🦴', '🌭', '🍔', '🍟', '🍕', '🫓', '🥪', '🥙', '🧆', '🌮', '🌯', '🫔', '🥗', '🥘', '🫕', '🍝', '🍜', '🍲', '🍛', '🍣', '🍱', '🥟', '🦪', '🍤', '🍙', '🍚', '🍘', '🍥', '🥠', '🥮', '🍢', '🍡', '🍧', '🍨', '🍦', '🥧', '🧁', '🍰', '🎂', '🍮', '🍭', '🍬', '🍫', '🍿', '🍩', '🍪', '🌰', '🥜', '🍯', '🥛', '🍼', '🫖', '☕', '🍵', '🧃', '🥤', '🧋', '🍶', '🍺', '🍻', '🥂', '🍷', '🥃', '🍸', '🍹', '🧉', '🍾']
  },
}

interface EmojiPickerProps {
  onSelect: (emoji: string) => void
  onClose: () => void
  className?: string
}

export function EmojiPicker({ onSelect, onClose, className }: EmojiPickerProps) {
  const [search, setSearch] = useState('')
  // Initialize empty to avoid hydration mismatch, load from localStorage in useEffect
  const [recentEmojis, setRecentEmojis] = useState<string[]>([])

  // Load recent emojis from localStorage after hydration
  useEffect(() => {
    const stored = localStorage.getItem('recent-emojis')
    if (stored) {
      try {
        setRecentEmojis(JSON.parse(stored))
      } catch {
        // Ignore parse errors
      }
    }
  }, [])

  const handleSelect = useCallback((emoji: string) => {
    // Add to recent emojis
    const newRecent = [emoji, ...recentEmojis.filter(e => e !== emoji)].slice(0, 24)
    setRecentEmojis(newRecent)
    if (typeof window !== 'undefined') {
      localStorage.setItem('recent-emojis', JSON.stringify(newRecent))
    }
    onSelect(emoji)
  }, [recentEmojis, onSelect])

  // Filter emojis by search
  type EmojiCategory = { name: string; emojis: string[] }
  const filteredCategories: Record<string, EmojiCategory> = search.trim()
    ? Object.entries(EMOJI_CATEGORIES).reduce<Record<string, EmojiCategory>>((acc, [key, category]) => {
        const filtered = category.emojis.filter(emoji =>
          emoji.includes(search.toLowerCase())
        )
        if (filtered.length > 0) {
          acc[key] = { ...category, emojis: filtered }
        }
        return acc
      }, {})
    : EMOJI_CATEGORIES

  return (
    <div className={cn(
      "bg-white dark:bg-gray-900 rounded-xl border border-slate-200 dark:border-gray-700 shadow-xl w-[320px]",
      className
    )}>
      {/* Header */}
      <div className="p-3 border-b border-slate-200 dark:border-gray-700 flex items-center gap-2">
        <div className="relative flex-1">
          <CuteSearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search emojis..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <Button variant="ghost" size="icon" className="h-9 w-9" onClick={onClose}>
          <CuteXIcon className="h-4 w-4" />
        </Button>
      </div>

      {/* Emoji Grid */}
      <Tabs defaultValue={recentEmojis.length > 0 ? 'recent' : 'smileys'} className="w-full">
        <TabsList className="w-full justify-start h-10 px-2 bg-transparent gap-0.5 overflow-x-auto">
          {recentEmojis.length > 0 && (
            <TabsTrigger value="recent" className="text-xs px-2">🕐</TabsTrigger>
          )}
          <TabsTrigger value="smileys" className="text-xs px-2">😀</TabsTrigger>
          <TabsTrigger value="gestures" className="text-xs px-2">👋</TabsTrigger>
          <TabsTrigger value="hearts" className="text-xs px-2">❤️</TabsTrigger>
          <TabsTrigger value="objects" className="text-xs px-2">📱</TabsTrigger>
          <TabsTrigger value="symbols" className="text-xs px-2">✅</TabsTrigger>
          <TabsTrigger value="nature" className="text-xs px-2">🐶</TabsTrigger>
          <TabsTrigger value="food" className="text-xs px-2">🍔</TabsTrigger>
        </TabsList>

        <ScrollArea className="h-[240px]">
          {/* Recent emojis */}
          {recentEmojis.length > 0 && (
            <TabsContent value="recent" className="p-2 mt-0">
              <div className="grid grid-cols-8 gap-1">
                {recentEmojis.map((emoji, idx) => (
                  <button
                    key={`recent-${idx}`}
                    onClick={() => handleSelect(emoji)}
                    className="h-8 w-8 flex items-center justify-center text-xl hover:bg-slate-100 dark:hover:bg-gray-800 rounded transition-colors"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </TabsContent>
          )}

          {/* Category tabs */}
          {Object.entries(filteredCategories).map(([key, category]) => (
            key !== 'recent' && (
              <TabsContent key={key} value={key} className="p-2 mt-0">
                <div className="grid grid-cols-8 gap-1">
                  {category.emojis.map((emoji, idx) => (
                    <button
                      key={`${key}-${idx}`}
                      onClick={() => handleSelect(emoji)}
                      className="h-8 w-8 flex items-center justify-center text-xl hover:bg-slate-100 dark:hover:bg-gray-800 rounded transition-colors"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </TabsContent>
            )
          ))}
        </ScrollArea>
      </Tabs>
    </div>
  )
}
