"use client";

import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  CuteChevronRightIcon,
  CuteLoaderIcon,
  CuteCheckIcon,
  CuteMessageIcon,
  CuteMailIcon,
  CuteSparklesIcon,
  CuteClockIcon,
  CuteBellIcon,
  CuteSettingsIcon,
} from "@/components/icons/cute-icons";
import {
  GmailIcon,
  SlackIcon,
  DiscordIcon,
  IMessageIcon,
} from "@/components/icons/channel-icons";
import { NotificationIcon } from "@/components/icons/feature-icons";
import { useTranslation } from "@/lib/i18n/context";
import { useInboxStore } from "@/stores/inbox-store";

// ═══════════════════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════════════════

interface Notification {
  id: string;
  type: "message" | "mention" | "reply" | "system";
  title: string;
  description: string;
  platform?: string;
  timestamp: Date;
  isRead: boolean;
  conversationId?: string;
}

interface NotificationsPeekProps {
  onOpenSettings?: () => void;
  onSelectNotification?: (notification: Notification) => void;
  className?: string;
}

// ═══════════════════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════════════════

const platformIcons: Record<
  string,
  React.ComponentType<{ className?: string }>
> = {
  gmail: GmailIcon,
  slack: SlackIcon,
  discord: DiscordIcon,
  imessage: IMessageIcon,
};

const platformColors: Record<string, string> = {
  gmail: "#ea4335",
  slack: "#4a154b",
  discord: "#5865f2",
  imessage: "#34c759",
};

