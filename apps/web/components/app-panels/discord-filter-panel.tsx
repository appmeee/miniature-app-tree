"use client";

import { cn } from "@/lib/utils";
import { DiscordSidebarSection } from "@/components/sidebar/discord-sidebar-section";
import type { DiscordFilter } from "@/components/sidebar/sidebar";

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
          ? "border-gray-800 bg-gray-900/50"
          : "border-gray-200 bg-gray-50",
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
