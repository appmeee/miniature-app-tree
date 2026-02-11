"use client";

/**
 * Email Comments Panel
 *
 * A sidebar for team discussions on shared email threads.
 * Designed to work alongside email-reader-concept.tsx.
 *
 * Features:
 * - @mention autocomplete for team members
 * - Threaded replies
 * - Reference specific parts of the email
 * - Real-time updates
 */

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslation } from "@/lib/i18n/context";
import {
  MessageSquare,
  Send,
  Reply,
  MoreHorizontal,
  Pencil,
  Trash2,
  X,
  AtSign,
  ChevronDown,
  ChevronUp,
  Loader2,
  Clock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface TeamMember {
  id: string;
  name: string;
  email: string;
  avatar?: string;
}

interface Comment {
  id: string;
  content: string;
  createdAt: string;
  updatedAt?: string;
  author: TeamMember;
  mentions: string[];
  parentId: string | null;
  replies?: Comment[];
}

interface EmailCommentsPanelProps {
  emailId: string;
  threadId?: string;
  shareUrl?: string;
  isOpen: boolean;
  onClose: () => void;
  currentUserId: string;
  teamMembers: TeamMember[];
  className?: string;
}

export function EmailCommentsPanel({
  emailId,
  threadId,
  shareUrl,
  isOpen,
  onClose,
  currentUserId,
  teamMembers,
  className,
}: EmailCommentsPanelProps) {
  const { t } = useTranslation();
  const [comments, setComments] = useState<Comment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [newComment, setNewComment] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");

  // Mention autocomplete state
  const [showMentions, setShowMentions] = useState(false);
  const [mentionQuery, setMentionQuery] = useState("");
  const [mentionIndex, setMentionIndex] = useState(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const mentionTriggerPosition = useRef<number | null>(null);

  // Filter team members based on mention query
  const filteredMembers = useMemo(() => {
    if (!mentionQuery) return teamMembers;
    const query = mentionQuery.toLowerCase();
    return teamMembers.filter(
      (m) =>
        m.name.toLowerCase().includes(query) ||
        m.email.toLowerCase().includes(query),
    );
  }, [teamMembers, mentionQuery]);

  // Fetch comments
  const fetchComments = useCallback(async () => {
    if (!shareUrl) return;
    setIsLoading(true);
    try {
      const res = await fetch(`/api/shared/${shareUrl}/comments`);
      if (res.ok) {
        const data = await res.json();
        setComments(data.comments || []);
      }
    } catch (error) {
      console.error("Failed to fetch comments:", error);
    } finally {
      setIsLoading(false);
    }
  }, [shareUrl]);

  useEffect(() => {
    if (isOpen && shareUrl) {
      fetchComments();
    }
  }, [isOpen, shareUrl, fetchComments]);

  // Handle mention input
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    const cursorPos = e.target.selectionStart;

    setNewComment(value);

    // Check for @ trigger
    const textBeforeCursor = value.slice(0, cursorPos);
    const lastAtIndex = textBeforeCursor.lastIndexOf("@");

    if (lastAtIndex !== -1) {
      const textAfterAt = textBeforeCursor.slice(lastAtIndex + 1);
      // Check if we're in a mention (no spaces after @)
      if (!textAfterAt.includes(" ")) {
        setShowMentions(true);
        setMentionQuery(textAfterAt);
        mentionTriggerPosition.current = lastAtIndex;
        setMentionIndex(0);
        return;
      }
    }

    setShowMentions(false);
    setMentionQuery("");
    mentionTriggerPosition.current = null;
  };

  // Handle mention selection
  const selectMention = (member: TeamMember) => {
    if (mentionTriggerPosition.current === null) return;

    const before = newComment.slice(0, mentionTriggerPosition.current);
    const cursorPos = inputRef.current?.selectionStart || newComment.length;
    const after = newComment.slice(cursorPos);

    const mentionText = member.name.includes(" ")
      ? `@"${member.name}" `
      : `@${member.name} `;

    setNewComment(before + mentionText + after);
    setShowMentions(false);
    setMentionQuery("");
    mentionTriggerPosition.current = null;

    // Refocus input
    setTimeout(() => {
      inputRef.current?.focus();
      const newCursorPos = before.length + mentionText.length;
      inputRef.current?.setSelectionRange(newCursorPos, newCursorPos);
    }, 0);
  };

  // Handle keyboard navigation in mention list
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showMentions) {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        handleSubmit();
      }
      return;
    }

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        setMentionIndex((i) => Math.min(i + 1, filteredMembers.length - 1));
        break;
      case "ArrowUp":
        e.preventDefault();
        setMentionIndex((i) => Math.max(i - 1, 0));
        break;
      case "Enter":
      case "Tab":
        e.preventDefault();
        if (filteredMembers[mentionIndex]) {
          selectMention(filteredMembers[mentionIndex]);
        }
        break;
      case "Escape":
        e.preventDefault();
        setShowMentions(false);
        break;
    }
  };

  // Submit comment
  const handleSubmit = async () => {
    if (!newComment.trim() || isSubmitting || !shareUrl) return;

    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/shared/${shareUrl}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: newComment.trim(),
          parentId: replyingTo,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (replyingTo) {
          // Add as reply
          setComments((prev) =>
            prev.map((c) => {
              if (c.id === replyingTo) {
                return { ...c, replies: [...(c.replies || []), data.comment] };
              }
              return c;
            }),
          );
        } else {
          // Add as top-level comment
          setComments((prev) => [data.comment, ...prev]);
        }
        setNewComment("");
        setReplyingTo(null);
      }
    } catch (error) {
      console.error("Failed to post comment:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Edit comment
  const handleEdit = async (commentId: string) => {
    if (!editContent.trim() || !shareUrl) return;

    try {
      const res = await fetch(`/api/shared/${shareUrl}/comments/${commentId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: editContent.trim() }),
      });

      if (res.ok) {
        const data = await res.json();
        setComments((prev) =>
          prev.map((c) => (c.id === commentId ? data.comment : c)),
        );
        setEditingId(null);
        setEditContent("");
      }
    } catch (error) {
      console.error("Failed to edit comment:", error);
    }
  };

  // Delete comment
  const handleDelete = async (commentId: string) => {
    if (!shareUrl) return;

    try {
      const res = await fetch(`/api/shared/${shareUrl}/comments/${commentId}`, {
        method: "DELETE",
      });

      if (res.ok) {
        setComments((prev) => prev.filter((c) => c.id !== commentId));
      }
    } catch (error) {
      console.error("Failed to delete comment:", error);
    }
  };

  // Render mention-highlighted content
  const renderContent = (content: string) => {
    const mentionRegex = /@([a-zA-Z0-9_]+|"[^"]+")(?:\s|$|[.,!?])/g;
    const parts = [];
    let lastIndex = 0;
    let match;

    while ((match = mentionRegex.exec(content)) !== null) {
      if (match.index > lastIndex) {
        parts.push(content.slice(lastIndex, match.index));
      }
      const mention = match[1].replace(/"/g, "");
      parts.push(
        <span
          key={match.index}
          className="text-brand-600 dark:text-brand-400 font-medium"
        >
          @{mention}
        </span>,
      );
      lastIndex = match.index + match[0].length - 1;
    }

    if (lastIndex < content.length) {
      parts.push(content.slice(lastIndex));
    }

    return parts;
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ x: 320, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 320, opacity: 0 }}
          transition={{ type: "spring", damping: 25, stiffness: 300 }}
          className={cn(
            "fixed top-0 right-0 bottom-0 w-80 z-40",
            "bg-white dark:bg-zinc-900 border-l border-gray-200 dark:border-zinc-800",
            "flex flex-col shadow-xl",
            className,
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-brand-500" />
              <h3 className="text-sm font-semibold text-gray-900 dark:text-zinc-200">
                {t("email.comments.teamDiscussion")}
              </h3>
              <span className="text-xs text-gray-500 dark:text-zinc-500 bg-gray-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded-full">
                {comments.length}
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 rounded-md text-gray-500 dark:text-zinc-500 hover:text-gray-700 dark:hover:text-zinc-300 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Comments list */}
          <div className="flex-1 overflow-y-auto px-4 py-3 space-y-4">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-6 h-6 text-brand-500 animate-spin" />
              </div>
            ) : comments.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="w-12 h-12 rounded-xl bg-gray-100 dark:bg-zinc-800 flex items-center justify-center mb-3">
                  <MessageSquare className="w-6 h-6 text-gray-400 dark:text-zinc-600" />
                </div>
                <p className="text-sm text-gray-500 dark:text-zinc-500">
                  {t("email.comments.noCommentsYet")}
                </p>
                <p className="text-xs text-gray-400 dark:text-zinc-600 mt-1">
                  {t("email.comments.beFirstToDiscuss")}
                </p>
              </div>
            ) : (
              <AnimatePresence mode="popLayout">
                {comments.map((comment) => (
                  <CommentItem
                    key={comment.id}
                    comment={comment}
                    currentUserId={currentUserId}
                    onReply={() => {
                      setReplyingTo(comment.id);
                      inputRef.current?.focus();
                    }}
                    onEdit={(id, content) => {
                      setEditingId(id);
                      setEditContent(content);
                    }}
                    onDelete={handleDelete}
                    editingId={editingId}
                    editContent={editContent}
                    setEditContent={setEditContent}
                    onSaveEdit={handleEdit}
                    onCancelEdit={() => {
                      setEditingId(null);
                      setEditContent("");
                    }}
                    renderContent={renderContent}
                  />
                ))}
              </AnimatePresence>
            )}
          </div>

          {/* Reply indicator */}
          {replyingTo && (
            <div className="px-4 py-2 bg-brand-50 dark:bg-brand-500/10 border-t border-brand-200 dark:border-brand-500/20">
              <div className="flex items-center justify-between">
                <span className="text-xs text-brand-600 dark:text-brand-400 flex items-center gap-1">
                  <Reply className="w-3 h-3" />
                  {t("email.comments.replyingToComment")}
                </span>
                <button
                  onClick={() => setReplyingTo(null)}
                  className="text-xs text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300"
                >
                  {t("common.cancel")}
                </button>
              </div>
            </div>
          )}

          {/* Input area */}
          <div className="relative border-t border-gray-200 dark:border-zinc-800 p-3">
            {/* Mention autocomplete popover */}
            <AnimatePresence>
              {showMentions && filteredMembers.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className={cn(
                    "absolute bottom-full left-3 right-3 mb-2",
                    "bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-lg shadow-lg",
                    "max-h-48 overflow-y-auto",
                  )}
                >
                  {filteredMembers.map((member, index) => (
                    <button
                      key={member.id}
                      onClick={() => selectMention(member)}
                      className={cn(
                        "w-full flex items-center gap-2 px-3 py-2 text-left",
                        "hover:bg-gray-100 dark:hover:bg-zinc-700 transition-colors",
                        index === mentionIndex &&
                          "bg-gray-100 dark:bg-zinc-700",
                      )}
                    >
                      <div className="w-6 h-6 rounded-full bg-brand-100 dark:bg-brand-500/20 flex items-center justify-center text-xs font-medium text-brand-600 dark:text-brand-400">
                        {member.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-gray-900 dark:text-zinc-200 truncate">
                          {member.name}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-zinc-500 truncate">
                          {member.email}
                        </p>
                      </div>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex items-end gap-2">
              <div className="flex-1 relative">
                <textarea
                  ref={inputRef}
                  value={newComment}
                  onChange={handleInputChange}
                  onKeyDown={handleKeyDown}
                  placeholder={t("email.comments.addComment")}
                  rows={2}
                  className={cn(
                    "w-full px-3 py-2 rounded-lg resize-none",
                    "bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700",
                    "text-sm text-gray-900 dark:text-zinc-200 placeholder:text-gray-500 dark:placeholder:text-zinc-500",
                    "focus:outline-none focus:border-brand-500 dark:focus:border-brand-500/50 focus:ring-1 focus:ring-brand-500/20",
                    "transition-colors",
                  )}
                />
                <div className="absolute bottom-2 right-2 flex items-center gap-1">
                  <button
                    onClick={() => {
                      const cursorPos =
                        inputRef.current?.selectionStart || newComment.length;
                      const before = newComment.slice(0, cursorPos);
                      const after = newComment.slice(cursorPos);
                      setNewComment(before + "@" + after);
                      setShowMentions(true);
                      mentionTriggerPosition.current = cursorPos;
                      setTimeout(() => {
                        inputRef.current?.focus();
                        inputRef.current?.setSelectionRange(
                          cursorPos + 1,
                          cursorPos + 1,
                        );
                      }, 0);
                    }}
                    className="p-1 rounded text-gray-400 dark:text-zinc-500 hover:text-brand-500 dark:hover:text-brand-400 transition-colors"
                    title={t("email.comments.mentionSomeone")}
                  >
                    <AtSign className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <motion.button
                onClick={handleSubmit}
                disabled={!newComment.trim() || isSubmitting}
                className={cn(
                  "flex items-center justify-center w-9 h-9 rounded-lg",
                  "bg-brand-500 hover:bg-brand-600 text-white",
                  "disabled:opacity-50 disabled:cursor-not-allowed",
                  "transition-colors",
                )}
                whileHover={{ scale: isSubmitting ? 1 : 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </motion.button>
            </div>
            <p className="text-[10px] text-gray-400 dark:text-zinc-600 mt-1.5">
              <kbd className="px-1 py-0.5 rounded bg-gray-100 dark:bg-zinc-800 font-mono">
                Cmd+Enter
              </kbd>{" "}
              {t("email.comments.toSend")}
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface CommentItemProps {
  comment: Comment;
  currentUserId: string;
  onReply: () => void;
  onEdit: (id: string, content: string) => void;
  onDelete: (id: string) => void;
  editingId: string | null;
  editContent: string;
  setEditContent: (content: string) => void;
  onSaveEdit: (id: string) => void;
  onCancelEdit: () => void;
  renderContent: (content: string) => React.ReactNode;
  isReply?: boolean;
}

function CommentItem({
  comment,
  currentUserId,
  onReply,
  onEdit,
  onDelete,
  editingId,
  editContent,
  setEditContent,
  onSaveEdit,
  onCancelEdit,
  renderContent,
  isReply = false,
}: CommentItemProps) {
  const { t } = useTranslation();
  const [showReplies, setShowReplies] = useState(true);
  const isAuthor = comment.author.id === currentUserId;
  const isEditing = editingId === comment.id;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className={cn(
        "group",
        isReply && "ml-6 pl-3 border-l-2 border-gray-200 dark:border-zinc-700",
      )}
    >
      {/* Comment header */}
      <div className="flex items-start gap-2">
        <div className="w-7 h-7 rounded-full bg-brand-100 dark:bg-brand-500/20 flex items-center justify-center text-xs font-medium text-brand-600 dark:text-brand-400 flex-shrink-0">
          {comment.author.name.charAt(0).toUpperCase()}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-900 dark:text-zinc-200 truncate">
              {comment.author.name}
            </span>
            <span className="text-[10px] text-gray-400 dark:text-zinc-600 flex items-center gap-0.5">
              <Clock className="w-2.5 h-2.5" />
              {formatDistanceToNow(new Date(comment.createdAt), {
                addSuffix: true,
              })}
            </span>
            {comment.updatedAt && (
              <span className="text-[10px] text-gray-400 dark:text-zinc-600">
                {t("email.comments.edited")}
              </span>
            )}
          </div>

          {/* Content */}
          {isEditing ? (
            <div className="mt-1 space-y-2">
              <textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                className={cn(
                  "w-full px-2 py-1.5 rounded text-sm resize-none",
                  "bg-gray-50 dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700",
                  "text-gray-900 dark:text-zinc-200",
                  "focus:outline-none focus:border-brand-500",
                )}
                rows={2}
              />
              <div className="flex gap-2">
                <button
                  onClick={() => onSaveEdit(comment.id)}
                  className="text-xs text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300"
                >
                  {t("email.comments.save")}
                </button>
                <button
                  onClick={onCancelEdit}
                  className="text-xs text-gray-500 dark:text-zinc-500 hover:text-gray-700 dark:hover:text-zinc-300"
                >
                  {t("common.cancel")}
                </button>
              </div>
            </div>
          ) : (
            <p className="mt-0.5 text-sm text-gray-700 dark:text-zinc-300 whitespace-pre-wrap">
              {renderContent(comment.content)}
            </p>
          )}

          {/* Actions */}
          {!isEditing && (
            <div className="flex items-center gap-2 mt-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
              {!isReply && (
                <button
                  onClick={onReply}
                  className="text-[11px] text-gray-500 dark:text-zinc-500 hover:text-brand-500 dark:hover:text-brand-400 flex items-center gap-0.5"
                >
                  <Reply className="w-3 h-3" />
                  {t("email.comments.reply")}
                </button>
              )}

              {isAuthor && (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button className="text-gray-400 dark:text-zinc-500 hover:text-gray-600 dark:hover:text-zinc-300 p-0.5">
                      <MoreHorizontal className="w-3.5 h-3.5" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="w-28">
                    <DropdownMenuItem
                      onClick={() => onEdit(comment.id, comment.content)}
                      className="text-xs"
                    >
                      <Pencil className="w-3 h-3 mr-1.5" />
                      {t("email.comments.edit")}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => onDelete(comment.id)}
                      className="text-xs text-red-600 dark:text-red-400 focus:text-red-600"
                    >
                      <Trash2 className="w-3 h-3 mr-1.5" />
                      {t("common.delete")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Replies */}
      {comment.replies && comment.replies.length > 0 && (
        <div className="mt-2">
          <button
            onClick={() => setShowReplies(!showReplies)}
            className="flex items-center gap-1 text-xs text-gray-500 dark:text-zinc-500 hover:text-gray-700 dark:hover:text-zinc-300 mb-2"
          >
            {showReplies ? (
              <ChevronUp className="w-3 h-3" />
            ) : (
              <ChevronDown className="w-3 h-3" />
            )}
            {comment.replies.length === 1
              ? t("email.comments.replySingular")
              : t("email.comments.replies", { count: comment.replies.length })}
          </button>

          <AnimatePresence>
            {showReplies && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="space-y-3 overflow-hidden"
              >
                {comment.replies.map((reply) => (
                  <CommentItem
                    key={reply.id}
                    comment={reply}
                    currentUserId={currentUserId}
                    onReply={onReply}
                    onEdit={onEdit}
                    onDelete={onDelete}
                    editingId={editingId}
                    editContent={editContent}
                    setEditContent={setEditContent}
                    onSaveEdit={onSaveEdit}
                    onCancelEdit={onCancelEdit}
                    renderContent={renderContent}
                    isReply
                  />
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  );
}

// Hook for managing email comments
export function useEmailComments(shareUrl: string | undefined) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const fetchComments = useCallback(async () => {
    if (!shareUrl) return;
    setIsLoading(true);
    try {
      const res = await fetch(`/api/shared/${shareUrl}/comments`);
      if (res.ok) {
        const data = await res.json();
        setComments(data.comments || []);
      }
    } catch (error) {
      console.error("Failed to fetch comments:", error);
    } finally {
      setIsLoading(false);
    }
  }, [shareUrl]);

  const addComment = useCallback(
    async (content: string, parentId?: string | null) => {
      if (!shareUrl) return null;
      try {
        const res = await fetch(`/api/shared/${shareUrl}/comments`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ content, parentId }),
        });
        if (res.ok) {
          const data = await res.json();
          await fetchComments();
          return data.comment;
        }
      } catch (error) {
        console.error("Failed to add comment:", error);
      }
      return null;
    },
    [shareUrl, fetchComments],
  );

  return { comments, isLoading, fetchComments, addComment };
}
