"use client";

/**
 * Drafts List Component
 *
 * Displays a list of saved email drafts with options to edit or delete.
 * Follows the editorial/magazine aesthetic of the email reader.
 */

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";
import { FileText, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/context";

interface Draft {
  id: string;
  to: string;
  cc?: string;
  bcc?: string;
  subject: string;
  body: string;
  htmlBody?: string;
  createdAt: string;
  updatedAt: string;
}

interface DraftsListProps {
  onEditDraft: (draft: Draft) => void;
  className?: string;
}

export function DraftsList({ onEditDraft, className }: DraftsListProps) {
  const { t } = useTranslation();
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchDrafts = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);
      const response = await fetch("/api/drafts");
      if (!response.ok) {
        throw new Error("Failed to fetch drafts");
      }
      const data = await response.json();
      setDrafts(data.drafts || []);
    } catch (err) {
      console.error("Failed to fetch drafts:", err);
      setError(err instanceof Error ? err.message : "Failed to load drafts");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDrafts();
  }, [fetchDrafts]);

  const handleDelete = async (draftId: string) => {
    if (deletingId) return;
    setDeletingId(draftId);
    setError(null);
    try {
      const response = await fetch(`/api/drafts/${draftId}`, {
        method: "DELETE",
      });
      if (response.ok) {
        setDrafts((prev) => prev.filter((d) => d.id !== draftId));
      } else {
        const data = await response.json().catch(() => ({}));
        setError(data.error || "Failed to delete draft");
      }
    } catch (err) {
      console.error("Failed to delete draft:", err);
      setError(err instanceof Error ? err.message : "Failed to delete draft");
    } finally {
      setDeletingId(null);
    }
  };

  const getRecipientPreview = (draft: Draft): string => {
    if (!draft.to) return "";
    const emails = draft.to.split(",").map((e) => e.trim());
    if (emails.length === 1) return emails[0];
    return `${emails[0]} +${emails.length - 1}`;
  };

  const formatDate = (dateStr: string): string => {
    try {
      const date = new Date(dateStr);
      if (isNaN(date.getTime())) return "";
      return format(date, "MMM d");
    } catch {
      return "";
    }
  };

  if (isLoading) {
    return (
      <div className={cn("flex items-center justify-center py-12", className)}>
        <div className="w-5 h-5 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div
        className={cn(
          "text-center py-8 text-sm text-red-500 dark:text-red-400",
          className,
        )}
      >
        {error}
      </div>
    );
  }

  if (drafts.length === 0) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center py-12 text-center",
          className,
        )}
      >
        <FileText className="w-10 h-10 text-gray-300 dark:text-white/20 mb-3" />
        <p className="text-sm text-gray-500 dark:text-white/40">
          {t("email.compose.noDrafts")}
        </p>
      </div>
    );
  }

  return (
    <div className={cn("space-y-1", className)}>
      <div className="px-4 py-2 border-b border-gray-200 dark:border-white/10">
        <h3 className="text-sm font-medium text-gray-900 dark:text-white">
          {t("email.compose.drafts")}
        </h3>
      </div>
      <AnimatePresence mode="popLayout">
        {drafts.map((draft) => (
          <motion.div
            key={draft.id}
            layout
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, x: -20 }}
            transition={{ duration: 0.2 }}
            className="group relative"
          >
            <button
              onClick={() => onEditDraft(draft)}
              className="w-full px-4 py-3 text-left hover:bg-gray-50 dark:hover:bg-white/[0.02] transition-colors border-b border-gray-100 dark:border-white/5"
              title={t("email.compose.editDraft")}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  {/* Subject */}
                  <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                    {draft.subject || "(No subject)"}
                  </p>
                  {/* Recipient preview */}
                  {draft.to && (
                    <p className="text-xs text-gray-500 dark:text-white/40 truncate mt-0.5">
                      To: {getRecipientPreview(draft)}
                    </p>
                  )}
                  {/* Body preview */}
                  <p className="text-xs text-gray-400 dark:text-white/30 truncate mt-1 line-clamp-1">
                    {draft.body?.replace(/<[^>]*>/g, "").slice(0, 100) ||
                      "(No content)"}
                  </p>
                </div>
                {/* Date */}
                <span className="text-[10px] text-gray-400 dark:text-white/30 font-mono shrink-0">
                  {formatDate(draft.updatedAt)}
                </span>
              </div>
            </button>

            {/* Delete button - appears on hover */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleDelete(draft.id);
              }}
              disabled={deletingId === draft.id}
              className={cn(
                "absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md",
                "opacity-0 group-hover:opacity-100 transition-opacity",
                "text-gray-400 hover:text-red-500 dark:text-white/30 dark:hover:text-red-400",
                "hover:bg-red-50 dark:hover:bg-red-500/10",
                deletingId === draft.id && "opacity-100",
              )}
              title={t("email.compose.deleteDraft")}
            >
              {deletingId === draft.id ? (
                <div className="w-4 h-4 border-2 border-red-500 border-t-transparent rounded-full animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4" />
              )}
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
