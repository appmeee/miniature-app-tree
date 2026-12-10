import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AgentBar, PendingAction } from "../agent-bar";
import type { AgentInsight } from "@/hooks/use-ai-commands";

// Mock framer-motion for easier testing
vi.mock("framer-motion", () => ({
  motion: {
    div: ({
      children,
      className,
      initial,
      animate,
      exit,
      transition,
      style,
      ...props
    }: React.HTMLAttributes<HTMLDivElement> & {
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
      transition?: unknown;
    }) => (
      <div className={className} data-testid="motion-div" {...props}>
        {children}
      </div>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock cute icons
vi.mock("@/components/icons/cute-icons", () => ({
  CuteSparklesIcon: ({ className }: { className?: string }) => (
    <svg data-testid="sparkles-icon" className={className} />
  ),
  CuteCheckIcon: ({ className }: { className?: string }) => (
    <svg data-testid="check-icon" className={className} />
  ),
  CuteXIcon: ({ className }: { className?: string }) => (
    <svg data-testid="x-icon" className={className} />
  ),
  CuteArrowRightIcon: ({ className }: { className?: string }) => (
    <svg data-testid="arrow-right-icon" className={className} />
  ),
}));

describe("AgentBar", () => {
  const mockPendingActions: PendingAction[] = [
    {
      id: "1",
      type: "reply",
      title: "Reply to John",
      description: "Auto-generated reply",
      conversationId: "conv-1",
    },
    {
      id: "2",
      type: "archive",
      title: "Archive newsletter",
      conversationId: "conv-2",
    },
    {
      id: "3",
      type: "label",
      title: 'Add label "Important"',
    },
  ];

  const mockInsight: AgentInsight = {
    type: "summary",
    message: "You have 3 unread messages from Natasha",
    detail: "Mostly about project deadlines",
    actionLabel: "View conversation",
    onAction: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("banner layout", () => {
    it("takes its own space instead of floating over the panes", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const banner = screen.getByTestId("motion-div");
      expect(banner).toHaveClass("w-full", "border-b", "border-border", "bg-card");
      const positioned = [banner, ...Array.from(banner.querySelectorAll("*"))]
        .map((element) => element.getAttribute("class") ?? "")
        .filter((name) => /(^|\s)(fixed|absolute|z-\d+|shadow(-\S+)?)(\s|$)/.test(name));
      expect(positioned).toEqual([]);
    });

    it("truncates the description on one line", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const description = screen.getByText(/Reply to John/);
      expect(description).toHaveClass("truncate", "min-w-0");
      expect(screen.getByText("3 actions ready")).toHaveClass("whitespace-nowrap");
    });

    it("orders the controls Review, Approve, dismiss and keeps their handlers", async () => {
      const user = userEvent.setup();
      const onReview = vi.fn();
      const onApproveAll = vi.fn();
      const onDismiss = vi.fn();
      render(
        <AgentBar
          pendingActions={mockPendingActions}
          onReview={onReview}
          onApproveAll={onApproveAll}
          onDismiss={onDismiss}
        />,
      );

      const buttons = screen.getAllByRole("button");
      expect(buttons.map((button) => button.getAttribute("aria-label") ?? button.textContent)).toEqual([
        "Review",
        "Approve",
        "Dismiss all",
      ]);

      await user.click(screen.getByRole("button", { name: "Review" }));
      await user.click(screen.getByRole("button", { name: "Approve" }));
      await user.click(screen.getByRole("button", { name: "Dismiss all" }));
      expect(onReview).toHaveBeenCalledTimes(1);
      expect(onApproveAll).toHaveBeenCalledTimes(1);
      expect(onDismiss).toHaveBeenCalledTimes(1);
    });

    it("wraps the actions onto a right-aligned second row below sm", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const actions = screen.getByRole("button", { name: "Review" }).parentElement;
      expect(actions).toHaveClass("w-full", "justify-end", "sm:w-auto");
      expect(actions?.parentElement).toHaveClass("flex-wrap", "sm:flex-nowrap");
      expect(screen.getByText("3 actions ready").parentElement).toHaveClass(
        "basis-full",
        "sm:basis-auto",
      );
    });

    it("keeps processing and insight states in the same banner without overlays", () => {
      const { rerender } = render(<AgentBar isProcessing />);
      const positionedClasses = () =>
        Array.from(document.querySelectorAll("*"))
          .map((element) => element.getAttribute("class") ?? "")
          .filter((name) => /(^|\s)(fixed|absolute|z-\d+|shadow(-\S+)?)(\s|$)/.test(name));
      expect(screen.getAllByTestId("motion-div")[0]).toHaveClass("border-b", "bg-card");
      expect(positionedClasses()).toEqual([]);

      rerender(<AgentBar insight={mockInsight} />);
      expect(screen.getByTestId("motion-div")).toHaveClass("border-b", "bg-card");
      expect(positionedClasses()).toEqual([]);
    });
  });

  describe("visibility", () => {
    it("does not render when there are no pending actions, not processing, and no insight", () => {
      const { container } = render(<AgentBar />);
      expect(container.firstChild).toBeNull();
    });

    it("does not render when pendingActions is empty array and not processing", () => {
      const { container } = render(<AgentBar pendingActions={[]} />);
      expect(container.firstChild).toBeNull();
    });

    it("renders when there are pending actions", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      expect(screen.getByTestId("motion-div")).toBeInTheDocument();
    });

    it("renders when isProcessing is true", () => {
      render(<AgentBar isProcessing={true} />);
      const motionDivs = screen.getAllByTestId("motion-div");
      expect(motionDivs.length).toBeGreaterThan(0);
    });

    it("renders when insight is provided", () => {
      render(<AgentBar insight={mockInsight} />);
      expect(screen.getByTestId("motion-div")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(
        <AgentBar
          pendingActions={mockPendingActions}
          className="custom-class"
        />,
      );
      const motionDiv = screen.getByTestId("motion-div");
      expect(motionDiv).toHaveClass("custom-class");
    });
  });

  describe("processing state", () => {
    it("shows default processing label", () => {
      render(<AgentBar isProcessing={true} />);
      expect(screen.getByText("Thinking...")).toBeInTheDocument();
    });

    it("shows custom processing label", () => {
      render(
        <AgentBar isProcessing={true} processingLabel="Summarizing inbox..." />,
      );
      expect(screen.getByText("Summarizing inbox...")).toBeInTheDocument();
    });

    it("shows sparkles icon when processing", () => {
      render(<AgentBar isProcessing={true} />);
      expect(screen.getByTestId("sparkles-icon")).toBeInTheDocument();
    });

    it("does not show processing bar when insight is present", () => {
      render(<AgentBar isProcessing={true} insight={mockInsight} />);
      expect(screen.queryByText("Thinking...")).not.toBeInTheDocument();
    });

    it("does not show pending bar when processing", () => {
      render(
        <AgentBar pendingActions={mockPendingActions} isProcessing={true} />,
      );
      expect(screen.queryByText(/action/)).not.toBeInTheDocument();
    });
  });

  describe("insight state", () => {
    it("displays insight message", () => {
      render(<AgentBar insight={mockInsight} />);
      expect(
        screen.getByText("You have 3 unread messages from Natasha"),
      ).toBeInTheDocument();
    });

    it("displays insight detail", () => {
      render(<AgentBar insight={mockInsight} />);
      expect(
        screen.getByText("Mostly about project deadlines"),
      ).toBeInTheDocument();
    });

    it("displays insight action label", () => {
      render(<AgentBar insight={mockInsight} />);
      expect(screen.getByText("View conversation")).toBeInTheDocument();
    });

    it("calls insight onAction when action button is clicked", async () => {
      const user = userEvent.setup();
      render(<AgentBar insight={mockInsight} />);

      await user.click(screen.getByText("View conversation"));
      expect(mockInsight.onAction).toHaveBeenCalledTimes(1);
    });

    it("shows dismiss button for insight", () => {
      render(<AgentBar insight={mockInsight} />);
      expect(
        screen.getByRole("button", { name: "Dismiss" }),
      ).toBeInTheDocument();
    });

    it("calls onDismissInsight when dismiss is clicked", async () => {
      const onDismissInsight = vi.fn();
      const user = userEvent.setup();
      render(
        <AgentBar insight={mockInsight} onDismissInsight={onDismissInsight} />,
      );

      await user.click(screen.getByRole("button", { name: "Dismiss" }));
      expect(onDismissInsight).toHaveBeenCalledTimes(1);
    });

    it("does not show insight when processing", () => {
      render(<AgentBar isProcessing={true} insight={mockInsight} />);
      expect(
        screen.queryByText("You have 3 unread messages from Natasha"),
      ).not.toBeInTheDocument();
    });

    it("does not show insight when pending actions exist", () => {
      render(
        <AgentBar
          pendingActions={mockPendingActions}
          insight={mockInsight}
        />,
      );
      expect(
        screen.queryByText("You have 3 unread messages from Natasha"),
      ).not.toBeInTheDocument();
    });

    it("handles insight without detail", () => {
      const simpleInsight: AgentInsight = {
        type: "info",
        message: "All caught up!",
      };
      render(<AgentBar insight={simpleInsight} />);
      expect(screen.getByText("All caught up!")).toBeInTheDocument();
    });

    it("handles insight without action", () => {
      const noActionInsight: AgentInsight = {
        type: "summary",
        message: "3 messages need attention",
        detail: "From your team",
      };
      render(<AgentBar insight={noActionInsight} />);
      expect(screen.getByText("3 messages need attention")).toBeInTheDocument();
      expect(screen.queryByTestId("arrow-right-icon")).not.toBeInTheDocument();
    });
  });

  describe("pending actions state", () => {
    it("displays correct count for single action", () => {
      render(<AgentBar pendingActions={[mockPendingActions[0]]} />);
      expect(screen.getByText("1 action ready")).toBeInTheDocument();
    });

    it("displays correct count for multiple actions", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      expect(screen.getByText("3 actions ready")).toBeInTheDocument();
    });

    it("uses singular form for one action", () => {
      render(<AgentBar pendingActions={[mockPendingActions[0]]} />);
      expect(screen.getByText("1 action ready")).toBeInTheDocument();
      expect(screen.queryByText(/actions ready/)).not.toBeInTheDocument();
    });

    it("displays first action title", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      expect(screen.getByText(/Reply to John/)).toBeInTheDocument();
    });

    it("displays additional actions count", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      expect(screen.getByText(/\+2 more/)).toBeInTheDocument();
    });

    it("does not display additional count for single action", () => {
      render(<AgentBar pendingActions={[mockPendingActions[0]]} />);
      expect(screen.queryByText(/more/)).not.toBeInTheDocument();
    });

    it("renders dismiss button", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      expect(
        screen.getByRole("button", { name: "Dismiss all" }),
      ).toBeInTheDocument();
    });

    it("renders review button", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      expect(screen.getByText("Review")).toBeInTheDocument();
    });

    it("renders approve button", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      expect(screen.getByText("Approve")).toBeInTheDocument();
    });

    it("renders check icon in approve button", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      expect(screen.getByTestId("check-icon")).toBeInTheDocument();
    });
  });

  describe("pending action callbacks", () => {
    it("calls onDismiss when dismiss button is clicked", async () => {
      const onDismiss = vi.fn();
      const user = userEvent.setup();
      render(
        <AgentBar pendingActions={mockPendingActions} onDismiss={onDismiss} />,
      );

      await user.click(screen.getByRole("button", { name: "Dismiss all" }));
      expect(onDismiss).toHaveBeenCalledTimes(1);
    });

    it("calls onApproveAll when approve button is clicked", async () => {
      const onApproveAll = vi.fn();
      const user = userEvent.setup();
      render(
        <AgentBar
          pendingActions={mockPendingActions}
          onApproveAll={onApproveAll}
        />,
      );

      await user.click(screen.getByText("Approve"));
      expect(onApproveAll).toHaveBeenCalledTimes(1);
    });

    it("calls onReview when review button is clicked", async () => {
      const onReview = vi.fn();
      const user = userEvent.setup();
      render(
        <AgentBar pendingActions={mockPendingActions} onReview={onReview} />,
      );

      await user.click(screen.getByText("Review"));
      expect(onReview).toHaveBeenCalledTimes(1);
    });

    it("handles undefined callbacks gracefully", async () => {
      const user = userEvent.setup();
      render(<AgentBar pendingActions={mockPendingActions} />);

      await user.click(screen.getByRole("button", { name: "Dismiss all" }));
      await user.click(screen.getByText("Review"));
      await user.click(screen.getByText("Approve"));

      expect(screen.getByTestId("motion-div")).toBeInTheDocument();
    });
  });

  describe("state transitions", () => {
    it("transitions from processing to pending", () => {
      const { rerender } = render(
        <AgentBar isProcessing={true} />,
      );
      expect(screen.getByText("Thinking...")).toBeInTheDocument();

      rerender(
        <AgentBar
          pendingActions={mockPendingActions}
          isProcessing={false}
        />,
      );
      expect(screen.queryByText("Thinking...")).not.toBeInTheDocument();
      expect(screen.getByText("3 actions ready")).toBeInTheDocument();
    });

    it("transitions from pending to hidden", () => {
      const { rerender } = render(
        <AgentBar pendingActions={mockPendingActions} />,
      );
      expect(screen.getByText("3 actions ready")).toBeInTheDocument();

      rerender(<AgentBar pendingActions={[]} />);
      expect(screen.queryByTestId("motion-div")).not.toBeInTheDocument();
    });

    it("updates pending action count dynamically", () => {
      const { rerender } = render(
        <AgentBar pendingActions={[mockPendingActions[0]]} />,
      );
      expect(screen.getByText("1 action ready")).toBeInTheDocument();

      rerender(<AgentBar pendingActions={mockPendingActions} />);
      expect(screen.getByText("3 actions ready")).toBeInTheDocument();
    });

    it("transitions from processing to insight", () => {
      const { rerender } = render(
        <AgentBar isProcessing={true} />,
      );
      expect(screen.getByText("Thinking...")).toBeInTheDocument();

      rerender(
        <AgentBar isProcessing={false} insight={mockInsight} />,
      );
      expect(screen.queryByText("Thinking...")).not.toBeInTheDocument();
      expect(
        screen.getByText("You have 3 unread messages from Natasha"),
      ).toBeInTheDocument();
    });
  });

  describe("action types", () => {
    it("handles action with missing optional fields", () => {
      const minimalAction: PendingAction = {
        id: "1",
        type: "reply",
        title: "Minimal action",
      };
      render(<AgentBar pendingActions={[minimalAction]} />);
      expect(screen.getByText("Minimal action")).toBeInTheDocument();
    });

    it("handles all action types", () => {
      const allTypes: PendingAction[] = [
        { id: "1", type: "reply", title: "Reply" },
        { id: "2", type: "archive", title: "Archive" },
        { id: "3", type: "label", title: "Label" },
        { id: "4", type: "forward", title: "Forward" },
        { id: "5", type: "schedule", title: "Schedule" },
      ];
      render(<AgentBar pendingActions={allTypes} />);
      expect(screen.getByText("5 actions ready")).toBeInTheDocument();
      expect(screen.getByText(/\+4 more/)).toBeInTheDocument();
    });

    it("truncates long action title", () => {
      const longAction: PendingAction = {
        id: "1",
        type: "reply",
        title:
          "This is a very long action title that should be truncated in the UI",
      };
      render(<AgentBar pendingActions={[longAction]} />);
      const titleElement = screen
        .getByText(/This is a very long/)
        .closest("p");
      expect(titleElement).toHaveClass("truncate");
    });
  });

  describe("rapid interactions", () => {
    it("handles rapid approve clicks", async () => {
      const onApproveAll = vi.fn();
      const user = userEvent.setup();
      render(
        <AgentBar
          pendingActions={mockPendingActions}
          onApproveAll={onApproveAll}
        />,
      );

      const button = screen.getByText("Approve");
      await user.click(button);
      await user.click(button);
      await user.click(button);

      expect(onApproveAll).toHaveBeenCalledTimes(3);
    });
  });

  describe("default props", () => {
    it("defaults pendingActions to empty array", () => {
      const { container } = render(<AgentBar />);
      expect(container.firstChild).toBeNull();
    });

    it("defaults isProcessing to false", () => {
      const { container } = render(<AgentBar />);
      expect(container.firstChild).toBeNull();
    });
  });

  describe("all props provided", () => {
    it("renders without errors when all props are set", () => {
      render(
        <AgentBar
          className="custom-class"
          pendingActions={mockPendingActions}
          isProcessing={false}
          processingLabel="Custom label"
          insight={null}
          sidebarCollapsed={false}
          onReview={vi.fn()}
          onApproveAll={vi.fn()}
          onDismiss={vi.fn()}
          onDismissInsight={vi.fn()}
        />,
      );

      const motionDiv = screen.getByTestId("motion-div");
      expect(motionDiv).toHaveClass("custom-class");
      expect(screen.getByText("3 actions ready")).toBeInTheDocument();
    });
  });
});
