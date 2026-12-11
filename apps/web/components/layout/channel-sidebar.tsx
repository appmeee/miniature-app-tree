"use client";

import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import {
  CuteSettingsIcon,
  CutePlusIcon,
  CuteBotIcon,
} from "@/components/icons/cute-icons";
import { signOut, useSession } from "next-auth/react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";
import { clearAllRecoveryKeys } from "@/components/providers/matrix/utils/storage";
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
          "relative hidden lg:flex flex-col h-full border-r border-border",
          "bg-background",
          className,
        )}
        animate={{ width: collapsed ? 64 : expandedWidth }}
        transition={sidebarTransition}
        role="navigation"
        aria-label={t("navigation.home")}
      >
        <div
          ref={contentRef}
          className="flex-1 flex flex-col overflow-y-auto px-2 py-2 gap-0.5"
        >
          <SidebarItem
            icon={WorkspaceFlowIcon}
            label={t("navigation.allMessages")}
            count={totalCount}
            isSelected={selectedChannel === "all"}
            collapsed={collapsed}
            onClick={() => onChannelSelect?.("all")}
          />

          <div className="h-px bg-border mx-2 my-1" />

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

          <SidebarItem
            icon={CutePlusIcon}
            label={t("common.addChannel")}
            collapsed={collapsed}
            onClick={onAddChannelClick}
            className="mt-1"
          />
        </div>

        <div className="flex flex-col gap-0.5 border-t border-border px-2 py-2">
          <SidebarItem
            icon={CuteBotIcon}
            label={agentActive ? t("agent.active") : t("agent.idle")}
            collapsed={collapsed}
            onClick={onAgentClick}
            isActive={agentActive}
          />

          <SidebarItem
            icon={CuteSettingsIcon}
            label={t("common.settings")}
            collapsed={collapsed}
            onClick={onSettingsClick}
          />

          <WithTooltip
            collapsed={collapsed}
            content={
              <>
                <p className="font-medium">{session?.user?.name || "User"}</p>
                <p className="text-xs text-muted-foreground">
                  {t("common.signOut")}
                </p>
              </>
            }
          >
            <button
              className={rowClassName(collapsed)}
              onClick={() => {
                clearAllRecoveryKeys();
                signOut({ callbackUrl: "/auth/signin" });
              }}
              aria-label={t("common.signOut")}
            >
              <Avatar size="xs" className="h-5 w-5">
                {session?.user?.image && (
                  <AvatarImage
                    src={session.user.image}
                    alt={session?.user?.name || "User avatar"}
                  />
                )}
                <AvatarFallback className="text-[10px]">
                  {session?.user?.name?.charAt(0)?.toUpperCase() || "U"}
                </AvatarFallback>
              </Avatar>
              <AnimatePresence>
                {!collapsed && (
                  <motion.span
                    className="flex min-w-0 flex-1 flex-col items-start overflow-hidden"
                    initial="hidden"
                    animate="visible"
                    exit="hidden"
                    variants={labelVariants}
                    transition={{ duration: 0.15 }}
                  >
                    <span className="max-w-full truncate text-sm font-medium leading-tight">
                      {session?.user?.name || "User"}
                    </span>
                    <span className="text-xs font-normal leading-tight text-muted-foreground">
                      {t("common.signOut")}
                    </span>
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          </WithTooltip>

          <SidebarItem
            icon={collapsed ? PanelLeftOpen : PanelLeftClose}
            label={t("common.collapse")}
            ariaLabel={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            tooltip={collapsed ? "Expand sidebar" : undefined}
            collapsed={collapsed}
            onClick={onToggleCollapse}
          />
        </div>
      </motion.nav>
    </TooltipProvider>
  );
}

function rowClassName(collapsed: boolean) {
  return cn(
    "relative flex h-9 w-full items-center gap-3 rounded-lg px-2 text-sm font-medium transition-colors",
    "hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    collapsed && "justify-center",
  );
}

function WithTooltip({
  collapsed,
  content,
  children,
}: {
  collapsed: boolean;
  content: React.ReactNode;
  children: React.ReactElement;
}) {
  if (!collapsed) return children;

  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right">{content}</TooltipContent>
    </Tooltip>
  );
}

interface SidebarItemProps {
  icon: React.ComponentType<{ className?: string; size?: number }>;
  label: string;
  ariaLabel?: string;
  tooltip?: string;
  count?: number;
  isSelected?: boolean;
  isConnected?: boolean;
  isActive?: boolean;
  collapsed: boolean;
  onClick?: () => void;
  className?: string;
}

function SidebarItem({
  icon: Icon,
  label,
  ariaLabel,
  tooltip,
  count,
  isSelected,
  isConnected,
  isActive,
  collapsed,
  onClick,
  className,
}: SidebarItemProps) {
  const hasCount = count !== undefined && count > 0;

  return (
    <WithTooltip
      collapsed={collapsed}
      content={
        <p>
          {tooltip ?? label}
          {hasCount ? ` (${count})` : ""}
        </p>
      }
    >
      <button
        onClick={onClick}
        className={cn(
          rowClassName(collapsed),
          isSelected && "bg-accent text-brand-600 dark:text-brand-400",
          isActive && "text-brand-600 dark:text-brand-400",
          className,
        )}
        aria-current={isSelected ? "page" : undefined}
        aria-label={ariaLabel ?? label}
      >
        <span className="relative shrink-0">
          <Icon className="h-5 w-5" />
          {isConnected && (
            <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-semantic-success rounded-full border border-background" />
          )}
          {isActive && (
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-brand-500 rounded-full animate-pulse" />
          )}
          {collapsed && hasCount && (
            <span className="absolute -top-1.5 -right-2 min-w-[18px] h-[18px] flex items-center justify-center px-1 text-[10px] font-bold rounded-full bg-brand-500 text-white tabular-nums">
              {count > 99 ? "99+" : count}
            </span>
          )}
        </span>

        <AnimatePresence>
          {!collapsed && (
            <motion.span
              className="flex min-w-0 flex-1 items-center justify-between overflow-hidden"
              initial="hidden"
              animate="visible"
              exit="hidden"
              variants={labelVariants}
              transition={{ duration: 0.15 }}
            >
              <span className="truncate">{label}</span>
              {hasCount && (
                <span className="ml-auto min-w-[20px] h-5 flex items-center justify-center px-1.5 text-[11px] font-bold rounded-full bg-brand-500 text-white tabular-nums shrink-0">
                  {count > 99 ? "99+" : count}
                </span>
              )}
            </motion.span>
          )}
        </AnimatePresence>
      </button>
    </WithTooltip>
  );
}
