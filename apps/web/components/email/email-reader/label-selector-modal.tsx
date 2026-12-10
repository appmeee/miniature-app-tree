"use client";

/**
 * Label Selector Modal
 *
 * Allows users to add/remove labels from a conversation.
 * Fetches available labels, shows current state, and saves changes.
 */

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { CuteTagIcon } from "@/components/icons/cute-icons-content";
import { CuteRefreshIcon } from "@/components/icons/cute-icons-status";

interface Label {
  id: string;
  name: string;
  color: string | null;
  icon: string | null;
}

interface LabelSelectorModalProps {
  conversationId: string;
  onClose: () => void;
  onLabelsUpdated?: () => void;
}

export function LabelSelectorModal({
  conversationId,
  onClose,
  onLabelsUpdated,
}: LabelSelectorModalProps) {
  const [allLabels, setAllLabels] = useState<Label[]>([]);
  const [selectedLabelIds, setSelectedLabelIds] = useState<Set<string>>(
    new Set(),
  );
  const [originalLabelIds, setOriginalLabelIds] = useState<Set<string>>(
    new Set(),
  );
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Fetch labels on mount
  useEffect(() => {
    const fetchData = async () => {
      setIsLoading(true);
      setError(null);

      try {
        // Fetch all user labels and current conversation labels in parallel
        const [labelsRes, conversationLabelsRes] = await Promise.all([
          fetch("/api/labels"),
          fetch(`/api/conversations/${conversationId}/labels`),
        ]);

        if (!labelsRes.ok) throw new Error("Failed to fetch labels");
        if (!conversationLabelsRes.ok)
          throw new Error("Failed to fetch conversation labels");

        const labelsData = await labelsRes.json();
        const conversationLabelsData = await conversationLabelsRes.json();

        setAllLabels(labelsData.labels || []);

        const currentIds = new Set<string>(
          (conversationLabelsData.labels || []).map((l: Label) => l.id),
        );
        setSelectedLabelIds(currentIds);
        setOriginalLabelIds(new Set(currentIds));
      } catch (err) {
        console.error("Error fetching labels:", err);
        setError(err instanceof Error ? err.message : "Failed to load labels");
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [conversationId]);

  // Toggle label selection
  const toggleLabel = useCallback((labelId: string) => {
    setSelectedLabelIds((prev) => {
      const next = new Set(prev);
      if (next.has(labelId)) {
        next.delete(labelId);
      } else {
        next.add(labelId);
      }
      return next;
    });
  }, []);

  // Save changes
  const handleSave = async () => {
    // Check if anything changed
    const hasChanges =
      selectedLabelIds.size !== originalLabelIds.size ||
      [...selectedLabelIds].some((id) => !originalLabelIds.has(id));

    if (!hasChanges) {
      onClose();
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      const response = await fetch(
        `/api/conversations/${conversationId}/labels`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ labelIds: [...selectedLabelIds] }),
        },
      );

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to save labels");
      }

      onLabelsUpdated?.();
      onClose();
    } catch (err) {
      console.error("Error saving labels:", err);
      setError(err instanceof Error ? err.message : "Failed to save labels");
    } finally {
      setIsSaving(false);
    }
  };

  // Handle keyboard
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        e.stopPropagation();
        handleSave();
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [onClose, handleSave]);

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

      {/* Modal */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: -20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: -20 }}
        transition={{ duration: 0.15 }}
        className="absolute top-1/4 left-1/2 -translate-x-1/2 w-full max-w-sm z-50"
      >
        <div className="bg-card border border-border rounded-xl shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 border-b border-border flex items-center gap-2">
            <CuteTagIcon className="w-4 h-4 text-brand-400" />
            <h3 className="text-sm font-medium text-foreground">Add Labels</h3>
          </div>

          {/* Content */}
          <div className="p-4 max-h-64 overflow-y-auto">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <CuteRefreshIcon className="w-5 h-5 text-muted-foreground animate-spin" />
              </div>
            ) : error ? (
              <div className="text-center py-4">
                <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>
                <button
                  onClick={() => window.location.reload()}
                  className="mt-2 text-xs text-muted-foreground hover:text-foreground underline"
                >
                  Try again
                </button>
              </div>
            ) : allLabels.length === 0 ? (
              <div className="text-center py-6">
                <p className="text-muted-foreground text-sm">No labels yet</p>
                <p className="text-muted-foreground text-xs mt-1">
                  Create labels in Settings → Labels
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                {allLabels.map((label) => {
                  const isSelected = selectedLabelIds.has(label.id);
                  return (
                    <button
                      key={label.id}
                      onClick={() => toggleLabel(label.id)}
                      className={`w-full px-3 py-2 rounded-lg flex items-center gap-3 transition-colors ${
                        isSelected
                          ? "bg-brand-500/20 text-foreground"
                          : "text-muted-foreground hover:bg-accent/50 hover:text-foreground"
                      }`}
                    >
                      {/* Checkbox */}
                      <div
                        className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                          isSelected
                            ? "bg-brand-500 border-brand-500"
                            : "border-input"
                        }`}
                      >
                        {isSelected && (
                          <svg
                            className="w-3 h-3 text-white"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={3}
                              d="M5 13l4 4L19 7"
                            />
                          </svg>
                        )}
                      </div>

                      {/* Color dot */}
                      <span
                        className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                        style={{ backgroundColor: label.color || "#6b7280" }}
                      />

                      {/* Label name */}
                      <span className="text-sm flex-1 text-left">
                        {label.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="px-4 py-3 border-t border-border flex items-center justify-between">
            <span className="text-[10px] text-muted-foreground">
              <kbd className="px-1 py-0.5 rounded bg-muted">⌘ Enter</kbd> to
              save
            </span>
            <div className="flex gap-2">
              <button
                onClick={onClose}
                className="px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={isSaving || isLoading}
                className="px-3 py-1.5 text-xs bg-brand-500 hover:bg-brand-600 text-white rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
              >
                {isSaving && (
                  <CuteRefreshIcon className="w-3 h-3 animate-spin" />
                )}
                {isSaving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </>
  );
}
