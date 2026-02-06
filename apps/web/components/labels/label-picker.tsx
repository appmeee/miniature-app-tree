"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  CuteTagIcon,
  CutePlusIcon,
  CuteCheckIcon,
  CuteSearchIcon,
} from "@/components/icons";
import { LabelBadge } from "./label-badge";
import { DEFAULT_LABEL_COLORS, type Label } from "@/lib/labels/types";

interface LabelPickerProps {
  labels: Label[];
  selectedLabelIds: string[];
  onSelectionChange: (labelIds: string[]) => void;
  onCreateLabel?: (name: string, color: string) => Promise<Label>;
  loading?: boolean;
  disabled?: boolean;
  triggerClassName?: string;
  align?: "start" | "center" | "end";
}

/**
 * LabelPicker - A popover to select, search, and create labels
 */
export function LabelPicker({
  labels,
  selectedLabelIds,
  onSelectionChange,
  onCreateLabel,
  loading = false,
  disabled = false,
  triggerClassName,
  align = "start",
}: LabelPickerProps) {
  const [open, setOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [isCreating, setIsCreating] = React.useState(false);
  const [newLabelColor, setNewLabelColor] = React.useState(
    DEFAULT_LABEL_COLORS[0],
  );
  const [createError, setCreateError] = React.useState<string | null>(null);
  const searchInputRef = React.useRef<HTMLInputElement>(null);

  // Filter labels based on search query
  const filteredLabels = React.useMemo(() => {
    if (!searchQuery.trim()) return labels;
    const query = searchQuery.toLowerCase();
    return labels.filter((label) => label.name.toLowerCase().includes(query));
  }, [labels, searchQuery]);

  // Check if search query matches an existing label (for create button)
  const searchMatchesExisting = React.useMemo(() => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return labels.some((label) => label.name.toLowerCase() === query);
  }, [labels, searchQuery]);

  const handleToggleLabel = (labelId: string) => {
    const isSelected = selectedLabelIds.includes(labelId);
    if (isSelected) {
      onSelectionChange(selectedLabelIds.filter((id) => id !== labelId));
    } else {
      onSelectionChange([...selectedLabelIds, labelId]);
    }
  };

  const handleCreateLabel = async () => {
    if (!onCreateLabel || !searchQuery.trim() || isCreating) return;

    setIsCreating(true);
    setCreateError(null);

    try {
      const newLabel = await onCreateLabel(searchQuery.trim(), newLabelColor);
      // Auto-select the new label
      onSelectionChange([...selectedLabelIds, newLabel.id]);
      setSearchQuery("");
      setNewLabelColor(DEFAULT_LABEL_COLORS[0]);
    } catch (error) {
      setCreateError(
        error instanceof Error ? error.message : "Failed to create label",
      );
    } finally {
      setIsCreating(false);
    }
  };

  // Focus search input when popover opens
  React.useEffect(() => {
    if (open) {
      setTimeout(() => searchInputRef.current?.focus(), 0);
    }
  }, [open]);

  // Use Set for O(1) lookup instead of O(n) array.includes()
  const selectedIdSet = React.useMemo(
    () => new Set(selectedLabelIds),
    [selectedLabelIds],
  );
  const selectedLabels = React.useMemo(
    () => labels.filter((l) => selectedIdSet.has(l.id)),
    [labels, selectedIdSet],
  );

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn(
            "h-8 gap-1.5",
            selectedLabels.length > 0 && "pl-2",
            triggerClassName,
          )}
          disabled={disabled || loading}
        >
          <CuteTagIcon className="w-4 h-4" />
          {selectedLabels.length > 0 ? (
            <span className="flex items-center gap-1">
              {selectedLabels.length === 1 ? (
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: selectedLabels[0].color }}
                />
              ) : null}
              <span>
                {selectedLabels.length === 1
                  ? selectedLabels[0].name
                  : `${selectedLabels.length} labels`}
              </span>
            </span>
          ) : (
            <span>Labels</span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align={align}>
        {/* Search input */}
        <div className="p-2 border-b">
          <div className="relative">
            <CuteSearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              ref={searchInputRef}
              placeholder="Search or create label..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-8 pl-8 text-sm"
            />
          </div>
        </div>

        {/* Labels list */}
        <div className="max-h-[240px] overflow-y-auto p-1">
          {filteredLabels.length > 0 ? (
            <div className="space-y-0.5">
              {filteredLabels.map((label) => {
                const isSelected = selectedIdSet.has(label.id);
                return (
                  <button
                    key={label.id}
                    type="button"
                    onClick={() => handleToggleLabel(label.id)}
                    className={cn(
                      "w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-sm",
                      "hover:bg-accent transition-colors",
                      isSelected && "bg-accent",
                    )}
                  >
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: label.color }}
                    />
                    <span className="flex-1 text-left truncate">
                      {label.name}
                    </span>
                    {isSelected && (
                      <CuteCheckIcon className="w-4 h-4 text-primary shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          ) : searchQuery.trim() ? (
            <div className="px-2 py-3 text-center text-sm text-muted-foreground">
              No labels found
            </div>
          ) : (
            <div className="px-2 py-3 text-center text-sm text-muted-foreground">
              No labels yet
            </div>
          )}
        </div>

        {/* Create new label section */}
        {onCreateLabel && searchQuery.trim() && !searchMatchesExisting && (
          <div className="border-t p-2 space-y-2">
            {createError && (
              <p className="text-xs text-destructive px-1">{createError}</p>
            )}

            {/* Color picker */}
            <div className="flex flex-wrap gap-1 px-1">
              {DEFAULT_LABEL_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => setNewLabelColor(color)}
                  className={cn(
                    "w-5 h-5 rounded-full border-2 transition-all",
                    newLabelColor === color
                      ? "border-foreground scale-110"
                      : "border-transparent hover:border-muted-foreground/50",
                  )}
                  style={{ backgroundColor: color }}
                  aria-label={`Select ${color} color`}
                />
              ))}
            </div>

            {/* Preview and create button */}
            <div className="flex items-center gap-2">
              <LabelBadge
                label={{ name: searchQuery.trim(), color: newLabelColor }}
                size="sm"
                className="shrink-0"
              />
              <Button
                size="sm"
                onClick={handleCreateLabel}
                disabled={isCreating}
                className="ml-auto h-7 px-2 text-xs gap-1"
              >
                <CutePlusIcon className="w-3 h-3" />
                Create
              </Button>
            </div>
          </div>
        )}

        {/* Selected labels footer */}
        {selectedLabels.length > 0 && (
          <div className="border-t p-2">
            <div className="flex flex-wrap gap-1">
              {selectedLabels.map((label) => (
                <LabelBadge
                  key={label.id}
                  label={label}
                  size="sm"
                  removable
                  onRemove={() => handleToggleLabel(label.id)}
                />
              ))}
            </div>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

interface LabelPickerInlineProps {
  labels: Label[];
  selectedLabelIds: string[];
  onSelectionChange: (labelIds: string[]) => void;
  onCreateLabel?: (name: string, color: string) => Promise<Label>;
  loading?: boolean;
  className?: string;
}

/**
 * LabelPickerInline - An inline version of the label picker without popover
 */
export function LabelPickerInline({
  labels,
  selectedLabelIds,
  onSelectionChange,
  onCreateLabel,
  loading = false,
  className,
}: LabelPickerInlineProps) {
  const [searchQuery, setSearchQuery] = React.useState("");
  const [isCreating, setIsCreating] = React.useState(false);
  const [newLabelColor, setNewLabelColor] = React.useState(
    DEFAULT_LABEL_COLORS[0],
  );
  const [createError, setCreateError] = React.useState<string | null>(null);

  // Filter labels based on search query
  const filteredLabels = React.useMemo(() => {
    if (!searchQuery.trim()) return labels;
    const query = searchQuery.toLowerCase();
    return labels.filter((label) => label.name.toLowerCase().includes(query));
  }, [labels, searchQuery]);

  // Check if search query matches an existing label
  const searchMatchesExisting = React.useMemo(() => {
    if (!searchQuery.trim()) return true;
    const query = searchQuery.toLowerCase();
    return labels.some((label) => label.name.toLowerCase() === query);
  }, [labels, searchQuery]);

  // Use Set for O(1) lookup instead of O(n) array.includes()
  const selectedIdSet = React.useMemo(
    () => new Set(selectedLabelIds),
    [selectedLabelIds],
  );

  const handleToggleLabel = (labelId: string) => {
    const isSelected = selectedIdSet.has(labelId);
    if (isSelected) {
      onSelectionChange(selectedLabelIds.filter((id) => id !== labelId));
    } else {
      onSelectionChange([...selectedLabelIds, labelId]);
    }
  };

  const handleCreateLabel = async () => {
    if (!onCreateLabel || !searchQuery.trim() || isCreating) return;

    setIsCreating(true);
    setCreateError(null);

    try {
      const newLabel = await onCreateLabel(searchQuery.trim(), newLabelColor);
      onSelectionChange([...selectedLabelIds, newLabel.id]);
      setSearchQuery("");
      setNewLabelColor(DEFAULT_LABEL_COLORS[0]);
    } catch (error) {
      setCreateError(
        error instanceof Error ? error.message : "Failed to create label",
      );
    } finally {
      setIsCreating(false);
    }
  };

  if (loading) {
    return (
      <div className={cn("space-y-2", className)}>
        <div className="h-8 bg-muted animate-pulse rounded-md" />
        <div className="flex gap-1">
          <div className="h-6 w-16 bg-muted animate-pulse rounded-full" />
          <div className="h-6 w-20 bg-muted animate-pulse rounded-full" />
        </div>
      </div>
    );
  }

  return (
    <div className={cn("space-y-3", className)}>
      {/* Search input */}
      <div className="relative">
        <CuteSearchIcon className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search or create label..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="h-8 pl-8 text-sm"
        />
      </div>

      {/* Labels list */}
      <div className="space-y-1">
        {filteredLabels.map((label) => {
          const isSelected = selectedIdSet.has(label.id);
          return (
            <button
              key={label.id}
              type="button"
              onClick={() => handleToggleLabel(label.id)}
              className={cn(
                "w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-sm",
                "hover:bg-accent transition-colors",
                isSelected && "bg-accent",
              )}
            >
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{ backgroundColor: label.color }}
              />
              <span className="flex-1 text-left truncate">{label.name}</span>
              {isSelected && (
                <CuteCheckIcon className="w-4 h-4 text-primary shrink-0" />
              )}
            </button>
          );
        })}

        {filteredLabels.length === 0 && !searchQuery.trim() && (
          <div className="px-2 py-3 text-center text-sm text-muted-foreground">
            No labels yet. Type to create one.
          </div>
        )}
      </div>

      {/* Create new label */}
      {onCreateLabel && searchQuery.trim() && !searchMatchesExisting && (
        <div className="border-t pt-3 space-y-2">
          {createError && (
            <p className="text-xs text-destructive">{createError}</p>
          )}

          <div className="flex flex-wrap gap-1">
            {DEFAULT_LABEL_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => setNewLabelColor(color)}
                className={cn(
                  "w-5 h-5 rounded-full border-2 transition-all",
                  newLabelColor === color
                    ? "border-foreground scale-110"
                    : "border-transparent hover:border-muted-foreground/50",
                )}
                style={{ backgroundColor: color }}
                aria-label={`Select ${color} color`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <LabelBadge
              label={{ name: searchQuery.trim(), color: newLabelColor }}
              size="sm"
            />
            <Button
              size="sm"
              onClick={handleCreateLabel}
              disabled={isCreating}
              className="ml-auto h-7 px-2 text-xs gap-1"
            >
              <CutePlusIcon className="w-3 h-3" />
              Create
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
