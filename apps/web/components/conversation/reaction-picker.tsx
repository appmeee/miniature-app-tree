'use client';

/**
 * Reaction Picker Component
 *
 * Quick-select popover for iMessage tapback reactions.
 * Shows the 6 standard iMessage reactions: Love, Like, Dislike, Laugh, Emphasis, Question
 */

import { cn } from '@/lib/utils';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { SmilePlus } from 'lucide-react';

// iMessage tapback emojis
export const IMESSAGE_TAPBACKS = [
  { emoji: '❤️', label: 'Love' },
  { emoji: '👍', label: 'Like' },
  { emoji: '👎', label: 'Dislike' },
  { emoji: '😂', label: 'Laugh' },
  { emoji: '‼️', label: 'Emphasis' },
  { emoji: '❓', label: 'Question' },
] as const;

interface ReactionPickerProps {
  onSelect: (emoji: string) => void;
  onOpenChange?: (open: boolean) => void;
  open?: boolean;
  trigger?: React.ReactNode;
  side?: 'top' | 'bottom' | 'left' | 'right';
  align?: 'start' | 'center' | 'end';
  className?: string;
}

export function ReactionPicker({
  onSelect,
  onOpenChange,
  open,
  trigger,
  side = 'top',
  align = 'center',
  className,
}: ReactionPickerProps) {
  const handleSelect = (emoji: string) => {
    onSelect(emoji);
    onOpenChange?.(false);
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        {trigger || (
          <Button
            variant="ghost"
            size="icon"
            className="h-7 w-7 hover:bg-muted"
            title="Add reaction"
          >
            <SmilePlus className="h-4 w-4" />
          </Button>
        )}
      </PopoverTrigger>
      <PopoverContent
        side={side}
        align={align}
        className={cn(
          'w-auto p-1 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80',
          className
        )}
        sideOffset={5}
      >
        <div className="flex gap-1">
          {IMESSAGE_TAPBACKS.map(({ emoji, label }) => (
            <button
              key={emoji}
              onClick={() => handleSelect(emoji)}
              className={cn(
                'flex items-center justify-center w-9 h-9 rounded-md',
                'hover:bg-muted transition-colors',
                'text-xl focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2'
              )}
              title={label}
            >
              {emoji}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}

/**
 * Inline reaction picker without popover
 * Useful for displaying as a floating toolbar
 */
interface InlineReactionPickerProps {
  onSelect: (emoji: string) => void;
  className?: string;
}

export function InlineReactionPicker({ onSelect, className }: InlineReactionPickerProps) {
  return (
    <div
      className={cn(
        'flex gap-0.5 p-1 rounded-lg bg-background/95 backdrop-blur shadow-lg border',
        'supports-[backdrop-filter]:bg-background/80',
        className
      )}
    >
      {IMESSAGE_TAPBACKS.map(({ emoji, label }) => (
        <button
          key={emoji}
          onClick={() => onSelect(emoji)}
          className={cn(
            'flex items-center justify-center w-8 h-8 rounded-md',
            'hover:bg-muted transition-colors',
            'text-lg focus:outline-none focus:ring-2 focus:ring-ring'
          )}
          title={label}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}
