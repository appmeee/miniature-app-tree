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
  CuteLoaderIcon,
  CuteHashIcon,
  CuteUsersIcon,
  CutePlusIcon,
} from "@/components/icons/cute-icons";
import { SlackIcon } from "@/components/icons/channel-icons";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useMatrixBridges, useMatrixCore } from "@/components/providers/matrix";
import type { SlackWorkspaceInfo } from "@/components/providers/matrix/types";

interface SlackWorkspace {
  id: string;
  name: string;
  icon: string | null;
  channelCount: number;
  dmCount: number;
  channels: { roomId: string; channelName: string; channelId?: string }[];
  directMessages: { roomId: string; channelName: string; channelId?: string }[];
}

interface SlackSidebarSectionProps {
  isConnected: boolean;
  matrixLoading?: boolean;
  collapsed: boolean;
  isSelected: boolean;
  unreadCount: number;
  onConnect: () => void;
  onSelect: (filter: SlackFilter) => void;
  onAddWorkspace?: () => void;
  selectedFilter?: SlackFilter;
}

export interface SlackFilter {
  type: "all" | "dms" | "workspace" | "channel";
  workspaceId?: string;
  workspaceName?: string;
  channelId?: string;
  channelName?: string;
  matrixRoomId?: string;
}

export function SlackSidebarSection({
  isConnected,
  matrixLoading,
  collapsed,
  isSelected,
  unreadCount,
  onConnect,
  onSelect,
  onAddWorkspace,
  selectedFilter,
}: SlackSidebarSectionProps) {
  const [expanded, setExpanded] = useState(false);
  const [workspaces, setWorkspaces] = useState<SlackWorkspace[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasFetched, setHasFetched] = useState(false);
  const [expandedWorkspaces, setExpandedWorkspaces] = useState<Set<string>>(
    new Set(),
  );
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(),
  );

  const { getSlackWorkspaces, bridgeStatuses } = useMatrixBridges();
  const { rooms } = useMatrixCore();
  const slackStatus = bridgeStatuses.slack;

  // Fetch workspaces from Matrix room state
  const fetchWorkspaces = useCallback(() => {
    if (!isConnected) return;

    setLoading(true);
    try {
      console.log(
        "[Slack Sidebar] Getting workspaces from Matrix room state...",
      );

      const matrixWorkspaces = getSlackWorkspaces();
      console.log("[Slack Sidebar] Matrix workspaces:", matrixWorkspaces);

      const fetchedWorkspaces: SlackWorkspace[] = matrixWorkspaces.map(
        (w: SlackWorkspaceInfo) => ({
          id: w.workspaceId || w.workspaceName,
          name: w.workspaceName,
          icon: w.icon || null,
          channelCount: w.channels.length,
          dmCount: w.directMessages.length,
          channels: w.channels.map((c) => ({
            roomId: c.roomId,
            channelName: c.channelName,
            channelId: c.channelId,
          })),
          directMessages: w.directMessages.map((c) => ({
            roomId: c.roomId,
            channelName: c.channelName,
            channelId: c.channelId,
          })),
        }),
      );

      console.log("[Slack Sidebar] Parsed workspaces:", fetchedWorkspaces);
      setWorkspaces(fetchedWorkspaces);
      setHasFetched(true);
    } catch (err) {
      console.error("[Slack Sidebar] Failed to get workspaces:", err);
    } finally {
      setLoading(false);
    }
  }, [isConnected, getSlackWorkspaces]);

  // Toggle workspace expansion
  const toggleWorkspaceExpanded = useCallback(
    (workspaceId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      setExpandedWorkspaces((prev) => {
        const next = new Set(prev);
        if (next.has(workspaceId)) {
          next.delete(workspaceId);
        } else {
          next.add(workspaceId);
        }
        return next;
      });
    },
    [],
  );

  // Toggle section expansion (channels/DMs within workspace)
  const toggleSectionExpanded = useCallback(
    (sectionId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      setExpandedSections((prev) => {
        const next = new Set(prev);
        if (next.has(sectionId)) {
          next.delete(sectionId);
        } else {
          next.add(sectionId);
        }
        return next;
      });
    },
    [],
  );

  // Fetch workspaces when expanded and connected
  useEffect(() => {
    if (expanded && isConnected && !hasFetched) {
      fetchWorkspaces();
    }
  }, [expanded, isConnected, hasFetched, fetchWorkspaces]);

  // Re-fetch when Slack bridge status changes (including username which changes on new workspace)
  useEffect(() => {
    if (slackStatus?.connected && expanded) {
      setHasFetched(false);
    }
  }, [slackStatus?.connected, slackStatus?.username, expanded]);

  // Re-fetch when Matrix rooms change (new bridged rooms created)
  useEffect(() => {
    if (expanded && isConnected && hasFetched && rooms.length > 0) {
      // Debounce room changes - only re-fetch after rooms stabilize
      const timeout = setTimeout(() => {
        console.log("[Slack Sidebar] Rooms changed, re-fetching workspaces...");
        setHasFetched(false);
      }, 1000);
      return () => clearTimeout(timeout);
    }
  }, [rooms.length, expanded, isConnected, hasFetched]);

  const toggleExpanded = () => {
    if (matrixLoading) return; // Don't allow action while loading
    if (!isConnected) {
      onConnect();
      return;
    }
    setExpanded(!expanded);
  };

  const isFilterSelected = (filter: SlackFilter) => {
    if (!selectedFilter) return false;
    if (filter.type !== selectedFilter.type) return false;
    if (filter.workspaceId !== selectedFilter.workspaceId) return false;
    if (filter.type === "channel") {
      if (filter.matrixRoomId !== selectedFilter.matrixRoomId) return false;
    }
    return true;
  };

  // Collapsed view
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
              <SlackIcon className="h-4 w-4 flex-shrink-0" />
              {isConnected && (
                <div className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-green-500 rounded-full border border-background" />
              )}
            </div>
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] flex items-center justify-center px-1 text-[10px] font-bold rounded-full bg-purple-500 text-white tabular-nums">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="right">
          <p>Slack{unreadCount > 0 && ` (${unreadCount})`}</p>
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
      {/* Main Slack row */}
      <Button
        variant={isSelected && !expanded ? "secondary" : "ghost"}
        className={cn(
          "w-full justify-start group relative",
          isSelected && !expanded && "bg-accent/50",
        )}
        onClick={toggleExpanded}
      >
        <div className="relative flex items-center justify-center">
          <SlackIcon className="h-4 w-4 flex-shrink-0" />
          {isConnected && (
            <div className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-green-500 rounded-full border border-background" />
          )}
        </div>
        <span className="ml-2 flex-1 text-left">Slack</span>

        {isConnected ? (
          <>
            {unreadCount > 0 && !expanded && (
              <Badge className="mr-2 bg-purple-500/10 text-purple-600 dark:bg-purple-500/20 dark:text-purple-400 border-0 font-medium tabular-nums">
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
              {/* All DMs section */}
              <Button
                variant={
                  isFilterSelected({ type: "dms" }) ? "secondary" : "ghost"
                }
                size="sm"
                className="w-full justify-start h-8 text-sm"
                onClick={() => onSelect({ type: "dms" })}
              >
                <CuteMessageIcon className="h-3.5 w-3.5 mr-2 text-muted-foreground" />
                All Direct Messages
              </Button>

              {/* Loading state */}
              {loading && (
                <div className="flex items-center justify-center py-2">
                  <CuteLoaderIcon className="h-4 w-4 animate-spin text-muted-foreground" />
                </div>
              )}

              {/* No workspaces found */}
              {!loading && hasFetched && workspaces.length === 0 && (
                <div className="px-2 py-1.5 text-xs text-muted-foreground">
                  No Slack workspaces connected yet.
                </div>
              )}

              {/* Workspace list */}
              {!loading &&
                workspaces.map((workspace) => {
                  const isWorkspaceExpanded = expandedWorkspaces.has(
                    workspace.id,
                  );
                  const hasContent =
                    workspace.channels.length > 0 ||
                    workspace.directMessages.length > 0;

                  return (
                    <div key={workspace.id}>
                      {/* Workspace row */}
                      <div className="flex items-center">
                        {hasContent && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-6 p-0 hover:bg-transparent"
                            onClick={(e) =>
                              toggleWorkspaceExpanded(workspace.id, e)
                            }
                          >
                            {isWorkspaceExpanded ? (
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
                                  type: "workspace",
                                  workspaceId: workspace.id,
                                })
                                  ? "secondary"
                                  : "ghost"
                              }
                              size="sm"
                              className={cn(
                                "flex-1 justify-start h-8 text-sm group",
                                !hasContent && "ml-6",
                              )}
                              onClick={() =>
                                onSelect({
                                  type: "workspace",
                                  workspaceId: workspace.id,
                                  workspaceName: workspace.name,
                                })
                              }
                            >
                              <div className="relative">
                                {workspace.icon ? (
                                  <img
                                    src={workspace.icon}
                                    alt={workspace.name}
                                    className="h-4 w-4 rounded mr-2"
                                  />
                                ) : (
                                  <div className="h-4 w-4 rounded bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center mr-2">
                                    <span className="text-[8px] font-bold text-white">
                                      {workspace.name.slice(0, 1).toUpperCase()}
                                    </span>
                                  </div>
                                )}
                                <div className="absolute -bottom-0.5 -right-0.5 w-2 h-2 bg-green-500 rounded-full border border-background" />
                              </div>
                              <span className="truncate flex-1 text-left">
                                {workspace.name}
                              </span>
                              {workspace.channelCount > 0 && (
                                <span className="text-xs text-muted-foreground ml-1">
                                  {workspace.channelCount}
                                </span>
                              )}
                            </Button>
                          </TooltipTrigger>
                          <TooltipContent side="right">
                            <p>{workspace.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {workspace.channelCount} channel
                              {workspace.channelCount !== 1 ? "s" : ""},{" "}
                              {workspace.dmCount} DM
                              {workspace.dmCount !== 1 ? "s" : ""}
                            </p>
                          </TooltipContent>
                        </Tooltip>
                      </div>

                      {/* Workspace content (when expanded) */}
                      <AnimatePresence>
                        {isWorkspaceExpanded && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: "auto", opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.15 }}
                            className="overflow-hidden"
                          >
                            <div className="ml-6 pl-2 border-l border-muted/50 space-y-0.5">
                              {/* Channels section */}
                              {workspace.channels.length > 0 && (
                                <div>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="w-full justify-start h-7 text-xs font-medium text-muted-foreground hover:text-foreground"
                                    onClick={(e) =>
                                      toggleSectionExpanded(
                                        `${workspace.id}-channels`,
                                        e,
                                      )
                                    }
                                  >
                                    {expandedSections.has(
                                      `${workspace.id}-channels`,
                                    ) ? (
                                      <CuteChevronDownIcon className="h-3 w-3 mr-1 flex-shrink-0" />
                                    ) : (
                                      <CuteChevronRightIcon className="h-3 w-3 mr-1 flex-shrink-0" />
                                    )}
                                    <CuteHashIcon className="h-3 w-3 mr-1.5 flex-shrink-0" />
                                    <span className="truncate uppercase tracking-wide">
                                      Channels
                                    </span>
                                    <span className="ml-auto text-[10px] opacity-60">
                                      {workspace.channels.length}
                                    </span>
                                  </Button>

                                  <AnimatePresence>
                                    {expandedSections.has(
                                      `${workspace.id}-channels`,
                                    ) && (
                                      <motion.div
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: "auto", opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        transition={{ duration: 0.1 }}
                                        className="overflow-hidden"
                                      >
                                        <div className="ml-4 space-y-0.5">
                                          {workspace.channels.map((channel) => (
                                            <Button
                                              key={channel.roomId}
                                              variant={
                                                isFilterSelected({
                                                  type: "channel",
                                                  workspaceId: workspace.id,
                                                  matrixRoomId: channel.roomId,
                                                })
                                                  ? "secondary"
                                                  : "ghost"
                                              }
                                              size="sm"
                                              className={cn(
                                                "w-full justify-start h-6 text-xs pl-2",
                                                isFilterSelected({
                                                  type: "channel",
                                                  workspaceId: workspace.id,
                                                  matrixRoomId: channel.roomId,
                                                })
                                                  ? "text-foreground bg-accent"
                                                  : "text-muted-foreground hover:text-foreground",
                                              )}
                                              onClick={() =>
                                                onSelect({
                                                  type: "channel",
                                                  workspaceId: workspace.id,
                                                  workspaceName: workspace.name,
                                                  channelId: channel.channelId,
                                                  channelName:
                                                    channel.channelName,
                                                  matrixRoomId: channel.roomId,
                                                })
                                              }
                                            >
                                              <CuteHashIcon className="h-2.5 w-2.5 mr-1.5 flex-shrink-0" />
                                              <span className="truncate">
                                                {channel.channelName.replace(
                                                  /^#/,
                                                  "",
                                                )}
                                              </span>
                                            </Button>
                                          ))}
                                        </div>
                                      </motion.div>
                                    )}
                                  </AnimatePresence>
                                </div>
                              )}

                              {/* DMs section */}
                              {workspace.directMessages.length > 0 && (
                                <div>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="w-full justify-start h-7 text-xs font-medium text-muted-foreground hover:text-foreground"
                                    onClick={(e) =>
                                      toggleSectionExpanded(
                                        `${workspace.id}-dms`,
                                        e,
                                      )
                                    }
                                  >
                                    {expandedSections.has(
                                      `${workspace.id}-dms`,
                                    ) ? (
                                      <CuteChevronDownIcon className="h-3 w-3 mr-1 flex-shrink-0" />
                                    ) : (
                                      <CuteChevronRightIcon className="h-3 w-3 mr-1 flex-shrink-0" />
                                    )}
                                    <CuteUsersIcon className="h-3 w-3 mr-1.5 flex-shrink-0" />
                                    <span className="truncate uppercase tracking-wide">
                                      Direct Messages
                                    </span>
                                    <span className="ml-auto text-[10px] opacity-60">
                                      {workspace.directMessages.length}
                                    </span>
                                  </Button>

                                  <AnimatePresence>
                                    {expandedSections.has(
                                      `${workspace.id}-dms`,
                                    ) && (
                                      <motion.div
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: "auto", opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        transition={{ duration: 0.1 }}
                                        className="overflow-hidden"
                                      >
                                        <div className="ml-4 space-y-0.5">
                                          {workspace.directMessages.map(
                                            (dm) => (
                                              <Button
                                                key={dm.roomId}
                                                variant={
                                                  isFilterSelected({
                                                    type: "channel",
                                                    workspaceId: workspace.id,
                                                    matrixRoomId: dm.roomId,
                                                  })
                                                    ? "secondary"
                                                    : "ghost"
                                                }
                                                size="sm"
                                                className={cn(
                                                  "w-full justify-start h-6 text-xs pl-2",
                                                  isFilterSelected({
                                                    type: "channel",
                                                    workspaceId: workspace.id,
                                                    matrixRoomId: dm.roomId,
                                                  })
                                                    ? "text-foreground bg-accent"
                                                    : "text-muted-foreground hover:text-foreground",
                                                )}
                                                onClick={() =>
                                                  onSelect({
                                                    type: "channel",
                                                    workspaceId: workspace.id,
                                                    workspaceName:
                                                      workspace.name,
                                                    channelId: dm.channelId,
                                                    channelName: dm.channelName,
                                                    matrixRoomId: dm.roomId,
                                                  })
                                                }
                                              >
                                                <CuteMessageIcon className="h-2.5 w-2.5 mr-1.5 flex-shrink-0" />
                                                <span className="truncate">
                                                  {dm.channelName}
                                                </span>
                                              </Button>
                                            ),
                                          )}
                                        </div>
                                      </motion.div>
                                    )}
                                  </AnimatePresence>
                                </div>
                              )}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}

              {/* Add Workspace button */}
              {onAddWorkspace && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start h-8 text-sm text-muted-foreground hover:text-foreground"
                  onClick={onAddWorkspace}
                >
                  <CutePlusIcon className="h-3.5 w-3.5 mr-2" />
                  Add Workspace
                </Button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
