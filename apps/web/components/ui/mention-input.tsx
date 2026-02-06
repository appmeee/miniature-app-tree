"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import { Avatar, AvatarFallback, AvatarImage } from "./avatar";
import {
  useMentionAutocomplete,
  TeamMember,
  UseMentionAutocompleteOptions,
} from "@/hooks/use-mention-autocomplete";

export interface MentionInputProps extends Omit<
  React.TextareaHTMLAttributes<HTMLTextAreaElement>,
  "onChange"
> {
  /** Current value of the input */
  value: string;
  /** Called when value changes */
  onChange: (value: string) => void;
  /** Options for the mention autocomplete behavior */
  mentionOptions?: UseMentionAutocompleteOptions;
  /** Custom render function for autocomplete items */
  renderMentionItem?: (
    member: TeamMember,
    isSelected: boolean,
  ) => React.ReactNode;
  /** Class name for the autocomplete dropdown */
  dropdownClassName?: string;
  /** Called when a mention is selected */
  onMentionSelect?: (member: TeamMember) => void;
}

/**
 * Get initials from a name for avatar fallback
 */
function getInitials(name: string | null | undefined): string {
  if (!name) return "?";
  const parts = name.split(" ").filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

/**
 * Default render function for mention autocomplete items
 */
function DefaultMentionItem({
  member,
  isSelected,
}: {
  member: TeamMember;
  isSelected: boolean;
}) {
  const displayName = member.name || member.email || "Unknown User";

  return (
    <div
      className={cn(
        "flex items-center gap-3 px-3 py-2 cursor-pointer transition-colors",
        isSelected ? "bg-accent text-accent-foreground" : "hover:bg-muted",
      )}
    >
      <Avatar className="h-7 w-7">
        <AvatarImage src={member.image || undefined} alt={displayName} />
        <AvatarFallback className="text-xs">
          {getInitials(member.name)}
        </AvatarFallback>
      </Avatar>
      <div className="flex flex-col min-w-0">
        <span className="text-sm font-medium truncate">{displayName}</span>
        {member.email && member.name && (
          <span className="text-xs text-muted-foreground truncate">
            {member.email}
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * Textarea input with @mention autocomplete support.
 *
 * When the user types @, an autocomplete dropdown appears with team members.
 * Selecting a member inserts a mention in the format: @[Display Name](userId)
 *
 * @example
 * ```tsx
 * const [comment, setComment] = useState('');
 *
 * <MentionInput
 *   value={comment}
 *   onChange={setComment}
 *   placeholder="Write a comment... use @ to mention teammates"
 * />
 * ```
 */
const MentionInput = React.forwardRef<HTMLTextAreaElement, MentionInputProps>(
  (
    {
      className,
      value,
      onChange,
      mentionOptions,
      renderMentionItem,
      dropdownClassName,
      onMentionSelect,
      onKeyDown,
      ...props
    },
    ref,
  ) => {
    const textareaRef = React.useRef<HTMLTextAreaElement>(null);
    const containerRef = React.useRef<HTMLDivElement>(null);
    const dropdownRef = React.useRef<HTMLDivElement>(null);

    // Merge refs
    React.useImperativeHandle(ref, () => textareaRef.current!);

    const {
      state,
      handleInputChange,
      selectMember,
      moveSelectionUp,
      moveSelectionDown,
      getSelectedMember,
      close,
      shouldHandleKey,
    } = useMentionAutocomplete(mentionOptions);

    // Handle text input changes
    const handleChange = React.useCallback(
      (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const newValue = e.target.value;
        const cursorPosition = e.target.selectionStart || 0;

        onChange(newValue);
        handleInputChange(newValue, cursorPosition);
      },
      [onChange, handleInputChange],
    );

    // Handle keyboard navigation
    const handleKeyDown = React.useCallback(
      (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if (shouldHandleKey(e.key)) {
          switch (e.key) {
            case "ArrowUp":
              e.preventDefault();
              moveSelectionUp();
              break;
            case "ArrowDown":
              e.preventDefault();
              moveSelectionDown();
              break;
            case "Enter":
            case "Tab": {
              const selected = getSelectedMember();
              if (selected) {
                e.preventDefault();
                const newValue = selectMember(selected);
                onChange(newValue);
                onMentionSelect?.(selected);
                // Move cursor to end of inserted mention
                setTimeout(() => {
                  if (textareaRef.current) {
                    const pos = newValue.length;
                    textareaRef.current.setSelectionRange(pos, pos);
                    textareaRef.current.focus();
                  }
                }, 0);
              }
              break;
            }
            case "Escape":
              e.preventDefault();
              close();
              break;
          }
        }

        // Call original onKeyDown if provided
        onKeyDown?.(e);
      },
      [
        shouldHandleKey,
        moveSelectionUp,
        moveSelectionDown,
        getSelectedMember,
        selectMember,
        onChange,
        onMentionSelect,
        close,
        onKeyDown,
      ],
    );

    // Handle clicking on a mention item
    const handleItemClick = React.useCallback(
      (member: TeamMember) => {
        const newValue = selectMember(member);
        onChange(newValue);
        onMentionSelect?.(member);
        textareaRef.current?.focus();
      },
      [selectMember, onChange, onMentionSelect],
    );

    // Close dropdown when clicking outside
    React.useEffect(() => {
      const handleClickOutside = (e: MouseEvent) => {
        if (
          containerRef.current &&
          !containerRef.current.contains(e.target as Node)
        ) {
          close();
        }
      };

      if (state.isOpen) {
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
          document.removeEventListener("mousedown", handleClickOutside);
        };
      }
    }, [state.isOpen, close]);

    // Scroll selected item into view
    React.useEffect(() => {
      if (state.isOpen && dropdownRef.current) {
        const selectedEl = dropdownRef.current.querySelector(
          '[data-selected="true"]',
        );
        if (selectedEl) {
          selectedEl.scrollIntoView({ block: "nearest" });
        }
      }
    }, [state.selectedIndex, state.isOpen]);

    return (
      <div ref={containerRef} className="relative">
        <textarea
          ref={textareaRef}
          value={value}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          className={cn(
            "flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
            className,
          )}
          {...props}
        />

        {/* Autocomplete Dropdown */}
        {state.isOpen && (
          <div
            ref={dropdownRef}
            className={cn(
              "absolute z-50 w-64 mt-1 py-1 bg-popover border border-border rounded-md shadow-md overflow-hidden",
              dropdownClassName,
            )}
          >
            {state.isLoading ? (
              <div className="px-3 py-2 text-sm text-muted-foreground">
                Searching...
              </div>
            ) : state.error ? (
              <div className="px-3 py-2 text-sm text-destructive">
                {state.error}
              </div>
            ) : state.results.length === 0 ? (
              <div className="px-3 py-2 text-sm text-muted-foreground">
                {state.query
                  ? "No teammates found"
                  : "Type to search teammates"}
              </div>
            ) : (
              state.results.map((member, index) => {
                const isSelected = index === state.selectedIndex;
                return (
                  <div
                    key={member.id}
                    data-selected={isSelected}
                    onClick={() => handleItemClick(member)}
                    role="option"
                    aria-selected={isSelected}
                  >
                    {renderMentionItem ? (
                      renderMentionItem(member, isSelected)
                    ) : (
                      <DefaultMentionItem
                        member={member}
                        isSelected={isSelected}
                      />
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    );
  },
);

MentionInput.displayName = "MentionInput";

export { MentionInput };
