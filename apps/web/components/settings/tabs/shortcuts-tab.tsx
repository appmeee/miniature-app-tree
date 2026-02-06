"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import {
  shortcutRegistry,
  getCategoryDisplayName,
  type Shortcut,
  type ShortcutCategory,
} from "@/lib/keyboard/shortcuts";
import { useModifierSymbols } from "@/hooks/use-keyboard-shortcuts";
import { cn } from "@/lib/utils";

const CATEGORY_ORDER: ShortcutCategory[] = [
  "general",
  "navigation",
  "email",
  "compose",
  "search",
  "view",
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
    },
  },
};

const categoryVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      type: "spring" as const,
      stiffness: 300,
      damping: 24,
    },
  },
};

function KeyBadge({ children }: { children: string }) {
  return (
    <kbd
      className={cn(
        "inline-flex items-center justify-center gap-1",
        "min-w-[24px] px-2 py-1 rounded-md",
        "bg-muted text-xs font-mono",
        "border border-border shadow-sm",
        "text-muted-foreground",
      )}
    >
      {children}
    </kbd>
  );
}

function ShortcutKeys({
  shortcut,
  modifiers,
}: {
  shortcut: Shortcut;
  modifiers: { cmd: string; alt: string; shift: string; ctrl: string };
}) {
  const parts: string[] = [];

  if (shortcut.ctrl) {
    parts.push(modifiers.ctrl);
  }
  if (shortcut.cmd) {
    parts.push(modifiers.cmd);
  }
  if (shortcut.alt) {
    parts.push(modifiers.alt);
  }
  if (shortcut.shift) {
    parts.push(modifiers.shift);
  }

  const displayKeys = shortcut.keys.map((key) => {
    switch (key.toLowerCase()) {
      case "enter":
        return "\u21B5";
      case "escape":
        return "Esc";
      case "arrowup":
        return "\u2191";
      case "arrowdown":
        return "\u2193";
      case "arrowleft":
        return "\u2190";
      case "arrowright":
        return "\u2192";
      case " ":
        return "Space";
      default:
        return key.toUpperCase();
    }
  });

  return (
    <span className="inline-flex items-center gap-1 shrink-0">
      {parts.map((part, i) => (
        <KeyBadge key={`mod-${i}`}>{part}</KeyBadge>
      ))}
      {displayKeys.map((key, i) => (
        <KeyBadge key={`key-${i}`}>{key}</KeyBadge>
      ))}
    </span>
  );
}

function ShortcutRow({
  shortcut,
  modifiers,
  isEven,
}: {
  shortcut: Shortcut;
  modifiers: { cmd: string; alt: string; shift: string; ctrl: string };
  isEven: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between px-3 py-2.5 rounded-md",
        isEven ? "bg-muted/30" : "bg-transparent",
      )}
    >
      <span className="text-sm text-foreground">{shortcut.description}</span>
      <ShortcutKeys shortcut={shortcut} modifiers={modifiers} />
    </div>
  );
}

function CategorySection({
  category,
  shortcuts,
  modifiers,
}: {
  category: ShortcutCategory;
  shortcuts: Shortcut[];
  modifiers: { cmd: string; alt: string; shift: string; ctrl: string };
}) {
  if (shortcuts.length === 0) return null;

  return (
    <motion.div variants={categoryVariants} className="space-y-1">
      <h4 className="text-sm font-semibold text-foreground px-3 py-2">
        {getCategoryDisplayName(category)}
      </h4>
      <div>
        {shortcuts.map((shortcut, index) => (
          <ShortcutRow
            key={shortcut.action}
            shortcut={shortcut}
            modifiers={modifiers}
            isEven={index % 2 === 0}
          />
        ))}
      </div>
    </motion.div>
  );
}

export function ShortcutsTab() {
  const [searchQuery, setSearchQuery] = useState("");
  const modifiers = useModifierSymbols();
  const shortcutsByCategory = useMemo(
    () => shortcutRegistry.getShortcutsByCategory(),
    [],
  );

  const filteredByCategory = useMemo(() => {
    if (!searchQuery.trim()) return shortcutsByCategory;

    const query = searchQuery.toLowerCase();
    const result = {} as Record<ShortcutCategory, Shortcut[]>;

    for (const category of CATEGORY_ORDER) {
      result[category] = (shortcutsByCategory[category] ?? []).filter(
        (shortcut) =>
          shortcut.description.toLowerCase().includes(query) ||
          shortcut.action.toLowerCase().includes(query) ||
          shortcut.keys.some((key) => key.toLowerCase().includes(query)),
      );
    }

    return result;
  }, [shortcutsByCategory, searchQuery]);

  const totalResults = useMemo(
    () =>
      CATEGORY_ORDER.reduce(
        (sum, cat) => sum + (filteredByCategory[cat]?.length ?? 0),
        0,
      ),
    [filteredByCategory],
  );

  return (
    <TabsContent value="shortcuts" className="space-y-6">
      <div>
        <h3 className="text-lg font-medium mb-1">Keyboard Shortcuts</h3>
        <p className="text-sm text-muted-foreground mb-4">
          View all available keyboard shortcuts for quick navigation and
          actions.
        </p>

        <Input
          placeholder="Search shortcuts..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="max-w-sm"
        />
      </div>

      <Separator />

      <AnimatePresence mode="wait">
        {totalResults === 0 ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="py-12 text-center"
          >
            <p className="text-sm text-muted-foreground">
              No shortcuts match &ldquo;{searchQuery}&rdquo;
            </p>
          </motion.div>
        ) : (
          <motion.div
            key="results"
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="space-y-6"
          >
            {CATEGORY_ORDER.map((category) => (
              <CategorySection
                key={category}
                category={category}
                shortcuts={filteredByCategory[category] ?? []}
                modifiers={modifiers}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </TabsContent>
  );
}
