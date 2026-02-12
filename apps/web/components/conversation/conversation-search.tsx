"use client";

import {
  useState,
  useCallback,
  useRef,
  useEffect,
  useMemo,
  forwardRef,
  useImperativeHandle,
} from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  CuteSearchIcon,
  CuteXIcon,
  CuteChevronUpIcon,
  CuteChevronDownIcon,
} from "@/components/icons";

interface SearchMessage {
  id: string;
  content: string;
  from: { name: string };
  timestamp: Date | string;
}

export interface ConversationSearchHandle {
  open: () => void;
}

interface ConversationSearchProps {
  messages: SearchMessage[];
  onHighlight: (messageId: string | null) => void;
  className?: string;
}

export const ConversationSearch = forwardRef<
  ConversationSearchHandle,
  ConversationSearchProps
>(function ConversationSearch({ messages, onHighlight, className }, ref) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceTimer = useRef<ReturnType<typeof setTimeout>>(null);

  const matches = useMemo(() => {
    if (!debouncedQuery.trim()) return [];
    const lower = debouncedQuery.toLowerCase();
    return messages.filter(
      (m) =>
        m.content.toLowerCase().includes(lower) ||
        m.from.name.toLowerCase().includes(lower),
    );
  }, [messages, debouncedQuery]);

  const handleQueryChange = useCallback((value: string) => {
    setQuery(value);
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      setDebouncedQuery(value);
      setActiveIndex(0);
    }, 150);
  }, []);

  useEffect(() => {
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, []);

  useEffect(() => {
    if (matches.length > 0 && activeIndex < matches.length) {
      onHighlight(matches[activeIndex].id);
    } else {
      onHighlight(null);
    }
  }, [matches, activeIndex, onHighlight]);

  const goNext = useCallback(() => {
    if (matches.length === 0) return;
    setActiveIndex((prev) => (prev + 1) % matches.length);
  }, [matches.length]);

  const goPrev = useCallback(() => {
    if (matches.length === 0) return;
    setActiveIndex((prev) => (prev - 1 + matches.length) % matches.length);
  }, [matches.length]);

  const close = useCallback(() => {
    setIsOpen(false);
    setQuery("");
    setDebouncedQuery("");
    setActiveIndex(0);
    onHighlight(null);
  }, [onHighlight]);

  const open = useCallback(() => {
    setIsOpen(true);
    requestAnimationFrame(() => inputRef.current?.focus());
  }, []);

  useImperativeHandle(ref, () => ({ open }), [open]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        if (e.shiftKey) {
          goPrev();
        } else {
          goNext();
        }
      }
    },
    [close, goNext, goPrev],
  );

  if (!isOpen) {
    return (
      <button
        onClick={open}
        className={cn(
          "flex items-center justify-center w-8 h-8 rounded-lg",
          "text-slate-500 hover:text-brand-600 hover:bg-brand-50",
          "dark:text-gray-400 dark:hover:text-brand-400 dark:hover:bg-brand-950/20",
          "transition-colors",
          className,
        )}
        aria-label="Search messages"
      >
        <CuteSearchIcon className="h-4 w-4" />
      </button>
    );
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={{ duration: 0.15, ease: "easeOut" }}
        className={cn(
          "flex items-center gap-2 px-3 py-2",
          "bg-white dark:bg-gray-900",
          "border border-slate-200 dark:border-gray-700",
          "rounded-xl shadow-sm",
          className,
        )}
      >
        <CuteSearchIcon className="h-4 w-4 shrink-0 text-slate-400 dark:text-gray-500" />

        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => handleQueryChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Search in conversation..."
          className={cn(
            "flex-1 min-w-0 bg-transparent text-sm outline-none",
            "text-slate-900 dark:text-gray-100",
            "placeholder:text-slate-400 dark:placeholder:text-gray-500",
          )}
          aria-label="Search messages"
        />

        {debouncedQuery.trim() && (
          <span className="shrink-0 text-xs text-slate-500 dark:text-gray-400 tabular-nums">
            {matches.length > 0
              ? `${activeIndex + 1} of ${matches.length}`
              : "No results"}
          </span>
        )}

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            onClick={goPrev}
            disabled={matches.length === 0}
            className={cn(
              "flex items-center justify-center w-6 h-6 rounded-md transition-colors",
              matches.length > 0
                ? "text-slate-600 hover:text-brand-600 hover:bg-brand-50 dark:text-gray-400 dark:hover:text-brand-400 dark:hover:bg-brand-950/20"
                : "text-slate-300 dark:text-gray-600 cursor-not-allowed",
            )}
            aria-label="Previous match"
          >
            <CuteChevronUpIcon className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={goNext}
            disabled={matches.length === 0}
            className={cn(
              "flex items-center justify-center w-6 h-6 rounded-md transition-colors",
              matches.length > 0
                ? "text-slate-600 hover:text-brand-600 hover:bg-brand-50 dark:text-gray-400 dark:hover:text-brand-400 dark:hover:bg-brand-950/20"
                : "text-slate-300 dark:text-gray-600 cursor-not-allowed",
            )}
            aria-label="Next match"
          >
            <CuteChevronDownIcon className="h-3.5 w-3.5" />
          </button>
        </div>

        <button
          onClick={close}
          className={cn(
            "flex items-center justify-center w-6 h-6 rounded-md transition-colors",
            "text-slate-500 hover:text-slate-700 hover:bg-slate-100",
            "dark:text-gray-400 dark:hover:text-gray-200 dark:hover:bg-gray-800",
          )}
          aria-label="Close search"
        >
          <CuteXIcon className="h-3.5 w-3.5" />
        </button>
      </motion.div>
    </AnimatePresence>
  );
});
