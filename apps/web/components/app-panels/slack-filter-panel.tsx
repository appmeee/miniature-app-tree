"use client";

import { cn } from "@/lib/utils";
import { SlackSidebarSection } from "@/components/sidebar/slack-sidebar-section";
import type { SlackFilter } from "@/components/sidebar/sidebar";

interface SlackFilterPanelProps {
  isDark: boolean;
  isConnected: boolean;
  unreadCount: number;
  selectedFilter?: SlackFilter;
  onOpenIntegrations: () => void;
  onSelect: (filter: SlackFilter) => void;
}

export function SlackFilterPanel({
  isDark,
  isConnected,
  unreadCount,
  selectedFilter,
  onOpenIntegrations,
  onSelect,
}: SlackFilterPanelProps) {
  return (
    <div
      className={cn(
        "w-64 h-full border-r flex-shrink-0 overflow-hidden",
        isDark
          ? "border-gray-800 bg-gray-900/50"
          : "border-gray-200 bg-gray-50",
      )}
    >
      <SlackSidebarSection
        isConnected={isConnected}
        collapsed={false}
        isSelected={true}
        unreadCount={unreadCount}
        selectedFilter={selectedFilter}
        onConnect={onOpenIntegrations}
        onSelect={onSelect}
        onAddWorkspace={onOpenIntegrations}
      />
    </div>
  );
}
