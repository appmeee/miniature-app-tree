"use client";

import { useState, useCallback, useEffect } from "react";
import { GiphyFetch } from "@giphy/js-fetch-api";
import { Grid } from "@giphy/react-components";
import { IGif } from "@giphy/js-types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  CuteSearchIcon,
  CuteXIcon,
  CuteLoaderIcon,
} from "@/components/icons/cute-icons";

interface GifPickerProps {
  onSelect: (gifUrl: string) => void;
  onClose: () => void;
  className?: string;
  giphyApiKey?: string;
}

// Popular GIF categories for quick access
const TRENDING_CATEGORIES = [
  "trending",
  "reactions",
  "happy",
  "sad",
  "angry",
  "love",
  "excited",
  "confused",
  "thank you",
  "yes",
  "no",
  "thumbs up",
  "facepalm",
  "laugh",
  "cry",
];

export function GifPicker({
  onSelect,
  onClose,
  className,
  giphyApiKey,
}: GifPickerProps) {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [gf, setGf] = useState<GiphyFetch | null>(null);

  // Initialize GiphyFetch with API key
  useEffect(() => {
    if (giphyApiKey) {
      setGf(new GiphyFetch(giphyApiKey));
    }
  }, [giphyApiKey]);

  // Debounce search
  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedSearch(search);
    }, 300);
    return () => clearTimeout(timeout);
  }, [search]);

  // Fetch function for Grid component
  const fetchGifs = useCallback(
    (offset: number) => {
      if (!gf) {
        // Return empty result matching GifsResult shape
        return Promise.resolve({
          data: [] as IGif[],
          pagination: { total_count: 0, count: 0, offset: 0 },
          meta: { status: 200, msg: "OK", response_id: "" },
        });
      }

      if (debouncedSearch && debouncedSearch !== "trending") {
        return gf.search(debouncedSearch, { offset, limit: 20, rating: "g" });
      }
      return gf.trending({ offset, limit: 20, rating: "g" });
    },
    [gf, debouncedSearch],
  );

  const handleGifClick = useCallback(
    (gif: IGif, e: React.SyntheticEvent<HTMLElement>) => {
      e.preventDefault();
      // Use the original URL for best quality
      const url = gif.images.original.url || gif.images.fixed_height.url;
      onSelect(url);
    },
    [onSelect],
  );

  const handleCategoryClick = (category: string) => {
    setSearch(category);
  };

  if (!giphyApiKey) {
    return (
      <div
        className={cn(
          "bg-white dark:bg-gray-900 rounded-xl border border-slate-200 dark:border-gray-700 shadow-xl w-[360px] max-w-[calc(100vw-2rem)]",
          className,
        )}
      >
        <div className="p-3 border-b border-slate-200 dark:border-gray-700 flex items-center justify-between">
          <span className="text-sm font-medium">GIFs</span>
          <Button
            variant="ghost"
            size="icon"
            className="h-9 w-9"
            onClick={onClose}
            aria-label="Close GIF picker"
          >
            <CuteXIcon className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
        <div className="p-6 text-center">
          <p className="text-sm text-muted-foreground mb-2">
            GIF search requires a Giphy API key
          </p>
          <p className="text-xs text-muted-foreground">
            Add NEXT_PUBLIC_GIPHY_API_KEY to enable GIF search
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
            placeholder="Search GIFs..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 h-9"
          />
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9"
          onClick={onClose}
          aria-label="Close GIF picker"
        >
          <CuteXIcon className="h-4 w-4" aria-hidden="true" />
        </Button>
      </div>

      {/* Quick categories */}
      <div className="px-3 py-2 flex gap-1 flex-wrap border-b border-slate-200 dark:border-gray-700">
        {TRENDING_CATEGORIES.slice(0, 6).map((category) => (
          <button
            key={category}
            onClick={() => handleCategoryClick(category)}
            className={cn(
              "px-2 py-1 text-xs rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500/50",
              search === category
                ? "bg-brand-500 text-white"
                : "bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 dark:hover:bg-gray-700",
            )}
          >
            {category}
          </button>
        ))}
      </div>

      {/* GIF Grid using Giphy SDK */}
      <div className="h-[280px] overflow-y-auto">
        {gf ? (
          <Grid
            key={debouncedSearch}
            width={344}
            columns={2}
            fetchGifs={fetchGifs}
            onGifClick={handleGifClick}
            noLink={true}
            hideAttribution={true}
            gutter={8}
            className="p-2"
          />
        ) : (
          <div className="flex items-center justify-center py-12">
            <CuteLoaderIcon className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        )}
      </div>

      {/* Giphy attribution - required by Giphy TOS */}
      <div className="p-2 border-t border-slate-200 dark:border-gray-700 flex justify-center">
        <img
          src="https://giphy.com/static/img/giphy_logo_square_social.png"
          alt="Powered by GIPHY"
          className="h-4 opacity-60"
        />
      </div>
    </div>
  );
}
