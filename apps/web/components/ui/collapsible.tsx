"use client";

/**
 * Simple Collapsible component using details/summary
 * No additional dependencies required
 */

import { ReactNode, useState } from "react";

interface CollapsibleRenderProps {
  isOpen: boolean;
  toggle: () => void;
}

interface CollapsibleProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode | ((props: CollapsibleRenderProps) => ReactNode);
}

function Collapsible({ open, onOpenChange, children }: CollapsibleProps) {
  const [isOpen, setIsOpen] = useState(open ?? false);

  const handleToggle = (newOpen: boolean) => {
    setIsOpen(newOpen);
    onOpenChange?.(newOpen);
  };

  return (
    <div data-state={isOpen ? "open" : "closed"}>
      {typeof children === "function"
        ? (
            children as (props: {
              isOpen: boolean;
              toggle: () => void;
            }) => ReactNode
          )({
            isOpen,
            toggle: () => handleToggle(!isOpen),
          })
        : children}
    </div>
  );
}

interface CollapsibleTriggerProps {
  asChild?: boolean;
  children: ReactNode;
  onClick?: () => void;
}

function CollapsibleTrigger({ children, onClick }: CollapsibleTriggerProps) {
  return (
    <button type="button" onClick={onClick}>
      {children}
    </button>
  );
}

interface CollapsibleContentProps {
  children: ReactNode;
}

function CollapsibleContent({ children }: CollapsibleContentProps) {
  return <div>{children}</div>;
}

export { Collapsible, CollapsibleTrigger, CollapsibleContent };
