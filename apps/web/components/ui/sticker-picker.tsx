"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import {
  CuteSearchIcon,
  CuteXIcon,
  CutePlusIcon,
  CuteLoaderIcon,
} from "@/components/icons/cute-icons";

// Feature flag - sticker packs enabled with emoji fallback for missing assets
const STICKERS_ENABLED = true;

// Built-in sticker packs with emoji fallbacks for when image assets aren't available
const BUILTIN_PACKS: StickerPack[] = [
  {
    id: "reactions",
    name: "Reactions",
    icon: "👍",
    stickers: [
      { id: "thumbs-up", url: "/stickers/reactions/thumbs-up.webp", emoji: "👍", name: "Thumbs Up" },
      { id: "thumbs-down", url: "/stickers/reactions/thumbs-down.webp", emoji: "👎", name: "Thumbs Down" },
      { id: "clap", url: "/stickers/reactions/clap.webp", emoji: "👏", name: "Clap" },
      { id: "fire", url: "/stickers/reactions/fire.webp", emoji: "🔥", name: "Fire" },
      { id: "heart", url: "/stickers/reactions/heart.webp", emoji: "❤️", name: "Heart" },
      { id: "laugh", url: "/stickers/reactions/laugh.webp", emoji: "😂", name: "Laugh" },
      { id: "cry", url: "/stickers/reactions/cry.webp", emoji: "😢", name: "Cry" },
      { id: "angry", url: "/stickers/reactions/angry.webp", emoji: "😠", name: "Angry" },
      { id: "wow", url: "/stickers/reactions/wow.webp", emoji: "😮", name: "Wow" },
      { id: "thinking", url: "/stickers/reactions/thinking.webp", emoji: "🤔", name: "Thinking" },
      { id: "party", url: "/stickers/reactions/party.webp", emoji: "🥳", name: "Party" },
      { id: "cool", url: "/stickers/reactions/cool.webp", emoji: "😎", name: "Cool" },
    ],
  },
  {
    id: "cute-animals",
    name: "Cute Animals",
    icon: "🐱",
    stickers: [
      { id: "cat-happy", url: "/stickers/cute-animals/cat-happy.webp", emoji: "😺", name: "Happy Cat" },
      { id: "cat-sad", url: "/stickers/cute-animals/cat-sad.webp", emoji: "😿", name: "Sad Cat" },
      { id: "dog-happy", url: "/stickers/cute-animals/dog-happy.webp", emoji: "🐶", name: "Happy Dog" },
      { id: "dog-excited", url: "/stickers/cute-animals/dog-excited.webp", emoji: "🐕", name: "Excited Dog" },
      { id: "bunny", url: "/stickers/cute-animals/bunny.webp", emoji: "🐰", name: "Bunny" },
      { id: "bear", url: "/stickers/cute-animals/bear.webp", emoji: "🐻", name: "Bear" },
      { id: "panda", url: "/stickers/cute-animals/panda.webp", emoji: "🐼", name: "Panda" },
      { id: "fox", url: "/stickers/cute-animals/fox.webp", emoji: "🦊", name: "Fox" },
    ],
  },
  {
    id: "work-life",
    name: "Work Life",
    icon: "💼",
    stickers: [
      { id: "coffee", url: "/stickers/work-life/coffee.webp", emoji: "☕", name: "Coffee" },
      { id: "deadline", url: "/stickers/work-life/deadline.webp", emoji: "⏰", name: "Deadline" },
      { id: "meeting", url: "/stickers/work-life/meeting.webp", emoji: "🤝", name: "Meeting" },
      { id: "done", url: "/stickers/work-life/done.webp", emoji: "✅", name: "Done" },
      { id: "busy", url: "/stickers/work-life/busy.webp", emoji: "🏃", name: "Busy" },
      { id: "break", url: "/stickers/work-life/break.webp", emoji: "🧘", name: "Break" },
      { id: "idea", url: "/stickers/work-life/idea.webp", emoji: "💡", name: "Idea" },
      { id: "stress", url: "/stickers/work-life/stress.webp", emoji: "😩", name: "Stress" },
    ],
  },
  {
    id: "celebrations",
    name: "Celebrations",
    icon: "🎉",
    stickers: [
      { id: "party-popper", url: "/stickers/celebrations/party-popper.webp", emoji: "🎉", name: "Party Popper" },
      { id: "cake", url: "/stickers/celebrations/cake.webp", emoji: "🎂", name: "Cake" },
      { id: "balloon", url: "/stickers/celebrations/balloon.webp", emoji: "🎈", name: "Balloon" },
      { id: "confetti", url: "/stickers/celebrations/confetti.webp", emoji: "🎊", name: "Confetti" },
      { id: "trophy", url: "/stickers/celebrations/trophy.webp", emoji: "🏆", name: "Trophy" },
      { id: "champagne", url: "/stickers/celebrations/champagne.webp", emoji: "🍾", name: "Champagne" },
      { id: "fireworks", url: "/stickers/celebrations/fireworks.webp", emoji: "🎆", name: "Fireworks" },
      { id: "gift", url: "/stickers/celebrations/gift.webp", emoji: "🎁", name: "Gift" },
    ],
  },
];

