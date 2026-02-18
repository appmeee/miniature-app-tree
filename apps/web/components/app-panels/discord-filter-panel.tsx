"use client";

import { cn } from "@/lib/utils";
import { DiscordSidebarSection } from "@/components/sidebar/discord-sidebar-section";
import type { DiscordFilter } from "@/components/sidebar/inbox-sidebar";

interface DiscordFilterPanelProps {
  isDark: boolean;
  isConnected: boolean;
  unreadCount: number;
  selectedFilter?: DiscordFilter;
  onOpenIntegrations: () => void;
  onSelect: (filter: DiscordFilter) => void;
}

export function DiscordFilterPanel({
  isDark,
  isConnected,
  unreadCount,
  selectedFilter,
  onOpenIntegrations,
  onSelect,
}: DiscordFilterPanelProps) {
  return (
    <div
      className={cn(
        "w-64 h-full border-r flex-shrink-0 overflow-hidden",
        isDark
          ? "border-border bg-transparent"
          : "border-border bg-muted",
      )}
    >
      <DiscordSidebarSection
        isConnected={isConnected}
        collapsed={false}
        isSelected={true}
        unreadCount={unreadCount}
        selectedFilter={selectedFilter}
        onConnect={onOpenIntegrations}
        onSelect={onSelect}
        onManageServers={onOpenIntegrations}
      />
    </div>
  );
}
