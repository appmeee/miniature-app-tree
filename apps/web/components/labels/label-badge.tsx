"use client";

import { cn } from "@/lib/utils";
import { CuteTagIcon } from "@/components/icons";
import type { Label } from "@/lib/labels/types";

interface LabelBadgeProps {
  label: Pick<Label, "name" | "color" | "icon">;
  size?: "sm" | "md" | "lg";
  removable?: boolean;
  onRemove?: () => void;
  className?: string;
}

/**
 * Get contrasting text color for a given background color
 */
function getContrastColor(hexColor: string): string {
  // Remove # if present
  const hex = hexColor.replace("#", "");

  // Parse RGB values
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);

  // Calculate relative luminance
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

  // Return black or white based on luminance
  return luminance > 0.5 ? "#000000" : "#ffffff";
}

/**
 * LabelBadge - A colored badge component for displaying labels
 */
export function LabelBadge({
  label,
  size = "md",
  removable = false,
  onRemove,
  className,
}: LabelBadgeProps) {
  const textColor = getContrastColor(label.color);

  const sizeClasses = {
    sm: "px-1.5 py-0.5 text-xs gap-1",
    md: "px-2 py-0.5 text-xs gap-1.5",
    lg: "px-2.5 py-1 text-sm gap-1.5",
  };

  const iconSizes = {
    sm: "w-3 h-3",
    md: "w-3.5 h-3.5",
    lg: "w-4 h-4",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full font-medium transition-colors",
        sizeClasses[size],
        className,
      )}
      style={{
        backgroundColor: label.color,
        color: textColor,
      }}
    >
      <CuteTagIcon className={iconSizes[size]} />
      <span className="truncate max-w-[120px]">{label.name}</span>
      {removable && onRemove && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className={cn(
            "ml-0.5 rounded-full hover:bg-black/10 focus:outline-none focus:ring-1 focus:ring-offset-1",
            size === "sm" ? "p-0.5" : "p-0.5",
          )}
          aria-label={`Remove ${label.name} label`}
        >
          <svg
            className={cn(
              size === "sm"
                ? "w-2.5 h-2.5"
                : size === "md"
                  ? "w-3 h-3"
                  : "w-3.5 h-3.5",
            )}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      )}
    </span>
  );
}

interface LabelBadgeListProps {
  labels: Pick<Label, "id" | "name" | "color" | "icon">[];
  maxVisible?: number;
  size?: "sm" | "md" | "lg";
  removable?: boolean;
  onRemove?: (labelId: string) => void;
  className?: string;
}

/**
 * LabelBadgeList - Display multiple label badges with overflow handling
 */
export function LabelBadgeList({
  labels,
  maxVisible = 3,
  size = "md",
  removable = false,
  onRemove,
  className,
}: LabelBadgeListProps) {
  const visibleLabels = labels.slice(0, maxVisible);
  const hiddenCount = labels.length - maxVisible;

  return (
    <div className={cn("flex flex-wrap items-center gap-1", className)}>
      {visibleLabels.map((label) => (
        <LabelBadge
          key={label.id}
          label={label}
          size={size}
          removable={removable}
          onRemove={onRemove ? () => onRemove(label.id) : undefined}
        />
      ))}
      {hiddenCount > 0 && (
        <span
          className={cn(
            "inline-flex items-center rounded-full bg-muted text-muted-foreground font-medium",
            size === "sm"
              ? "px-1.5 py-0.5 text-xs"
              : size === "md"
                ? "px-2 py-0.5 text-xs"
                : "px-2.5 py-1 text-sm",
          )}
        >
          +{hiddenCount}
        </span>
      )}
    </div>
  );
}
