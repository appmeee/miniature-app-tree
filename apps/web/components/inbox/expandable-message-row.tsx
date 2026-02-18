"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import DOMPurify from "dompurify";
import { cn, htmlToText, isHtmlContent } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { designSystem as ds } from "@/lib/design-system";
import {
  CuteStarIcon,
  CuteArchiveIcon,
  CuteSparklesIcon,
  CuteBellIcon,
  CuteUsersIcon,
  CuteShoppingBagIcon,
  CuteHashIcon,
  CuteMailIcon,
  CutePaperclipIcon,
  CuteChevronDownIcon,
  CuteMessageIcon,
} from "@/components/icons/cute-icons";
import {
  GmailIcon,
  SlackIcon,
  DiscordIcon,
  IMessageIcon,
  WhatsAppIcon,
  SignalIcon,
  TelegramIcon,
  LinkedInIcon,
  GoogleMessagesIcon,
  GoogleVoiceIcon,
  OutlookIcon,
  FacebookMessengerIcon,
  InstagramIcon,
} from "@/components/icons/channel-icons";
import { CuteForwardIcon } from "@/components/icons";
import type { UnifiedMessage } from "@/stores/inbox-store";
import { sanitizeMessagePreview } from "@/lib/utils/message-sanitize";
import { renderPreviewWithMentions } from "@/lib/utils/mention-renderer";

// Platform visual config (mirrors inbox.tsx)
const platformConfig: Record<
  string,
  {
    icon: React.ComponentType<{ className?: string }>;
    color: string;
    label: string;
  }
> = {
  discord: { icon: DiscordIcon, color: "#5865f2", label: "Discord" },
  slack: { icon: SlackIcon, color: "#4a154b", label: "Slack" },
  gmail: { icon: GmailIcon, color: "#ea4335", label: "Gmail" },
  imessage: { icon: IMessageIcon, color: "#34c759", label: "iMessage" },
  whatsapp: { icon: WhatsAppIcon, color: "#25d366", label: "WhatsApp" },
  signal: { icon: SignalIcon, color: "#3a76f0", label: "Signal" },
  telegram: { icon: TelegramIcon, color: "#26a5e4", label: "Telegram" },
  linkedin: { icon: LinkedInIcon, color: "#0077b5", label: "LinkedIn" },
  googlemessages: {
    icon: GoogleMessagesIcon,
    color: "#1a73e8",
    label: "Google Messages",
  },
  googlevoice: {
    icon: GoogleVoiceIcon,
    color: "#34a853",
    label: "Google Voice",
  },
  messenger: { icon: FacebookMessengerIcon, color: "#0084ff", label: "Messenger" },
  instagram: { icon: InstagramIcon, color: "#e4405f", label: "Instagram" },
  matrix: { icon: CuteMessageIcon, color: "#0dbd8b", label: "Matrix" },
  outlook: { icon: OutlookIcon, color: "#0078d4", label: "Outlook" },
};

const categoryConfig: Record<
  string,
  {
    icon: React.ComponentType<{ className?: string }>;
    color: string;
  }
> = {
  important: { icon: CuteSparklesIcon, color: ds.colors.semantic.error.base },
  updates: { icon: CuteBellIcon, color: ds.colors.semantic.info.base },
  social: { icon: CuteUsersIcon, color: ds.colors.semantic.success.base },
  promotions: {
    icon: CuteShoppingBagIcon,
    color: ds.colors.semantic.warning.base,
  },
  forums: { icon: CuteHashIcon, color: ds.colors.brand[500] },
};

type TimeTranslator = (
  key: string,
  params?: Record<string, string | number>,
) => string;

interface ExpandableMessageRowProps {
  message: UnifiedMessage;
  index: number;
  isExpanded: boolean;
  isFocused: boolean;
  onToggleExpand: () => void;
  onStar: (e: React.MouseEvent | React.KeyboardEvent) => void;
  onArchive: (e: React.MouseEvent | React.KeyboardEvent) => void;
  onSendReply?: (messageId: string, body: string) => Promise<{ success: boolean; error?: string }>;
  onForward?: (messageId: string) => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  t: TimeTranslator;
  getContextualTime: (date: Date | string, t: TimeTranslator) => string;
}

// Strip HTML for preview
const stripHtmlForPreview = htmlToText;

