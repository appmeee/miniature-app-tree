"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  CuteChevronRightIcon,
  CuteChevronDownIcon,
  CuteMessageIcon,
  CuteSettingsIcon,
  CuteLoaderIcon,
  CuteRefreshIcon,
  CuteHashIcon,
  CuteFolderIcon,
  CuteGripVerticalIcon,
  CuteLockIcon,
  CuteSparklesIcon,
} from "@/components/icons/cute-icons";
import { DiscordIcon } from "@/components/icons/channel-icons";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useMatrixBridges } from "@/components/providers/matrix";
import type {
  DiscordGuildInfo,
  DiscordCategoryInfo,
} from "@/components/providers/matrix/types";
import { VoiceSection } from "@/components/discord";
import { useVoiceConnection } from "@/hooks/use-voice-connection";
import { useSubscription } from "@/hooks/use-subscription";

interface DiscordGuild {
  id: string;
  name: string;
  icon: string | null;
  channelCount: number;
  bridged: boolean;
  categories: DiscordCategoryInfo[];
  uncategorizedChannels: {
    roomId: string;
    channelName: string;
    channelId?: string;
  }[];
}

interface DiscordSidebarSectionProps {
  isConnected: boolean;
  matrixLoading?: boolean;
  collapsed: boolean;
  isSelected: boolean;
  unreadCount: number;
  onConnect: () => void;
  onSelect: (filter: DiscordFilter) => void;
  onManageServers?: () => void;
  selectedFilter?: DiscordFilter;
}

export interface DiscordFilter {
  type: "all" | "dms" | "guild" | "channel";
  guildId?: string;
  guildName?: string;
  channelId?: string;
  channelName?: string;
  matrixRoomId?: string; // Matrix room ID for filtering
}

