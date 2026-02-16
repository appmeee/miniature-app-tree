"use client";

/**
 * Email Detail Components
 *
 * Reading pane with threaded message support and reply functionality.
 * Uses IBM Plex Serif for content, editorial-style typography.
 *
 * Security: HTML content is sanitized with DOMPurify before rendering.
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { format } from "date-fns";
import DOMPurify from "dompurify";
import { cn, isHtmlContent } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/context";
import { isOverlayOpen } from "@/hooks/use-keyboard-shortcuts";
import {
  CuteReplyIcon,
  CuteReplyAllIcon,
  CuteForwardIcon,
  CuteArchiveIcon,
  CutePaperclipIcon,
  CuteSparklesIcon,
} from "@/components/icons/cute-icons-content";
import {
  CuteTrashIcon,
  CuteArrowLeftIcon,
} from "@/components/icons/cute-icons-core";
import { CuteStarIcon } from "@/components/icons/cute-icons-status";
import { toast } from "sonner";
import type {
  EmailThread,
  EmailMessage,
  EmailAttachment,
  SendReplyParams,
} from "./types";
import { cleanEmailContent } from "./utils";
import { ActionButton, ReplyModeButton } from "./action-buttons";

const MAX_ATTACHMENT_SIZE = 25 * 1024 * 1024; // 25MB Gmail limit

function fileToBase64(file: File): Promise<EmailAttachment> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      // Strip the data URL prefix, keep raw base64
      const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
      resolve({ filename: file.name, mimeType: file.type || "application/octet-stream", data: base64 });
    };
    reader.onerror = () => reject(new Error(`Failed to read ${file.name}`));
    reader.readAsDataURL(file);
  });
}

interface EmailReaderProps {
  email: EmailThread;
  onClose: () => void;
  onStar: () => void;
  onArchive: () => void;
  onDelete: () => void;
  onSendReply?: (
    params: SendReplyParams,
  ) => Promise<{ success: boolean; error?: string }>;
  onAISmartReply?: () => Promise<string | null>;
}

export function EmailReader({
  email,
  onClose,
  onStar,
  onArchive,
  onDelete,
  onSendReply,
  onAISmartReply,
}: EmailReaderProps) {
  const { t } = useTranslation();
  const [isReplying, setIsReplying] = useState(false);
  const [replyMode, setReplyMode] = useState<"reply" | "reply-all" | "forward">(
    "reply",
  );
  const [replyText, setReplyText] = useState("");
  const [forwardTo, setForwardTo] = useState("");
  const [attachments, setAttachments] = useState<File[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const replyInputRef = useRef<HTMLTextAreaElement>(null);
  const forwardToRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAiReply = async () => {
    if (!onAISmartReply || isAiLoading) return;
    setIsAiLoading(true);
    try {
      const reply = await onAISmartReply();
      if (reply) {
        setReplyText(reply);
        replyInputRef.current?.focus();
      }
    } finally {
      setIsAiLoading(false);
    }
  };

  // Handle sending the reply
  const handleSend = async () => {
    if (!replyText.trim() || isSending) return;
    if (replyMode === "forward" && !forwardTo.trim()) {
      setSendError(t("email.reader.enterForwardRecipient"));
      return;
    }

    setSendError(null);

    if (!onSendReply) {
      setSendError(t("email.reader.sendFunctionalityNotConfigured"));
      return;
    }

    setIsSending(true);

    try {
      // Convert File objects to base64 for the API
      let serializedAttachments: EmailAttachment[] | undefined;
      if (attachments.length > 0) {
        serializedAttachments = await Promise.all(
          attachments.map(fileToBase64),
        );
      }

      const result = await onSendReply({
        emailId: email.id,
        threadId: email.threadId,
        messageId: email.messageId,
        platform: email.platform,
        body: replyText,
        mode: replyMode,
        forwardTo: replyMode === "forward" ? forwardTo.trim() : undefined,
        attachments: serializedAttachments,
      });

      if (result.success) {
        setReplyText("");
        setForwardTo("");
        setAttachments([]);
        setReplyMode("reply");
        setIsReplying(false);
      } else {
        setSendError(result.error || t("email.reader.failedToSendMessage"));
      }
    } catch (err) {
      setSendError(
        err instanceof Error
          ? err.message
          : t("email.reader.failedToSendMessage"),
      );
    } finally {
      setIsSending(false);
    }
  };

  // Handle file selection from input or drag-and-drop
  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    const newFiles = Array.from(files).filter(
      (f) => !attachments.some((a) => a.name === f.name && a.size === f.size),
    );
    // Validate individual file sizes
    for (const file of newFiles) {
      if (file.size > MAX_ATTACHMENT_SIZE) {
        toast.error(`${file.name} exceeds the 25MB attachment limit`);
        return;
      }
    }
    // Validate total size
    const totalSize =
      attachments.reduce((sum, f) => sum + f.size, 0) +
      newFiles.reduce((sum, f) => sum + f.size, 0);
    if (totalSize > MAX_ATTACHMENT_SIZE) {
      toast.error("Total attachment size exceeds the 25MB limit");
      return;
    }
    setAttachments((prev) => [...prev, ...newFiles]);
  };

  const removeAttachment = (index: number) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  // Drag-and-drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  // Handle keyboard shortcut for reply
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      )
        return;
      // Skip if any overlay (dialog, popover, menu) is open
      if (isOverlayOpen()) return;

      if (e.key === "r" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setReplyMode("reply");
        setIsReplying(true);
        setTimeout(() => replyInputRef.current?.focus(), 50);
      } else if (e.key === "a" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setReplyMode("reply-all");
        setIsReplying(true);
        setTimeout(() => replyInputRef.current?.focus(), 50);
      } else if (e.key === "f" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setReplyMode("forward");
        setIsReplying(true);
        setTimeout(() => forwardToRef.current?.focus(), 50);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Generate appropriate recipient label based on mode
  const getReplyRecipientLabel = () => {
    switch (replyMode) {
      case "reply":
        return t("email.reader.replyTo", { name: email.from.name });
      case "reply-all": {
        const recipients = [email.from.name];
        if (email.to) recipients.push(...email.to.slice(0, 2));
        if (email.cc) recipients.push(...email.cc.slice(0, 1));
        const displayRecipients = recipients.slice(0, 3).join(", ");
        const hasMore = recipients.length > 3;
        return t("email.reader.replyAllTo", {
          names: `${displayRecipients}${hasMore ? "..." : ""}`,
        });
      }
      case "forward":
        return t("email.reader.forwardTo");
      default:
        return "";
    }
  };

  return (
    <div className="h-full flex flex-col bg-[hsl(var(--card))]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 md:px-8 md:py-5 border-b border-[hsl(var(--border))]">
        <button
          onClick={onClose}
          className="flex items-center gap-2 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors text-sm font-mono"
        >
          <CuteArrowLeftIcon className="w-4 h-4" />
          {t("email.reader.back")}
        </button>

        <div className="flex items-center gap-1">
          <ActionButton
            icon={
              <CuteStarIcon
                className={cn(
                  "w-5 h-5",
                  email.isStarred &&
                    "fill-[hsl(var(--accent))] text-[hsl(var(--accent))]",
                )}
              />
            }
            label={t("email.reader.star")}
            shortcut="s"
            onClick={onStar}
          />
          <ActionButton
            icon={<CuteArchiveIcon className="w-5 h-5" />}
            label={t("email.reader.archive")}
            shortcut="e"
            onClick={onArchive}
          />
          <ActionButton
            icon={<CuteTrashIcon className="w-5 h-5" />}
            label={t("email.reader.delete")}
            shortcut="#"
            onClick={onDelete}
          />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto pb-8">
        <article className="max-w-4xl mx-auto px-4 py-5 md:px-6 md:py-10">
          {/* Subject + Thread count */}
          <div className="flex items-start justify-between gap-3 mb-3 md:mb-4">
            <h1 className="text-xl md:text-2xl font-semibold text-[hsl(var(--foreground))] tracking-tight leading-tight">
              {email.subject}
            </h1>
            {email.messages && email.messages.length > 1 && (
              <span className="shrink-0 px-2 py-1 rounded-full bg-[hsl(var(--primary)/0.1)] text-[hsl(var(--primary))] text-xs font-mono">
                {t("email.reader.messages", { count: email.messages.length })}
              </span>
            )}
          </div>

          {/* Labels */}
          {email.labels && email.labels.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 mb-6">
              {email.labels.map((label) => (
                <span
                  key={label.id}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium"
                  style={{
                    backgroundColor: label.color
                      ? `${label.color}15`
                      : "hsl(var(--muted-foreground) / 0.08)",
                    color: label.color || "hsl(var(--muted-foreground))",
                    border: `1px solid ${label.color ? `${label.color}30` : "hsl(var(--muted-foreground) / 0.2)"}`,
                  }}
                >
                  {label.icon && <span>{label.icon}</span>}
                  {label.name}
                </span>
              ))}
            </div>
          )}

          {/* AI Summary */}
          {email.aiSummary && (
            <div className="mb-8 p-4 rounded-lg bg-[hsl(var(--primary)/0.05)] border border-[hsl(var(--primary)/0.1)]">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-xs font-mono uppercase tracking-wider text-[hsl(var(--primary)/0.7)]">
                  {t("email.reader.aiSummary")}
                </span>
              </div>
              <p className="text-sm text-[hsl(var(--muted-foreground))] leading-relaxed">
                {email.aiSummary}
              </p>
            </div>
          )}

          {/* Thread messages - render all if multiple, otherwise just the main email */}
          {email.messages && email.messages.length > 0 ? (
            <div className="space-y-6">
              {email.messages.map((message, index) => (
                <ThreadMessage
                  key={message.id}
                  message={message}
                  isFirst={index === 0}
                  isLast={index === email.messages!.length - 1}
                />
              ))}
            </div>
          ) : (
            /* Single message view (backward compatible) */
            <>
              {/* Sender info */}
              <div className="flex items-center gap-3 md:gap-4 mb-6 md:mb-8 pb-4 md:pb-6 border-b border-[hsl(var(--border))]">
                <div className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-[hsl(var(--primary))] flex items-center justify-center text-[hsl(var(--primary-foreground))] font-semibold text-base md:text-lg">
                  {email.from.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="font-medium text-[hsl(var(--foreground))]">
                    {email.from.name}
                  </p>
                  <p className="text-sm text-[hsl(var(--muted-foreground))]">
                    {email.from.email}
                  </p>
                </div>
                <div className="ml-auto text-right">
                  <p className="text-sm text-[hsl(var(--muted-foreground))]">
                    {format(email.timestamp, "EEEE, MMMM d")}
                  </p>
                  <p className="text-xs text-[hsl(var(--muted-foreground)/0.7)] font-mono">
                    {format(email.timestamp, "h:mm a")}
                  </p>
                </div>
              </div>

              {/* Email body */}
              <div className="max-w-none">
                {email.htmlContent ? (
                  <ScaledEmailHtml htmlContent={email.htmlContent} />
                ) : email.content && isHtmlContent(email.content) ? (
                  <ScaledEmailHtml htmlContent={email.content} />
                ) : (
                  <div className="prose prose-lg dark:prose-invert max-w-none">
                    <div
                      className="text-[hsl(var(--foreground)/0.85)] leading-relaxed whitespace-pre-wrap"
                      style={{
                        fontFamily: "'IBM Plex Serif', Georgia, serif",
                        fontSize: "17px",
                        lineHeight: 1.8,
                      }}
                    >
                      {cleanEmailContent(email.content)}
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </article>
      </div>

      {/* Reply bar - expanded with more spacing */}
      <div className="border-t border-[hsl(var(--border))] bg-[hsl(var(--secondary))] mb-0 md:mb-12">
        <div className="max-w-4xl mx-auto px-4 py-3 md:px-6 md:py-5">
          {/* Reply mode tabs */}
          <div className="flex items-center gap-1 mb-4">
            <ReplyModeButton
              icon={<CuteReplyIcon className="w-4 h-4" />}
              label={t("email.reader.reply")}
              shortcut="r"
              isActive={replyMode === "reply"}
              onClick={() => {
                setReplyMode("reply");
                setIsReplying(true);
                setTimeout(() => replyInputRef.current?.focus(), 50);
              }}
            />
            <ReplyModeButton
              icon={<CuteReplyAllIcon className="w-4 h-4" />}
              label={t("email.reader.replyAll")}
              shortcut="a"
              isActive={replyMode === "reply-all"}
              onClick={() => {
                setReplyMode("reply-all");
                setIsReplying(true);
                setTimeout(() => replyInputRef.current?.focus(), 50);
              }}
            />
            <ReplyModeButton
              icon={<CuteForwardIcon className="w-4 h-4" />}
              label={t("email.reader.forward")}
              shortcut="f"
              isActive={replyMode === "forward"}
              onClick={() => {
                setReplyMode("forward");
                setIsReplying(true);
                setTimeout(() => forwardToRef.current?.focus(), 50);
              }}
            />
          </div>

          {/* Reply input area */}
          <motion.div
            animate={{ height: isReplying ? "auto" : 48 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div
              className={cn(
                "rounded-xl border transition-all duration-200",
                isReplying
                  ? "border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.3)] shadow-sm"
                  : "border-[hsl(var(--border))] bg-[hsl(var(--muted)/0.5)]",
              )}
            >
              {isReplying ? (
                <div
                  className={cn("p-4", isDragging && "ring-2 ring-[hsl(var(--ring))] ring-inset rounded-xl")}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                >
                  {/* Forward recipient input */}
                  {replyMode === "forward" ? (
                    <div className="mb-3">
                      <input
                        ref={forwardToRef}
                        type="email"
                        value={forwardTo}
                        onChange={(e) => setForwardTo(e.target.value)}
                        placeholder={t("email.reader.forwardTo")}
                        className="w-full bg-transparent text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground)/0.6)] outline-none text-sm pb-2 border-b border-[hsl(var(--border))]"
                        onKeyDown={(e) => {
                          if (e.key === "Escape") {
                            setIsReplying(false);
                          } else if (e.key === "Tab" && !e.shiftKey) {
                            e.preventDefault();
                            replyInputRef.current?.focus();
                          }
                        }}
                      />
                    </div>
                  ) : (
                    <div className="text-xs text-[hsl(var(--muted-foreground))] mb-2 font-mono">
                      {getReplyRecipientLabel()}
                    </div>
                  )}
                  <textarea
                    ref={replyInputRef}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder={t("email.reader.writeYourReply")}
                    className="w-full bg-transparent text-[hsl(var(--foreground))] placeholder:text-[hsl(var(--muted-foreground)/0.6)] outline-none resize-none text-sm leading-relaxed min-h-[100px]"
                    style={{
                      fontFamily: "'IBM Plex Serif', Georgia, serif",
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        setIsReplying(false);
                        replyInputRef.current?.blur();
                      }
                    }}
                  />
                  {/* Drag-and-drop overlay hint */}
                  {isDragging && (
                    <div className="flex items-center justify-center py-4 text-sm text-[hsl(var(--primary))] font-medium">
                      {t("email.compose.dropFilesHere")}
                    </div>
                  )}
                  {/* Attachment chips */}
                  {attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 mt-2 mb-1">
                      {attachments.map((file, i) => (
                        <span
                          key={`${file.name}-${i}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[hsl(var(--muted))] text-xs text-[hsl(var(--foreground))]"
                        >
                          <CutePaperclipIcon className="w-3 h-3 text-[hsl(var(--muted-foreground))]" />
                          <span className="max-w-[150px] truncate">{file.name}</span>
                          <span className="text-[hsl(var(--muted-foreground))]">
                            ({(file.size / 1024).toFixed(0)}KB)
                          </span>
                          <button
                            onClick={() => removeAttachment(i)}
                            className="ml-0.5 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--destructive))] transition-colors"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  {/* Error message */}
                  {sendError && (
                    <div className="mb-3 px-3 py-2 rounded-lg bg-[hsl(var(--destructive)/0.1)] border border-[hsl(var(--destructive)/0.2)] text-[hsl(var(--destructive))] text-sm">
                      {sendError}
                    </div>
                  )}
                  {/* Hidden file input */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      handleFiles(e.target.files);
                      e.target.value = "";
                    }}
                  />
                  <div className="flex items-center justify-between mt-4 pt-3 border-t border-[hsl(var(--border))]">
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="p-2 rounded-lg hover:bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors"
                        title={t("email.actions.attachFile")}
                      >
                        <CutePaperclipIcon className="w-4 h-4" />
                      </button>
                      <button
                        onClick={handleAiReply}
                        disabled={isAiLoading}
                        className={cn(
                          "p-2 rounded-lg hover:bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--primary))] transition-colors",
                          isAiLoading && "animate-pulse"
                        )}
                        title={t("email.actions.aiAssist")}
                      >
                        <CuteSparklesIcon className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          setIsReplying(false);
                          setSendError(null);
                        }}
                        disabled={isSending}
                        className="px-3 py-1.5 text-sm text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground))] transition-colors disabled:opacity-50"
                      >
                        {t("common.cancel")}
                      </button>
                      <button
                        onClick={handleSend}
                        disabled={isSending || !replyText.trim()}
                        className={cn(
                          "px-4 py-2 rounded-lg text-[hsl(var(--primary-foreground))] transition-colors text-sm font-medium",
                          isSending || !replyText.trim()
                            ? "bg-[hsl(var(--primary)/0.5)] cursor-not-allowed"
                            : "bg-[hsl(var(--primary))] hover:bg-[hsl(var(--primary)/0.8)]",
                        )}
                      >
                        {isSending ? (
                          <span className="flex items-center gap-2">
                            <svg
                              className="animate-spin h-4 w-4"
                              viewBox="0 0 24 24"
                            >
                              <circle
                                className="opacity-25"
                                cx="12"
                                cy="12"
                                r="10"
                                stroke="currentColor"
                                strokeWidth="4"
                                fill="none"
                              />
                              <path
                                className="opacity-75"
                                fill="currentColor"
                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                              />
                            </svg>
                            {attachments.length > 0
                              ? t("email.compose.sending") + "..."
                              : t("email.compose.sending")}
                          </span>
                        ) : attachments.length > 0 ? (
                          `${t("common.send")} (${attachments.length})`
                        ) : (
                          t("common.send")
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => {
                    setIsReplying(true);
                    setTimeout(() => replyInputRef.current?.focus(), 50);
                  }}
                  className="w-full text-left px-4 py-3 text-[hsl(var(--muted-foreground))] hover:text-[hsl(var(--foreground)/0.8)] transition-colors text-sm"
                >
                  {t("email.reader.pressRToReply")}
                </button>
              )}
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// THREAD MESSAGE - Individual message within a threaded email conversation
// ═══════════════════════════════════════════════════════════════════════════

interface ThreadMessageProps {
  message: EmailMessage;
  isFirst: boolean;
  isLast: boolean;
}

function ThreadMessage({ message, isFirst, isLast }: ThreadMessageProps) {
  const [isExpanded, setIsExpanded] = useState(isLast); // Latest message expanded by default

  return (
    <div className={cn("relative", !isLast && "pb-6")}>
      {/* Thread line connector */}
      {!isLast && (
        <div className="absolute left-[1.4rem] md:left-6 top-14 bottom-0 w-px bg-[hsl(var(--border))]" />
      )}

      {/* Message header - clickable to expand/collapse */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className={cn(
          "w-full flex items-center gap-4 p-4 rounded-lg text-left transition-all duration-200",
          isExpanded
            ? "bg-[hsl(var(--muted)/0.3)]"
            : "hover:bg-[hsl(var(--muted)/0.3)]",
        )}
      >
        {/* Avatar */}
        <div
          className={cn(
            "w-10 h-10 md:w-12 md:h-12 shrink-0 rounded-full flex items-center justify-center font-semibold text-base md:text-lg",
            isFirst
              ? "bg-[hsl(var(--primary))] text-[hsl(var(--primary-foreground))]"
              : "bg-[hsl(var(--muted))] text-[hsl(var(--muted-foreground))]",
          )}
        >
          {message.from.name.charAt(0).toUpperCase()}
        </div>

        {/* Sender info */}
        <div className="flex-1 min-w-0">
          <p className="font-medium text-[hsl(var(--foreground))] truncate">
            {message.from.name}
          </p>
          <p className="text-sm text-[hsl(var(--muted-foreground))] truncate">
            {message.from.email}
          </p>
        </div>

        {/* Timestamp + expand indicator */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <p className="text-xs text-[hsl(var(--muted-foreground))]">
              {format(message.timestamp, "MMM d")}
            </p>
            <p className="text-xs text-[hsl(var(--muted-foreground)/0.7)] font-mono">
              {format(message.timestamp, "h:mm a")}
            </p>
          </div>
          <motion.div
            animate={{ rotate: isExpanded ? 180 : 0 }}
            transition={{ duration: 0.2 }}
            className="text-[hsl(var(--muted-foreground)/0.7)]"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 9l-7 7-7-7"
              />
            </svg>
          </motion.div>
        </div>
      </button>

      {/* Message content - collapsible */}
      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="pl-4 pr-4 pb-4 md:pl-20">
              {/* Email body */}
              <div className="max-w-none">
                {message.htmlContent ? (
                  <ScaledEmailHtml htmlContent={message.htmlContent} />
                ) : message.content && isHtmlContent(message.content) ? (
                  <ScaledEmailHtml htmlContent={message.content} />
                ) : (
                  <div
                    className="text-[hsl(var(--foreground)/0.85)] leading-relaxed whitespace-pre-wrap"
                    style={{
                      fontFamily: "'IBM Plex Serif', Georgia, serif",
                      fontSize: "15px",
                      lineHeight: 1.7,
                    }}
                  >
                    {cleanEmailContent(message.content)}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// SCALED EMAIL HTML - Automatically scales email content to fit container
// Security: All HTML content is sanitized with DOMPurify before rendering.
// ═══════════════════════════════════════════════════════════════════════════

function ScaledEmailHtml({ htmlContent }: { htmlContent: string }) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(300);

  // DOMPurify as first defense layer; iframe sandbox as second
  const sanitizedHtml = DOMPurify.sanitize(htmlContent, {
    FORBID_TAGS: ["script", "iframe", "object", "embed", "form"],
    ADD_ATTR: [
      "target",
      "width",
      "height",
      "align",
      "valign",
      "bgcolor",
      "border",
      "cellpadding",
      "cellspacing",
    ],
    ALLOW_DATA_ATTR: false,
  });

  // Wrap sanitized content in a self-contained HTML document
  const srcdoc = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <base target="_blank">
  <style>
    body {
      margin: 0;
      padding: 16px;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      font-size: 14px;
      line-height: 1.5;
      color: #1a1a1a;
      background: #ffffff;
      color-scheme: light;
      overflow-y: hidden;
    }
    img { max-width: 100%; height: auto; }
    a { color: #1a73e8; }
    table { border-collapse: collapse; border-spacing: 0; max-width: 100%; }
    td, th { padding: 0; }
    blockquote { border-left: 3px solid #dadce0; margin: 1em 0; padding-left: 1em; color: #5f6368; }
  </style>
</head>
<body>${sanitizedHtml}</body>
</html>`;

  const measureHeight = useCallback(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;
    try {
      const doc = iframe.contentDocument;
      if (doc?.body) {
        const newHeight = doc.body.scrollHeight;
        if (newHeight > 0) setHeight(newHeight);
      }
    } catch {
      // Cross-origin access blocked — keep current height
    }
  }, []);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    const handleLoad = () => {
      measureHeight();
      // Re-measure after images load
      const checkInterval = setInterval(measureHeight, 500);
      setTimeout(() => clearInterval(checkInterval), 5000);
    };

    iframe.addEventListener("load", handleLoad);
    return () => iframe.removeEventListener("load", handleLoad);
  }, [measureHeight]);

  return (
    <div className="rounded-lg overflow-hidden border border-[hsl(var(--border)/0.5)]">
      <iframe
        ref={iframeRef}
        srcDoc={srcdoc}
        sandbox="allow-popups allow-popups-to-escape-sandbox allow-same-origin"
        className="w-full border-0"
        style={{ height, colorScheme: "light", background: "#ffffff" }}
        title="Email content"
      />
    </div>
  );
}
