'use client';

/**
 * Message Actions Component
 *
 * Hover toolbar with actions for messages:
 * - Reply (all messages)
 * - React (all messages)
 * - Edit (own messages only)
 * - Unsend/Delete (own messages only)
 */

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Reply, SmilePlus, Pencil, Trash2 } from 'lucide-react';
import { ReactionPicker } from './reaction-picker';

interface MessageActionsProps {
  isOwnMessage: boolean;
  onReply: () => void;
  onReact: (emoji: string) => void;
  onEdit?: () => void;
  onUnsend?: () => void;
  className?: string;
  position?: 'left' | 'right';
}

export function MessageActions({
  isOwnMessage,
  onReply,
  onReact,
  onEdit,
  onUnsend,
  className,
  position = 'right',
}: MessageActionsProps) {
  return (
    <TooltipProvider delayDuration={300}>
      <div
        className={cn(
          'flex items-center gap-0.5 p-0.5 rounded-lg',
          'bg-background/95 backdrop-blur shadow-lg border',
          'supports-[backdrop-filter]:bg-background/80',
          'opacity-0 group-hover:opacity-100 transition-opacity',
          'absolute top-0 z-10',
          position === 'right' ? '-right-2 -translate-y-1/2' : '-left-2 -translate-y-1/2',
          className
        )}
      >
        {/* Reply */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7"
              onClick={onReply}
            >
              <Reply className="h-4 w-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">Reply</TooltipContent>
        </Tooltip>

        {/* React */}
        <ReactionPicker
          onSelect={onReact}
          trigger={
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon" className="h-7 w-7">
                  <SmilePlus className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top">Add reaction</TooltipContent>
            </Tooltip>
          }
        />

        {/* Edit (own messages only) */}
        {isOwnMessage && onEdit && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={onEdit}
              >
                <Pencil className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">Edit</TooltipContent>
          </Tooltip>
        )}

        {/* Unsend (own messages only) */}
        {isOwnMessage && onUnsend && (
          <AlertDialog>
            <Tooltip>
              <TooltipTrigger asChild>
                <AlertDialogTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </AlertDialogTrigger>
              </TooltipTrigger>
              <TooltipContent side="top">Unsend</TooltipContent>
            </Tooltip>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Unsend this message?</AlertDialogTitle>
                <AlertDialogDescription>
                  This message will be removed from the conversation. The recipient may have already seen it.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={onUnsend}
                  className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                >
                  Unsend
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
    </TooltipProvider>
  );
}

/**
 * Compact message actions for mobile/touch
 */
interface CompactMessageActionsProps {
  isOwnMessage: boolean;
  onReply: () => void;
  onReact: (emoji: string) => void;
  onEdit?: () => void;
  onUnsend?: () => void;
  className?: string;
}

export function CompactMessageActions({
  isOwnMessage,
  onReply,
  onReact,
  onEdit,
  onUnsend,
  className,
}: CompactMessageActionsProps) {
  return (
    <div
      className={cn(
        'flex items-center justify-around p-2 border-t bg-muted/50',
        className
      )}
    >
      <button
        onClick={onReply}
        className="flex flex-col items-center gap-1 p-2 rounded-lg hover:bg-muted"
      >
        <Reply className="h-5 w-5" />
        <span className="text-xs text-muted-foreground">Reply</span>
      </button>

      <ReactionPicker
        onSelect={onReact}
        side="top"
        trigger={
          <button className="flex flex-col items-center gap-1 p-2 rounded-lg hover:bg-muted">
            <SmilePlus className="h-5 w-5" />
            <span className="text-xs text-muted-foreground">React</span>
          </button>
        }
      />

      {isOwnMessage && onEdit && (
        <button
          onClick={onEdit}
          className="flex flex-col items-center gap-1 p-2 rounded-lg hover:bg-muted"
        >
          <Pencil className="h-5 w-5" />
          <span className="text-xs text-muted-foreground">Edit</span>
        </button>
      )}

      {isOwnMessage && onUnsend && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <button className="flex flex-col items-center gap-1 p-2 rounded-lg hover:bg-muted text-destructive">
              <Trash2 className="h-5 w-5" />
              <span className="text-xs">Unsend</span>
            </button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Unsend this message?</AlertDialogTitle>
              <AlertDialogDescription>
                This message will be removed from the conversation.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                onClick={onUnsend}
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              >
                Unsend
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
