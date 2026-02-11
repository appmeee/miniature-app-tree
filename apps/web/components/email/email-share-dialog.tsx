"use client";

/**
 * Email Share Dialog
 *
 * Share email threads with team members for internal discussion.
 * Designed to integrate with email-reader-concept.tsx.
 *
 * Key differences from generic share:
 * - Uses threadId/messageId for email-specific context
 * - Shows email subject and sender in share preview
 * - Comments reference specific email messages
 */

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useTranslation } from "@/lib/i18n/context";
import {
  Share2,
  Link2,
  Copy,
  Check,
  Clock,
  MessageSquare,
  Users,
  Shield,
  Trash2,
  ExternalLink,
  Loader2,
  Mail,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface EmailThread {
  id: string;
  threadId?: string;
  messageId?: string;
  subject: string;
  from: {
    name: string;
    email: string;
  };
  platform?: "gmail" | "outlook" | "icloud";
}

interface EmailShareDialogProps {
  email: EmailThread;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface ShareSettings {
  shareUrl: string | null;
  fullUrl: string | null;
  allowComments: boolean;
  expiresAt: string | null;
  isExpired: boolean;
  commentCount: number;
  createdAt: string | null;
}

// Expiry options keys - labels will be translated
const EXPIRY_OPTION_KEYS = ["1h", "24h", "7d", "30d", "never"] as const;

export function EmailShareDialog({
  email,
  open,
  onOpenChange,
}: EmailShareDialogProps) {
  const { t } = useTranslation();
  const [isLoading, setIsLoading] = useState(false);
  const [isShared, setIsShared] = useState(false);
  const [shareSettings, setShareSettings] = useState<ShareSettings | null>(
    null,
  );
  const [copied, setCopied] = useState(false);
  const [expiresIn, setExpiresIn] = useState("7d");
  const [allowComments, setAllowComments] = useState(true);

  // Fetch current share status when dialog opens
  const checkShareStatus = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/email/${email.id}/share`);
      if (res.ok) {
        const data = await res.json();
        setIsShared(data.isShared);
        if (data.isShared) {
          setShareSettings({
            shareUrl: data.shareUrl,
            fullUrl: data.fullUrl,
            allowComments: data.allowComments,
            expiresAt: data.expiresAt,
            isExpired: data.isExpired,
            commentCount: data.commentCount || 0,
            createdAt: data.createdAt,
          });
          setAllowComments(data.allowComments);
        }
      }
    } catch (error) {
      console.error("Failed to check share status:", error);
    } finally {
      setIsLoading(false);
    }
  }, [email.id]);

  const handleShare = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/email/${email.id}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          allowComments,
          expiresIn,
          threadId: email.threadId,
          messageId: email.messageId,
          subject: email.subject,
          platform: email.platform,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setIsShared(true);
        setShareSettings({
          shareUrl: data.shareUrl,
          fullUrl: data.fullUrl,
          allowComments: data.allowComments,
          expiresAt: data.expiresAt,
          isExpired: false,
          commentCount: 0,
          createdAt: data.createdAt,
        });
      }
    } catch (error) {
      console.error("Failed to share:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleRevoke = async () => {
    setIsLoading(true);
    try {
      const res = await fetch(`/api/email/${email.id}/share`, {
        method: "DELETE",
      });

      if (res.ok) {
        setIsShared(false);
        setShareSettings(null);
      }
    } catch (error) {
      console.error("Failed to revoke share:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const copyLink = () => {
    if (shareSettings?.fullUrl) {
      navigator.clipboard.writeText(shareSettings.fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleOpenChange = (newOpen: boolean) => {
    if (newOpen) {
      checkShareStatus();
    }
    onOpenChange(newOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md bg-white dark:bg-zinc-900 border-gray-200 dark:border-zinc-800">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-gray-900 dark:text-zinc-100">
            <Share2 className="w-5 h-5 text-brand-500" />
            {t("email.share.title")}
          </DialogTitle>
          <DialogDescription className="text-gray-500 dark:text-zinc-500">
            {t("email.share.description")}
          </DialogDescription>
        </DialogHeader>

        {/* Email Preview */}
        <div className="flex items-start gap-3 p-3 rounded-lg bg-gray-50 dark:bg-zinc-800/50 border border-gray-200 dark:border-zinc-700/50">
          <div className="w-10 h-10 rounded-full bg-brand-100 dark:bg-brand-500/20 flex items-center justify-center">
            <Mail className="w-5 h-5 text-brand-600 dark:text-brand-400" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 dark:text-zinc-200 truncate">
              {email.subject || t("email.share.noSubject")}
            </p>
            <p className="text-xs text-gray-500 dark:text-zinc-500 truncate mt-0.5">
              {t("email.share.from")} {email.from.name} &lt;{email.from.email}
              &gt;
            </p>
          </div>
        </div>

        {isLoading && !shareSettings ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-6 h-6 text-brand-500 animate-spin" />
          </div>
        ) : isShared && shareSettings ? (
          <SharedView
            settings={shareSettings}
            onCopy={copyLink}
            copied={copied}
            onRevoke={handleRevoke}
            isLoading={isLoading}
            t={t}
          />
        ) : (
          <ShareForm
            expiresIn={expiresIn}
            setExpiresIn={setExpiresIn}
            allowComments={allowComments}
            setAllowComments={setAllowComments}
            onShare={handleShare}
            isLoading={isLoading}
            t={t}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ShareForm({
  expiresIn,
  setExpiresIn,
  allowComments,
  setAllowComments,
  onShare,
  isLoading,
  t,
}: {
  expiresIn: string;
  setExpiresIn: (v: string) => void;
  allowComments: boolean;
  setAllowComments: (v: boolean) => void;
  onShare: () => void;
  isLoading: boolean;
  t: (key: string, params?: Record<string, string | number>) => string;
}) {
  return (
    <div className="space-y-5 py-2">
      {/* Permissions */}
      <div className="space-y-3">
        <h4 className="text-sm font-medium text-gray-700 dark:text-zinc-300 flex items-center gap-2">
          <Shield className="w-4 h-4 text-gray-400 dark:text-zinc-500" />
          {t("email.share.permissions")}
        </h4>

        <div className="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-zinc-800/30 border border-gray-200 dark:border-zinc-700/50">
          <div className="flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-gray-400 dark:text-zinc-500" />
            <div>
              <p className="text-sm text-gray-700 dark:text-zinc-300">
                {t("email.share.allowComments")}
              </p>
              <p className="text-xs text-gray-500 dark:text-zinc-600">
                {t("email.share.teamCanDiscuss")}
              </p>
            </div>
          </div>
          <Switch checked={allowComments} onCheckedChange={setAllowComments} />
        </div>
      </div>

      {/* Expiration */}
      <div className="space-y-3">
        <h4 className="text-sm font-medium text-gray-700 dark:text-zinc-300 flex items-center gap-2">
          <Clock className="w-4 h-4 text-gray-400 dark:text-zinc-500" />
          {t("email.share.linkExpiration")}
        </h4>

        <Select value={expiresIn} onValueChange={setExpiresIn}>
          <SelectTrigger className="bg-gray-50 dark:bg-zinc-800/50 border-gray-200 dark:border-zinc-700">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {EXPIRY_OPTION_KEYS.map((key) => (
              <SelectItem key={key} value={key}>
                {t(`email.share.expiryOptions.${key}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Share button */}
      <motion.button
        onClick={onShare}
        disabled={isLoading}
        className={cn(
          "w-full flex items-center justify-center gap-2 py-2.5 rounded-lg",
          "bg-brand-500 hover:bg-brand-600 text-white font-medium",
          "disabled:opacity-50 disabled:cursor-not-allowed",
          "transition-colors",
        )}
        whileHover={{ scale: isLoading ? 1 : 1.01 }}
        whileTap={{ scale: 0.99 }}
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin" />
        ) : (
          <>
            <Link2 className="w-4 h-4" />
            {t("email.share.createShareLink")}
          </>
        )}
      </motion.button>
    </div>
  );
}

