"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EmojiPicker } from "@/components/ui/emoji-picker";
import { GifPicker } from "@/components/ui/gif-picker";
import { StickerPicker } from "@/components/ui/sticker-picker";
import { cn } from "@/lib/utils";

type MediaType = "emoji" | "gif" | "sticker";

interface MediaPickerProps {
  onEmojiSelect: (emoji: string) => void;
  onGifSelect: (gifUrl: string) => void;
  onStickerSelect: (stickerUrl: string) => void;
  onClose: () => void;
  defaultTab?: MediaType;
  giphyApiKey?: string;
  className?: string;
}

export function MediaPicker({
  onEmojiSelect,
  onGifSelect,
  onStickerSelect,
  onClose,
  defaultTab = "emoji",
  giphyApiKey,
  className,
}: MediaPickerProps) {
  const [activeTab, setActiveTab] = useState<MediaType>(defaultTab);

  return (
    <div
      className={cn(
        "bg-white dark:bg-gray-900 rounded-xl border border-slate-200 dark:border-gray-700 shadow-xl overflow-hidden",
        className,
      )}
    >
      <Tabs
        value={activeTab}
        onValueChange={(v) => setActiveTab(v as MediaType)}
        className="w-full"
      >
        <TabsList className="w-full grid grid-cols-3 h-11 p-1 bg-slate-100 dark:bg-gray-800 rounded-none border-b border-slate-200 dark:border-gray-700">
          <TabsTrigger
            value="emoji"
            className="data-[state=active]:bg-white dark:data-[state=active]:bg-gray-900 rounded-lg text-sm"
          >
            😀 Emoji
          </TabsTrigger>
          <TabsTrigger
            value="gif"
            className="data-[state=active]:bg-white dark:data-[state=active]:bg-gray-900 rounded-lg text-sm"
          >
            GIF
          </TabsTrigger>
          <TabsTrigger
            value="sticker"
            className="data-[state=active]:bg-white dark:data-[state=active]:bg-gray-900 rounded-lg text-sm"
          >
            🎨 Sticker
          </TabsTrigger>
        </TabsList>

        <TabsContent value="emoji" className="mt-0">
          <EmojiPicker
            onSelect={onEmojiSelect}
            onClose={onClose}
            className="border-0 shadow-none rounded-none"
          />
        </TabsContent>

        <TabsContent value="gif" className="mt-0">
          <GifPicker
            onSelect={(url) => {
              onGifSelect(url);
              onClose();
            }}
            onClose={onClose}
            giphyApiKey={giphyApiKey}
            className="border-0 shadow-none rounded-none w-full"
          />
        </TabsContent>

        <TabsContent value="sticker" className="mt-0">
          <StickerPicker
            onSelect={(url) => {
              onStickerSelect(url);
              onClose();
            }}
            onClose={onClose}
            className="border-0 shadow-none rounded-none w-full"
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}

// Simple emoji-only picker button for quick reactions
export { EmojiPicker, QuickReactionPicker } from "@/components/ui/emoji-picker";
export { GifPicker } from "@/components/ui/gif-picker";
export { StickerPicker } from "@/components/ui/sticker-picker";