export function DiscordSidebarSection({
  isConnected,
  matrixLoading,
  collapsed,
  isSelected,
  unreadCount,
  onConnect,
  onSelect,
  onManageServers,
  selectedFilter,
}: DiscordSidebarSectionProps) {
  const [expanded, setExpanded] = useState(false);
  const [guilds, setGuilds] = useState<DiscordGuild[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [bridgingGuildId, setBridgingGuildId] = useState<string | null>(null);
  const [hasFetched, setHasFetched] = useState(false);
  const [hasLoadedAvailable, setHasLoadedAvailable] = useState(false);
  const [expandedGuilds, setExpandedGuilds] = useState<Set<string>>(new Set());
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(
    new Set(),
  );
  const [categoryOrders, setCategoryOrders] = useState<
    Record<string, string[]>
  >({});
  const [draggedCategory, setDraggedCategory] = useState<{
    guildId: string;
    categoryName: string;
  } | null>(null);
  const [dragOverCategory, setDragOverCategory] = useState<string | null>(null);

  // Subscription/billing state for guild limits
  const {
    discordGuildsAllowed,
    tier,
    isLoading: subscriptionLoading,
  } = useSubscription();

  // Voice connection state
  const voiceServerUrl = process.env.NEXT_PUBLIC_VOICE_SERVER_URL || "";
  const voice = useVoiceConnection({ voiceServerUrl });

  // Handle joining voice channel via WebRTC
  // The useVoiceConnection hook handles the full flow:
  // 1. Call API to create session and get LiveKit credentials
  // 2. Connect to LiveKit room
  // 3. Store sessionId for leave functionality
  const handleJoinVoice = useCallback(
    async (guildId: string, channelId: string) => {
      if (!voiceServerUrl) {
        console.error("[Discord] Voice server URL not configured");
        return;
      }

      try {
        // Let the hook handle everything - it calls the API and connects to LiveKit
        await voice.join("user", guildId, channelId);
      } catch (error) {
        console.error("[Discord] Error joining voice:", error);
      }
    },
    [voiceServerUrl, voice],
  );

  // Default category priority order (Community first, Career second, etc.)
  const DEFAULT_CATEGORY_PRIORITY = [
    "Community",
    "Career",
    "General",
    "Announcements",
  ];

  // Load custom category orders from localStorage
  useEffect(() => {
    try {
      const saved = localStorage.getItem("discord-category-orders");
      if (saved) {
        setCategoryOrders(JSON.parse(saved));
      }
    } catch {
      // Ignore localStorage errors
    }
  }, []);

  // Save category orders to localStorage
  const saveCategoryOrder = useCallback((guildId: string, order: string[]) => {
    setCategoryOrders((prev) => {
      const next = { ...prev, [guildId]: order };
      try {
        localStorage.setItem("discord-category-orders", JSON.stringify(next));
      } catch {
        // Ignore localStorage errors
      }
      return next;
    });
  }, []);

  // Sort categories for a guild
  const getSortedCategories = useCallback(
    (guildId: string, categories: DiscordCategoryInfo[]) => {
      const customOrder = categoryOrders[guildId];

      return [...categories].sort((a, b) => {
        // If custom order exists, use it
        if (customOrder) {
          const aIdx = customOrder.indexOf(a.categoryName);
          const bIdx = customOrder.indexOf(b.categoryName);
          if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
          if (aIdx !== -1) return -1;
          if (bIdx !== -1) return 1;
        }

        // Otherwise use default priority
        const aDefault = DEFAULT_CATEGORY_PRIORITY.indexOf(a.categoryName);
        const bDefault = DEFAULT_CATEGORY_PRIORITY.indexOf(b.categoryName);
        if (aDefault !== -1 && bDefault !== -1) return aDefault - bDefault;
        if (aDefault !== -1) return -1;
        if (bDefault !== -1) return 1;

        // Alphabetical for the rest
        return a.categoryName.localeCompare(b.categoryName);
      });
    },
    [categoryOrders],
  );

  // Handle drag and drop reordering
  const handleDragStart = useCallback(
    (guildId: string, categoryName: string) => {
      setDraggedCategory({ guildId, categoryName });
    },
    [],
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent, categoryName: string) => {
      e.preventDefault();
      setDragOverCategory(categoryName);
    },
    [],
  );

  const handleDragEnd = useCallback(() => {
    setDraggedCategory(null);
    setDragOverCategory(null);
  }, []);

  const handleDrop = useCallback(
    (
      guildId: string,
      categories: DiscordCategoryInfo[],
      targetCategoryName: string,
    ) => {
      if (!draggedCategory || draggedCategory.guildId !== guildId) {
        handleDragEnd();
        return;
      }

      const sorted = getSortedCategories(guildId, categories);
      const names = sorted.map((c) => c.categoryName);
      const draggedIdx = names.indexOf(draggedCategory.categoryName);
      const targetIdx = names.indexOf(targetCategoryName);

      if (draggedIdx !== -1 && targetIdx !== -1 && draggedIdx !== targetIdx) {
        // Remove dragged item and insert at target position
        names.splice(draggedIdx, 1);
        names.splice(targetIdx, 0, draggedCategory.categoryName);
        saveCategoryOrder(guildId, names);
      }

      handleDragEnd();
    },
    [draggedCategory, getSortedCategories, saveCategoryOrder, handleDragEnd],
  );

  // Get Discord functions from Matrix provider
  const { getDiscordGuilds, fetchAvailableDiscordGuilds, bridgeDiscordGuild } =
    useMatrixBridges();

  // Calculate bridged guild count and limit status
  const bridgedGuildCount = guilds.filter((g) => g.bridged).length;
  const isUnlimited = discordGuildsAllowed === -1;
  const isAtLimit = !isUnlimited && bridgedGuildCount >= discordGuildsAllowed;

  // Fetch bridged guilds from Matrix room state (fast, no bridge commands)
  const fetchBridgedGuilds = useCallback(() => {
    if (!isConnected) return;

    setLoading(true);
    try {
      console.log("[Discord Sidebar] Getting guilds from Matrix room state...");

      const matrixGuilds = getDiscordGuilds();
      console.log("[Discord Sidebar] Matrix guilds:", matrixGuilds);

      // Convert to our guild format with categories, deduplicating by guild ID
      const seenGuildIds = new Set<string>();
      const fetchedGuilds: DiscordGuild[] = [];

      for (const g of matrixGuilds as DiscordGuildInfo[]) {
        const guildId = g.guildId || g.guildName;

        // Skip duplicates - prefer first occurrence
        if (seenGuildIds.has(guildId)) {
          console.warn(
            `[Discord Sidebar] Duplicate guild ID: ${guildId}, skipping`,
          );
          continue;
        }
        seenGuildIds.add(guildId);

        fetchedGuilds.push({
          id: guildId,
          name: g.guildName,
          icon: g.icon || null,
          channelCount: g.channels.length,
          bridged: true,
          categories: g.categories || [],
          uncategorizedChannels: g.uncategorizedChannels || [],
        });
      }

      console.log("[Discord Sidebar] Parsed guilds:", fetchedGuilds);
      setGuilds(fetchedGuilds);
      setHasFetched(true);
    } catch (err) {
      console.error("[Discord Sidebar] Failed to get guilds:", err);
    } finally {
      setLoading(false);
    }
  }, [isConnected, getDiscordGuilds]);

  // Fetch all available guilds (including unbridged) via bridge command
  const loadAvailableGuilds = useCallback(async () => {
    if (!isConnected) return;

    setLoadingMore(true);
    try {
      console.log(
        "[Discord Sidebar] Fetching available guilds via bridge command...",
      );
      const availableGuilds = await fetchAvailableDiscordGuilds();

      // Merge with existing guilds, preferring room state data for bridged guilds
      setGuilds((prev) => {
        const bridgedIds = new Set(
          prev.filter((g) => g.bridged).map((g) => g.id),
        );
        const newGuilds: DiscordGuild[] = [];

        // Keep existing bridged guilds (they have channel counts)
        for (const g of prev) {
          if (g.bridged) newGuilds.push(g);
        }

        // Add unbridged guilds from bridge command
        for (const g of availableGuilds) {
          if (!bridgedIds.has(g.id) && !g.bridged) {
            newGuilds.push({
              id: g.id,
              name: g.name,
              icon: null,
              channelCount: 0,
              bridged: false,
              categories: [],
              uncategorizedChannels: [],
            });
          }
        }

        return newGuilds;
      });
      setHasLoadedAvailable(true);
    } catch (err) {
      console.error("[Discord Sidebar] Failed to load available guilds:", err);
    } finally {
      setLoadingMore(false);
    }
  }, [isConnected, fetchAvailableDiscordGuilds]);

  // Bridge a guild when clicked
  const handleBridgeGuild = useCallback(
    async (guild: DiscordGuild) => {
      if (guild.bridged || bridgingGuildId) return;

      // Check plan limits before bridging
      if (isAtLimit) {
        console.warn(
          `[Discord Sidebar] Cannot bridge guild - at plan limit (${bridgedGuildCount}/${discordGuildsAllowed})`,
        );
        return;
      }

      setBridgingGuildId(guild.id);
      try {
        console.log(
          `[Discord Sidebar] Bridging guild: ${guild.name} (${guild.id})`,
        );
        await bridgeDiscordGuild(guild.id);

        // Update local state
        setGuilds((prev) =>
          prev.map((g) => (g.id === guild.id ? { ...g, bridged: true } : g)),
        );

        // Trigger re-fetch of room state to get channel counts
        setTimeout(() => {
          setHasFetched(false);
        }, 2000);
      } catch (err) {
        console.error(`[Discord Sidebar] Failed to bridge guild:`, err);
      } finally {
        setBridgingGuildId(null);
      }
    },
    [
      bridgingGuildId,
      bridgeDiscordGuild,
      isAtLimit,
      bridgedGuildCount,
      discordGuildsAllowed,
    ],
  );

  // Toggle guild expansion
  const toggleGuildExpanded = useCallback(
    (guildId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      setExpandedGuilds((prev) => {
        const next = new Set(prev);
        if (next.has(guildId)) {
          next.delete(guildId);
        } else {
          next.add(guildId);
        }
        return next;
      });
    },
    [],
  );

  // Toggle category expansion
  const toggleCategoryExpanded = useCallback(
    (categoryId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      setExpandedCategories((prev) => {
        const next = new Set(prev);
        if (next.has(categoryId)) {
          next.delete(categoryId);
        } else {
          next.add(categoryId);
        }
        return next;
      });
    },
    [],
  );

  // Fetch guilds when expanded and connected
  useEffect(() => {
    if (expanded && isConnected && !hasFetched) {
      fetchBridgedGuilds();
    }
  }, [expanded, isConnected, hasFetched, fetchBridgedGuilds]);

  // Auto-load all available guilds from bridge after initial fetch
  // This ensures we show ALL guilds (including unbridged ones) without user clicking "Load More"
  useEffect(() => {
    if (
      expanded &&
      isConnected &&
      hasFetched &&
      !hasLoadedAvailable &&
      !loadingMore
    ) {
      loadAvailableGuilds();
    }
  }, [
    expanded,
    isConnected,
    hasFetched,
    hasLoadedAvailable,
    loadingMore,
    loadAvailableGuilds,
  ]);

  // Re-fetch when Discord connection status changes
  useEffect(() => {
    if (isConnected && expanded) {
      setHasFetched(false);
      setHasLoadedAvailable(false);
    }
  }, [isConnected, expanded]);

  // Listen for guild updates from the Discord login dialog
  useEffect(() => {
    const handleGuildsUpdated = () => {
      console.log(
        "[Discord Sidebar] Guilds updated event received, refreshing...",
      );
      setHasFetched(false);
      setHasLoadedAvailable(false);
    };

    window.addEventListener("discord-guilds-updated", handleGuildsUpdated);
    return () =>
      window.removeEventListener("discord-guilds-updated", handleGuildsUpdated);
  }, []);

  const toggleExpanded = () => {
    if (matrixLoading) return; // Don't allow action while loading
    if (!isConnected) {
      onConnect();
      return;
    }
    setExpanded(!expanded);
  };

  const isFilterSelected = (filter: DiscordFilter) => {
    if (!selectedFilter) return false;
    if (filter.type !== selectedFilter.type) return false;
    if (filter.guildId !== selectedFilter.guildId) return false;
    if (filter.type === "channel") {
      // For channel filter, match by matrixRoomId
      if (filter.matrixRoomId !== selectedFilter.matrixRoomId) return false;
    }
    return true;
  };

  // Collapsed view - just show Discord icon with expand capability
  if (collapsed) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant={isSelected ? "secondary" : "ghost"}
            className={cn(
              "justify-center px-0 h-10 w-10 mx-auto mb-1 relative",
              isSelected && "bg-accent/50",
            )}
            onClick={() => {
              if (matrixLoading) return; // Don't allow action while loading
              if (!isConnected) {
                onConnect();
              } else {
                onSelect({ type: "all" });
              }
            }}
          >
            <div className="relative flex items-center justify-center">
              <DiscordIcon className="h-4 w-4 flex-shrink-0" />
              {isConnected && (
                <div className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-green-500 rounded-full border border-background" />
              )}
            </div>
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] flex items-center justify-center px-1 text-[10px] font-bold rounded-full bg-brand-500 text-white tabular-nums">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="right">
          <p>Discord{unreadCount > 0 && ` (${unreadCount})`}</p>
          <p className="text-xs text-muted-foreground">
            {isConnected
              ? "Connected"
              : matrixLoading
                ? "Connecting to messaging server..."
                : "Click to connect"}
          </p>
        </TooltipContent>
      </Tooltip>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Main Discord row */}
      <Button
        variant={isSelected && !expanded ? "secondary" : "ghost"}
        className={cn(
          "w-full justify-start group relative",
          isSelected && !expanded && "bg-accent/50",
        )}
        onClick={toggleExpanded}
      >
        <div className="relative flex items-center justify-center">
          <DiscordIcon className="h-4 w-4 flex-shrink-0" />
          {isConnected && (
            <div className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-green-500 rounded-full border border-background" />
          )}
        </div>
        <span className="ml-2 flex-1 text-left">Discord</span>

        {isConnected ? (
          <>
            {unreadCount > 0 && !expanded && (
              <Badge className="mr-2 bg-brand-500/10 text-brand-600 dark:bg-brand-500/20 dark:text-brand-400 border-0 font-medium tabular-nums">
                {unreadCount}
              </Badge>
            )}
            {expanded ? (
              <CuteChevronDownIcon className="h-4 w-4 text-muted-foreground" />
            ) : (
              <CuteChevronRightIcon className="h-4 w-4 text-muted-foreground" />
            )}
          </>
        ) : matrixLoading ? (
          <Badge
            variant="outline"
            className="text-xs text-muted-foreground"
            aria-label="Connecting to messaging server"
          >
            <CuteLoaderIcon
              className="h-3 w-3 mr-1 animate-spin"
              aria-hidden="true"
            />
            Connecting...
          </Badge>
        ) : (
          <Badge variant="outline" className="text-xs text-muted-foreground">
            Connect
          </Badge>
        )}
      </Button>

      {/* Expanded content */}
      <AnimatePresence>
        {expanded && isConnected && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="flex-1 overflow-y-auto overflow-x-hidden"
          >
            <div className="pl-4 mt-1 space-y-0.5 border-l-2 border-muted ml-4">
              {/* DMs section */}
              <Button
                variant={
                  isFilterSelected({ type: "dms" }) ? "secondary" : "ghost"
                }
                size="sm"
                className="w-full justify-start h-8 text-sm"
                onClick={() => onSelect({ type: "dms" })}
              >
                <CuteMessageIcon className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                Direct Messages
              </Button>

              {/* Plan limit indicator - only show after subscription data loads */}
              {!loading &&
                hasFetched &&
                !subscriptionLoading &&
                !isUnlimited && (
                  <div
                    className={cn(
                      "px-2 py-1.5 text-xs rounded-md mb-1",
                      isAtLimit
                        ? "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                        : "text-muted-foreground",
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span>
                        {bridgedGuildCount}/{discordGuildsAllowed} servers
                      </span>
                      {isAtLimit && (
                        <a
                          href="/settings/billing"
                          className="text-amber-600 dark:text-amber-400 hover:underline font-medium"
                          onClick={(e) => e.stopPropagation()}
                        >
                          Upgrade
                        </a>
                      )}
                    </div>
                    {isAtLimit && (
                      <p className="mt-0.5 text-[10px] opacity-80">
                        {tier === "free"
                          ? "Upgrade to Pro for 10 servers"
                          : "Upgrade for more servers"}
                      </p>
                    )}
                  </div>
                )}

              {/* Loading state */}
              {loading && (
                <div className="flex items-center justify-center py-2">
                  <CuteLoaderIcon className="h-4 w-4 animate-spin text-muted-foreground" />
                </div>
              )}

              {/* No guilds found after fetch */}
              {!loading &&
                hasFetched &&
                guilds.length === 0 &&
                !hasLoadedAvailable && (
                  <div className="px-2 py-1.5 text-xs text-muted-foreground">
                    No Discord servers bridged yet.
                  </div>
                )}

              {/* Server list */}
              {!loading &&
                guilds.map((guild) => {
                  const isBridging = bridgingGuildId === guild.id;
                  const isGuildExpanded = expandedGuilds.has(guild.id);
                  const hasCategories =
                    guild.categories.length > 0 ||
                    guild.uncategorizedChannels.length > 0;

                  return (
                    <div key={guild.id}>
                      {/* Guild row */}
                      <div className="flex items-center">
                        {/* Expand/collapse button for categories */}
                        {guild.bridged && hasCategories && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-6 p-0 hover:bg-transparent"
                            onClick={(e) => toggleGuildExpanded(guild.id, e)}
                          >
                            {isGuildExpanded ? (
                              <CuteChevronDownIcon className="h-3 w-3 text-muted-foreground" />
                            ) : (
                              <CuteChevronRightIcon className="h-3 w-3 text-muted-foreground" />
                            )}
                          </Button>
                        )}

                        <Tooltip>
                          <TooltipTrigger asChild>
                            <Button
                              variant={
                                isFilterSelected({
                                  type: "guild",
                                  guildId: guild.id,
                                })
                                  ? "secondary"
                                  : "ghost"
                              }
                              size="sm"
                              className={cn(
                                "flex-1 justify-start h-8 text-sm group",
                                !guild.bridged && !isBridging && "opacity-60",
                                !guild.bridged &&
                                  isAtLimit &&
                                  "opacity-40 cursor-not-allowed",
                                !hasCategories && "ml-6",
                              )}
                              disabled={
                                isBridging || (!guild.bridged && isAtLimit)
                              }
                              onClick={async () => {
                                if (
                                  !guild.bridged &&
                                  !isBridging &&
                                  !isAtLimit
                                ) {
                                  await handleBridgeGuild(guild);
                                }
                                if (guild.bridged) {
                                  onSelect({
                                    type: "guild",
                                    guildId: guild.id,
                                    guildName: guild.name,
                                  });
                                }
                              }}
                            >
                              <div className="relative">
                                {isBridging ? (
                                  <CuteLoaderIcon className="h-4 w-4 animate-spin mr-2" />
                                ) : !guild.bridged && isAtLimit ? (
                                  <CuteLockIcon className="h-4 w-4 mr-2 text-muted-foreground" />
                                ) : guild.icon ? (
                                  <img
                                    src={guild.icon}
                                    alt={guild.name}
                                    className="h-4 w-4 rounded-full mr-2"
                                  />
                                ) : (
                                  <div className="h-4 w-4 rounded-full bg-muted flex items-center justify-center mr-2">
                                    <span className="text-[8px] font-medium">
                                      {guild.name.slice(0, 2).toUpperCase()}
                                    </span>
                                  </div>
                                )}
                                {guild.bridged && !isBridging && (
                                  <div className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-green-500 rounded-full border border-background" />
                                )}
                              </div>
                              <span className="truncate flex-1 text-left">
                                {guild.name}
                              </span>
                              {guild.bridged && guild.channelCount > 0 && (
                                <span className="text-xs text-muted-foreground ml-1">
                                  {guild.channelCount}
                                </span>
                              )}
                              {!guild.bridged && isAtLimit && (
                                <CuteSparklesIcon className="h-3 w-3 text-amber-500 ml-1" />
                              )}
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent side="right">
                            <p>{guild.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {isBridging
                                ? "Bridging..."
                                : guild.bridged
                                  ? `${guild.channelCount} channel${guild.channelCount !== 1 ? "s" : ""} in ${guild.categories.length} categories`
                                  : isAtLimit
                                    ? `${
                                        tier === "free"
                                          ? "Upgrade to Pro"
                                          : tier === "pro"
                                            ? "Upgrade to Business"
                                            : tier === "business"
                                              ? "Upgrade to Enterprise"
                                              : "Upgrade"
                                      } to bridge more servers (${bridgedGuildCount}/${discordGuildsAllowed} used)`
                                    : "Click to bridge"}
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      </div>

                      {/* Categories (when guild is expanded) */}
                      <AnimatePresence>
                        {isGuildExpanded && guild.bridged && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.15 }}
                            className="overflow-hidden"
                          >
                            <div className="ml-6 pl-2 border-l border-muted/50 space-y-0.5">
                              {/* Uncategorized channels first */}
                              {guild.uncategorizedChannels.length > 0 && (
                                <div className="py-0.5">
                                  {guild.uncategorizedChannels.map(
                                    (channel) => (
                                      <Button
                                        key={channel.roomId}
                                        variant={
                                          isFilterSelected({
                                            type: "channel",
                                            guildId: guild.id,
                                            matrixRoomId: channel.roomId,
                                          })
                                            ? "secondary"
                                            : "ghost"
                                        }
                                        size="sm"
                                        className={cn(
                                          "w-full justify-start h-7 text-xs",
                                          isFilterSelected({
                                            type: "channel",
                                            guildId: guild.id,
                                            matrixRoomId: channel.roomId,
                                          })
                                            ? "text-foreground bg-accent"
                                            : "text-muted-foreground hover:text-foreground",
                                        )}
                                        onClick={() =>
                                          onSelect({
                                            type: "channel",
                                            guildId: guild.id,
                                            guildName: guild.name,
                                            channelId: channel.channelId,
                                            channelName: channel.channelName,
                                            matrixRoomId: channel.roomId,
                                          })
                                        }
                                      >
                                        <CuteHashIcon className="h-3 w-3 mr-1.5 flex-shrink-0" />
                                        <span className="truncate">
                                          {channel.channelName}
                                        </span>
                                      </Button>
                                    ),
                                  )}
                                </div>
                              )}

                              {/* Categories */}
                              {getSortedCategories(
                                guild.id,
                                guild.categories,
                              ).map((category) => {
                                const isCategoryExpanded =
                                  expandedCategories.has(category.categoryId);
                                const isDragging =
                                  draggedCategory?.categoryName ===
                                    category.categoryName &&
                                  draggedCategory?.guildId === guild.id;
                                const isDragOver =
                                  dragOverCategory === category.categoryName;
                                return (
                                  <div
                                    key={category.categoryId}
                                    className={cn(
                                      "group/cat transition-all duration-150",
                                      isDragging && "opacity-50",
                                      isDragOver && "bg-accent/50 rounded",
                                    )}
                                    draggable
                                    onDragStart={() =>
                                      handleDragStart(
                                        guild.id,
                                        category.categoryName,
                                      )
                                    }
                                    onDragOver={(e) =>
                                      handleDragOver(e, category.categoryName)
                                    }
                                    onDragEnd={handleDragEnd}
                                    onDrop={() =>
                                      handleDrop(
                                        guild.id,
                                        guild.categories,
                                        category.categoryName,
                                      )
                                    }
                                  >
                                    {/* Category header */}
                                    <div className="flex items-center">
                                      {/* Drag handle */}
                                      <div className="opacity-0 group-hover/cat:opacity-60 cursor-grab active:cursor-grabbing px-1">
                                        <CuteGripVerticalIcon className="h-3 w-3 text-muted-foreground" />
                                      </div>
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        className="flex-1 justify-start h-7 text-xs font-medium text-muted-foreground hover:text-foreground -ml-1"
                                        onClick={(e) =>
                                          toggleCategoryExpanded(
                                            category.categoryId,
                                            e,
                                          )
                                        }
                                      >
                                        {isCategoryExpanded ? (
                                          <CuteChevronDownIcon className="h-3 w-3 mr-1 flex-shrink-0" />
                                        ) : (
                                          <CuteChevronRightIcon className="h-3 w-3 mr-1 flex-shrink-0" />
                                        )}
                                        <CuteFolderIcon className="h-3 w-3 mr-1.5 flex-shrink-0" />
                                        <span className="truncate uppercase tracking-wide">
                                          {category.categoryName}
                                        </span>
                                        <span className="ml-auto text-[10px] opacity-60">
                                          {category.channels.length}
                                        </span>
                                      </Button>
                                    </div>

                                    {/* Category channels */}
                                    <AnimatePresence>
                                      {isCategoryExpanded && (
                                        <motion.div
                                          initial={{ height: 0, opacity: 0 }}
                                          animate={{
                                            height: "auto",
                                            opacity: 1,
                                          }}
                                          exit={{ height: 0, opacity: 0 }}
                                          transition={{ duration: 0.1 }}
                                          className="overflow-hidden"
                                        >
                                          <div className="ml-4 space-y-0.5">
                                            {category.channels.map(
                                              (channel) => (
                                                <Button
                                                  key={channel.roomId}
                                                  variant={
                                                    isFilterSelected({
                                                      type: "channel",
                                                      guildId: guild.id,
                                                      matrixRoomId:
                                                        channel.roomId,
                                                    })
                                                      ? "secondary"
                                                      : "ghost"
                                                  }
                                                  size="sm"
                                                  className={cn(
                                                    "w-full justify-start h-6 text-xs pl-2",
                                                    isFilterSelected({
                                                      type: "channel",
                                                      guildId: guild.id,
                                                      matrixRoomId:
                                                        channel.roomId,
                                                    })
                                                      ? "text-foreground bg-accent"
                                                      : "text-muted-foreground hover:text-foreground",
                                                  )}
                                                  onClick={() =>
                                                    onSelect({
                                                      type: "channel",
                                                      guildId: guild.id,
                                                      guildName: guild.name,
                                                      channelId:
                                                        channel.channelId,
                                                      channelName:
                                                        channel.channelName,
                                                      matrixRoomId:
                                                        channel.roomId,
                                                    })
                                                  }
                                                >
                                                  <CuteHashIcon className="h-2.5 w-2.5 mr-1.5 flex-shrink-0" />
                                                  <span className="truncate">
                                                    {channel.channelName}
                                                  </span>
                                                </Button>
                                              ),
                                            )}
                                          </div>
                                        </motion.div>
                                      )}
                                    </AnimatePresence>
                                  </div>
                                );
                              })}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}

              {/* Refresh servers button - available after initial load completes */}
              {!loading && hasFetched && hasLoadedAvailable && isConnected && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start h-8 text-sm text-muted-foreground hover:text-foreground"
                  onClick={() => {
                    setHasFetched(false);
                    setHasLoadedAvailable(false);
                  }}
                  disabled={loadingMore}
                >
                  <CuteRefreshIcon className="h-3.5 w-3.5 mr-2" />
                  Refresh Servers
                </Button>
              )}

              {/* Loading indicator while fetching available guilds */}
              {loadingMore && (
                <div className="flex items-center justify-center py-2 text-xs text-muted-foreground">
                  <CuteLoaderIcon className="h-3.5 w-3.5 mr-2 animate-spin" />
                  Loading all servers...
                </div>
              )}

              {/* Voice Channels section - shows who's in voice (polling-based) */}
              {/* Uses Electron deep links when available, falls back to web */}
              <VoiceSection
                isConnected={isConnected}
                onJoinVoice={handleJoinVoice}
              />

              {/* Voice controls moved to PersistentVoiceIndicator (global floating panel) */}

              {/* Manage servers link */}
              {onManageServers && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start h-8 text-sm text-muted-foreground hover:text-foreground"
                  onClick={onManageServers}
                >
                  <CuteSettingsIcon className="h-3.5 w-3.5 mr-2" />
                  Manage Servers
                </Button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