function SharedView({
  settings,
  onCopy,
  copied,
  onRevoke,
  isLoading,
  t,
}: {
  settings: ShareSettings;
  onCopy: () => void;
  copied: boolean;
  onRevoke: () => void;
  isLoading: boolean;
  t: (key: string, params?: Record<string, string | number>) => string;
}) {
  return (
    <div className="space-y-5 py-2">
      {/* Link display */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-zinc-300">
          <Link2 className="w-4 h-4 text-brand-500" />
          {t("email.share.shareLink")}
        </div>

        <div
          className={cn(
            "flex items-center gap-2 p-3 rounded-lg",
            "bg-gray-50 dark:bg-zinc-800/50 border border-gray-200 dark:border-zinc-700",
          )}
        >
          <code className="flex-1 text-sm text-gray-600 dark:text-zinc-400 truncate font-mono">
            {settings.fullUrl}
          </code>

          <motion.button
            onClick={onCopy}
            className={cn(
              "flex items-center gap-1.5 px-2.5 py-1 rounded-md",
              "text-sm font-medium transition-all",
              copied
                ? "bg-brand-100 dark:bg-brand-500/20 text-brand-600 dark:text-brand-400"
                : "bg-gray-200 dark:bg-zinc-700 hover:bg-gray-300 dark:hover:bg-zinc-600 text-gray-700 dark:text-zinc-300",
            )}
            whileTap={{ scale: 0.95 }}
          >
            <AnimatePresence mode="wait">
              {copied ? (
                <motion.span
                  key="copied"
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  className="flex items-center gap-1"
                >
                  <Check className="w-3.5 h-3.5" />
                  {t("email.share.copied")}
                </motion.span>
              ) : (
                <motion.span
                  key="copy"
                  initial={{ opacity: 0, y: 5 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -5 }}
                  className="flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {t("email.share.copy")}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        </div>
      </div>

      {/* Status info */}
      <div className="grid grid-cols-2 gap-3">
        <StatusCard
          icon={<MessageSquare className="w-4 h-4" />}
          label={t("email.share.comments")}
          value={
            settings.allowComments
              ? t("email.share.enabled")
              : t("email.share.disabled")
          }
          active={settings.allowComments}
        />
        <StatusCard
          icon={<Users className="w-4 h-4" />}
          label={t("email.share.activity")}
          value={t("email.share.commentsCount", {
            count: settings.commentCount,
          })}
        />
        <StatusCard
          icon={<Clock className="w-4 h-4" />}
          label={t("email.share.expires")}
          value={
            settings.expiresAt
              ? new Date(settings.expiresAt).toLocaleDateString()
              : t("email.share.never")
          }
          warning={settings.isExpired}
        />
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        <a
          href={settings.fullUrl || "#"}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            "flex-1 flex items-center justify-center gap-2 py-2 rounded-lg",
            "bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 text-gray-700 dark:text-zinc-300",
            "border border-gray-200 dark:border-zinc-700 transition-colors",
          )}
        >
          <ExternalLink className="w-4 h-4" />
          {t("email.share.open")}
        </a>

        <motion.button
          onClick={onRevoke}
          disabled={isLoading}
          className={cn(
            "flex items-center justify-center gap-2 px-4 py-2 rounded-lg",
            "bg-red-50 dark:bg-red-500/10 hover:bg-red-100 dark:hover:bg-red-500/20 text-red-600 dark:text-red-400",
            "border border-red-200 dark:border-red-500/30 transition-colors",
            "disabled:opacity-50",
          )}
          whileTap={{ scale: 0.98 }}
        >
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <Trash2 className="w-4 h-4" />
              {t("email.share.revoke")}
            </>
          )}
        </motion.button>
      </div>
    </div>
  );
}

