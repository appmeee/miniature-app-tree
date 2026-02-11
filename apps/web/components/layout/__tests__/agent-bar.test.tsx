import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AgentBar, PendingAction } from "../agent-bar";

// Mock i18n translations
const mockTranslations: Record<string, string> = {
  "agent.processing": "Processing...",
  "agent.actionReady": "action ready",
  "agent.actionsReady": "actions ready",
  "agent.reject": "Reject",
  "agent.review": "Review",
  "agent.approveAll": "Approve All",
};

vi.mock("@/lib/i18n", () => ({
  useTranslation: () => ({
    t: (key: string) => mockTranslations[key] || key,
  }),
}));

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
  CuteChevronUpIcon: ({ className }: { className?: string }) => (
    <svg data-testid="chevron-up-icon" className={className} />
  ),
  CuteCheckIcon: ({ className }: { className?: string }) => (
    <svg data-testid="check-icon" className={className} />
  ),
  CuteXIcon: ({ className }: { className?: string }) => (
    <svg data-testid="x-icon" className={className} />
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

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("rendering", () => {
    it("does not render when there are no pending actions and not processing", () => {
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

    it("renders when isProcessing is true even with no pending actions", () => {
      render(<AgentBar isProcessing={true} />);
      // Multiple motion divs are rendered due to the mock - get the first/container one
      const motionDivs = screen.getAllByTestId("motion-div");
      expect(motionDivs.length).toBeGreaterThan(0);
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

    it("renders sparkles icon", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      expect(screen.getByTestId("sparkles-icon")).toBeInTheDocument();
    });

    it("renders with fixed positioning", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const motionDiv = screen.getByTestId("motion-div");
      expect(motionDiv).toHaveClass("fixed");
      expect(motionDiv).toHaveClass("bottom-16");
      expect(motionDiv).toHaveClass("lg:bottom-0");
      expect(motionDiv).toHaveClass("inset-x-0");
      expect(motionDiv).toHaveClass("z-40");
    });

    it("has safe-area-bottom class for mobile devices", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const motionDiv = screen.getByTestId("motion-div");
      expect(motionDiv).toHaveClass("safe-area-bottom");
    });
  });

  describe("agent status display", () => {
    it("displays processing status when isProcessing is true", () => {
      render(<AgentBar isProcessing={true} />);
      expect(screen.getByText("Processing...")).toBeInTheDocument();
    });

    it("does not display processing status when isProcessing is false", () => {
      render(
        <AgentBar pendingActions={mockPendingActions} isProcessing={false} />,
      );
      expect(screen.queryByText("Processing...")).not.toBeInTheDocument();
    });

    it("shows spinning indicator when processing", () => {
      render(<AgentBar isProcessing={true} />);
      // The spinning indicator is a motion.div with border classes
      const motionDivs = screen.getAllByTestId("motion-div");
      expect(motionDivs.length).toBeGreaterThan(0);
    });

    it("shows progress bar when processing", () => {
      const { container } = render(<AgentBar isProcessing={true} />);
      // Progress bar container has specific height class
      const progressBar = container.querySelector(".h-0\\.5");
      expect(progressBar).toBeInTheDocument();
    });

    it("does not show progress bar when not processing", () => {
      render(
        <AgentBar pendingActions={mockPendingActions} isProcessing={false} />,
      );
      const container = screen.getByTestId("motion-div");
      const progressBar = container.querySelector(".h-0\\.5.bg-white\\/10");
      expect(progressBar).not.toBeInTheDocument();
    });
  });

  describe("pending actions count", () => {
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

    it("uses plural form for multiple actions", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      expect(screen.getByText("3 actions ready")).toBeInTheDocument();
    });

    it("displays zero count when no actions but processing", () => {
      render(<AgentBar isProcessing={true} pendingActions={[]} />);
      // When processing with no actions, it shows processing status instead of count
      expect(screen.getByText("Processing...")).toBeInTheDocument();
    });
  });

  describe("action queue display", () => {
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

    it("shows correct count for two actions", () => {
      render(<AgentBar pendingActions={mockPendingActions.slice(0, 2)} />);
      expect(screen.getByText(/\+1 more/)).toBeInTheDocument();
    });

    it("truncates long action title", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const truncatedElement = screen.getByText(/Reply to John/).closest("p");
      expect(truncatedElement).toHaveClass("truncate");
    });

    it("does not show action details when only processing", () => {
      render(<AgentBar isProcessing={true} pendingActions={[]} />);
      expect(screen.queryByText(/Reply to John/)).not.toBeInTheDocument();
    });
  });

  describe("approve/reject action buttons", () => {
    it("renders reject/dismiss button", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      expect(screen.getByTestId("x-icon")).toBeInTheDocument();
    });

    it("renders review button", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      expect(screen.getByText("Review")).toBeInTheDocument();
    });

    it("renders approve all button when there are pending actions", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      expect(screen.getByText("Approve All")).toBeInTheDocument();
    });

    it("renders check icon in approve all button", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      expect(screen.getByTestId("check-icon")).toBeInTheDocument();
    });

    it("renders chevron up icon in review button", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      expect(screen.getByTestId("chevron-up-icon")).toBeInTheDocument();
    });

    it("does not render approve all button when processing", () => {
      render(
        <AgentBar pendingActions={mockPendingActions} isProcessing={true} />,
      );
      expect(screen.queryByText("Approve All")).not.toBeInTheDocument();
    });

    it("does not render approve all button when no actions and processing", () => {
      render(<AgentBar isProcessing={true} />);
      expect(screen.queryByText("Approve All")).not.toBeInTheDocument();
    });

    it("calls onDismiss when reject button is clicked", async () => {
      const onDismiss = vi.fn();
      const user = userEvent.setup();
      render(
        <AgentBar pendingActions={mockPendingActions} onDismiss={onDismiss} />,
      );

      const rejectButton = screen.getByRole("button", { name: "Reject" });
      await user.click(rejectButton);

      expect(onDismiss).toHaveBeenCalledTimes(1);
    });

    it("calls onApproveAll when approve all button is clicked", async () => {
      const onApproveAll = vi.fn();
      const user = userEvent.setup();
      render(
        <AgentBar
          pendingActions={mockPendingActions}
          onApproveAll={onApproveAll}
        />,
      );

      const approveAllButton = screen.getByText("Approve All");
      await user.click(approveAllButton);

      expect(onApproveAll).toHaveBeenCalledTimes(1);
    });

    it("calls onReview when review button is clicked", async () => {
      const onReview = vi.fn();
      const user = userEvent.setup();
      render(
        <AgentBar pendingActions={mockPendingActions} onReview={onReview} />,
      );

      const reviewButton = screen.getByText("Review");
      await user.click(reviewButton);

      expect(onReview).toHaveBeenCalledTimes(1);
    });

    it("calls onExpand when review button is clicked and onReview is not provided", async () => {
      const onExpand = vi.fn();
      const user = userEvent.setup();
      render(
        <AgentBar pendingActions={mockPendingActions} onExpand={onExpand} />,
      );

      const reviewButton = screen.getByText("Review");
      await user.click(reviewButton);

      expect(onExpand).toHaveBeenCalledTimes(1);
    });

    it("prefers onReview over onExpand when both are provided", async () => {
      const onReview = vi.fn();
      const onExpand = vi.fn();
      const user = userEvent.setup();
      render(
        <AgentBar
          pendingActions={mockPendingActions}
          onReview={onReview}
          onExpand={onExpand}
        />,
      );

      const reviewButton = screen.getByText("Review");
      await user.click(reviewButton);

      expect(onReview).toHaveBeenCalledTimes(1);
      expect(onExpand).not.toHaveBeenCalled();
    });
  });

  describe("expand/collapse bar", () => {
    it("review button has chevron up icon for expand indication", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      expect(screen.getByTestId("chevron-up-icon")).toBeInTheDocument();
    });

    it("calls onExpand callback on review click when no onReview provided", async () => {
      const onExpand = vi.fn();
      const user = userEvent.setup();
      render(
        <AgentBar pendingActions={mockPendingActions} onExpand={onExpand} />,
      );

      await user.click(screen.getByText("Review"));

      expect(onExpand).toHaveBeenCalledTimes(1);
    });
  });

  describe("loading states", () => {
    it("shows processing state with animation", () => {
      render(<AgentBar isProcessing={true} />);
      expect(screen.getByText("Processing...")).toBeInTheDocument();
    });

    it("shows progress bar during processing", () => {
      const { container } = render(<AgentBar isProcessing={true} />);
      const progressBarContainer = container.querySelector(".h-0\\.5");
      expect(progressBarContainer).toBeInTheDocument();
    });

    it("disables approve all during processing", () => {
      render(
        <AgentBar pendingActions={mockPendingActions} isProcessing={true} />,
      );
      expect(screen.queryByText("Approve All")).not.toBeInTheDocument();
    });

    it("still shows reject and review buttons during processing", () => {
      render(
        <AgentBar pendingActions={mockPendingActions} isProcessing={true} />,
      );
      expect(screen.getByTestId("x-icon")).toBeInTheDocument();
      expect(screen.getByText("Review")).toBeInTheDocument();
    });
  });

  describe("error handling", () => {
    it("handles empty pendingActions array gracefully", () => {
      const { container } = render(<AgentBar pendingActions={[]} />);
      expect(container.firstChild).toBeNull();
    });

    it("handles undefined callbacks gracefully", async () => {
      const user = userEvent.setup();
      render(<AgentBar pendingActions={mockPendingActions} />);

      // These should not throw errors
      await user.click(screen.getByRole("button", { name: "Reject" }));
      await user.click(screen.getByText("Review"));
      await user.click(screen.getByText("Approve All"));

      expect(screen.getByTestId("motion-div")).toBeInTheDocument();
    });

    it("handles action with missing optional fields", () => {
      const minimalAction: PendingAction = {
        id: "1",
        type: "reply",
        title: "Minimal action",
      };
      render(<AgentBar pendingActions={[minimalAction]} />);
      expect(screen.getByText("Minimal action")).toBeInTheDocument();
    });

    it("handles various action types", () => {
      const actionsWithAllTypes: PendingAction[] = [
        { id: "1", type: "reply", title: "Reply action" },
        { id: "2", type: "archive", title: "Archive action" },
        { id: "3", type: "label", title: "Label action" },
        { id: "4", type: "forward", title: "Forward action" },
        { id: "5", type: "schedule", title: "Schedule action" },
      ];
      render(<AgentBar pendingActions={actionsWithAllTypes} />);
      expect(screen.getByText("5 actions ready")).toBeInTheDocument();
      expect(screen.getByText(/Reply action/)).toBeInTheDocument();
      expect(screen.getByText(/\+4 more/)).toBeInTheDocument();
    });
  });

  describe("accessibility", () => {
    it("reject button has aria-label", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const rejectButton = screen.getByRole("button", { name: "Reject" });
      expect(rejectButton).toHaveAttribute("aria-label", "Reject");
    });

    it("reject button has title attribute", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const rejectButton = screen.getByRole("button", { name: "Reject" });
      expect(rejectButton).toHaveAttribute("title", "Reject");
    });

    it("reject button has screen reader only text", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      expect(screen.getAllByText("Reject").length).toBeGreaterThanOrEqual(1);
    });

    it("all interactive elements are keyboard accessible", async () => {
      const user = userEvent.setup();
      render(<AgentBar pendingActions={mockPendingActions} />);

      // Tab through all buttons
      await user.tab();
      expect(screen.getByRole("button", { name: "Reject" })).toHaveFocus();

      await user.tab();
      // Review button
      expect(screen.getByText("Review").closest("button")).toHaveFocus();

      await user.tab();
      // Approve All button
      expect(screen.getByText("Approve All").closest("button")).toHaveFocus();
    });

    it("buttons can be activated with Enter key", async () => {
      const onDismiss = vi.fn();
      const user = userEvent.setup();
      render(
        <AgentBar pendingActions={mockPendingActions} onDismiss={onDismiss} />,
      );

      const rejectButton = screen.getByRole("button", { name: "Reject" });
      rejectButton.focus();
      await user.keyboard("{Enter}");

      expect(onDismiss).toHaveBeenCalledTimes(1);
    });

    it("buttons can be activated with Space key", async () => {
      const onApproveAll = vi.fn();
      const user = userEvent.setup();
      render(
        <AgentBar
          pendingActions={mockPendingActions}
          onApproveAll={onApproveAll}
        />,
      );

      const approveButton = screen.getByText("Approve All").closest("button")!;
      approveButton.focus();
      await user.keyboard(" ");

      expect(onApproveAll).toHaveBeenCalledTimes(1);
    });

    it("has focus-visible ring on reject button", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const rejectButton = screen.getByRole("button", { name: "Reject" });
      expect(rejectButton).toHaveClass("focus-visible:ring-1");
    });
  });

  describe("button styling", () => {
    it("reject button has correct hover styles", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const rejectButton = screen.getByRole("button", { name: "Reject" });
      expect(rejectButton).toHaveClass("hover:text-red-400");
      expect(rejectButton).toHaveClass("hover:bg-red-500/10");
    });

    it("review button has ghost variant styling", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const reviewButton = screen.getByText("Review").closest("button");
      expect(reviewButton).toHaveClass("hover:text-white");
      expect(reviewButton).toHaveClass("hover:bg-white/10");
    });

    it("approve all button has brand styling", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const approveButton = screen.getByText("Approve All").closest("button");
      expect(approveButton).toHaveClass("bg-brand-500");
      expect(approveButton).toHaveClass("hover:bg-brand-600");
      expect(approveButton).toHaveClass("text-white");
    });

    it("approve all button has shadow", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const approveButton = screen.getByText("Approve All").closest("button");
      expect(approveButton).toHaveClass("shadow-lg");
      expect(approveButton).toHaveClass("shadow-brand-500/20");
    });
  });

  describe("container styling", () => {
    it("has backdrop blur styling", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const container = screen.getByTestId("motion-div");
      const innerContainer = container.querySelector(".backdrop-blur-sm");
      expect(innerContainer).toBeInTheDocument();
    });

    it("has dark mode background styles", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const container = screen.getByTestId("motion-div");
      const innerContainer = container.querySelector(".bg-\\[\\#111\\]\\/95");
      expect(innerContainer).toBeInTheDocument();
    });

    it("has rounded corners", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const container = screen.getByTestId("motion-div");
      const innerContainer = container.querySelector(".rounded-2xl");
      expect(innerContainer).toBeInTheDocument();
    });

    it("has border styling", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const container = screen.getByTestId("motion-div");
      const innerContainer = container.querySelector(".border");
      expect(innerContainer).toBeInTheDocument();
    });

    it("has shadow styling", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const container = screen.getByTestId("motion-div");
      const innerContainer = container.querySelector(".shadow-2xl");
      expect(innerContainer).toBeInTheDocument();
    });
  });

  describe("responsive design", () => {
    it("has different bottom positioning for mobile and desktop", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const motionDiv = screen.getByTestId("motion-div");
      expect(motionDiv).toHaveClass("bottom-16");
      expect(motionDiv).toHaveClass("lg:bottom-0");
    });

    it("has different left positioning for desktop", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const motionDiv = screen.getByTestId("motion-div");
      expect(motionDiv).toHaveClass("lg:left-16");
    });

    it("has different margins for mobile and desktop", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const container = screen.getByTestId("motion-div");
      const innerWrapper = container.querySelector(".mx-4");
      expect(innerWrapper).toHaveClass("mx-4");
      expect(innerWrapper).toHaveClass("lg:mx-6");
      expect(innerWrapper).toHaveClass("mb-4");
      expect(innerWrapper).toHaveClass("lg:mb-6");
    });
  });

  describe("icon display", () => {
    it("renders sparkles icon in status area", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      expect(screen.getByTestId("sparkles-icon")).toBeInTheDocument();
    });

    it("sparkles icon has correct styling", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const sparklesIcon = screen.getByTestId("sparkles-icon");
      expect(sparklesIcon).toHaveClass("h-4");
      expect(sparklesIcon).toHaveClass("w-4");
    });

    it("sparkles icon container has brand colors", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const sparklesIcon = screen.getByTestId("sparkles-icon");
      const container = sparklesIcon.parentElement;
      expect(container).toHaveClass("bg-brand-500/20");
      expect(container).toHaveClass("text-brand-400");
    });

    it("x icon has correct size", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const xIcon = screen.getByTestId("x-icon");
      expect(xIcon).toHaveClass("h-4");
      expect(xIcon).toHaveClass("w-4");
    });

    it("check icon has correct size", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const checkIcon = screen.getByTestId("check-icon");
      expect(checkIcon).toHaveClass("h-4");
      expect(checkIcon).toHaveClass("w-4");
    });

    it("chevron up icon has correct size", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const chevronIcon = screen.getByTestId("chevron-up-icon");
      expect(chevronIcon).toHaveClass("h-3");
      expect(chevronIcon).toHaveClass("w-3");
    });
  });

  describe("edge cases", () => {
    it("handles very long action titles", () => {
      const longAction: PendingAction = {
        id: "1",
        type: "reply",
        title:
          "This is a very long action title that should be truncated because it exceeds the available space in the UI",
      };
      render(<AgentBar pendingActions={[longAction]} />);
      const titleElement = screen.getByText(/This is a very long/).closest("p");
      expect(titleElement).toHaveClass("truncate");
    });

    it("handles rapid button clicks", async () => {
      const onApproveAll = vi.fn();
      const user = userEvent.setup();
      render(
        <AgentBar
          pendingActions={mockPendingActions}
          onApproveAll={onApproveAll}
        />,
      );

      const button = screen.getByText("Approve All");
      await user.click(button);
      await user.click(button);
      await user.click(button);

      expect(onApproveAll).toHaveBeenCalledTimes(3);
    });

    it("handles switching between processing and non-processing states", () => {
      const { rerender } = render(
        <AgentBar pendingActions={mockPendingActions} />,
      );
      expect(screen.getByText("Approve All")).toBeInTheDocument();

      rerender(
        <AgentBar pendingActions={mockPendingActions} isProcessing={true} />,
      );
      expect(screen.queryByText("Approve All")).not.toBeInTheDocument();
      expect(screen.getByText("Processing...")).toBeInTheDocument();

      rerender(
        <AgentBar pendingActions={mockPendingActions} isProcessing={false} />,
      );
      expect(screen.getByText("Approve All")).toBeInTheDocument();
      expect(screen.queryByText("Processing...")).not.toBeInTheDocument();
    });

    it("handles updating pendingActions list", () => {
      const { rerender } = render(
        <AgentBar pendingActions={[mockPendingActions[0]]} />,
      );
      expect(screen.getByText("1 action ready")).toBeInTheDocument();

      rerender(<AgentBar pendingActions={mockPendingActions} />);
      expect(screen.getByText("3 actions ready")).toBeInTheDocument();

      rerender(<AgentBar pendingActions={[]} />);
      // Component should not render when empty
      expect(screen.queryByTestId("motion-div")).not.toBeInTheDocument();
    });

    it("handles all props being provided", () => {
      const onReview = vi.fn();
      const onApproveAll = vi.fn();
      const onDismiss = vi.fn();
      const onExpand = vi.fn();

      render(
        <AgentBar
          className="custom-class"
          pendingActions={mockPendingActions}
          isProcessing={false}
          onReview={onReview}
          onApproveAll={onApproveAll}
          onDismiss={onDismiss}
          onExpand={onExpand}
        />,
      );

      const motionDiv = screen.getByTestId("motion-div");
      expect(motionDiv).toHaveClass("custom-class");
      expect(screen.getByText("3 actions ready")).toBeInTheDocument();
      expect(screen.getByText("Approve All")).toBeInTheDocument();
    });
  });

  describe("text content", () => {
    it("displays status text correctly", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      expect(screen.getByText("3 actions ready")).toBeInTheDocument();
    });

    it("displays first action subtitle", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      expect(screen.getByText(/Reply to John/)).toBeInTheDocument();
    });

    it("text has correct styling for status", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const statusText = screen.getByText("3 actions ready");
      expect(statusText).toHaveClass("text-sm");
      expect(statusText).toHaveClass("font-medium");
      expect(statusText).toHaveClass("text-white");
    });

    it("subtitle text has correct styling", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const subtitleText = screen.getByText(/Reply to John/);
      expect(subtitleText).toHaveClass("text-xs");
      expect(subtitleText).toHaveClass("text-gray-400");
    });
  });

  describe("default props", () => {
    it("defaults pendingActions to empty array", () => {
      const { container } = render(<AgentBar />);
      // Should not render when no pending actions
      expect(container.firstChild).toBeNull();
    });

    it("defaults isProcessing to false", () => {
      const { container } = render(<AgentBar />);
      // Should not render when not processing and no actions
      expect(container.firstChild).toBeNull();
    });
  });

  describe("activity indicator", () => {
    it("shows activity indicator container", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const sparklesIcon = screen.getByTestId("sparkles-icon");
      const iconContainer = sparklesIcon.closest(".relative");
      expect(iconContainer).toBeInTheDocument();
    });

    it("activity indicator has correct dimensions", () => {
      render(<AgentBar pendingActions={mockPendingActions} />);
      const sparklesIcon = screen.getByTestId("sparkles-icon");
      const iconWrapper = sparklesIcon.parentElement;
      expect(iconWrapper).toHaveClass("w-8");
      expect(iconWrapper).toHaveClass("h-8");
      expect(iconWrapper).toHaveClass("rounded-full");
    });
  });
});
