"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  CuteChevronLeftIcon,
  CuteChevronRightIcon,
} from "@/components/icons/cute-icons";
import { Inbox } from "@/components/inbox/inbox";
import { cn } from "@/lib/utils";
import type { DiscordFilter } from "@/components/sidebar/inbox-sidebar";

interface InboxPanelProps {
  isDark: boolean;
  isMobile: boolean;
  inboxCollapsed: boolean;
  conversationMaximized: boolean;
  sidebarCollapsed: boolean;
  viewMode: "default" | "focus" | "command";
  selectedConversation?: string;
  selectedChannel: string;
  discordFilter?: DiscordFilter;
  onSetInboxCollapsed: (collapsed: boolean) => void;
  onSelectConversation: (id: string) => void;
  onChannelCountsChange: (counts: Record<string, number>) => void;
  onClearSmartReplies: () => void;
  onSendEmailReply?: (params: { threadId: string; body: string }) => Promise<{ success: boolean; error?: string }>;
}

export function InboxPanel({
  isDark,
  isMobile,
  inboxCollapsed,
  conversationMaximized,
  sidebarCollapsed,
  viewMode,
  selectedConversation,
  selectedChannel,
  discordFilter,
  onSetInboxCollapsed,
  onSelectConversation,
  onChannelCountsChange,
  onClearSmartReplies,
  onSendEmailReply,
}: InboxPanelProps) {
  // "All" view uses expandable inline mode — takes full width, no conversation panel
  const isExpandableMode = selectedChannel === "all";

  return (
    <>
      {/* Inbox - on mobile: hide when conversation selected */}
      <AnimatePresence initial={false}>
        {!inboxCollapsed &&
          !(conversationMaximized && selectedConversation) &&
          !(isMobile && selectedConversation) && (
            <motion.div
              initial={{ width: isMobile || isExpandableMode ? "100%" : 0, opacity: 0 }}
              animate={{
                width: isMobile || isExpandableMode
                  ? "100%" // Full width on mobile or expandable "All" mode
                  : sidebarCollapsed
                    ? viewMode === "focus"
                      ? 520
                      : 460
                    : viewMode === "focus"
                      ? 480
                      : 420,
                opacity: 1,
              }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className={cn(
                "h-full overflow-hidden relative",
                !isMobile && !isExpandableMode && "border-r border-gray-800 flex-shrink-0",
                !isMobile && !isExpandableMode && !isDark && "border-gray-200",
                (isMobile || isExpandableMode) && "flex-1", // Take full width on mobile or expandable "All" mode
              )}
              style={{ willChange: "width, opacity" }}
            >
              {/* Collapse button - desktop only, hidden in expandable "All" mode */}
              {!isMobile && !isExpandableMode && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onSetInboxCollapsed(true)}
                  className={cn(
                    "absolute top-1/2 -translate-y-1/2 -right-3 z-10 h-6 w-6 rounded-full border",
                    isDark
                      ? "bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-gray-100 border-gray-700"
                      : "bg-white hover:bg-gray-100 text-gray-500 hover:text-gray-700 border-gray-300 shadow-sm",
                  )}
                >
                  <CuteChevronLeftIcon className="h-3 w-3" />
                </Button>
              )}
              <Inbox
                className="h-full"
                selectedId={selectedConversation}
                selectedChannel={selectedChannel}
                discordFilter={discordFilter}
                onSelectConversation={(id) => {
                  onSelectConversation(id);
                  onClearSmartReplies();
                }}
                onChannelCountsChange={onChannelCountsChange}
                onSendEmailReply={onSendEmailReply}
              />
            </motion.div>
          )}
      </AnimatePresence>

      {/* Inbox expand button when collapsed - desktop only */}
      {!isMobile && inboxCollapsed && !conversationMaximized && (
        <div
          className={cn(
            "flex-shrink-0 border-r border-gray-800 flex items-start pt-3 px-1",
            !isDark && "border-gray-200",
          )}
        >
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onSetInboxCollapsed(false)}
                className="h-8 w-8 text-gray-400 hover:text-gray-100"
              >
                <CuteChevronRightIcon className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Expand inbox</TooltipContent>
          </Tooltip>
        </div>
      )}
    </>
  );
}