function getTimeAgo(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

// ═══════════════════════════════════════════════════════════════════════════
// NOTIFICATION ITEM
// ═══════════════════════════════════════════════════════════════════════════

function NotificationItem({
  notification,
  index,
  onClick,
}: {
  notification: Notification;
  index: number;
  onClick?: () => void;
}) {
  const platform = notification.platform?.toLowerCase();
  const PlatformIcon = platform ? platformIcons[platform] : CuteMessageIcon;
  const platformColor = platform ? platformColors[platform] : "#888";

  const typeIcons: Record<
    string,
    React.ComponentType<{ className?: string }>
  > = {
    message: CuteMessageIcon,
    mention: CuteSparklesIcon,
    reply: CuteMailIcon,
    system: CuteBellIcon,
  };
  const TypeIcon = typeIcons[notification.type] || CuteBellIcon;

  return (
    <motion.button
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: index * 0.04, duration: 0.2 }}
      onClick={onClick}
      className={cn(
        "w-full flex items-start gap-3 p-2.5 rounded-xl text-left group",
        "hover:bg-gradient-to-r hover:from-brand-500/10 hover:to-transparent",
        "transition-all duration-200",
        !notification.isRead && "bg-brand-500/5",
      )}
    >
      {/* Icon with platform indicator */}
      <div className="relative flex-shrink-0 mt-0.5">
        <div
          className={cn(
            "w-9 h-9 rounded-full flex items-center justify-center",
            "bg-muted",
          )}
        >
          <TypeIcon className="h-4 w-4 text-muted-foreground" />
        </div>
        {/* Platform badge */}
        {PlatformIcon && platform && (
          <div
            className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-background flex items-center justify-center ring-2 ring-background"
            style={{ color: platformColor }}
          >
            <PlatformIcon className="h-2.5 w-2.5" />
          </div>
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p
            className={cn(
              "text-sm truncate",
              notification.isRead ? "text-muted-foreground" : "font-medium",
            )}
          >
            {notification.title}
          </p>
          {!notification.isRead && (
            <span className="w-2 h-2 rounded-full bg-brand-500 flex-shrink-0" />
          )}
        </div>
        <p className="text-xs text-muted-foreground truncate mt-0.5">
          {notification.description}
        </p>
        <div className="flex items-center gap-1.5 mt-1">
          <CuteClockIcon className="h-2.5 w-2.5 text-muted-foreground" />
          <span className="text-xs text-muted-foreground">
            {getTimeAgo(notification.timestamp)}
          </span>
        </div>
      </div>

      {/* Action hint */}
      <CuteChevronRightIcon className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity mt-2" />
    </motion.button>
  );
}

// ═══════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════════════

export function NotificationsPeek({
  onOpenSettings,
  onSelectNotification,
  className,
}: NotificationsPeekProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Get unread messages from inbox store to create notifications
  const messages = useInboxStore((state) => state.messages);

  // Generate notifications from recent unread messages
  const generateNotifications = useCallback(() => {
    setIsLoading(true);

    // Convert recent unread messages to notifications
    // Filter out internal Matrix room metadata entries
    const unreadMessages = messages
      .filter((m) => !m.isRead)
      .filter((m) => {
        const name = m.from?.name || "";
        return !name.startsWith("Empty room") && !name.includes("(was ");
      })
      .slice(0, 10)
      .map(
        (msg): Notification => ({
          id: msg.id,
          type: "message",
          title: msg.from?.name || "New message",
          description:
            msg.subject ||
            msg.content?.substring(0, 100) ||
            "New message received",
          platform: msg.platform,
          timestamp: new Date(msg.timestamp),
          isRead: false,
          conversationId: msg.conversationId || msg.id,
        }),
      );

    setNotifications(unreadMessages);
    setIsLoading(false);
  }, [messages]);

  useEffect(() => {
    if (open) {
      generateNotifications();
    }
  }, [open, generateNotifications]);

  const handleNotificationClick = (notification: Notification) => {
    setOpen(false);
    onSelectNotification?.(notification);
  };

  const updateMessage = useInboxStore((state) => state.updateMessage);

  const handleMarkAllRead = useCallback(async () => {
    // Get all unread notification IDs
    const unreadNotifications = notifications.filter((n) => !n.isRead);

    // Update local state immediately for responsiveness
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));

    // Update inbox store and persist to database
    await Promise.all(
      unreadNotifications.map(async (notification) => {
        // Update the inbox store
        updateMessage(notification.id, { isRead: true });

        // Persist to database
        try {
          await fetch(`/api/messages/${notification.id}/read`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ isRead: true }),
          });
        } catch (error) {
          console.error("Failed to mark message as read:", error);
        }
      }),
    );
  }, [notifications, updateMessage]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={cn("hidden sm:flex h-9 w-9 relative", className)}
          aria-label={t("common.notifications")}
        >
          <NotificationIcon size={20} />
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center px-1 text-xs font-bold rounded-full bg-brand-500 text-white tabular-nums">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={8}
        className={cn(
          "w-80 p-0 overflow-hidden",
          "bg-background/95 backdrop-blur-xl",
          "border border-border/50",
          "shadow-2xl shadow-black/20",
          "rounded-2xl",
        )}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: -10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
        >
          {/* Header */}
          <div className="relative px-4 pt-4 pb-3 border-b border-border/30">
            {/* Ambient glow */}
            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-16 bg-brand-500/20 blur-3xl pointer-events-none" />

            <div className="relative">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CuteBellIcon className="h-4 w-4 text-brand-400" />
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    {t("common.notifications")}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  {unreadCount > 0 && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={handleMarkAllRead}
                    >
                      <CuteCheckIcon className="h-3 w-3 mr-1" />
                      {t("notifications.markAllRead") || "Mark all read"}
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Notifications list */}
          <div className="p-2 max-h-[350px] overflow-y-auto">
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <CuteLoaderIcon className="h-5 w-5 animate-spin text-brand-400" />
              </div>
            ) : notifications.length === 0 ? (
              <div className="text-center py-8 px-4">
                <div className="w-12 h-12 rounded-full bg-brand-500/10 flex items-center justify-center mx-auto mb-3">
                  <CuteBellIcon className="h-5 w-5 text-brand-400" />
                </div>
                <p className="text-sm font-medium">
                  {t("notifications.empty") || "All caught up!"}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {t("notifications.emptySubtitle") || "No new notifications"}
                </p>
              </div>
            ) : (
              <div className="space-y-0.5">
                {notifications.map((notification, index) => (
                  <NotificationItem
                    key={notification.id}
                    notification={notification}
                    index={index}
                    onClick={() => handleNotificationClick(notification)}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Footer */}
          {onOpenSettings && (
            <div className="px-3 pb-3">
              <Button
                variant="ghost"
                size="sm"
                className={cn(
                  "w-full h-9 justify-between text-xs",
                  "text-muted-foreground hover:text-foreground",
                  "bg-muted/30 hover:bg-muted/50",
                  "rounded-xl",
                )}
                onClick={() => {
                  setOpen(false);
                  onOpenSettings();
                }}
              >
                <span className="flex items-center gap-2">
                  <CuteSettingsIcon className="h-3.5 w-3.5" />
                  {t("notifications.settings") || "Notification settings"}
                </span>
                <CuteChevronRightIcon className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </motion.div>
      </PopoverContent>
    </Popover>
  );
}
