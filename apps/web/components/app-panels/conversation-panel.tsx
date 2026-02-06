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
  // Mobile: Only show when conversation selected
  // Desktop: Always show
  if (isMobile && !selectedConversation) {
    return null;
  }

  return (
    <motion.div
      layout="position"
      className="flex-1 h-full relative overflow-hidden"
    >
      {/* Mobile: Back button to return to inbox */}
      {isMobile && selectedConversation && (
        <div className="absolute top-4 left-4 z-10">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onSetSelectedConversation(undefined)}
            className="bg-gray-900/50 backdrop-blur-sm"
          >
            <CuteChevronLeftIcon className="h-4 w-4" />
          </Button>
        </div>
      )}

      {/* Desktop: Fullscreen toggle */}
      {!isMobile && (
        <div className="absolute top-4 right-4 z-10">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                onClick={() =>
                  onSetConversationMaximized(!conversationMaximized)
                }
                className="bg-gray-900/50 backdrop-blur-sm"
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
        </div>
      )}

      <ConversationView
        className="h-full"
        conversationId={selectedConversation}
        smartReplies={smartReplies}
        smartRepliesLoading={smartRepliesLoading}
        onSmartReplyUsed={onSmartReplyUsed}
      />
    </motion.div>
  );
}
