"use client";

import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  CuteChevronLeftIcon,
  CuteMaximize2Icon,
  CuteMinimize2Icon,
} from "@/components/icons/cute-icons";
import { ConversationView } from "@/components/conversation/conversation-view";
import { useSwipeNavigation } from "@/hooks/use-swipe-navigation";

interface SmartReply {
  text: string;
  confidence: number;
}

interface ConversationPanelProps {
  isMobile: boolean;
  conversationMaximized: boolean;
  selectedConversation?: string;
  smartReplies: SmartReply[];
  smartRepliesLoading: boolean;
  onSetConversationMaximized: (maximized: boolean) => void;
  onSetSelectedConversation: (id: string | undefined) => void;
  onSmartReplyUsed: () => void;
}

export function ConversationPanel({
  isMobile,
  conversationMaximized,
  selectedConversation,
  smartReplies,
  smartRepliesLoading,
  onSetConversationMaximized,
  onSetSelectedConversation,
  onSmartReplyUsed,
}: ConversationPanelProps) {
  const { handlers: swipeHandlers } = useSwipeNavigation({
    threshold: 100,
    onSwipeRight: () => {
      if (isMobile && selectedConversation) {
        onSetSelectedConversation(undefined);
      }
    },
  });

  // Mobile: Only show when conversation selected
  // Desktop: Always show
  if (isMobile && !selectedConversation) {
    return null;
  }

  const fullscreenToggle = !isMobile ? (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          onClick={() =>
            onSetConversationMaximized(!conversationMaximized)
          }
          className="h-8 w-8 text-muted-foreground hover:text-primary"
        >
          {conversationMaximized ? (
            <CuteMinimize2Icon className="h-4 w-4" />
          ) : (
            <CuteMaximize2Icon className="h-4 w-4" />
          )}
        </Button>
      </TooltipTrigger>
      <TooltipContent>
        {conversationMaximized ? "Exit Full Screen" : "Full Screen"}
      </TooltipContent>
    </Tooltip>
  ) : null;

  return (
    <motion.div
      layout="position"
      className="flex-1 h-full relative overflow-hidden"
      {...(isMobile ? swipeHandlers : {})}
    >
      {/* Left edge swipe indicator (mobile only) */}
      {isMobile && selectedConversation && (
        <div className="absolute left-0 top-0 bottom-0 w-1 bg-brand-500/20 z-20" />
      )}

      {/* Mobile: Back button to return to inbox */}
      {isMobile && selectedConversation && (
        <div className="absolute top-4 left-4 z-10">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onSetSelectedConversation(undefined)}
            className="bg-background/80 backdrop-blur-sm"
          >
            <CuteChevronLeftIcon className="h-4 w-4" />
          </Button>
        </div>
      )}

      <ConversationView
        className="h-full"
        conversationId={selectedConversation}
        smartReplies={smartReplies}
        smartRepliesLoading={smartRepliesLoading}
        onSmartReplyUsed={onSmartReplyUsed}
        headerActions={fullscreenToggle}
      />
    </motion.div>
  );
}
