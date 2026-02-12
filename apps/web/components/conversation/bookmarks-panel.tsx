"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { CuteBookmarkIcon } from "@/components/icons";
import { CuteXIcon } from "@/components/icons/cute-icons";
import { format } from "date-fns";

interface BookmarkedMessage {
  id: string;
  from: string;
  content: string;
  sentAt: string;
}

interface BookmarksPanelProps {
  messages: BookmarkedMessage[];
  onNavigate: (messageId: string) => void;
  onRemoveBookmark: (messageId: string) => void;
  onClose: () => void;
  className?: string;
}

export function BookmarksPanel({
  messages,
  onNavigate,
  onRemoveBookmark,
  onClose,
  className,
}: BookmarksPanelProps) {
  if (messages.length === 0) {
    return (
      <motion.div
        initial={{ height: 0, opacity: 0 }}
        animate={{ height: "auto", opacity: 1 }}
        exit={{ height: 0, opacity: 0 }}
        className={cn(
          "border-b border-border/50 bg-muted/20 overflow-hidden",
          className,
        )}
      >
        <div className="flex items-center justify-between px-4 py-2">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <CuteBookmarkIcon className="h-4 w-4" />
            <span>No bookmarks yet</span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={onClose}
          >
            <CuteXIcon className="h-3.5 w-3.5" />
          </Button>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      className={cn(
        "border-b border-border/50 bg-muted/20 overflow-hidden",
        className,
      )}
    >
      <div className="flex items-center justify-between px-4 py-2 border-b border-border/30">
        <div className="flex items-center gap-2 text-sm font-medium">
          <CuteBookmarkIcon className="h-4 w-4 text-blue-500" />
          <span>
            {messages.length} bookmark{messages.length !== 1 && "s"}
          </span>
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6"
          onClick={onClose}
        >
          <CuteXIcon className="h-3.5 w-3.5" />
        </Button>
      </div>
      <div className="max-h-48 overflow-y-auto">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className="flex items-start gap-2 px-4 py-2 hover:bg-muted/40 cursor-pointer transition-colors group/bookmark"
            onClick={() => onNavigate(msg.id)}
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium truncate">
                  {msg.from}
                </span>
                <span className="text-xs text-muted-foreground shrink-0">
                  {format(new Date(msg.sentAt), "MMM d, h:mm a")}
                </span>
              </div>
              <p className="text-xs text-muted-foreground truncate mt-0.5">
                {msg.content}
              </p>
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-5 w-5 opacity-0 group-hover/bookmark:opacity-100 shrink-0"
              onClick={(e) => {
                e.stopPropagation();
                onRemoveBookmark(msg.id);
              }}
            >
              <CuteXIcon className="h-3 w-3" />
            </Button>
          </div>
        ))}
      </div>
    </motion.div>
  );
}
