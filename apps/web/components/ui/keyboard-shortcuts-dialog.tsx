/**
 * Keyboard Shortcuts Dialog
 *
 * Shows all available keyboard shortcuts grouped by category
 * with search/filter functionality. Opens with ? key.
 */

"use client";

import * as React from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import {
  CuteSearchIcon,
  CuteCommandIcon,
  CuteMailIcon,
  CuteEditIcon,
  CuteLayoutDashboardIcon,
  CuteSettingsIcon,
  CuteXIcon,
} from "@/components/icons";
import { cn } from "@/lib/utils";
import {
  shortcutRegistry,
  type Shortcut,
  type ShortcutCategory,
  getCategoryDisplayName,
} from "@/lib/keyboard/shortcuts";
import {
  useKeyboardShortcutsDialog,
  useModifierSymbols,
} from "@/hooks/use-keyboard-shortcuts";

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

interface KeyboardShortcutsDialogProps {
  /** Controlled open state */
  open?: boolean;
  /** Callback when open state changes */
  onOpenChange?: (open: boolean) => void;
}

// ═══════════════════════════════════════════════════════════════════════════
// CATEGORY ICONS
// ═══════════════════════════════════════════════════════════════════════════

function getCategoryIcon(category: ShortcutCategory): React.ReactNode {
  const iconClass = "h-4 w-4";

  switch (category) {
    case "navigation":
      return <CuteLayoutDashboardIcon className={iconClass} />;
    case "email":
      return <CuteMailIcon className={iconClass} />;
    case "compose":
      return <CuteEditIcon className={iconClass} />;
    case "search":
      return <CuteSearchIcon className={iconClass} />;
    case "view":
      return <CuteLayoutDashboardIcon className={iconClass} />;
    case "general":
      return <CuteSettingsIcon className={iconClass} />;
    default:
      return <CuteCommandIcon className={iconClass} />;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// SHORTCUT KEY DISPLAY
// ═══════════════════════════════════════════════════════════════════════════

interface ShortcutKeyProps {
  children: React.ReactNode;
  className?: string;
}

function ShortcutKey({ children, className }: ShortcutKeyProps) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-[20px] items-center justify-center rounded border border-border bg-muted px-1.5 text-[10px] font-medium text-muted-foreground",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

interface ShortcutDisplayProps {
  shortcut: Shortcut;
  isMac: boolean;
}

function ShortcutDisplay({ shortcut, isMac }: ShortcutDisplayProps) {
  const keys: React.ReactNode[] = [];

  // Add modifier keys
  if (shortcut.ctrl) {
    keys.push(<ShortcutKey key="ctrl">Ctrl</ShortcutKey>);
  }
  if (shortcut.cmd) {
    keys.push(<ShortcutKey key="cmd">{isMac ? "\u2318" : "Ctrl"}</ShortcutKey>);
  }
  if (shortcut.alt) {
    keys.push(<ShortcutKey key="alt">{isMac ? "\u2325" : "Alt"}</ShortcutKey>);
  }
  if (shortcut.shift) {
    keys.push(
      <ShortcutKey key="shift">{isMac ? "\u21E7" : "Shift"}</ShortcutKey>,
    );
  }

  // Add main keys
  shortcut.keys.forEach((key, index) => {
    const displayKey = formatKeyForDisplay(key);
    keys.push(<ShortcutKey key={`key-${index}`}>{displayKey}</ShortcutKey>);
  });

  return <div className="flex items-center gap-1">{keys}</div>;
}

function formatKeyForDisplay(key: string): string {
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
    case "backspace":
      return "\u232B";
    case "delete":
      return "Del";
    case "tab":
      return "\u21B9";
    default:
      return key.toUpperCase();
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// SHORTCUT ROW
// ═══════════════════════════════════════════════════════════════════════════

interface ShortcutRowProps {
  shortcut: Shortcut;
  isMac: boolean;
}

function ShortcutRow({ shortcut, isMac }: ShortcutRowProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-between py-2 px-3 rounded-md",
        "hover:bg-muted/50 transition-colors",
        shortcut.disabled && "opacity-50",
      )}
    >
      <span className="text-sm text-foreground">{shortcut.description}</span>
      <ShortcutDisplay shortcut={shortcut} isMac={isMac} />
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// CATEGORY SECTION
// ═══════════════════════════════════════════════════════════════════════════

interface CategorySectionProps {
  category: ShortcutCategory;
  shortcuts: Shortcut[];
  isMac: boolean;
}

function CategorySection({ category, shortcuts, isMac }: CategorySectionProps) {
  if (shortcuts.length === 0) return null;

  return (
    <div className="mb-6">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-muted-foreground">
          {getCategoryIcon(category)}
        </span>
        <h3 className="text-sm font-semibold text-foreground">
          {getCategoryDisplayName(category)}
        </h3>
        <Badge variant="secondary" className="text-xs">
          {shortcuts.length}
        </Badge>
      </div>
      <div className="space-y-1">
        {shortcuts.map((shortcut) => (
          <ShortcutRow
            key={shortcut.action}
            shortcut={shortcut}
            isMac={isMac}
          />
        ))}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function KeyboardShortcutsDialog({
  open: controlledOpen,
  onOpenChange: controlledOnOpenChange,
}: KeyboardShortcutsDialogProps) {
  // Use hook for uncontrolled mode
  const dialogHook = useKeyboardShortcutsDialog();

  // Determine if controlled or uncontrolled
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : dialogHook.isOpen;
  const onOpenChange = isControlled
    ? controlledOnOpenChange
    : (newOpen: boolean) => (newOpen ? dialogHook.open() : dialogHook.close());

  const [searchQuery, setSearchQuery] = React.useState("");
  const { cmd } = useModifierSymbols();
  const [isMac, setIsMac] = React.useState(false);
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  // Detect platform
  React.useEffect(() => {
    setIsMac(/Mac|iPhone|iPad/.test(navigator.platform));
  }, []);

  // Focus search input when dialog opens
  React.useEffect(() => {
    if (open) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 100);
    } else {
      setSearchQuery("");
    }
  }, [open]);

  // Get all shortcuts grouped by category
  const shortcutsByCategory = React.useMemo(() => {
    return shortcutRegistry.getShortcutsByCategory();
  }, []);

  // Filter shortcuts based on search query
  const filteredByCategory = React.useMemo(() => {
    if (!searchQuery.trim()) {
      return shortcutsByCategory;
    }

    const query = searchQuery.toLowerCase();
    const filtered: Record<ShortcutCategory, Shortcut[]> = {
      navigation: [],
      email: [],
      compose: [],
      search: [],
      view: [],
      general: [],
    };

    Object.entries(shortcutsByCategory).forEach(([category, shortcuts]) => {
      filtered[category as ShortcutCategory] = shortcuts.filter(
        (shortcut) =>
          shortcut.description.toLowerCase().includes(query) ||
          shortcut.action.toLowerCase().includes(query) ||
          shortcut.keys.some((key) => key.toLowerCase().includes(query)),
      );
    });

    return filtered;
  }, [shortcutsByCategory, searchQuery]);

  // Count total filtered shortcuts
  const totalFiltered = React.useMemo(() => {
    return Object.values(filteredByCategory).reduce(
      (sum, shortcuts) => sum + shortcuts.length,
      0,
    );
  }, [filteredByCategory]);

  // Category display order
  const categoryOrder: ShortcutCategory[] = [
    "general",
    "navigation",
    "email",
    "compose",
    "search",
    "view",
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] p-0 gap-0">
        <DialogHeader className="px-6 pt-6 pb-4 border-b">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <CuteCommandIcon className="h-5 w-5 text-primary" />
              </div>
              <div>
                <DialogTitle className="text-lg font-semibold">
                  Keyboard Shortcuts
                </DialogTitle>
                <DialogDescription className="text-sm text-muted-foreground">
                  Press <ShortcutKey className="mx-1">?</ShortcutKey>
                  or{" "}
                  <ShortcutKey className="mx-0.5">
                    {isMac ? "\u2318" : "Ctrl"}
                  </ShortcutKey>
                  <ShortcutKey className="mx-0.5">L</ShortcutKey> to open this
                  anytime
                </DialogDescription>
              </div>
            </div>
          </div>
        </DialogHeader>

        {/* Search */}
        <div className="px-6 py-3 border-b">
          <div className="relative">
            <CuteSearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              ref={searchInputRef}
              type="text"
              placeholder="Search shortcuts..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-9"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                <CuteXIcon className="h-4 w-4" />
              </button>
            )}
          </div>
          {searchQuery && (
            <p className="text-xs text-muted-foreground mt-2">
              {totalFiltered} shortcut{totalFiltered !== 1 ? "s" : ""} found
            </p>
          )}
        </div>

        {/* Shortcuts List */}
        <ScrollArea className="h-[50vh]">
          <div className="px-6 py-4">
            {totalFiltered === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <CuteSearchIcon className="h-12 w-12 text-muted-foreground/30 mb-4" />
                <p className="text-sm text-muted-foreground">
                  No shortcuts found for &quot;{searchQuery}&quot;
                </p>
                <button
                  onClick={() => setSearchQuery("")}
                  className="text-sm text-primary hover:underline mt-2"
                >
                  Clear search
                </button>
              </div>
            ) : (
              categoryOrder.map((category) => (
                <CategorySection
                  key={category}
                  category={category}
                  shortcuts={filteredByCategory[category]}
                  isMac={isMac}
                />
              ))
            )}
          </div>
        </ScrollArea>

        {/* Footer */}
        <div className="px-6 py-3 border-t bg-muted/30">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>
              Platform:{" "}
              <span className="font-medium">
                {isMac ? "macOS" : "Windows/Linux"}
              </span>
            </span>
            <div className="flex items-center gap-4">
              <span>
                <ShortcutKey className="mr-1">Esc</ShortcutKey>
                to close
              </span>
              <span>
                <ShortcutKey className="mr-1">{cmd}</ShortcutKey>
                <ShortcutKey>K</ShortcutKey>
                <span className="ml-1">search</span>
              </span>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// Export the hook for external use
export { useKeyboardShortcutsDialog };
