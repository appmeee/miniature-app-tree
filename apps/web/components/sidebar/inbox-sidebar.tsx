"use client";

import React, { useMemo } from "react";
import {
  CutePlusIcon,
  CuteSettingsIcon,
  CuteLogOutIcon,
  CuteLoaderIcon,
  CuteStarIcon,
} from "@/components/icons/cute-icons";
import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";
import { clearAllRecoveryKeys } from "@/components/providers/matrix/utils/storage";
import {
  GmailIcon,
  SlackIcon,
  DiscordIcon,
  WhatsAppIcon,
  AppMeeeIcon,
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
import {
  PriorityPulseIcon,
  WorkspaceFlowIcon,
} from "@/components/icons/custom-icons";
import {
  DiscordSidebarSection,
  type DiscordFilter,
} from "./discord-sidebar-section";
import { SlackSidebarSection, type SlackFilter } from "./slack-sidebar-section";

// Re-export for use by parent components
export type { DiscordFilter } from "./discord-sidebar-section";
export type { SlackFilter } from "./slack-sidebar-section";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Badge } from "@/components/ui/badge";
import { SettingsModal } from "@/components/settings/settings-modal";
import { SearchModal } from "@/components/search/search-modal";
import { AddChannelModal } from "@/components/channels/add-channel-modal";
import { IntegrationsModal } from "@/components/integrations/integrations-modal";
import { useSession } from "next-auth/react";
import { useMatrixCore } from "@/components/providers/matrix/core-provider";
import { useMatrixBridges } from "@/components/providers/matrix/providers/matrix-bridges-provider";
import { useElectron } from "@/hooks/use-electron";

import type { BridgeType } from "@/lib/matrix/client";

interface ChannelConfig {
  id: string;
  name: string;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  count: number;
  bridgeType?: BridgeType;
  requiresAuth?: boolean; // For OAuth-based integrations like Gmail
  description: string;
}

const channels: ChannelConfig[] = [
  {
    id: "gmail",
    name: "Gmail",
    icon: GmailIcon,
    count: 12,
    bridgeType: undefined,
    requiresAuth: true,
    description: "Personal and work emails",
  },
  {
    id: "outlook",
    name: "Outlook",
    icon: OutlookIcon,
    count: 0,
    bridgeType: undefined,
    requiresAuth: true,
    description: "Microsoft Outlook emails",
  },
  {
    id: "slack",
    name: "Slack",
    icon: SlackIcon,
    count: 5,
    bridgeType: "slack",
    description: "Team integration",
  },
  {
    id: "discord",
    name: "Discord",
    icon: DiscordIcon,
    count: 3,
    bridgeType: "discord",
    description: "Discord integration",
  },
  {
    id: "whatsapp",
    name: "WhatsApp",
    icon: WhatsAppIcon,
    count: 0,
    bridgeType: "whatsapp",
    description: "WhatsApp integration",
  },
  {
    id: "signal",
    name: "Signal",
    icon: SignalIcon,
    count: 0,
    bridgeType: "signal",
    description: "Signal private messaging",
  },
  {
    id: "imessage",
    name: "iMessage",
    icon: IMessageIcon,
    count: 14,
    bridgeType: "imessage",
    description: "iMessage integration",
  },
  {
    id: "googlemessages",
    name: "Messages",
    icon: GoogleMessagesIcon,
    count: 0,
    bridgeType: "googlemessages",
    description: "Google Messages (RCS/SMS)",
  },
  {
    id: "googlevoice",
    name: "Voice",
    icon: GoogleVoiceIcon,
    count: 0,
    bridgeType: "googlevoice",
    description: "Google Voice calls & texts",
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    icon: LinkedInIcon,
    count: 0,
    bridgeType: "linkedin",
    description: "LinkedIn messages",
  },
  {
    id: "telegram",
    name: "Telegram",
    icon: TelegramIcon,
    count: 0,
    bridgeType: "telegram",
    description: "Telegram messaging",
  },
  {
    id: "messenger",
    name: "Messenger",
    icon: FacebookMessengerIcon,
    count: 0,
    bridgeType: "messenger",
    description: "Facebook Messenger",
  },
  {
    id: "instagram",
    name: "Instagram",
    icon: InstagramIcon,
    count: 0,
    bridgeType: "instagram",
    description: "Instagram direct messages",
  },
];