function StatusCard({
  icon,
  label,
  value,
  active,
  warning,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  active?: boolean;
  warning?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-1 p-3 rounded-lg",
        "bg-gray-50 dark:bg-zinc-800/30 border border-gray-200 dark:border-zinc-800",
      )}
    >
      <div
        className={cn(
          "flex items-center gap-1.5 text-xs",
          warning
            ? "text-amber-600 dark:text-amber-500"
            : "text-gray-500 dark:text-zinc-500",
        )}
      >
        {icon}
        {label}
      </div>
      <span
        className={cn(
          "text-sm font-medium",
          active
            ? "text-brand-600 dark:text-brand-400"
            : warning
              ? "text-amber-600 dark:text-amber-400"
              : "text-gray-700 dark:text-zinc-400",
        )}
      >
        {value}
      </span>
    </div>
  );
}

// Hook for email share functionality
export function useEmailShare(emailId: string) {
  const [isSharing, setIsSharing] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);

  const share = useCallback(
    async (options?: {
      allowComments?: boolean;
      expiresIn?: string;
      threadId?: string;
      messageId?: string;
    }) => {
      setIsSharing(true);
      try {
        const res = await fetch(`/api/email/${emailId}/share`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(options || {}),
        });

        if (res.ok) {
          const data = await res.json();
          setShareUrl(data.fullUrl);
          return data;
        }
      } catch (error) {
        console.error("Share failed:", error);
        throw error;
      } finally {
        setIsSharing(false);
      }
    },
    [emailId],
  );

  const revoke = useCallback(async () => {
    setIsSharing(true);
    try {
      await fetch(`/api/email/${emailId}/share`, {
        method: "DELETE",
      });
      setShareUrl(null);
    } catch (error) {
      console.error("Revoke failed:", error);
      throw error;
    } finally {
      setIsSharing(false);
    }
  }, [emailId]);

  return { share, revoke, isSharing, shareUrl };
}
