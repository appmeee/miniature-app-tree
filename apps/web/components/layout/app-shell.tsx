"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { Sidebar } from "./channel-sidebar";
import { MobileNav } from "./mobile-nav";
import { Header } from "./header";
import { AgentBar, type PendingAction } from "./agent-bar";
import type { AgentInsight } from "@/hooks/use-ai-commands";
import { useElectron } from "@/hooks/use-electron";
import { KeyboardShortcutsDialog } from "@/components/ui/keyboard-shortcuts-dialog";

type MobileTab = "inbox" | "channels" | "agent" | "settings";

interface AppShellProps {
  children: React.ReactNode;
  className?: string;

  // Navigation state
  selectedChannel?: string;
  channelCounts?: Record<string, number>;
  channelConnected?: Record<string, boolean>;
  mobileTab?: MobileTab;

  // Header state
  headerTitle?: string;
  headerSubtitle?: string;

  // Agent state
  agentActive?: boolean;
  agentProcessing?: boolean;
  agentProcessingLabel?: string;
  agentInsight?: AgentInsight | null;
  pendingActions?: PendingAction[];

  // Sidebar state
  sidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;

  // Callbacks
  onChannelSelect?: (channelId: string) => void;
  onMobileTabChange?: (tab: MobileTab) => void;
  onSearchClick?: () => void;
  onCommandPaletteClick?: () => void;
  onSettingsClick?: () => void;
  onAddChannelClick?: () => void;
  onAgentClick?: () => void;
  onAgentReview?: () => void;
  onAgentApproveAll?: () => void;
  onAgentDismiss?: () => void;
  onDismissInsight?: () => void;
  onNotificationsClick?: () => void;
  onOpenNotificationSettings?: () => void;
  onSelectNotification?: (notification: {
    id: string;
    conversationId?: string;
  }) => void;
  // Full panel openers (optional - for "View All" in peek cards)
  onOpenFullCalendar?: () => void;
  onOpenFullContacts?: () => void;
  onSelectContact?: (contact: {
    id: string;
    name: string | null;
    email: string | null;
    avatarUrl: string | null;
    metadata: { platforms?: string[]; phone?: string } | null;
    conversationCount: number;
    updatedAt: string;
  }) => void;
}

export function AppShell({
  children,
  className,
  selectedChannel = "all",
  channelCounts = {},
  channelConnected = {},
  sidebarCollapsed = false,
  onToggleSidebar,
  mobileTab = "inbox",
  headerTitle,
  headerSubtitle,
  agentActive = false,
  agentProcessing = false,
  agentProcessingLabel,
  agentInsight,
  pendingActions = [],
  onChannelSelect,
  onMobileTabChange,
  onSearchClick,
  onCommandPaletteClick,
  onSettingsClick,
  onAddChannelClick,
  onAgentClick,
  onAgentReview,
  onAgentApproveAll,
  onAgentDismiss,
  onDismissInsight,
  onNotificationsClick,
  onOpenNotificationSettings,
  onSelectNotification,
  onOpenFullCalendar,
  onOpenFullContacts,
  onSelectContact,
}: AppShellProps) {
  const { isElectron, platform } = useElectron();
  const isMacElectron = isElectron && platform === "darwin";

  return (
    <div
      className={cn(
        "flex flex-col h-dvh w-full overflow-hidden",
        "bg-background",
        className,
      )}
    >
      {/* Full-width Header spanning entire top */}
      <Header
        className={cn(isMacElectron && "pt-7")}
        title={headerTitle}
        subtitle={headerSubtitle}
        agentActive={agentActive}
        agentProcessing={agentProcessing}
        pendingActionsCount={pendingActions.length}
        onSearchClick={onSearchClick}
        onCommandPaletteClick={onCommandPaletteClick}
        onAgentClick={onAgentClick}
        onNotificationsClick={onNotificationsClick}
        onOpenNotificationSettings={onOpenNotificationSettings}
        onSelectNotification={onSelectNotification}
        onOpenFullCalendar={onOpenFullCalendar}
        onOpenFullContacts={onOpenFullContacts}
        onSelectContact={onSelectContact}
      />

      {/* Below header: NavRail + Main Content */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Desktop Sidebar */}
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={onToggleSidebar || (() => {})}
          selectedChannel={selectedChannel}
          channelCounts={channelCounts}
          channelConnected={channelConnected}
          agentActive={agentActive}
          onChannelSelect={onChannelSelect}
          onSettingsClick={onSettingsClick}
          onAddChannelClick={onAddChannelClick}
          onAgentClick={onAgentClick}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <AgentBar
            pendingActions={pendingActions}
            isProcessing={agentProcessing}
            processingLabel={agentProcessingLabel}
            insight={agentInsight}
            sidebarCollapsed={sidebarCollapsed}
            onReview={onAgentReview}
            onApproveAll={onAgentApproveAll}
            onDismiss={onAgentDismiss}
            onDismissInsight={onDismissInsight}
          />

          {/* Main Content Area */}
          <main
            id="main-content"
            role="main"
            className={cn(
              "flex flex-1 min-h-0 min-w-0 overflow-hidden relative",
              "pb-[calc(3.5rem+env(safe-area-inset-bottom))] lg:pb-0",
            )}
          >
            {children}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Nav */}
      <MobileNav
        activeTab={mobileTab}
        selectedChannel={selectedChannel}
        agentActive={agentActive}
        pendingActionsCount={pendingActions.length}
        onTabChange={onMobileTabChange}
        onChannelSelect={onChannelSelect}
      />

      {/* Keyboard Shortcuts Dialog - opens with ? key */}
      <KeyboardShortcutsDialog />
    </div>
  );
}

// Re-export child components for convenience
export { NavRail } from "./nav-rail";
export { Sidebar, type SidebarProps } from "./channel-sidebar";
export { MobileNav } from "./mobile-nav";
export { Header } from "./header";
export { AgentBar, type PendingAction } from "./agent-bar";
export { SlideOver, BottomSheet } from "./slide-over";