interface Sticker {
  id: string;
  url: string;
  emoji?: string;
  name: string;
}

interface StickerPack {
  id: string;
  name: string;
  icon: string;
  stickers: Sticker[];
}

interface StickerPickerProps {
  onSelect: (stickerUrl: string) => void;
  onClose: () => void;
  className?: string;
}

export function StickerPicker({
  onSelect,
  onClose,
  className,
}: StickerPickerProps) {
  const [search, setSearch] = useState("");
  const [selectedPack, setSelectedPack] = useState<string>(
    BUILTIN_PACKS[0]?.id || "",
  );
  const [customStickers, setCustomStickers] = useState<Sticker[]>([]);
  const [loading, setLoading] = useState(false);
  const [imageErrors, setImageErrors] = useState<Set<string>>(new Set());

  // Load custom stickers from localStorage (for now, DB integration can come later)
  useEffect(() => {
    if (!STICKERS_ENABLED) return;
    const stored = localStorage.getItem("custom-stickers");
    if (stored) {
      try {
        setCustomStickers(JSON.parse(stored));
      } catch {
        // Ignore parse errors
      }
    }
  }, []);

  const allPacks: StickerPack[] = [
    ...BUILTIN_PACKS,
    ...(customStickers.length > 0
      ? [
          {
            id: "custom",
            name: "My Stickers",
            icon: "⭐",
            stickers: customStickers,
          },
        ]
      : []),
  ];

  const currentPack =
    allPacks.find((p) => p.id === selectedPack) || allPacks[0];

  // Filter stickers by search
  const filteredStickers = search.trim()
    ? currentPack?.stickers.filter((s) =>
        s.name.toLowerCase().includes(search.toLowerCase()),
      ) || []
    : currentPack?.stickers || [];

  const handleImageError = (stickerId: string) => {
    setImageErrors((prev) => new Set(prev).add(stickerId));
  };

  const handleUploadSticker = async () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png,image/webp,image/gif";
    input.onchange = async (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;

      setLoading(true);
      try {
        // Convert to base64 for localStorage (in production, upload to S3/Supabase)
        const reader = new FileReader();
        reader.onload = () => {
          const newSticker: Sticker = {
            id: `custom-${Date.now()}`,
            url: reader.result as string,
            name: file.name.replace(/\.[^/.]+$/, ""),
          };
          const updated = [...customStickers, newSticker];
          setCustomStickers(updated);
          localStorage.setItem("custom-stickers", JSON.stringify(updated));
          setSelectedPack("custom");
        };
        reader.readAsDataURL(file);
      } catch (err) {
        console.error("Failed to upload sticker:", err);
      } finally {
        setLoading(false);
      }
    };
    input.click();
  };

  // Show "Coming Soon" when stickers are disabled
  if (!STICKERS_ENABLED) {
    return (
      <div
        className={cn(
          "bg-white dark:bg-gray-900 rounded-xl border border-slate-200 dark:border-gray-700 shadow-xl w-[360px] max-w-[calc(100vw-2rem)]",
          className,
        )}
      >
        {/* Header */}
        <div className="p-3 border-b border-slate-200 dark:border-gray-700 flex items-center justify-between">
          <span className="text-sm font-medium">Stickers</span>
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            onClick={onClose}
            aria-label="Close sticker picker"
          >
            <CuteXIcon className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        {/* Coming Soon */}
        <div className="h-[320px] flex flex-col items-center justify-center p-6 text-center">
          <span className="text-6xl mb-4">🎨</span>
          <h3 className="text-lg font-semibold mb-2">Stickers Coming Soon</h3>
          <p className="text-sm text-muted-foreground max-w-[240px]">
            We&apos;re working on bringing you awesome sticker packs. Stay
            tuned!
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "bg-white dark:bg-gray-900 rounded-xl border border-slate-200 dark:border-gray-700 shadow-xl w-[360px] max-w-[calc(100vw-2rem)]",
        className,
      )}
    >
      {/* Header */}
      <div className="p-3 border-b border-slate-200 dark:border-gray-700 flex items-center gap-2">
        <div className="relative flex-1">
          <CuteSearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search stickers..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9"
          onClick={handleUploadSticker}
          aria-label="Upload custom sticker"
          disabled={loading}
        >
          {loading ? (
            <CuteLoaderIcon className="h-4 w-4 animate-spin" />
          ) : (
            <CutePlusIcon className="h-4 w-4" aria-hidden="true" />
          )}
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9"
          onClick={onClose}
          aria-label="Close sticker picker"
        >
          <CuteXIcon className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      {/* Pack tabs */}
      <div className="px-3 py-2 flex gap-1 overflow-x-auto border-b border-slate-200 dark:border-gray-700">
        {allPacks.map((pack) => (
          <button
            key={pack.id}
            onClick={() => setSelectedPack(pack.id)}
            className={cn(
              "px-3 py-1.5 text-sm rounded-full transition-colors whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-brand-500/50",
              selectedPack === pack.id
                ? "bg-brand-500 text-white"
                : "bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 dark:hover:bg-gray-700",
            )}
            aria-label={`${pack.name} sticker pack`}
          >
            <span className="mr-1">{pack.icon}</span>
            {pack.name}
          </button>
        ))}
      </div>

      {/* Sticker Grid */}
      <ScrollArea className="h-[280px]">
        {filteredStickers.length === 0 ? (
          <div className="p-6 text-center">
            <p className="text-sm text-muted-foreground">
              {search.trim() ? "No stickers found" : "No stickers in this pack"}
            </p>
            {selectedPack === "custom" && !search.trim() && (
              <Button
                variant="outline"
                size="sm"
                className="mt-2"
                onClick={handleUploadSticker}
              >
                <CutePlusIcon className="h-4 w-4 mr-1" />
                Add Sticker
              </Button>
            )}
          </div>
        ) : (
          <div className="p-2 grid grid-cols-4 gap-2">
            {filteredStickers.map((sticker) => (
              <button
                key={sticker.id}
                onClick={() => onSelect(sticker.url)}
                className="relative overflow-hidden rounded-lg hover:bg-slate-100 dark:hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-brand-500/50 p-2 transition-all aspect-square"
                aria-label={`Send ${sticker.name} sticker`}
              >
                {imageErrors.has(sticker.id) ? (
                  <div className="w-full h-full flex items-center justify-center text-4xl bg-slate-100 dark:bg-gray-800 rounded select-none">
                    {sticker.emoji || "🖼️"}
                  </div>
                ) : (
                  <img
                    src={sticker.url}
                    alt={sticker.name}
                    className="w-full h-full object-contain"
                    loading="lazy"
                    onError={() => handleImageError(sticker.id)}
                  />
                )}
              </button>
            ))}
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