interface SidebarProps {
  className?: string;
  onSearchClick?: () => void;
  onChannelSelect?: (
    channelId: string,
    filter?: DiscordFilter | SlackFilter,
  ) => void;
  selectedChannel?: string;
  channelCounts?: Record<string, number>;
  onCollapsedChange?: (collapsed: boolean) => void;
  discordFilter?: DiscordFilter;
  slackFilter?: SlackFilter;
}

export function Sidebar({
  className,
  onChannelSelect,
  selectedChannel: selectedChannelProp = "all",
  channelCounts = {},
  onCollapsedChange,
  discordFilter: discordFilterProp,
  slackFilter: slackFilterProp,
}: SidebarProps) {
  const { t } = useTranslation();
  // Use props directly - parent controls state via app-store
  const selectedChannel = selectedChannelProp;
  const currentDiscordFilter = discordFilterProp;
  const currentSlackFilter = slackFilterProp;
  const [collapsed, setCollapsed] = React.useState(false);

  // Notify parent when collapsed state changes
  React.useEffect(() => {
    onCollapsedChange?.(collapsed);
  }, [collapsed, onCollapsedChange]);
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [addChannelOpen, setAddChannelOpen] = React.useState(false);
  const [integrationsOpen, setIntegrationsOpen] = React.useState(false);
  const [selectedIntegration, setSelectedIntegration] = React.useState<
    string | undefined
  >();

  // Get authenticated user session
  const { data: session } = useSession();

  // Get Matrix bridge statuses
  const { isConnected: matrixConnected, isLoading: matrixLoading } =
    useMatrixCore();
  const { bridgeStatuses } = useMatrixBridges();

  // Gmail status (non-Matrix integration)
  const [gmailConnected, setGmailConnected] = React.useState(false);
  // Outlook status (non-Matrix integration)
  const [outlookConnected, setOutlookConnected] = React.useState(false);

  // Fetch Gmail and Outlook status on mount
  React.useEffect(() => {
    fetch("/api/integrations/gmail/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setGmailConnected(data.connected);
      })
      .catch(() => {});

    fetch("/api/integrations/outlook/status")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setOutlookConnected(data.connected);
      })
      .catch(() => {});
  }, []);

  // Detect Electron for macOS traffic light padding
  const { isElectron, platform } = useElectron();
  const isMacElectron = isElectron && platform === "darwin";

  // Auto-open integrations modal when ?connect= param is present (fallback for redirect flow)
  React.useEffect(() => {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    const connectPlatform = params.get("connect");

    if (connectPlatform && ["slack", "discord"].includes(connectPlatform)) {
      // Open the integrations modal with the specified platform
      // URL cleanup is handled by the platform login component (e.g., slack-login.tsx)
      setSelectedIntegration(connectPlatform);
      setIntegrationsOpen(true);
    }
  }, []);

  // Get connected channels (in real app, fetch from API)
  // Memoized since channels is a static array - avoids array recreation on every render
  const connectedChannels = useMemo(() => channels.map((ch) => ch.id), []);

  // Calculate total message count (excluding Gmail since emails are separate from messages)
  // Memoized to avoid O(n) recalculation on every render
  const totalCount = useMemo(() => {
    return Object.entries(channelCounts)
      .filter(([key]) => key.toLowerCase() !== "gmail")
      .reduce((sum, [, count]) => sum + count, 0);
  }, [channelCounts]);

  return (
    <TooltipProvider delayDuration={0}>
      <aside
        className={cn(
          "flex flex-col h-full transition-all duration-300 border-r",
          "bg-muted border-border text-foreground",
          "dark:bg-background dark:border-border dark:text-foreground",
          collapsed ? "w-16" : "w-64",
          className,
        )}
        aria-label={t("navigation.home")}
      >
        {/* Logo and Brand - with macOS traffic light padding in Electron */}
        <div
          className={cn(
            "px-3 pb-2 border-b border-border",
            isMacElectron ? "pt-14" : "pt-3", // macOS traffic lights need ~56px safe zone (positioned at y:20 + 12px height + 24px buffer)
          )}
        >
          <div className="flex items-center justify-between">
            <div
              className={cn(
                "flex items-center gap-3",
                collapsed && "justify-center",
                isMacElectron && collapsed && "mt-4", // Extra margin when collapsed to clear traffic lights
              )}
            >
              <AppMeeeIcon size={32} className="flex-shrink-0" />
              {!collapsed && (
                <div className="animate-in slide-in-from-left duration-300">
                  <h1 className="font-bold text-lg">{t("common.appName")}</h1>
                  <p className="text-xs text-muted-foreground">
                    {t("sidebar.unifiedMessaging")}
                  </p>
                </div>
              )}
            </div>
            {!collapsed && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setCollapsed(true)}
                aria-label={t("sidebar.collapseSidebar")}
                aria-expanded={!collapsed}
                className="animate-in fade-in duration-300"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M10 4L6 8L10 12"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </Button>
            )}
          </div>
        </div>

        {/* User Profile Section */}
        <div
          className={cn(
            "px-3 py-2 border-b border-border",
            collapsed && "border-b-0 pb-1",
          )}
        >
          <div
            className={cn(
              "flex items-center gap-3",
              collapsed && "flex-col gap-2",
            )}
          >
            <Avatar className="ring-2 ring-background">
              {session?.user?.image && (
                <AvatarImage
                  src={session.user.image}
                  alt={session?.user?.name || "User"}
                />
              )}
              <AvatarFallback>
                {session?.user?.name?.charAt(0)?.toUpperCase() ||
                  session?.user?.email?.charAt(0)?.toUpperCase() ||
                  "U"}
              </AvatarFallback>
            </Avatar>
            {!collapsed && (
              <div className="flex-1 animate-in slide-in-from-left duration-300">
                <p className="text-sm font-medium text-foreground">
                  {session?.user?.name ||
                    session?.user?.email?.split("@")[0] ||
                    "User"}
                </p>
                <p className="text-xs text-muted-foreground">
                  {session?.user?.email || "Loading..."}
                </p>
              </div>
            )}
            {!collapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="ml-auto"
                    aria-label={t("common.settings")}
                    onClick={() => setSettingsOpen(true)}
                  >
                    <CuteSettingsIcon className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">
                  <p>{t("common.settings")}</p>
                </TooltipContent>
              </Tooltip>
            ) : (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    aria-label={t("common.settings")}
                    onClick={() => setSettingsOpen(true)}
                  >
                    <CuteSettingsIcon className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">
                  <p>{t("common.settings")}</p>
                </TooltipContent>
              </Tooltip>
            )}
          </div>
        </div>

        {/* Sign Out Button */}
        {!collapsed && (
          <div className="px-3 pb-1 animate-in slide-in-from-left duration-300">
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start text-muted-foreground hover:text-foreground"
              aria-label={t("common.signOut")}
              onClick={() => {
                clearAllRecoveryKeys();
                signOut({ callbackUrl: "/auth/signin" });
              }}
            >
              <CuteLogOutIcon className="h-4 w-4 mr-2" />
              {t("common.signOut")}
            </Button>
          </div>
        )}

        {/* Channels Section */}
        <ScrollArea className="flex-1 [&>div]:!overflow-x-hidden">
          <div className={cn("px-3 py-1", collapsed && "p-2 py-4")}>
            {!collapsed && (
              <div className="flex items-center justify-between mb-2 animate-in slide-in-from-left duration-300">
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider">
                  {t("common.channels")}
                </h2>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  aria-label={t("common.addChannel")}
                  onClick={() => setAddChannelOpen(true)}
                >
                  <CutePlusIcon className="h-3 w-3" />
                </Button>
              </div>
            )}

            {/* All Messages */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={selectedChannel === "all" ? "secondary" : "ghost"}
                  className={cn(
                    "w-full justify-start h-8 group relative",
                    collapsed && "justify-center px-0 h-10 w-10 mx-auto",
                    collapsed && selectedChannel === "all" && "bg-accent/50",
                  )}
                  onClick={() => onChannelSelect?.("all")}
                  aria-label={t("navigation.allMessages")}
                  aria-current={selectedChannel === "all" ? "page" : undefined}
                >
                  <WorkspaceFlowIcon className="h-4 w-4 flex-shrink-0" />
                  {!collapsed ? (
                    <>
                      <span className="ml-2">
                        {t("navigation.allMessages")}
                      </span>
                      {totalCount > 0 && (
                        <Badge className="ml-auto bg-brand-500/10 text-brand-600 dark:bg-brand-500/20 dark:text-brand-400 border-0 font-medium tabular-nums">
                          {totalCount}
                        </Badge>
                      )}
                    </>
                  ) : (
                    totalCount > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] flex items-center justify-center px-1 text-[10px] font-bold rounded-full bg-brand-500 text-white tabular-nums">
                        {totalCount > 99 ? "99+" : totalCount}
                      </span>
                    )
                  )}
                </Button>
              </TooltipTrigger>
              {collapsed && (
                <TooltipContent side="right">
                  <p>
                    {t("navigation.allMessages")}
                    {totalCount > 0 && ` (${totalCount})`}
                  </p>
                </TooltipContent>
              )}
            </Tooltip>

            {/* Starred / Favorites */}
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={selectedChannel === "starred" ? "secondary" : "ghost"}
                  className={cn(
                    "w-full justify-start h-8 group relative",
                    collapsed && "justify-center px-0 h-10 w-10 mx-auto",
                    collapsed && selectedChannel === "starred" && "bg-accent/50",
                  )}
                  onClick={() => onChannelSelect?.("starred")}
                  aria-label={t("navigation.starred")}
                  aria-current={selectedChannel === "starred" ? "page" : undefined}
                >
                  <CuteStarIcon className="h-4 w-4 flex-shrink-0 text-amber-500" />
                  {!collapsed && (
                    <span className="ml-2">{t("navigation.starred")}</span>
                  )}
                </Button>
              </TooltipTrigger>
              {collapsed && (
                <TooltipContent side="right">
                  <p>{t("navigation.starred")}</p>
                </TooltipContent>
              )}
            </Tooltip>

            {/* Individual Channels */}
            {channels.map((channel) => {
              // Use custom Discord section for hierarchical display
              if (channel.id === "discord") {
                const discordStatus = bridgeStatuses["discord"];
                const isDiscordConnected = discordStatus?.connected ?? false;
                const discordUnreadCount = channelCounts["discord"] || 0;

                return (
                  <DiscordSidebarSection
                    key={channel.id}
                    isConnected={isDiscordConnected}
                    matrixLoading={matrixLoading}
                    collapsed={collapsed}
                    isSelected={selectedChannel === "discord"}
                    unreadCount={discordUnreadCount}
                    selectedFilter={currentDiscordFilter}
                    onConnect={() => {
                      setSelectedIntegration("discord");
                      setIntegrationsOpen(true);
                    }}
                    onSelect={(filter) => onChannelSelect?.("discord", filter)}
                    onManageServers={() => {
                      setSelectedIntegration("discord");
                      setIntegrationsOpen(true);
                    }}
                  />
                );
              }

              // Use custom Slack section for hierarchical workspace/channel display
              if (channel.id === "slack") {
                const slackStatus = bridgeStatuses["slack"];
                const isSlackConnected = slackStatus?.connected ?? false;
                const slackUnreadCount = channelCounts["slack"] || 0;

                return (
                  <SlackSidebarSection
                    key={channel.id}
                    isConnected={isSlackConnected}
                    matrixLoading={matrixLoading}
                    collapsed={collapsed}
                    isSelected={selectedChannel === "slack"}
                    unreadCount={slackUnreadCount}
                    selectedFilter={currentSlackFilter}
                    onConnect={() => {
                      setSelectedIntegration("slack");
                      setIntegrationsOpen(true);
                    }}
                    onSelect={(filter) => onChannelSelect?.("slack", filter)}
                    onAddWorkspace={() => {
                      setSelectedIntegration("slack");
                      setIntegrationsOpen(true);
                    }}
                  />
                );
              }

              const Icon = channel.icon;
              const isSelected = selectedChannel === channel.id;
              // Get connection status from Matrix bridge or OAuth status
              const bridgeType = channel.bridgeType;
              const bridgeStatus = bridgeType
                ? bridgeStatuses[bridgeType]
                : null;
              // Gmail/Outlook use separate status check (non-Matrix integrations)
              const isChannelConnected =
                channel.id === "gmail"
                  ? gmailConnected
                  : channel.id === "outlook"
                    ? outlookConnected
                    : (bridgeStatus?.connected ?? false);
              const isSyncing =
                bridgeStatus === null && bridgeType && matrixConnected;
              // Check if channel needs connection (bridge or OAuth)
              const needsConnection = bridgeType || channel.requiresAuth;

              const unreadCount = channelCounts[channel.id] || 0;

              return (
                <Tooltip key={channel.id}>
                  <TooltipTrigger asChild>
                    <Button
                      variant={isSelected ? "secondary" : "ghost"}
                      className={cn(
                        "w-full justify-start h-8 group relative",
                        collapsed && "justify-center px-0 h-10 w-10 mx-auto",
                        collapsed && isSelected && "bg-accent/50",
                      )}
                      onClick={() => {
                        // Don't allow action while Matrix is loading
                        if (matrixLoading && bridgeType) return;
                        // If not connected and needs auth, open integrations modal
                        if (!isChannelConnected && needsConnection) {
                          setSelectedIntegration(channel.id);
                          setIntegrationsOpen(true);
                        } else {
                          onChannelSelect?.(channel.id);
                        }
                      }}
                      aria-label={`${channel.name} - ${channel.description}${unreadCount > 0 ? ` - ${unreadCount} ${t("common.unread")}` : ""}`}
                      aria-current={isSelected ? "page" : undefined}
                    >
                      <div className="relative flex items-center justify-center">
                        <Icon className="h-4 w-4 flex-shrink-0" />
                        {isChannelConnected && (
                          <div className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-green-500 rounded-full border border-background" />
                        )}
                        {isSyncing && (
                          <PriorityPulseIcon
                            size={8}
                            className="absolute -top-1 -right-1 text-primary"
                          />
                        )}
                      </div>
                      {!collapsed ? (
                        <>
                          <span className="ml-2">{channel.name}</span>
                          {isChannelConnected ? (
                            unreadCount > 0 && (
                              <Badge
                                className={cn(
                                  "ml-auto font-medium tabular-nums border-0",
                                  isSelected
                                    ? "bg-brand-500 text-white"
                                    : "bg-brand-500/10 text-brand-600 dark:bg-brand-500/20 dark:text-brand-400",
                                )}
                              >
                                {unreadCount}
                              </Badge>
                            )
                          ) : matrixLoading && bridgeType ? (
                            <Badge
                              variant="outline"
                              className="ml-auto text-xs text-muted-foreground"
                              aria-label="Connecting to messaging server"
                            >
                              <CuteLoaderIcon
                                className="h-3 w-3 mr-1 animate-spin"
                                aria-hidden="true"
                              />
                              Connecting...
                            </Badge>
                          ) : (
                            needsConnection && (
                              <Badge
                                variant="outline"
                                className="ml-auto text-xs text-muted-foreground"
                              >
                                {t("common.connect")}
                              </Badge>
                            )
                          )}
                        </>
                      ) : (
                        /* Show badge in collapsed state */
                        isChannelConnected &&
                        unreadCount > 0 && (
                          <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] flex items-center justify-center px-1 text-[10px] font-bold rounded-full bg-brand-500 text-white tabular-nums">
                            {unreadCount > 99 ? "99+" : unreadCount}
                          </span>
                        )
                      )}
                    </Button>
                  </TooltipTrigger>
                  {collapsed && (
                    <TooltipContent side="right">
                      <p>
                        {channel.name}
                        {unreadCount > 0 && ` (${unreadCount})`}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {isChannelConnected
                          ? t("common.connected")
                          : matrixLoading && bridgeType
                            ? "Connecting to messaging server..."
                            : channel.id === "imessage"
                              ? "Requires desktop app with Full Disk Access"
                              : channel.description}
                      </p>
                    </TooltipContent>
                  )}
                </Tooltip>
              );
            })}
          </div>
        </ScrollArea>

        {/* Add Channel Button */}
        <div
          className={cn(
            "px-3 py-2 border-t",
            collapsed && "flex justify-center p-2 border-t-0",
          )}
        >
          {collapsed ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => setCollapsed(false)}
                  aria-label={t("sidebar.expandSidebar")}
                  aria-expanded={!collapsed}
                  className="h-10 w-10"
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 16 16"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M6 4L10 8L6 12"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">
                <p>{t("sidebar.expandSidebar")}</p>
              </TooltipContent>
            </Tooltip>
          ) : (
            <Button
              className="w-full"
              variant="outline"
              onClick={() => setAddChannelOpen(true)}
            >
              <CutePlusIcon className="h-4 w-4 mr-2" />
              {t("common.addChannel")}
            </Button>
          )}
        </div>
      </aside>

      {/* Settings Modal */}
      <SettingsModal open={settingsOpen} onOpenChange={setSettingsOpen} />

      {/* Search Modal */}
      <SearchModal open={searchOpen} onOpenChange={setSearchOpen} />

      {/* Add Channel Modal */}
      <AddChannelModal
        open={addChannelOpen}
        onOpenChange={setAddChannelOpen}
        connectedChannels={connectedChannels}
      />

      {/* Integrations Modal */}
      <IntegrationsModal
        open={integrationsOpen}
        onOpenChange={(open) => {
          setIntegrationsOpen(open);
          if (!open) setSelectedIntegration(undefined);
        }}
        initialPlatform={selectedIntegration}
      />
    </TooltipProvider>
  );
}
