"use client";

import React from "react";
import {
  CuteSettingsIcon,
  CutePlusIcon,
  CuteBotIcon,
} from "@/components/icons/cute-icons";
import { signOut, useSession } from "next-auth/react";
import { Button } from "@/components/ui/button";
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

interface NavRailProps {
  className?: string;
  selectedChannel?: string;
  channelCounts?: Record<string, number>;
  channelConnected?: Record<string, boolean>;
  agentActive?: boolean;
  onChannelSelect?: (channelId: string) => void;
  onSettingsClick?: () => void;
  onAddChannelClick?: () => void;
  onAgentClick?: () => void;
}

export function NavRail({
  className,
  selectedChannel = "all",
  channelCounts = {},
  channelConnected = {},
  agentActive = false,
  onChannelSelect,
  onSettingsClick,
  onAddChannelClick,
  onAgentClick,
}: NavRailProps) {
  const { t } = useTranslation();
  const { data: session } = useSession();

  const totalCount = Object.entries(channelCounts)
    .filter(([key]) => key.toLowerCase() !== "gmail")
    .reduce((sum, [, count]) => sum + count, 0);

  return (
    <TooltipProvider delayDuration={0}>
      <nav
        className={cn(
          "hidden lg:flex flex-col w-14 h-full border-r",
          "bg-background",
          "border-black/5 dark:border-white/5",
          className,
        )}
        aria-label={t("navigation.home")}
      >
        {/* Main Navigation - no logo section since header spans full width */}
        <div className="flex-1 flex flex-col items-center py-2 gap-0.5 overflow-y-auto scrollbar-hide">
          {/* All Messages */}
          <NavRailItem
            icon={WorkspaceFlowIcon}
            label={t("navigation.allMessages")}
            count={totalCount}
            isSelected={selectedChannel === "all"}
            onClick={() => onChannelSelect?.("all")}
          />

          {/* Divider */}
          <div className="w-8 h-px bg-black/5 dark:bg-white/5 my-2" />

          {/* Channels */}
          {defaultChannels.map((channel) => (
            <NavRailItem
              key={channel.id}
              icon={channel.icon}
              label={channel.name}
              count={channelCounts[channel.id]}
              isSelected={selectedChannel === channel.id}
              isConnected={channelConnected[channel.id]}
              onClick={() => onChannelSelect?.(channel.id)}
            />
          ))}

          {/* Add Channel */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="w-8 h-8 mt-1 text-muted-foreground hover:text-foreground"
                onClick={onAddChannelClick}
                aria-label={t("common.addChannel")}
              >
                <CutePlusIcon className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">
              <p>{t("common.addChannel")}</p>
            </TooltipContent>
          </Tooltip>
        </div>

        {/* Bottom Section */}
        <div className="flex flex-col items-center py-2 gap-1 border-t border-black/5 dark:border-white/5">
          {/* Agent Status */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className={cn(
                  "w-8 h-8 relative",
                  agentActive && "text-brand-600 dark:text-brand-400",
                )}
                onClick={onAgentClick}
                aria-label={agentActive ? t("agent.active") : t("agent.idle")}
              >
                <CuteBotIcon className="h-4 w-4" />
                {agentActive && (
                  <span className="absolute top-1 right-1 w-2 h-2 bg-brand-500 rounded-full animate-pulse" />
                )}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">
              <p>{agentActive ? t("agent.active") : t("agent.idle")}</p>
            </TooltipContent>
          </Tooltip>

          {/* Settings */}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="w-8 h-8"
                onClick={onSettingsClick}
                aria-label={t("common.settings")}
              >
                <CuteSettingsIcon className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">
              <p>{t("common.settings")}</p>
            </TooltipContent>
          </Tooltip>

          {/* User Avatar */}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                className="w-8 h-8 rounded-full overflow-hidden ring-2 ring-transparent hover:ring-brand-500/50 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                onClick={() => {
                  clearAllRecoveryKeys();
                  signOut({ callbackUrl: "/auth/signin" });
                }}
                aria-label={t("common.signOut")}
              >
                <Avatar className="w-full h-full">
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
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">
              <p className="font-medium">{session?.user?.name || "User"}</p>
              <p className="text-xs text-muted-foreground">
                {t("common.signOut")}
              </p>
            </TooltipContent>
          </Tooltip>
        </div>
      </nav>
    </TooltipProvider>
  );
}

interface NavRailItemProps {
  icon: React.ComponentType<{ className?: string; size?: number }>;
  label: string;
  count?: number;
  isSelected?: boolean;
  isConnected?: boolean;
  onClick?: () => void;
}

function NavRailItem({
  icon: Icon,
  label,
  count,
  isSelected,
  isConnected,
  onClick,
}: NavRailItemProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          onClick={onClick}
          className={cn(
            "relative flex items-center justify-center w-8 h-8 rounded-lg transition-all",
            "hover:bg-black/[0.04] dark:hover:bg-white/[0.06]",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500",
            isSelected &&
              "bg-black/[0.06] dark:bg-white/[0.08] text-brand-600 dark:text-brand-400",
          )}
          aria-current={isSelected ? "page" : undefined}
          aria-label={label}
        >
          <Icon className="h-4 w-4" />

          {/* Connection indicator */}
          {isConnected && (
            <span className="absolute bottom-1 right-1 w-2 h-2 bg-semantic-success rounded-full border border-background" />
          )}

          {/* Unread count badge */}
          {count && count > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] flex items-center justify-center px-1 text-[10px] font-bold rounded-full bg-brand-500 text-white tabular-nums">
              {count > 99 ? "99+" : count}
            </span>
          )}
        </button>
      </TooltipTrigger>
      <TooltipContent side="right">
        <p>
          {label}
          {count && count > 0 ? ` (${count})` : ""}
        </p>
      </TooltipContent>
    </Tooltip>
  );
}