export function ExpandableMessageRow({
  message,
  index,
  isExpanded,
  isFocused,
  onToggleExpand,
  onStar,
  onArchive,
  onSendReply,
  onForward,
  onKeyDown,
  t,
  getContextualTime,
}: ExpandableMessageRowProps) {
  const platform = platformConfig[message.platform] || platformConfig.matrix;
  const PlatformIcon = platform.icon;
  const category = categoryConfig[message.category] || categoryConfig.social;
  const CategoryIcon = category.icon;
  const categoryLabel = t(`inbox.categories.${message.category}`);

  const isEmailPlatform =
    message.platform === "gmail" || message.platform === "outlook";

  // Inline reply state
  const [showReplyInput, setShowReplyInput] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const replyInputRef = useRef<HTMLTextAreaElement>(null);

  // Reset reply state when message collapses
  useEffect(() => {
    if (!isExpanded) {
      setShowReplyInput(false);
      setReplyText("");
      setSendError(null);
    }
  }, [isExpanded]);

  // Focus reply input when it opens
  useEffect(() => {
    if (showReplyInput) {
      setTimeout(() => replyInputRef.current?.focus(), 50);
    }
  }, [showReplyInput]);

  const handleSend = useCallback(async () => {
    if (!replyText.trim() || isSending || !onSendReply) return;
    setIsSending(true);
    setSendError(null);
    try {
      const result = await onSendReply(message.id, replyText.trim());
      if (result.success) {
        setReplyText("");
        setShowReplyInput(false);
      } else {
        setSendError(result.error || "Failed to send");
      }
    } catch {
      setSendError("Failed to send reply");
    } finally {
      setIsSending(false);
    }
  }, [replyText, isSending, onSendReply, message.id]);

  return (
    <motion.article
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15, delay: Math.min(index * 0.015, 0.08) }}
      layout={false}
      data-message-index={index}
      tabIndex={0}
      role="listitem"
      aria-expanded={isExpanded}
      aria-label={`${message.from.name}. ${message.isRead ? "" : "Unread."} ${message.content?.substring(0, 100)}`}
      onKeyDown={onKeyDown}
      className={cn(
        "group relative outline-none",
        "transition-colors duration-150 ease-out",
        "border-l-[3px]",
        isExpanded && "bg-muted/30 rounded-lg my-1",
        !isExpanded && "hover:bg-muted/50 cursor-pointer",
        isFocused && "ring-2 ring-inset ring-brand-500 dark:ring-brand-400",
        !message.isRead && !isExpanded && "bg-brand-50/30 dark:bg-brand-950/20",
      )}
      style={{
        borderLeftColor:
          isExpanded || !message.isRead ? platform.color : "transparent",
      }}
    >
      {/* Collapsed header — always visible, clickable to toggle */}
      <div
        onClick={onToggleExpand}
        className={cn(
          "flex items-start gap-3 px-5 py-4 cursor-pointer",
          isExpanded && "border-b border-border/50",
        )}
      >
        {/* Avatar with platform indicator */}
        <div className="relative flex-shrink-0">
          <Avatar className="h-11 w-11 ring-2 ring-background">
            {message.from.avatar && (
              <AvatarImage src={message.from.avatar} alt="" />
            )}
            <AvatarFallback className="text-sm font-semibold bg-brand-500/10 dark:bg-brand-500/15 text-brand-600 dark:text-brand-400">
              {message.from.name.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div
            className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full flex items-center justify-center bg-card shadow-sm"
            style={{
              border: `2px solid ${platform.color}`,
              color: platform.color,
            }}
          >
            <PlatformIcon className="h-2.5 w-2.5" />
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 overflow-hidden space-y-1">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "font-medium text-[15px] truncate",
                message.isRead ? "text-foreground/70" : "text-foreground",
              )}
            >
              {message.from.name}
            </span>
            {!message.isRead && (
              <span className="w-2 h-2 rounded-full bg-brand-500 flex-shrink-0" />
            )}
            {message.subject && (
              <span className="text-muted-foreground/60 text-sm truncate hidden sm:inline">
                — {message.subject}
              </span>
            )}
            <div className="flex-1" />
            <time
              dateTime={new Date(message.timestamp).toISOString()}
              className="text-xs text-muted-foreground flex-shrink-0 tabular-nums"
            >
              {getContextualTime(message.timestamp, t)}
            </time>
            {/* Expand chevron */}
            <motion.div
              animate={{ rotate: isExpanded ? 180 : 0 }}
              transition={{ duration: 0.2 }}
              className="text-muted-foreground/50"
            >
              <CuteChevronDownIcon className="h-4 w-4" />
            </motion.div>
          </div>

          {/* Preview — hidden when expanded */}
          {!isExpanded && (
            <p
              className={cn(
                "text-sm leading-relaxed line-clamp-2 break-words",
                message.isRead ? "text-muted-foreground" : "text-foreground/80",
              )}
            >
              {renderPreviewWithMentions(sanitizeMessagePreview(stripHtmlForPreview(message.content)))}
            </p>
          )}

          {/* Bottom row: category, tags, actions */}
          {!isExpanded && (
            <div className="flex items-center gap-2 pt-1">
              <span
                className="inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded"
                style={{
                  backgroundColor: `${category.color}10`,
                  color: category.color,
                }}
              >
                <CategoryIcon className="h-3 w-3" />
                {categoryLabel}
              </span>
              {(message.attachments ?? 0) > 0 && (
                <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                  <CutePaperclipIcon className="h-3 w-3" />
                  {message.attachments}
                </span>
              )}
              <div
                className={cn(
                  "flex items-center gap-0.5 flex-shrink-0 ml-auto",
                  "opacity-0 transition-opacity duration-150",
                  "group-hover:opacity-100 group-focus-within:opacity-100",
                )}
              >
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-muted-foreground hover:text-amber-500"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStar(e);
                  }}
                >
                  <CuteStarIcon
                    className={cn(
                      "h-3.5 w-3.5",
                      message.isStarred && "fill-amber-400 text-amber-400",
                    )}
                  />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6 text-muted-foreground hover:text-foreground"
                  onClick={(e) => {
                    e.stopPropagation();
                    onArchive(e);
                  }}
                >
                  <CuteArchiveIcon className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Expanded content */}
      <AnimatePresence initial={false}>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25, ease: "easeInOut" }}
            className="overflow-hidden"
          >
            <div className="px-5 py-4 space-y-4">
              {/* Full message content */}
              <div className="max-w-3xl">
                {isEmailPlatform && message.htmlContent ? (
                  <InlineScaledEmailHtml htmlContent={message.htmlContent} />
                ) : isEmailPlatform &&
                  message.content &&
                  isHtmlContent(message.content) ? (
                  <InlineScaledEmailHtml htmlContent={message.content} />
                ) : (
                  <div className="text-foreground/85 leading-relaxed whitespace-pre-wrap text-sm">
                    {message.content}
                  </div>
                )}
              </div>

              {/* Inline reply */}
              {showReplyInput && onSendReply && (
                <div className="space-y-2">
                  <div className="text-xs text-muted-foreground font-medium">
                    Replying to {message.from.name}
                    {isEmailPlatform && message.subject ? ` — ${message.subject}` : ""}
                  </div>
                  <textarea
                    ref={replyInputRef}
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Quick reply..."
                    className="w-full bg-muted/50 text-foreground placeholder:text-muted-foreground/60 outline-none resize-none text-sm leading-relaxed rounded-lg border border-border/50 px-3 py-2 min-h-[72px] focus:ring-1 focus:ring-brand-500/50 focus:border-brand-500/50"
                    onKeyDown={(e) => {
                      // Stop ALL key events from bubbling to parent row's shortcut handler
                      e.stopPropagation();
                      if (e.key === "Escape") {
                        setShowReplyInput(false);
                        setReplyText("");
                        setSendError(null);
                      } else if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    disabled={isSending}
                  />
                  {sendError && (
                    <p className="text-xs text-destructive">{sendError}</p>
                  )}
                  <div className="flex items-center gap-2">
                    <Button
                      variant="default"
                      size="sm"
                      disabled={isSending || !replyText.trim()}
                      onClick={handleSend}
                    >
                      {isSending ? "Sending..." : "Send"}
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setShowReplyInput(false);
                        setReplyText("");
                        setSendError(null);
                      }}
                      disabled={isSending}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}

              {/* Action bar — hidden when reply input is active */}
              {!showReplyInput && (
                <div className="flex items-center gap-2 pt-2 border-t border-border/50">
                  {onSendReply && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-2"
                      onClick={() => setShowReplyInput(true)}
                    >
                      <CuteMailIcon className="h-4 w-4" />
                      Reply
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-2"
                    onClick={(e) => onStar(e)}
                  >
                    <CuteStarIcon
                      className={cn(
                        "h-4 w-4",
                        message.isStarred && "fill-amber-400 text-amber-400",
                      )}
                    />
                    {message.isStarred ? "Unstar" : "Star"}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="gap-2"
                    onClick={(e) => onArchive(e)}
                  >
                    <CuteArchiveIcon className="h-4 w-4" />
                    Archive
                  </Button>
                  {onForward && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="gap-2"
                      onClick={() => onForward(message.id)}
                    >
                      <CuteForwardIcon className="h-4 w-4" />
                      Forward
                    </Button>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}

/**
 * Inline scaled email HTML renderer (self-contained version of ScaledEmailHtml).
 * Renders sanitized HTML in a sandboxed iframe with auto-height.
 */
function InlineScaledEmailHtml({ htmlContent }: { htmlContent: string }) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(200);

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
      // Cross-origin access blocked
    }
  }, []);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    const handleLoad = () => {
      measureHeight();
      const checkInterval = setInterval(measureHeight, 500);
      setTimeout(() => clearInterval(checkInterval), 5000);
    };

    iframe.addEventListener("load", handleLoad);
    return () => iframe.removeEventListener("load", handleLoad);
  }, [measureHeight]);

  return (
    <div className="rounded-lg overflow-hidden border border-border/50">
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
