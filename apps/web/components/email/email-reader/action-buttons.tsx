"use client";

/**
 * Email Reader Action Buttons
 *
 * Reusable button components for email actions with keyboard shortcut hints.
 */

import { cn } from "@/lib/utils";

interface ActionButtonProps {
  icon: React.ReactNode;
  label: string;
  shortcut?: string;
  onClick?: () => void;
}

export function ActionButton({
  icon,
  label,
  shortcut,
  onClick,
}: ActionButtonProps) {
  return (
    <button
      onClick={onClick}
      className="group relative p-2.5 rounded-lg hover:bg-gray-100 dark:hover:bg-white/5 transition-colors text-gray-500 dark:text-white/40 hover:text-gray-700 dark:hover:text-white/70"
      title={`${label}${shortcut ? ` (${shortcut})` : ""}`}
    >
      {icon}
      {shortcut && (
        <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity text-[9px] font-mono text-gray-400 dark:text-white/30">
          {shortcut}
        </span>
      )}
    </button>
  );
}

interface ReplyModeButtonProps {
  icon: React.ReactNode;
  label: string;
  shortcut: string;
  isActive: boolean;
  onClick: () => void;
}

export function ReplyModeButton({
  icon,
  label,
  shortcut,
  isActive,
  onClick,
}: ReplyModeButtonProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-all duration-150",
        isActive
          ? "bg-brand-500/15 text-brand-600 dark:text-brand-400 border border-brand-500/30"
          : "text-gray-700 dark:text-white/50 hover:text-gray-900 dark:hover:text-white/70 hover:bg-gray-100 dark:hover:bg-white/5 border border-gray-200 dark:border-transparent",
      )}
    >
      {icon}
      <span>{label}</span>
      <kbd className="ml-1 px-1.5 py-0.5 rounded bg-gray-200 dark:bg-white/10 text-gray-600 dark:text-white/40 font-mono text-[10px]">
        {shortcut}
      </kbd>
    </button>
  );
}
