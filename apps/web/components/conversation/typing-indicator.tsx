"use client";

/**
 * Typing Indicator Component
 *
 * Shows animated typing indicator when users are typing in a conversation.
 * Displays user names with animated ellipsis dots.
 */

import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n";

export interface TypingUser {
  userId: string;
  displayName?: string;
}

interface TypingIndicatorProps {
  typingUsers: TypingUser[];
  className?: string;
}

export function TypingIndicator({
  typingUsers,
  className,
}: TypingIndicatorProps) {
  const { t } = useTranslation();

  const displayText = useMemo(() => {
    if (typingUsers.length === 0) return null;

    const names = typingUsers
      .map(
        (u) =>
          u.displayName ||
          u.userId.split(":")[0]?.replace("@", "") ||
          "Someone",
      )
      .slice(0, 2);

    if (typingUsers.length === 1) {
      return t("conversation.typing.isTyping", { name: names[0] });
    } else if (typingUsers.length === 2) {
      return t("conversation.typing.twoTyping", {
        name1: names[0],
        name2: names[1],
      });
    } else {
      return t("conversation.typing.manyTyping", {
        name1: names[0],
        name2: names[1],
        count: typingUsers.length - 2,
      });
    }
  }, [typingUsers, t]);

  if (typingUsers.length === 0) return null;

  return (
    <div
      className={cn(
        "flex items-center gap-2 px-4 py-2 text-sm text-muted-foreground animate-in fade-in-0 slide-in-from-bottom-2 duration-200",
        className,
      )}
    >
      <div className="flex gap-1">
        <span
          className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce"
          style={{ animationDelay: "0ms", animationDuration: "1s" }}
        />
        <span
          className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce"
          style={{ animationDelay: "150ms", animationDuration: "1s" }}
        />
        <span
          className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce"
          style={{ animationDelay: "300ms", animationDuration: "1s" }}
        />
      </div>
      <span>{displayText}</span>
    </div>
  );
}
