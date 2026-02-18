"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CuteSettingsIcon,
  CutePlusIcon,
  CuteBotIcon,
  CuteChevronLeftIcon,
} from "@/components/icons/cute-icons";
import { signOut, useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";
import {
  GmailIcon,
  SlackIcon,
  DiscordIcon,
  WhatsAppIcon,
  IMessageIcon,
  OutlookIcon,
  GoogleMessagesIcon,
  GoogleVoiceIcon,
  LinkedInIcon,
  SignalIcon,
  TelegramIcon,
  FacebookMessengerIcon,
  InstagramIcon,
} from "@/components/icons/channel-icons";
import { WorkspaceFlowIcon } from "@/components/icons/custom-icons";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export interface NavItem {
  id: string;
  name: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  count?: number;
  connected?: boolean;
}

const defaultChannels: NavItem[] = [
  { id: "gmail", name: "Gmail", icon: GmailIcon },
  { id: "outlook", name: "Outlook", icon: OutlookIcon },
  { id: "slack", name: "Slack", icon: SlackIcon },
  { id: "discord", name: "Discord", icon: DiscordIcon },
  { id: "whatsapp", name: "WhatsApp", icon: WhatsAppIcon },
  { id: "signal", name: "Signal", icon: SignalIcon },
  { id: "imessage", name: "iMessage", icon: IMessageIcon },
  { id: "googlemessages", name: "Messages", icon: GoogleMessagesIcon },
  { id: "googlevoice", name: "Voice", icon: GoogleVoiceIcon },
  { id: "linkedin", name: "LinkedIn", icon: LinkedInIcon },
  { id: "telegram", name: "Telegram", icon: TelegramIcon },
  { id: "messenger", name: "Messenger", icon: FacebookMessengerIcon },
  { id: "instagram", name: "Instagram", icon: InstagramIcon },
];

const sidebarTransition = { type: "spring" as const, damping: 25, stiffness: 300 };

const labelVariants = {
  hidden: { opacity: 0, width: 0 },
  visible: { opacity: 1, width: "auto" },
};

export interface SidebarProps {
  className?: string;
  collapsed: boolean;
  onToggleCollapse: () => void;
  selectedChannel?: string;
  channelCounts?: Record<string, number>;
  channelConnected?: Record<string, boolean>;
  agentActive?: boolean;
  onChannelSelect?: (channelId: string) => void;
  onSettingsClick?: () => void;
  onAddChannelClick?: () => void;
  onAgentClick?: () => void;
}

export function Sidebar({
  className,
  collapsed,
  onToggleCollapse,
  selectedChannel = "all",
  channelCounts = {},
  channelConnected = {},
  agentActive = false,
  onChannelSelect,
  onSettingsClick,
  onAddChannelClick,
  onAgentClick,
}: SidebarProps) {
  const { t } = useTranslation();
  const { data: session } = useSession();
  const contentRef = React.useRef<HTMLDivElement>(null);
  const [expandedWidth, setExpandedWidth] = React.useState(149);

  // Measure content width dynamically so sidebar hugs the longest item
  React.useEffect(() => {
    if (collapsed || !contentRef.current) return;
    const measure = () => {
      const el = contentRef.current;
      if (!el) return;
      // Temporarily remove width constraint to measure natural width
      const nav = el.closest("nav");
      if (!nav) return;
      const prev = nav.style.width;
      nav.style.width = "max-content";
      const natural = el.scrollWidth + 16; // 16px for border-r + breathing room
      nav.style.width = prev;
      setExpandedWidth(Math.max(149, Math.min(natural, 240)));
    };
    measure();
  }, [collapsed, session?.user?.name]);

  const totalCount = Object.entries(channelCounts)
    .filter(([key]) => key.toLowerCase() !== "gmail")
    .reduce((sum, [, count]) => sum + count, 0);

  return (
    <TooltipProvider delayDuration={0}>
      <motion.nav
        className={cn(
          "relative hidden lg:flex flex-col h-full border-r",
          "bg-background",
          "border-black/5 dark:border-white/5",
          className,
        )}
        animate={{ width: collapsed ? 64 : expandedWidth }}
        transition={sidebarTransition}
        role="navigation"
        aria-label={t("navigation.home")}
      >
        {/* Toggle button */}
        <button
          onClick={onToggleCollapse}
          className="absolute -right-3 top-1/2 -translate-y-1/2 z-10 w-6 h-6 rounded-full bg-white dark:bg-card border border-black/10 dark:border-white/10 flex items-center justify-center shadow-sm hover:bg-muted dark:hover:bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <CuteChevronLeftIcon
            className={cn(
              "h-3 w-3 transition-transform",
              !collapsed && "rotate-0",
              collapsed && "rotate-180",
            )}
          />
        </button>

        {/* Channel list - scrollable */}
        <div ref={contentRef} className="flex-1 flex flex-col overflow-y-auto py-2 gap-0.5">
          {/* All Messages */}
          <SidebarItem
            icon={WorkspaceFlowIcon}
            label={t("navigation.allMessages")}
            count={totalCount}
            isSelected={selectedChannel === "all"}
            collapsed={collapsed}
            onClick={() => onChannelSelect?.("all")}
          />

          {/* Divider */}
          <div
            className={cn(
              "h-px bg-black/5 dark:bg-white/5 my-1",
              collapsed ? "mx-3" : "mx-2",
            )}
          />

          {/* Channels */}
          {defaultChannels.map((channel) => (
            <SidebarItem
              key={channel.id}
              icon={channel.icon}
              label={channel.name}
              count={channelCounts[channel.id]}
              isSelected={selectedChannel === channel.id}
              isConnected={channelConnected[channel.id]}
              collapsed={collapsed}
              onClick={() => onChannelSelect?.(channel.id)}
            />
          ))}

          {/* Add Channel */}
          <SidebarItem
            icon={CutePlusIcon}
            label={t("common.addChannel")}
            collapsed={collapsed}
            onClick={onAddChannelClick}
            iconClassName="h-4 w-4"
            className="mt-1"
          />
        </div>

        {/* Bottom Section */}
        <div
          className={cn(
            "flex flex-col py-2 gap-1 border-t border-black/5 dark:border-white/5",
            collapsed ? "items-center" : "px-1",
          )}
        >
          {/* Agent */}
          <SidebarBottomItem
            icon={CuteBotIcon}
            label={agentActive ? t("agent.active") : t("agent.idle")}
            collapsed={collapsed}
            onClick={onAgentClick}
            active={agentActive}
            badge={
              agentActive ? (
                <span className="absolute top-1 right-1 w-2 h-2 bg-brand-500 rounded-full animate-pulse" />
              ) : undefined
            }
          />

          {/* Settings */}
          <SidebarBottomItem
            icon={CuteSettingsIcon}
            label={t("common.settings")}
            collapsed={collapsed}
            onClick={onSettingsClick}
          />

          {/* User Avatar */}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                className={cn(
                  "flex items-center gap-3 rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
                  "hover:bg-black/[0.04] dark:hover:bg-white/[0.06]",
                  collapsed ? "w-10 h-10 justify-center mx-auto" : "w-full px-3 py-2",
                )}
                onClick={() => signOut({ callbackUrl: "/auth/signin" })}
                aria-label={t("common.signOut")}
              >
                <Avatar className="w-8 h-8 ring-2 ring-transparent hover:ring-brand-500/50 transition-all shrink-0">
                  {session?.user?.image && (
                    <AvatarImage
                      src={session.user.image}
                      alt={session?.user?.name || "User avatar"}
                    />
                  )}
                  <AvatarFallback className="text-xs">
                    {session?.user?.name?.charAt(0)?.toUpperCase() || "U"}
                  </AvatarFallback>
                </Avatar>
                <AnimatePresence>
                  {!collapsed && (
                    <motion.div
                      className="flex flex-col items-start overflow-hidden"
                      initial="hidden"
                      animate="visible"
                      exit="hidden"
                      variants={labelVariants}
                      transition={{ duration: 0.15 }}
                    >
                      <span className="text-sm font-medium truncate max-w-[140px]">
                        {session?.user?.name || "User"}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {t("common.signOut")}
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </button>
            </TooltipTrigger>
            {collapsed && (
              <TooltipContent side="right">
                <p className="font-medium">{session?.user?.name || "User"}</p>
                <p className="text-xs text-muted-foreground">
                  {t("common.signOut")}
                </p>
              </TooltipContent>
            )}
          </Tooltip>
        </div>
      </motion.nav>
    </TooltipProvider>
  );
}

interface SidebarItemProps {
  icon: React.ComponentType<{ className?: string; size?: number }>;
  label: string;
  count?: number;
  isSelected?: boolean;
  isConnected?: boolean;
  collapsed: boolean;
  onClick?: () => void;
  iconClassName?: string;
  className?: string;
}

function SidebarItem({
  icon: Icon,
  label,
  count,
  isSelected,
  isConnected,
  collapsed,
  onClick,
  iconClassName = "h-5 w-5",
  className,
}: SidebarItemProps) {
  const content = (
    <button
      onClick={onClick}
      className={cn(
        "relative flex items-center gap-3 rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
        "hover:bg-black/[0.04] dark:hover:bg-white/[0.06]",
        collapsed ? "w-10 h-10 justify-center mx-auto" : "w-full px-2 py-1.5 mx-1",
        isSelected &&
        "bg-black/[0.06] dark:bg-white/[0.08] text-brand-600 dark:text-brand-400",
        className,
      )}
      aria-current={isSelected ? "page" : undefined}
      aria-label={label}
    >
      <span className="shrink-0 relative">
        <Icon className={iconClassName} />
        {isConnected && (
          <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-semantic-success rounded-full border border-background" />
        )}
      </span>

      <AnimatePresence>
        {!collapsed && (
          <motion.span
            className="flex-1 flex items-center justify-between overflow-hidden"
            initial="hidden"
            animate="visible"
            exit="hidden"
            variants={labelVariants}
            transition={{ duration: 0.15 }}
          >
            <span className="text-sm font-medium truncate">{label}</span>
            {count !== undefined && count > 0 && (
              <span className="ml-auto min-w-[20px] h-5 flex items-center justify-center px-1.5 text-[11px] font-bold rounded-full bg-brand-500 text-white tabular-nums shrink-0">
                {count > 99 ? "99+" : count}
              </span>
            )}
          </motion.span>
        )}
      </AnimatePresence>

      {/* Badge in collapsed mode */}
      {collapsed && count !== undefined && count > 0 && (
        <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] flex items-center justify-center px-1 text-[10px] font-bold rounded-full bg-brand-500 text-white tabular-nums">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </button>
  );

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{content}</TooltipTrigger>
        <TooltipContent side="right">
          <p>
            {label}
            {count !== undefined && count > 0 ? ` (${count})` : ""}
          </p>
        </TooltipContent>
      </Tooltip>
    );
  }

  return content;
}

interface SidebarBottomItemProps {
  icon: React.ComponentType<{ className?: string; size?: number }>;
  label: string;
  collapsed: boolean;
  onClick?: () => void;
  active?: boolean;
  badge?: React.ReactNode;
}

function SidebarBottomItem({
  icon: Icon,
  label,
  collapsed,
  onClick,
  active,
  badge,
}: SidebarBottomItemProps) {
  const content = (
    <Button
      variant="ghost"
      size="xs"
      className={cn(
        "relative flex items-center gap-2 justify-start",
        collapsed ? "w-10 p-0 justify-center" : "w-full px-3",
        active && "text-brand-600 dark:text-brand-400",
      )}
      onClick={onClick}
      aria-label={label}
    >
      <Icon className="h-4 w-4 shrink-0" />
      {badge}
      <AnimatePresence>
        {!collapsed && (
          <motion.span
            className="text-sm font-medium overflow-hidden"
            initial="hidden"
            animate="visible"
            exit="hidden"
            variants={labelVariants}
            transition={{ duration: 0.15 }}
          >
            {label}
          </motion.span>
        )}
      </AnimatePresence>
    </Button>
  );

  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>{content}</TooltipTrigger>
        <TooltipContent side="right">
          <p>{label}</p>
        </TooltipContent>
      </Tooltip>
    );
  }

  return content;
}
