"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import Picker from "@emoji-mart/react";
import data from "@emoji-mart/data";
import { cn } from "@/lib/utils";

interface EmojiPickerProps {
  onSelect: (emoji: string) => void;
  onClose: () => void;
  className?: string;
}

export function EmojiPicker({
  onSelect,
  onClose,
  className,
}: EmojiPickerProps) {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  // Prevent hydration mismatch
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) {
    return (
      <div
        className={cn(
          "bg-white dark:bg-gray-900 rounded-xl border border-slate-200 dark:border-gray-700 shadow-xl w-[352px] h-[435px]",
          className,
        )}
      >
        <div className="flex items-center justify-center h-full">
          <div className="animate-pulse text-muted-foreground">Loading...</div>
        </div>
      </div>
    );
  }

  return (
    <div className={cn("emoji-picker-wrapper", className)}>
      <Picker
        data={data}
        onEmojiSelect={(emoji: { native: string }) => {
          onSelect(emoji.native);
          onClose();
        }}
        onClickOutside={onClose}
        theme={resolvedTheme === "dark" ? "dark" : "light"}
        previewPosition="none"
        skinTonePosition="search"
        maxFrequentRows={2}
        perLine={9}
        emojiSize={24}
        emojiButtonSize={32}
        navPosition="top"
        searchPosition="sticky"
        set="native"
        autoFocus
      />
      <style jsx global>{`
        .emoji-picker-wrapper em-emoji-picker {
          --em-rgb-background: ${resolvedTheme === "dark"
            ? "17, 24, 39"
            : "255, 255, 255"};
          --em-rgb-input: ${resolvedTheme === "dark"
            ? "31, 41, 55"
            : "241, 245, 249"};
          --em-rgb-color: ${resolvedTheme === "dark"
            ? "229, 231, 235"
            : "15, 23, 42"};
          --border-radius: 12px;
          border: 1px solid
            ${resolvedTheme === "dark"
              ? "rgb(55, 65, 81)"
              : "rgb(226, 232, 240)"};
          box-shadow:
            0 20px 25px -5px rgb(0 0 0 / 0.1),
            0 8px 10px -6px rgb(0 0 0 / 0.1);
        }
      `}</style>
    </div>
  );
}

// Quick reaction picker - shows 6 frequent emojis + "more" button
interface QuickReactionPickerProps {
  onSelect: (emoji: string) => void;
  onMoreClick: () => void;
  className?: string;
}

const QUICK_REACTIONS = ["😀", "❤️", "👍", "😂", "😮", "😢"];

export function QuickReactionPicker({
  onSelect,
  onMoreClick,
  className,
}: QuickReactionPickerProps) {
  const [frequentEmojis, setFrequentEmojis] =
    useState<string[]>(QUICK_REACTIONS);

  useEffect(() => {
    // Load frequent emojis from localStorage
    const stored = localStorage.getItem("emoji-mart.frequently");
    if (stored) {
      try {
        const frequent = JSON.parse(stored);
        // Get top 6 most frequently used
        const sorted = Object.entries(frequent)
          .sort(([, a], [, b]) => (b as number) - (a as number))
          .slice(0, 6)
          .map(([emoji]) => emoji);
        if (sorted.length >= 6) {
          setFrequentEmojis(sorted);
        }
      } catch {
        // Keep defaults
      }
    }
  }, []);

  return (
    <div
      className={cn(
        "flex items-center gap-1 p-1.5 bg-white dark:bg-gray-900 rounded-full border border-slate-200 dark:border-gray-700 shadow-lg",
        className,
      )}
    >
      {frequentEmojis.map((emoji, idx) => (
        <button
          key={idx}
          onClick={() => onSelect(emoji)}
          className="h-8 w-8 flex items-center justify-center text-lg hover:bg-slate-100 dark:hover:bg-gray-800 focus:bg-slate-100 dark:focus:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-brand-500/50 rounded-full transition-colors"
          aria-label={`React with ${emoji}`}
        >
          {emoji}
        </button>
      ))}
      <button
        onClick={onMoreClick}
        className="h-8 w-8 flex items-center justify-center text-sm text-muted-foreground hover:bg-slate-100 dark:hover:bg-gray-800 focus:bg-slate-100 dark:focus:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-brand-500/50 rounded-full transition-colors"
        aria-label="More emoji reactions"
      >
        +
      </button>
    </div>
  );
}
