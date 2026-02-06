"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslation } from "@/lib/i18n/context";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Users,
  MessageCircle,
  CheckCheck,
  Send,
  Plus,
  Trash2,
} from "lucide-react";
import type { SharedDraftWithComments } from "@/lib/email/shared-drafts";
import type { DraftStatus } from "@prisma/client";

interface SharedDraftPanelProps {
  draft: SharedDraftWithComments;
  onAddReviewer?: (reviewerId: string) => void;
  onComment?: (content: string, lineNumber?: number) => void;
  onDeleteComment?: (commentId: string) => void;
  onSubmitReview?: () => void;
  onApprove?: () => void;
  className?: string;
}

export function SharedDraftPanel({
  draft,
  onAddReviewer,
  onComment,
  onDeleteComment,
  onSubmitReview,
  onApprove,
  className = "",
}: SharedDraftPanelProps) {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = React.useState<"reviewers" | "comments">(
    "reviewers",
  );
  const [newComment, setNewComment] = React.useState("");
  const [newReviewerId, setNewReviewerId] = React.useState("");

  const handleAddReviewer = () => {
    if (newReviewerId && onAddReviewer) {
      onAddReviewer(newReviewerId);
      setNewReviewerId("");
    }
  };

  const handleSubmitComment = () => {
    if (newComment.trim() && onComment) {
      onComment(newComment.trim());
      setNewComment("");
    }
  };

  const getStatusColor = (status: DraftStatus) => {
    switch (status) {
      case "DRAFT":
        return "bg-slate-500";
      case "REVIEWING":
        return "bg-amber-500";
      case "APPROVED":
        return "bg-emerald-500";
      case "SENT":
        return "bg-blue-500";
      default:
        return "bg-slate-500";
    }
  };

  const getStatusLabel = (status: DraftStatus) => {
    switch (status) {
      case "DRAFT":
        return t("email.sharedDraft.status.draft");
      case "REVIEWING":
        return t("email.sharedDraft.status.reviewing");
      case "APPROVED":
        return t("email.sharedDraft.status.approved");
      case "SENT":
        return t("email.sharedDraft.status.sent");
      default:
        return status;
    }
  };

  return (
    <div
      className={`flex flex-col border-l bg-background ${className}`}
      style={{ width: "320px" }}
    >
      {/* Header */}
      <div className="p-4 border-b">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-sm">
            {t("email.sharedDraft.title")}
          </h3>
          <Badge
            variant="secondary"
            className={`${getStatusColor(draft.status)} text-white text-xs`}
          >
            {getStatusLabel(draft.status)}
          </Badge>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2">
          {draft.status === "DRAFT" && onSubmitReview && (
            <Button
              size="sm"
              variant="outline"
              onClick={onSubmitReview}
              className="flex-1"
            >
              <Send className="w-3.5 h-3.5 mr-1.5" />
              {t("email.sharedDraft.submitForReview")}
            </Button>
          )}
          {draft.status === "REVIEWING" && onApprove && (
            <Button size="sm" onClick={onApprove} className="flex-1">
              <CheckCheck className="w-3.5 h-3.5 mr-1.5" />
              {t("email.sharedDraft.approve")}
            </Button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b">
        <button
          onClick={() => setActiveTab("reviewers")}
          className={`flex-1 py-2 px-3 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
            activeTab === "reviewers"
              ? "text-primary border-b-2 border-primary"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          {t("email.sharedDraft.reviewersCount", {
            count: draft.reviewers.length,
          })}
        </button>
        <button
          onClick={() => setActiveTab("comments")}
          className={`flex-1 py-2 px-3 text-xs font-medium flex items-center justify-center gap-1.5 transition-colors ${
            activeTab === "comments"
              ? "text-primary border-b-2 border-primary"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          <MessageCircle className="w-3.5 h-3.5" />
          {t("email.sharedDraft.comments")} ({draft.comments.length})
        </button>
      </div>

      {/* Content */}
      <ScrollArea className="flex-1">
        <AnimatePresence mode="wait">
          {activeTab === "reviewers" && (
            <motion.div
              key="reviewers"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              className="p-4 space-y-4"
            >
              {/* Author */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground">
                  {t("email.sharedDraft.author")}
                </label>
                <div className="flex items-center gap-3 p-2 rounded-lg bg-muted/50">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="text-xs">
                      {(draft.author.name || "U").charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {draft.author.name || t("email.sharedDraft.unknown")}
                    </p>
                    <p className="text-xs text-muted-foreground truncate">
                      {draft.author.email}
                    </p>
                  </div>
                  <Badge variant="secondary" className="text-xs">
                    {t("email.sharedDraft.author")}
                  </Badge>
                </div>
              </div>

              {/* Add Reviewer */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground">
                  {t("email.sharedDraft.addReviewer")}
                </label>
                <div className="flex gap-2">
                  <Input
                    type="text"
                    placeholder={t("email.sharedDraft.userIdPlaceholder")}
                    value={newReviewerId}
                    onChange={(e) => setNewReviewerId(e.target.value)}
                    className="flex-1 h-8 text-sm"
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={handleAddReviewer}
                    className="h-8 w-8"
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </div>

              {/* Reviewers List */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground">
                  {t("email.sharedDraft.reviewersCount", {
                    count: draft.reviewers.length,
                  })}
                </label>
                {draft.reviewers.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-4">
                    {t("email.sharedDraft.noReviewersYet")}
                  </p>
                ) : (
                  <div className="space-y-1">
                    {draft.reviewers.map((reviewerId) => (
                      <div
                        key={reviewerId}
                        className="flex items-center gap-2 p-2 rounded bg-muted/30"
                      >
                        <Avatar className="h-6 w-6">
                          <AvatarFallback className="text-[10px]">
                            {reviewerId.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-xs truncate flex-1">
                          {reviewerId}
                        </span>
                        <Badge variant="secondary" className="text-[10px]">
                          {t("email.sharedDraft.reviewer")}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {activeTab === "comments" && (
            <motion.div
              key="comments"
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              className="p-4 space-y-4"
            >
              {/* Add Comment */}
              <div className="space-y-2">
                <Textarea
                  placeholder={t("email.sharedDraft.addCommentPlaceholder")}
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  className="min-h-[80px] text-sm resize-none"
                />
                <Button
                  size="sm"
                  onClick={handleSubmitComment}
                  disabled={!newComment.trim()}
                >
                  <MessageCircle className="w-3.5 h-3.5 mr-1.5" />
                  {t("email.sharedDraft.addComment")}
                </Button>
              </div>

              {/* Comments List */}
              <div className="space-y-3">
                {draft.comments.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-4">
                    {t("email.sharedDraft.noCommentsYet")}
                  </p>
                ) : (
                  draft.comments.map((comment) => (
                    <div key={comment.id} className="rounded-lg border p-3">
                      <div className="flex items-start gap-2">
                        <Avatar className="h-6 w-6">
                          <AvatarFallback className="text-xs">
                            {(comment.author.name || "U")
                              .charAt(0)
                              .toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium">
                              {comment.author.name ||
                                t("email.sharedDraft.unknown")}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {new Date(comment.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                          <p className="text-sm mt-1">{comment.content}</p>
                          {comment.lineNumber && (
                            <p className="text-xs text-muted-foreground mt-1">
                              {t("email.sharedDraft.line", {
                                number: comment.lineNumber,
                              })}
                            </p>
                          )}
                        </div>
                        {onDeleteComment && (
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => onDeleteComment(comment.id)}
                            className="h-6 w-6"
                          >
                            <Trash2 className="w-3 h-3" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </ScrollArea>
    </div>
  );
}

// Hook for shared draft operations
export function useSharedDraft(draftId: string) {
  const [draft, setDraft] = React.useState<SharedDraftWithComments | null>(
    null,
  );
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const fetchDraft = React.useCallback(async () => {
    try {
      const response = await fetch(`/api/drafts/shared/${draftId}`);
      if (!response.ok) throw new Error("Failed to fetch draft");
      const data = await response.json();
      setDraft(data.draft);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch draft");
    } finally {
      setLoading(false);
    }
  }, [draftId]);

  React.useEffect(() => {
    fetchDraft();
  }, [fetchDraft]);

  const addReviewer = async (reviewerId: string) => {
    try {
      const response = await fetch(`/api/drafts/shared/${draftId}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reviewerIds: [reviewerId] }),
      });
      if (!response.ok) throw new Error("Failed to add reviewer");
      await fetchDraft();
    } catch (err) {
      throw err;
    }
  };

  const addComment = async (content: string, lineNumber?: number) => {
    try {
      const response = await fetch(`/api/drafts/shared/${draftId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, lineNumber }),
      });
      if (!response.ok) throw new Error("Failed to add comment");
      await fetchDraft();
    } catch (err) {
      throw err;
    }
  };

  const deleteComment = async (commentId: string) => {
    try {
      const response = await fetch(
        `/api/drafts/shared/${draftId}/comments/${commentId}`,
        {
          method: "DELETE",
        },
      );
      if (!response.ok) throw new Error("Failed to delete comment");
      await fetchDraft();
    } catch (err) {
      throw err;
    }
  };

  const submitForReview = async () => {
    try {
      const response = await fetch(`/api/drafts/shared/${draftId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "submit_review" }),
      });
      if (!response.ok) throw new Error("Failed to submit for review");
      await fetchDraft();
    } catch (err) {
      throw err;
    }
  };

  const approve = async () => {
    try {
      const response = await fetch(`/api/drafts/shared/${draftId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve" }),
      });
      if (!response.ok) throw new Error("Failed to approve");
      await fetchDraft();
    } catch (err) {
      throw err;
    }
  };

  return {
    draft,
    loading,
    error,
    refresh: fetchDraft,
    addReviewer,
    addComment,
    deleteComment,
    submitForReview,
    approve,
  };
}
