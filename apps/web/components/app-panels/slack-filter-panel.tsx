"use client";

import { cn } from "@/lib/utils";
import { SlackSidebarSection } from "@/components/sidebar/slack-sidebar-section";
import type { SlackFilter } from "@/components/sidebar/inbox-sidebar";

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
          ? "border-border bg-transparent"
          : "border-border bg-muted",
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
