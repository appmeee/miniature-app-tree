"use client";

/**
 * Email Reader Command Palette
 *
 * Spotlight-style command interface for quick actions.
 * Supports keyboard navigation, search filtering, and command execution.
 */

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { motion } from "framer-motion";
import {
  CuteReplyIcon,
  CuteReplyAllIcon,
  CuteForwardIcon,
  CuteArchiveIcon,
  CuteMailOpenIcon,
  CuteTagIcon,
} from "@/components/icons/cute-icons-content";
import { CuteTrashIcon } from "@/components/icons/cute-icons-core";
import { CuteStarIcon } from "@/components/icons/cute-icons-status";

interface CommandPaletteProps {
  onClose: () => void;
  onReply?: () => void;
  onReplyAll?: () => void;
  onForward?: () => void;
  onArchive?: () => void;
  onStar?: () => void;
  onDelete?: () => void;
  onMarkUnread?: () => void;
  onAddLabel?: () => void;
}

interface Command {
  key: string;
  label: string;
  icon: React.ReactNode;
  action?: () => void;
}

export function CommandPalette({
  onClose,
  onReply,
  onReplyAll,
  onForward,
  onArchive,
  onStar,
  onDelete,
  onMarkUnread,
  onAddLabel,
}: CommandPaletteProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const commands: Command[] = useMemo(
    () => [
      {
        key: "r",
        label: "Reply",
        icon: <CuteReplyIcon className="w-4 h-4" />,
        action: onReply,
      },
      {
        key: "a",
        label: "Reply All",
        icon: <CuteReplyAllIcon className="w-4 h-4" />,
        action: onReplyAll,
      },
      {
        key: "f",
        label: "Forward",
        icon: <CuteForwardIcon className="w-4 h-4" />,
        action: onForward,
      },
      {
        key: "e",
        label: "Archive",
        icon: <CuteArchiveIcon className="w-4 h-4" />,
        action: onArchive,
      },
      {
        key: "s",
        label: "Star",
        icon: <CuteStarIcon className="w-4 h-4" />,
        action: onStar,
      },
      {
        key: "d",
        label: "Delete",
        icon: <CuteTrashIcon className="w-4 h-4" />,
        action: onDelete,
      },
      {
        key: "m",
        label: "Mark unread",
        icon: <CuteMailOpenIcon className="w-4 h-4" />,
        action: onMarkUnread,
      },
      {
        key: "l",
        label: "Add label",
        icon: <CuteTagIcon className="w-4 h-4" />,
        action: onAddLabel,
      },
    ],
    [
      onReply,
      onReplyAll,
      onForward,
      onArchive,
      onStar,
      onDelete,
      onMarkUnread,
      onAddLabel,
    ],
  );

  // Filter commands based on search query
  const filteredCommands = useMemo(() => {
    if (!searchQuery.trim()) return commands;
    const query = searchQuery.toLowerCase();
    return commands.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(query) ||
        cmd.key.toLowerCase() === query,
    );
  }, [commands, searchQuery]);

  // Reset selected index when filtered commands change
  useEffect(() => {
    setSelectedIndex(0);
  }, [filteredCommands.length]);

  // Execute a command and close the palette
  const executeCommand = useCallback(
    (command: Command) => {
      if (command.action) {
        command.action();
      }
      onClose();
    },
    [onClose],
  );

  // Handle keyboard navigation within the palette
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Handle Escape to close
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
        return;
      }

      // Handle Enter to execute selected command
      if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        const selectedCommand = filteredCommands[selectedIndex];
        if (selectedCommand) {
          executeCommand(selectedCommand);
        }
        return;
      }

      // Handle arrow keys for navigation
      if (e.key === "ArrowDown" || (e.key === "Tab" && !e.shiftKey)) {
        e.preventDefault();
        setSelectedIndex((i) => Math.min(i + 1, filteredCommands.length - 1));
        return;
      }

      if (e.key === "ArrowUp" || (e.key === "Tab" && e.shiftKey)) {
        e.preventDefault();
        setSelectedIndex((i) => Math.max(i - 1, 0));
        return;
      }

      // Handle single key shortcuts when input is empty or when not typing
      if (
        searchQuery === "" &&
        e.key.length === 1 &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey
      ) {
        const command = commands.find(
          (cmd) => cmd.key.toLowerCase() === e.key.toLowerCase(),
        );
        if (command) {
          e.preventDefault();
          e.stopPropagation();
          executeCommand(command);
          return;
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [
    filteredCommands,
    selectedIndex,
    searchQuery,
    commands,
    executeCommand,
    onClose,
  ]);

  // Scroll selected item into view
  useEffect(() => {
    if (listRef.current) {
      const selectedElement = listRef.current.children[
        selectedIndex
      ] as HTMLElement;
      if (selectedElement) {
        selectedElement.scrollIntoView({ block: "nearest" });
      }
    }
  }, [selectedIndex]);

  return (
    <>
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50"
      />

      {/* Palette */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: -20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: -20 }}
        transition={{ duration: 0.15 }}
        className="absolute top-1/4 left-1/2 -translate-x-1/2 w-full max-w-md z-50"
      >
        <div className="bg-popover text-popover-foreground border border-border rounded-xl shadow-2xl overflow-hidden">
          {/* Search input */}
          <div className="px-4 py-3 border-b border-border">
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Type a command or shortcut..."
              autoFocus
              className="w-full bg-transparent text-foreground placeholder:text-muted-foreground outline-none text-sm"
            />
          </div>

          {/* Commands */}
          <div ref={listRef} className="py-2 max-h-64 overflow-y-auto">
            {filteredCommands.length > 0 ? (
              filteredCommands.map((cmd, index) => (
                <button
                  key={cmd.key}
                  onClick={() => executeCommand(cmd)}
                  onMouseEnter={() => setSelectedIndex(index)}
                  className={`w-full px-4 py-2.5 flex items-center gap-3 transition-colors ${
                    index === selectedIndex
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                  }`}
                >
                  <span className="w-5 flex justify-center">{cmd.icon}</span>
                  <span className="text-sm flex-1 text-left">{cmd.label}</span>
                  <kbd className="px-1.5 py-0.5 rounded bg-muted text-muted-foreground font-mono text-[10px]">
                    {cmd.key}
                  </kbd>
                </button>
              ))
            ) : (
              <div className="px-4 py-6 text-center text-muted-foreground text-sm">
                No commands found
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-2 border-t border-border flex items-center justify-between text-[10px] text-muted-foreground">
            <span>
              <kbd className="px-1 py-0.5 rounded bg-muted mr-1">up</kbd>
              <kbd className="px-1 py-0.5 rounded bg-muted">down</kbd> to
              navigate
            </span>
            <span>
              <kbd className="px-1 py-0.5 rounded bg-muted mr-1">enter</kbd>
              to select{" "}
              <kbd className="px-1 py-0.5 rounded bg-muted ml-2">esc</kbd> to
              close
            </span>
          </div>
        </div>
      </motion.div>
    </>
  );
}
