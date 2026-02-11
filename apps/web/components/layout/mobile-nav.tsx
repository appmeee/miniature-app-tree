"use client";

import React, { useState } from "react";
import {
  CuteInboxIcon,
  CuteBotIcon,
  CuteSettingsIcon,
  CuteChevronLeftIcon,
} from "@/components/icons/cute-icons";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";
import { platformConfig, type PlatformId } from "@/lib/platforms/config";

type NavTab = "inbox" | "channels" | "agent" | "settings";

interface MobileNavProps {
  className?: string;
  activeTab?: NavTab;
  selectedChannel?: string;
  agentActive?: boolean;
  pendingActionsCount?: number;
  onTabChange?: (tab: NavTab) => void;
  onChannelSelect?: (channelId: string) => void;
}

const channelIds: PlatformId[] = [
  "gmail",
  "discord",
  "slack",
  "whatsapp",
  "imessage",
];

export function MobileNav({
  className,
  activeTab = "inbox",
  selectedChannel = "all",
  agentActive = false,
  pendingActionsCount = 0,
  onTabChange,
  onChannelSelect,
}: MobileNavProps) {
  const { t } = useTranslation();
  const [showChannels, setShowChannels] = useState(false);

  // When in channels view, show the channel picker
  if (showChannels) {
    return (
      <nav
        className={cn(
          "lg:hidden fixed bottom-0 inset-x-0 z-50",
          "bg-background/95 backdrop-blur-sm",
          "border-t border-black/5 dark:border-white/5",
          "safe-area-bottom",
          className,
        )}
      >
        <div className="flex items-center h-14 px-2">
          {/* Back button */}
          <button
            onClick={() => setShowChannels(false)}
            className={cn(
              "flex flex-col items-center justify-center h-full px-3 gap-1",
              "text-muted-foreground",
              "active:scale-95 active:opacity-70",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:rounded-lg",
            )}
            aria-label="Back to navigation"
          >
            <CuteChevronLeftIcon className="h-5 w-5" />
            <span className="text-[10px] font-medium">Back</span>
          </button>

          {/* All messages */}
          <button
            onClick={() => {
              onChannelSelect?.("all");
              setShowChannels(false);
            }}
            className={cn(
              "flex flex-col items-center justify-center flex-1 h-full gap-1",
              "transition-colors active:scale-95 active:opacity-70",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:rounded-lg",
              selectedChannel === "all"
                ? "text-brand-600 dark:text-brand-400"
                : "text-muted-foreground",
            )}
            aria-label="All messages"
          >
            <CuteInboxIcon className="h-5 w-5" />
            <span className="text-[10px] font-medium">All</span>
          </button>

          {/* Channel icons */}
          {channelIds.map((platformId) => {
            const platform = platformConfig[platformId];
            const PlatformIcon = platform.icon;
            const isActive = selectedChannel === platformId;

            return (
              <button
                key={platformId}
                onClick={() => {
                  onChannelSelect?.(platformId);
                  setShowChannels(false);
                }}
                className={cn(
                  "flex flex-col items-center justify-center flex-1 h-full gap-1",
                  "transition-colors active:scale-95 active:opacity-70",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:rounded-lg",
                )}
                style={{
                  color: isActive ? platform.color : undefined,
                }}
                aria-label={`${platform.label} channel`}
              >
                <PlatformIcon className="h-5 w-5" />
                <span className="text-[10px] font-medium">
                  {platform.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    );
  }

  // Main nav tabs
  const tabs: {
    id: NavTab;
    icon: React.ComponentType<{ className?: string }>;
    label: string;
  }[] = [
    {
      id: "inbox",
      icon: CuteInboxIcon,
      label: t("navigation.inbox") || "Inbox",
    },
    {
      id: "channels",
      icon:
        platformConfig[selectedChannel as PlatformId]?.icon || CuteInboxIcon,
      label: platformConfig[selectedChannel as PlatformId]?.label || "Channels",
    },
    { id: "agent", icon: CuteBotIcon, label: t("agent.title") || "Agent" },
    {
      id: "settings",
      icon: CuteSettingsIcon,
      label: t("common.settings") || "Settings",
    },
  ];

  return (
    <nav
      className={cn(
        "lg:hidden fixed bottom-0 inset-x-0 z-50",
        "bg-background/90 backdrop-blur-sm",
        "border-t border-black/5 dark:border-white/5",
        "safe-area-bottom",
        className,
      )}
      aria-label={t("navigation.mobile") || "Mobile navigation"}
    >
      <div className="flex items-center justify-around h-14 px-2">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive =
            activeTab === tab.id ||
            (tab.id === "channels" && selectedChannel !== "all");
          const showBadge = tab.id === "agent" && pendingActionsCount > 0;

          return (
            <button
              key={tab.id}
              onClick={() => {
                if (tab.id === "channels") {
                  setShowChannels(true);
                } else {
                  onTabChange?.(tab.id);
                }
              }}
              className={cn(
                "flex flex-col items-center justify-center flex-1 h-full gap-1 relative",
                "transition-colors touch-manipulation",
                "active:scale-95 active:opacity-70",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:rounded-lg",
                isActive
                  ? "text-brand-600 dark:text-brand-400"
                  : "text-muted-foreground",
              )}
              style={{
                color:
                  tab.id === "channels" && selectedChannel !== "all"
                    ? platformConfig[selectedChannel as PlatformId]?.color
                    : undefined,
              }}
              aria-current={isActive ? "page" : undefined}
              aria-label={tab.label}
            >
              <div className="relative">
                <Icon
                  className={cn(
                    "h-6 w-6 transition-transform",
                    isActive && "scale-110",
                  )}
                />

                {/* Agent active indicator */}
                {tab.id === "agent" && agentActive && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-brand-500 rounded-full animate-pulse" />
                )}

                {/* Pending actions badge */}
                {showBadge && (
                  <span className="absolute -top-1 -right-2 min-w-[16px] h-[16px] flex items-center justify-center px-1 text-[9px] font-bold rounded-full bg-brand-500 text-white tabular-nums">
                    {pendingActionsCount > 9 ? "9+" : pendingActionsCount}
                  </span>
                )}
              </div>

              <span
                className={cn(
                  "text-[10px] font-medium transition-opacity",
                  isActive ? "opacity-100" : "opacity-70",
                )}
              >
                {tab.label}
              </span>

              {/* Active indicator bar */}
              {isActive && (
                <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-brand-500 rounded-full" />
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
