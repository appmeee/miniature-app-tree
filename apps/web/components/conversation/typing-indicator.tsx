'use client';

/**
 * Typing Indicator Component
 *
 * Shows animated typing indicator when users are typing in a conversation.
 * Displays user names with animated ellipsis dots.
 */

import { cn } from '@/lib/utils';

export interface TypingUser {
  userId: string;
  displayName?: string;
}

interface TypingIndicatorProps {
  typingUsers: TypingUser[];
  className?: string;
}

export function TypingIndicator({ typingUsers, className }: TypingIndicatorProps) {
  if (typingUsers.length === 0) return null;

  const getDisplayText = () => {
    const names = typingUsers
      .map(u => u.displayName || u.userId.split(':')[0]?.replace('@', '') || 'Someone')
      .slice(0, 2);

    if (typingUsers.length === 1) {
      return `${names[0]} is typing`;
    } else if (typingUsers.length === 2) {
      return `${names[0]} and ${names[1]} are typing`;
    } else {
      return `${names[0]}, ${names[1]} and ${typingUsers.length - 2} others are typing`;
    }
  };

  return (
    <div
      className={cn(
        'flex items-center gap-2 px-4 py-2 text-sm text-muted-foreground animate-in fade-in-0 slide-in-from-bottom-2 duration-200',
        className
      )}
    >
      <div className="flex gap-1">
        <span
          className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce"
          style={{ animationDelay: '0ms', animationDuration: '1s' }}
        />
        <span
          className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce"
          style={{ animationDelay: '150ms', animationDuration: '1s' }}
        />
        <span
          className="w-1.5 h-1.5 bg-muted-foreground rounded-full animate-bounce"
          style={{ animationDelay: '300ms', animationDuration: '1s' }}
        />
      </div>
      <span>{getDisplayText()}</span>
    </div>
  );
}
