"use client";

/**
 * Reaction Bar Component
 *
 * Displays aggregated reactions below a message.
 * Shows emoji pills with counts, highlighting the user's own reactions.
 */

import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export interface AggregatedReaction {
  emoji: string;
  count: number;
  users: Array<{ userId: string; displayName?: string }>;
  includesMe: boolean;
  myReactionEventId?: string;
}

interface ReactionBarProps {
  reactions: AggregatedReaction[];
  onToggle: (emoji: string, myReactionEventId?: string) => void;
  className?: string;
  maxVisible?: number;
}

export function ReactionBar({
  reactions,
  onToggle,
  className,
  maxVisible = 6,
}: ReactionBarProps) {
  if (reactions.length === 0) return null;

  const visibleReactions = reactions.slice(0, maxVisible);
  const hiddenCount = reactions.length - maxVisible;

  return (
    <TooltipProvider delayDuration={300}>
      <div className={cn("flex flex-wrap gap-1 mt-1", className)}>
        {visibleReactions.map(
          ({ emoji, count, users, includesMe, myReactionEventId }) => (
            <Tooltip key={emoji}>
              <TooltipTrigger asChild>
                <button
                  onClick={() => onToggle(emoji, myReactionEventId)}
                  className={cn(
                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs",
                    "border transition-colors",
                    includesMe
                      ? "bg-primary/10 border-primary/30 hover:bg-primary/20"
                      : "bg-muted/50 border-muted-foreground/20 hover:bg-muted",
                    "focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-1",
                  )}
                >
                  <span className="text-sm">{emoji}</span>
                  {count > 1 && (
                    <span
                      className={cn(
                        "font-medium",
                        includesMe ? "text-primary" : "text-muted-foreground",
                      )}
                    >
                      {count}
                    </span>
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-[200px]">
                <p className="text-xs">
                  {users
                    .map(
                      (u) =>
                        u.displayName ||
                        u.userId.split(":")[0]?.replace("@", ""),
                    )
                    .join(", ")}
                </p>
              </TooltipContent>
            </Tooltip>
          ),
        )}
        {hiddenCount > 0 && (
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs bg-muted/50 border border-muted-foreground/20 text-muted-foreground">
                +{hiddenCount}
              </span>
            </TooltipTrigger>
            <TooltipContent side="top">
              <p className="text-xs">
                {reactions
                  .slice(maxVisible)
                  .map((r) => r.emoji)
                  .join(" ")}
              </p>
            </TooltipContent>
          </Tooltip>
        )}
      </div>
    </TooltipProvider>
  );
}

/**
 * Compact single reaction display
 * Used when there's only one reaction type
 */
interface SingleReactionProps {
  emoji: string;
  count: number;
  includesMe: boolean;
  onClick: () => void;
  className?: string;
}

export function SingleReaction({
  emoji,
  count,
  includesMe,
  onClick,
  className,
}: SingleReactionProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-xs",
        "border transition-colors",
        includesMe
          ? "bg-primary/10 border-primary/30 hover:bg-primary/20"
          : "bg-muted/50 border-muted-foreground/20 hover:bg-muted",
        className,
      )}
    >
      <span>{emoji}</span>
      {count > 1 && <span className="text-muted-foreground">{count}</span>}
    </button>
  );
}
