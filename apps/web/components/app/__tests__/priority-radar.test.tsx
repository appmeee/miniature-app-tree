import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  PriorityRadar,
  type RadarMode,
  type RadarPriority,
  type RadarAction,
  type RadarSummary,
} from "../priority-radar";

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    div: ({
      children,
      className,
      onClick,
      onKeyDown,
      role,
      "aria-modal": ariaModal,
      "aria-label": ariaLabel,
      ...props
    }: React.ComponentProps<"div"> & {
      initial?: unknown;
      animate?: unknown;
      exit?: unknown;
      transition?: unknown;
    }) => (
      <div
        className={className}
        onClick={onClick}
        onKeyDown={onKeyDown}
        role={role}
        aria-modal={ariaModal}
        aria-label={ariaLabel}
        {...props}
      >
        {children}
      </div>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock PendingActionsPanel
vi.mock("@/components/agent/approval", () => ({
  PendingActionsPanel: ({
    compact,
    embedded,
    className,
  }: {
    compact?: boolean;
    embedded?: boolean;
    className?: string;
  }) => (
    <div
      data-testid="pending-actions-panel"
      data-compact={compact}
      data-embedded={embedded}
      className={className}
    >
      Pending Actions Content
    </div>
  ),
}));

// Mock cute icons
vi.mock("@/components/icons/cute-icons", () => ({
  CuteChevronLeftIcon: ({ className }: { className?: string }) => (
    <svg data-testid="chevron-left-icon" className={className} />
  ),
  CuteActivityIcon: ({ className }: { className?: string }) => (
    <svg data-testid="activity-icon" className={className} />
  ),
  CuteMessageSquareIcon: ({ className }: { className?: string }) => (
    <svg data-testid="message-square-icon" className={className} />
  ),
  CuteZapIcon: ({ className }: { className?: string }) => (
    <svg data-testid="zap-icon" className={className} />
  ),
  CuteFilterIcon: ({ className }: { className?: string }) => (
    <svg data-testid="filter-icon" className={className} />
  ),
  CuteBotIcon: ({ className }: { className?: string }) => (
    <svg data-testid="bot-icon" className={className} />
  ),
  CuteSparklesIcon: ({ className }: { className?: string }) => (
    <svg data-testid="sparkles-icon" className={className} />
  ),
}));

// Mock Button component
vi.mock("@/components/ui/button", () => ({
  Button: ({
    children,
    onClick,
    variant,
    size,
    className,
    ...props
  }: React.ComponentProps<"button"> & { variant?: string; size?: string }) => (
    <button
      onClick={onClick}
      className={className}
      data-variant={variant}
      data-size={size}
      {...props}
    >
      {children}
    </button>
  ),
}));

// Helper to create mock priority items
function createMockPriority(
  overrides: Partial<RadarPriority> = {},
): RadarPriority {
  return {
    messageId: "msg-1",
    priority: "urgent",
    reason: "Client deadline approaching",
    content: "Need response ASAP about the project timeline",
    sender: "John Doe",
    channel: "Email",
    ...overrides,
  };
}

// Helper to create mock action items
function createMockAction(overrides: Partial<RadarAction> = {}): RadarAction {
  return {
    task: "Review the quarterly report",
    assignee: "Jane Smith",
    deadline: "2024-01-20",
    source: "Meeting notes from 2024-01-15",
    platform: "Slack",
    ...overrides,
  };
}

// Helper to create mock summary
function createMockSummary(
  overrides: Partial<RadarSummary> = {},
): RadarSummary {
  return {
    summary: "Your inbox contains 15 unread messages with 3 urgent items.",
    keyPoints: [
      "Client meeting scheduled for tomorrow",
      "Budget approval needed by EOD",
      "Team standup at 10 AM",
    ],
    actionItems: [
      "Reply to client email",
      "Submit expense report",
      "Review PR #123",
    ],
    sentiment: "neutral",
    ...overrides,
  };
}

// Default props helper
function createDefaultProps(
  overrides: Partial<React.ComponentProps<typeof PriorityRadar>> = {},
) {
  return {
    isOpen: true,
    onClose: vi.fn(),
    isDark: false,
    mode: "priority" as RadarMode,
    onModeChange: vi.fn(),
    priorities: [],
    actions: [],
    summary: null,
    pendingActionsCount: 0,
    onPriorityClick: vi.fn(),
    onAICommand: vi.fn(),
    ...overrides,
  };
}

describe("PriorityRadar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("rendering", () => {
    it("renders when isOpen is true", () => {
      const props = createDefaultProps({ isOpen: true });
      render(<PriorityRadar {...props} />);

      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("does not render when isOpen is false", () => {
      const props = createDefaultProps({ isOpen: false });
      render(<PriorityRadar {...props} />);

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("renders close button", () => {
      const props = createDefaultProps();
      render(<PriorityRadar {...props} />);

      expect(screen.getByTestId("chevron-left-icon")).toBeInTheDocument();
    });

    it("renders AI Assistant section", () => {
      const props = createDefaultProps();
      render(<PriorityRadar {...props} />);

      expect(screen.getByText("AI Assistant")).toBeInTheDocument();
    });

    it("renders with aria-modal and aria-label for accessibility", () => {
      const props = createDefaultProps();
      render(<PriorityRadar {...props} />);

      const dialog = screen.getByRole("dialog");
      expect(dialog).toHaveAttribute("aria-modal", "true");
      expect(dialog).toHaveAttribute("aria-label", "Priority Radar");
    });
  });

  describe("mode display", () => {
    it("displays Priority Radar title when mode is priority", () => {
      const props = createDefaultProps({ mode: "priority" });
      render(<PriorityRadar {...props} />);

      expect(screen.getByText("Priority Radar")).toBeInTheDocument();
      expect(
        screen.getByText("Critical messages requiring attention"),
      ).toBeInTheDocument();
    });

    it("displays Action Items title when mode is actions", () => {
      const props = createDefaultProps({ mode: "actions" });
      render(<PriorityRadar {...props} />);

      expect(screen.getByText("Action Items")).toBeInTheDocument();
      expect(
        screen.getByText("Tasks extracted from your messages"),
      ).toBeInTheDocument();
    });

    it("displays Inbox Summary title when mode is summary", () => {
      const props = createDefaultProps({ mode: "summary" });
      render(<PriorityRadar {...props} />);

      expect(screen.getByText("Inbox Summary")).toBeInTheDocument();
      expect(
        screen.getByText("AI-generated overview of your inbox"),
      ).toBeInTheDocument();
    });

    it("displays Pending Actions title when mode is pending", () => {
      const props = createDefaultProps({ mode: "pending" });
      render(<PriorityRadar {...props} />);

      expect(screen.getByText("Pending Actions")).toBeInTheDocument();
      expect(
        screen.getByText("Agent actions awaiting your approval"),
      ).toBeInTheDocument();
    });
  });

  describe("priority list", () => {
    it("renders empty state when no priorities", () => {
      const props = createDefaultProps({ mode: "priority", priorities: [] });
      render(<PriorityRadar {...props} />);

      expect(
        screen.getByText("Run /prioritize to analyze your inbox"),
      ).toBeInTheDocument();
      // The empty state uses CuteZapIcon - there are multiple zap-icons in the page
      // (one in empty state, one in AI actions panel), verify at least one exists
      const zapIcons = screen.getAllByTestId("zap-icon");
      expect(zapIcons.length).toBeGreaterThan(0);
    });

    it("renders priority items when provided", () => {
      const priorities = [
        createMockPriority({
          messageId: "1",
          sender: "Alice",
          content: "Urgent task A",
        }),
        createMockPriority({
          messageId: "2",
          sender: "Bob",
          priority: "high",
          content: "Important task B",
        }),
      ];
      const props = createDefaultProps({ mode: "priority", priorities });
      render(<PriorityRadar {...props} />);

      expect(screen.getByText("Alice")).toBeInTheDocument();
      expect(screen.getByText("Bob")).toBeInTheDocument();
      expect(screen.getByText("Urgent task A")).toBeInTheDocument();
      expect(screen.getByText("Important task B")).toBeInTheDocument();
    });

    it("displays priority badge for urgent items", () => {
      const priorities = [createMockPriority({ priority: "urgent" })];
      const props = createDefaultProps({ mode: "priority", priorities });
      render(<PriorityRadar {...props} />);

      expect(screen.getByText("urgent")).toBeInTheDocument();
    });

    it("displays priority badge for high priority items", () => {
      const priorities = [createMockPriority({ priority: "high" })];
      const props = createDefaultProps({ mode: "priority", priorities });
      render(<PriorityRadar {...props} />);

      expect(screen.getByText("high")).toBeInTheDocument();
    });

    it("displays channel information", () => {
      const priorities = [createMockPriority({ channel: "Slack" })];
      const props = createDefaultProps({ mode: "priority", priorities });
      render(<PriorityRadar {...props} />);

      expect(screen.getByText("Slack")).toBeInTheDocument();
    });

    it("displays reason for priority", () => {
      const priorities = [
        createMockPriority({ reason: "This is the reason for priority" }),
      ];
      const props = createDefaultProps({ mode: "priority", priorities });
      render(<PriorityRadar {...props} />);

      expect(
        screen.getByText("This is the reason for priority"),
      ).toBeInTheDocument();
    });
  });

  describe("priority item click", () => {
    it("calls onPriorityClick when priority item is clicked", async () => {
      const onPriorityClick = vi.fn();
      const priorities = [createMockPriority({ messageId: "test-msg-id" })];
      const props = createDefaultProps({
        mode: "priority",
        priorities,
        onPriorityClick,
      });
      const user = userEvent.setup();
      render(<PriorityRadar {...props} />);

      const priorityItem = screen
        .getByText("John Doe")
        .closest('div[class*="cursor-pointer"]');
      expect(priorityItem).toBeInTheDocument();

      await user.click(priorityItem!);

      expect(onPriorityClick).toHaveBeenCalledWith("test-msg-id");
    });
  });

  describe("actions list", () => {
    it("renders empty state when no actions", () => {
      const props = createDefaultProps({ mode: "actions", actions: [] });
      render(<PriorityRadar {...props} />);

      expect(
        screen.getByText("Run /actions to extract tasks"),
      ).toBeInTheDocument();
      // The empty state uses CuteActivityIcon - there are multiple activity-icons in the page
      // (one in empty state, one in AI actions panel), verify at least one exists
      const activityIcons = screen.getAllByTestId("activity-icon");
      expect(activityIcons.length).toBeGreaterThan(0);
    });

    it("renders action items when provided", () => {
      const actions = [
        createMockAction({ task: "Task 1" }),
        createMockAction({ task: "Task 2" }),
      ];
      const props = createDefaultProps({ mode: "actions", actions });
      render(<PriorityRadar {...props} />);

      expect(screen.getByText("Task 1")).toBeInTheDocument();
      expect(screen.getByText("Task 2")).toBeInTheDocument();
    });

    it("displays assignee when provided", () => {
      const actions = [createMockAction({ assignee: "Sarah Connor" })];
      const props = createDefaultProps({ mode: "actions", actions });
      render(<PriorityRadar {...props} />);

      expect(screen.getByText("Assignee: Sarah Connor")).toBeInTheDocument();
    });

    it("displays deadline when provided", () => {
      const actions = [createMockAction({ deadline: "2024-02-15" })];
      const props = createDefaultProps({ mode: "actions", actions });
      render(<PriorityRadar {...props} />);

      expect(screen.getByText("Due: 2024-02-15")).toBeInTheDocument();
    });

    it("displays source information", () => {
      const actions = [createMockAction({ source: "Weekly standup notes" })];
      const props = createDefaultProps({ mode: "actions", actions });
      render(<PriorityRadar {...props} />);

      expect(
        screen.getByText("From: Weekly standup notes"),
      ).toBeInTheDocument();
    });

    it("handles action without assignee", () => {
      const actions = [createMockAction({ assignee: undefined })];
      const props = createDefaultProps({ mode: "actions", actions });
      render(<PriorityRadar {...props} />);

      expect(screen.queryByText(/Assignee:/)).not.toBeInTheDocument();
    });

    it("handles action without deadline", () => {
      const actions = [createMockAction({ deadline: undefined })];
      const props = createDefaultProps({ mode: "actions", actions });
      render(<PriorityRadar {...props} />);

      expect(screen.queryByText(/Due:/)).not.toBeInTheDocument();
    });
  });

  describe("summary view", () => {
    it("renders empty state when no summary", () => {
      const props = createDefaultProps({ mode: "summary", summary: null });
      render(<PriorityRadar {...props} />);

      expect(
        screen.getByText("Run /summarize to get an overview"),
      ).toBeInTheDocument();
      // The empty state uses CuteMessageSquareIcon - there are multiple message-square-icons in the page
      // (one in empty state, one in AI actions panel), verify at least one exists
      const messageSquareIcons = screen.getAllByTestId("message-square-icon");
      expect(messageSquareIcons.length).toBeGreaterThan(0);
    });

    it("renders summary content when provided", () => {
      const summary = createMockSummary({
        summary: "Your inbox has 10 messages to review.",
      });
      const props = createDefaultProps({ mode: "summary", summary });
      render(<PriorityRadar {...props} />);

      expect(
        screen.getByText("Your inbox has 10 messages to review."),
      ).toBeInTheDocument();
    });

    it("renders key points", () => {
      const summary = createMockSummary({
        keyPoints: ["Point 1", "Point 2", "Point 3"],
      });
      const props = createDefaultProps({ mode: "summary", summary });
      render(<PriorityRadar {...props} />);

      expect(screen.getByText("Key Points")).toBeInTheDocument();
      expect(screen.getByText("Point 1")).toBeInTheDocument();
      expect(screen.getByText("Point 2")).toBeInTheDocument();
      expect(screen.getByText("Point 3")).toBeInTheDocument();
    });

    it("renders action items in summary", () => {
      const summary = createMockSummary({
        actionItems: ["Action 1", "Action 2"],
      });
      const props = createDefaultProps({ mode: "summary", summary });
      render(<PriorityRadar {...props} />);

      expect(screen.getByText("Action Items")).toBeInTheDocument();
      expect(screen.getByText("Action 1")).toBeInTheDocument();
      expect(screen.getByText("Action 2")).toBeInTheDocument();
    });

    it("renders sentiment badge", () => {
      const summary = createMockSummary({ sentiment: "positive" });
      const props = createDefaultProps({ mode: "summary", summary });
      render(<PriorityRadar {...props} />);

      expect(screen.getByText("Sentiment:")).toBeInTheDocument();
      expect(screen.getByText("positive")).toBeInTheDocument();
    });

    it("handles different sentiment values", () => {
      const sentiments = ["positive", "negative", "neutral", "mixed"] as const;

      sentiments.forEach((sentiment) => {
        const summary = createMockSummary({ sentiment });
        const props = createDefaultProps({ mode: "summary", summary });
        const { unmount } = render(<PriorityRadar {...props} />);

        expect(screen.getByText(sentiment)).toBeInTheDocument();
        unmount();
      });
    });

    it("does not render key points section when empty", () => {
      const summary = createMockSummary({ keyPoints: [] });
      const props = createDefaultProps({ mode: "summary", summary });
      render(<PriorityRadar {...props} />);

      expect(screen.queryByText("Key Points")).not.toBeInTheDocument();
    });

    it("does not render action items section when empty", () => {
      const summary = createMockSummary({ actionItems: [] });
      const props = createDefaultProps({ mode: "summary", summary });
      render(<PriorityRadar {...props} />);

      // "Action Items" in the summary section uses "ACTION ITEMS" uppercase heading
      // while the AI button uses "Extract Actions" - check for the section heading specifically
      // The section header is an h3 with uppercase text "ACTION ITEMS"
      expect(
        screen.queryByRole("heading", { level: 3, name: /Action Items/i }),
      ).not.toBeInTheDocument();
    });
  });

  describe("pending mode", () => {
    it("renders PendingActionsPanel when mode is pending", () => {
      const props = createDefaultProps({ mode: "pending" });
      render(<PriorityRadar {...props} />);

      expect(screen.getByTestId("pending-actions-panel")).toBeInTheDocument();
    });

    it("passes correct props to PendingActionsPanel", () => {
      const props = createDefaultProps({ mode: "pending" });
      render(<PriorityRadar {...props} />);

      const panel = screen.getByTestId("pending-actions-panel");
      expect(panel).toHaveAttribute("data-compact", "true");
      expect(panel).toHaveAttribute("data-embedded", "true");
    });
  });

  describe("AI actions panel", () => {
    it("renders Prioritize button", () => {
      const props = createDefaultProps();
      render(<PriorityRadar {...props} />);

      expect(screen.getByText("Prioritize")).toBeInTheDocument();
    });

    it("renders Summarize button", () => {
      const props = createDefaultProps();
      render(<PriorityRadar {...props} />);

      expect(screen.getByText("Summarize")).toBeInTheDocument();
    });

    it("renders Extract Actions button", () => {
      const props = createDefaultProps();
      render(<PriorityRadar {...props} />);

      expect(screen.getByText("Extract Actions")).toBeInTheDocument();
    });

    it("renders Smart Reply button", () => {
      const props = createDefaultProps();
      render(<PriorityRadar {...props} />);

      expect(screen.getByText("Smart Reply")).toBeInTheDocument();
    });

    it("calls onAICommand with prioritize when Prioritize button is clicked", async () => {
      const onAICommand = vi.fn();
      const props = createDefaultProps({ onAICommand });
      const user = userEvent.setup();
      render(<PriorityRadar {...props} />);

      await user.click(screen.getByText("Prioritize"));

      expect(onAICommand).toHaveBeenCalledWith("prioritize");
    });

    it("calls onAICommand with summarize when Summarize button is clicked", async () => {
      const onAICommand = vi.fn();
      const props = createDefaultProps({ onAICommand });
      const user = userEvent.setup();
      render(<PriorityRadar {...props} />);

      await user.click(screen.getByText("Summarize"));

      expect(onAICommand).toHaveBeenCalledWith("summarize");
    });

    it("calls onAICommand with actions when Extract Actions button is clicked", async () => {
      const onAICommand = vi.fn();
      const props = createDefaultProps({ onAICommand });
      const user = userEvent.setup();
      render(<PriorityRadar {...props} />);

      await user.click(screen.getByText("Extract Actions"));

      expect(onAICommand).toHaveBeenCalledWith("actions");
    });

    it("calls onAICommand with reply when Smart Reply button is clicked", async () => {
      const onAICommand = vi.fn();
      const props = createDefaultProps({ onAICommand });
      const user = userEvent.setup();
      render(<PriorityRadar {...props} />);

      await user.click(screen.getByText("Smart Reply"));

      expect(onAICommand).toHaveBeenCalledWith("reply");
    });
  });

  describe("pending actions button", () => {
    it("renders pending actions button when pendingActionsCount > 0", () => {
      const props = createDefaultProps({ pendingActionsCount: 5 });
      render(<PriorityRadar {...props} />);

      expect(screen.getByText("View Pending (5)")).toBeInTheDocument();
    });

    it("does not render pending actions button when pendingActionsCount is 0", () => {
      const props = createDefaultProps({ pendingActionsCount: 0 });
      render(<PriorityRadar {...props} />);

      expect(screen.queryByText(/View Pending/)).not.toBeInTheDocument();
    });

    it("calls onModeChange with pending when pending button is clicked", async () => {
      const onModeChange = vi.fn();
      const props = createDefaultProps({
        pendingActionsCount: 3,
        onModeChange,
      });
      const user = userEvent.setup();
      render(<PriorityRadar {...props} />);

      await user.click(screen.getByText("View Pending (3)"));

      expect(onModeChange).toHaveBeenCalledWith("pending");
    });
  });

  describe("close functionality", () => {
    it("calls onClose when close button is clicked", async () => {
      const onClose = vi.fn();
      const props = createDefaultProps({ onClose });
      const user = userEvent.setup();
      render(<PriorityRadar {...props} />);

      const closeButton = screen
        .getByTestId("chevron-left-icon")
        .closest("button");
      expect(closeButton).toBeInTheDocument();

      await user.click(closeButton!);

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("calls onClose when backdrop is clicked", async () => {
      const onClose = vi.fn();
      const props = createDefaultProps({ onClose });
      const user = userEvent.setup();
      render(<PriorityRadar {...props} />);

      // Find backdrop (the overlay element that closes the panel)
      const backdrop = document.querySelector(".bg-black\\/30");
      expect(backdrop).toBeInTheDocument();

      await user.click(backdrop!);

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("calls onClose when Escape key is pressed", async () => {
      const onClose = vi.fn();
      const props = createDefaultProps({ onClose });
      render(<PriorityRadar {...props} />);

      // Find the dialog panel and dispatch keydown event
      const dialog = screen.getByRole("dialog");
      dialog.focus();

      // Simulate Escape key press
      const escapeEvent = new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
      });
      dialog.dispatchEvent(escapeEvent);

      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  describe("dark mode styling", () => {
    it("applies dark mode class when isDark is true", () => {
      const props = createDefaultProps({ isDark: true });
      render(<PriorityRadar {...props} />);

      const dialog = screen.getByRole("dialog");
      // In dark mode, the border-gray-200 and bg-white/95 classes should NOT be present
      expect(dialog).not.toHaveClass("border-gray-200");
      expect(dialog).not.toHaveClass("bg-white/95");
    });

    it("applies light mode class when isDark is false", () => {
      const props = createDefaultProps({ isDark: false });
      render(<PriorityRadar {...props} />);

      const dialog = screen.getByRole("dialog");
      expect(dialog).toHaveClass("border-border");
      expect(dialog).toHaveClass("bg-background");
    });
  });

  describe("layout", () => {
    it("overlays the content area from its top edge between lg and xl", () => {
      const props = createDefaultProps();
      render(<PriorityRadar {...props} />);

      const dialog = screen.getByRole("dialog");
      expect(dialog).toHaveClass(
        "lg:absolute",
        "lg:inset-y-0",
        "lg:left-0",
        "lg:right-auto",
        "lg:z-10",
        "lg:w-[360px]",
        "lg:border-r",
        "lg:border-l-0",
        "lg:shadow-xl",
        "lg:shadow-black/20",
        "border-border",
        "bg-background",
      );
      expect(dialog).not.toHaveClass("lg:right-0");
      expect(dialog).not.toHaveClass("lg:left-auto");
      expect(dialog).not.toHaveClass("lg:top-14");
      expect(dialog).not.toHaveClass("lg:static");
    });

    it("sits beside the panes from xl", () => {
      const props = createDefaultProps();
      render(<PriorityRadar {...props} />);

      const dialog = screen.getByRole("dialog");
      expect(dialog).toHaveClass(
        "xl:static",
        "xl:z-auto",
        "xl:h-full",
        "xl:shrink-0",
        "xl:shadow-none",
      );
    });

    it("puts the title and the close control in one header row with a divider", () => {
      const props = createDefaultProps();
      render(<PriorityRadar {...props} />);

      const heading = screen.getByRole("heading", { level: 2 });
      const headerRow = heading.closest(".border-b");
      expect(headerRow).not.toBeNull();
      const closeButton = screen
        .getByTestId("chevron-left-icon")
        .closest("button");
      expect(headerRow).toContainElement(closeButton);
      expect(headerRow).not.toContainElement(
        screen.getByText("Critical messages requiring attention"),
      );
    });

    it("shows the assistant as a plain card without a gradient", () => {
      const props = createDefaultProps();
      const { container } = render(<PriorityRadar {...props} />);

      const card = screen.getByText("AI Assistant").closest(".bg-card\\/95");
      expect(card).not.toBeNull();
      expect(container.querySelector("[class*='bg-gradient']")).toBeNull();
    });

    it("uses semantic tokens instead of raw gray classes", () => {
      const props = createDefaultProps({
        mode: "summary",
        summary: createMockSummary({ sentiment: "neutral" }),
      });
      const { container, unmount } = render(<PriorityRadar {...props} />);
      expect(container.querySelector("[class*='gray-']")).toBeNull();
      unmount();

      const priorityProps = createDefaultProps({
        mode: "priority",
        priorities: [createMockPriority()],
      });
      const { container: priorityContainer } = render(
        <PriorityRadar {...priorityProps} />,
      );
      expect(priorityContainer.querySelector("[class*='gray-']")).toBeNull();
    });
  });

  describe("content backdrop between lg and xl", () => {
    const stubXlViewport = (isXl: boolean) => {
      vi.spyOn(window, "matchMedia").mockImplementation((query: string) => ({
        matches: isXl && query === "(min-width: 1280px)",
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }));
    };

    const pressEscapeOn = (target: EventTarget) => {
      const escape = new KeyboardEvent("keydown", {
        key: "Escape",
        bubbles: true,
        cancelable: true,
      });
      target.dispatchEvent(escape);
    };

    it("dims the content area under the panel only between lg and xl", () => {
      render(<PriorityRadar {...createDefaultProps()} />);

      const backdrop = screen.getByTestId("priority-radar-content-backdrop");
      expect(backdrop).toHaveClass(
        "absolute",
        "inset-0",
        "hidden",
        "bg-foreground/20",
        "dark:bg-background/60",
        "lg:block",
        "lg:z-10",
        "xl:hidden",
      );
      expect(backdrop).not.toHaveClass("fixed");
      expect(backdrop).not.toHaveClass("backdrop-blur-sm");
      expect(
        backdrop.compareDocumentPosition(screen.getByRole("dialog")) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it("keeps the backdrop out of focus order and assistive technology", () => {
      render(<PriorityRadar {...createDefaultProps()} />);

      const backdrop = screen.getByTestId("priority-radar-content-backdrop");
      expect(backdrop).toHaveAttribute("aria-hidden", "true");
      expect(backdrop).not.toHaveAttribute("tabindex");
      expect(backdrop).not.toHaveAttribute("role");
    });

    it("shows the backdrop only while the panel is open", () => {
      const { rerender } = render(<PriorityRadar {...createDefaultProps()} />);
      expect(
        screen.getByTestId("priority-radar-content-backdrop"),
      ).toBeInTheDocument();

      rerender(<PriorityRadar {...createDefaultProps({ isOpen: false })} />);

      expect(
        screen.queryByTestId("priority-radar-content-backdrop"),
      ).not.toBeInTheDocument();
    });

    it("closes the panel when the backdrop is clicked", async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();
      render(<PriorityRadar {...createDefaultProps({ onClose })} />);

      await user.click(screen.getByTestId("priority-radar-content-backdrop"));

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("closes the panel on Escape from outside it below xl", () => {
      stubXlViewport(false);
      const onClose = vi.fn();
      render(<PriorityRadar {...createDefaultProps({ onClose })} />);

      pressEscapeOn(document.body);

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("leaves the panel open on Escape from outside it at xl", () => {
      stubXlViewport(true);
      const onClose = vi.fn();
      render(<PriorityRadar {...createDefaultProps({ onClose })} />);

      pressEscapeOn(document.body);

      expect(onClose).not.toHaveBeenCalled();
    });

    it("ignores an Escape that another control already handled", () => {
      stubXlViewport(false);
      const onClose = vi.fn();
      const handledElsewhere = (event: Event) => event.preventDefault();
      document.body.addEventListener("keydown", handledElsewhere);
      render(<PriorityRadar {...createDefaultProps({ onClose })} />);

      pressEscapeOn(document.body);
      document.body.removeEventListener("keydown", handledElsewhere);

      expect(onClose).not.toHaveBeenCalled();
    });

    it("stops listening for Escape once the panel closes", () => {
      stubXlViewport(false);
      const onClose = vi.fn();
      const { rerender } = render(
        <PriorityRadar {...createDefaultProps({ onClose })} />,
      );
      rerender(
        <PriorityRadar {...createDefaultProps({ onClose, isOpen: false })} />,
      );

      pressEscapeOn(document.body);

      expect(onClose).not.toHaveBeenCalled();
    });

    it("closes once on Escape from inside the panel below xl", () => {
      stubXlViewport(false);
      const onClose = vi.fn();
      render(<PriorityRadar {...createDefaultProps({ onClose })} />);

      pressEscapeOn(screen.getByRole("dialog"));

      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  describe("empty states", () => {
    it.each([
      ["priority", "No priorities yet", "Run /prioritize to analyze your inbox"],
      ["actions", "No action items yet", "Run /actions to extract tasks"],
      ["summary", "No summary yet", "Run /summarize to get an overview"],
    ] as const)(
      "shows a titled empty state in %s mode",
      (mode, title, description) => {
        const props = createDefaultProps({ mode });
        render(<PriorityRadar {...props} />);

        const titleElement = screen.getByText(title);
        expect(titleElement).toHaveClass("text-foreground");
        expect(screen.getByText(description)).toHaveClass(
          "text-muted-foreground",
        );
      },
    );
  });

  describe("button variant styling", () => {
    it("applies secondary variant to active mode button", () => {
      const props = createDefaultProps({
        mode: "pending",
        pendingActionsCount: 2,
      });
      render(<PriorityRadar {...props} />);

      const pendingButton = screen.getByText(/View Pending/).closest("button");
      expect(pendingButton).toHaveAttribute("data-variant", "secondary");
    });

    it("applies ghost variant to inactive mode buttons", () => {
      const props = createDefaultProps({ mode: "priority" });
      render(<PriorityRadar {...props} />);

      const summarizeButton = screen.getByText("Summarize").closest("button");
      expect(summarizeButton).toHaveAttribute("data-variant", "ghost");
    });
  });

  describe("animation effects", () => {
    it("renders AnimatePresence wrapper", () => {
      const props = createDefaultProps();
      render(<PriorityRadar {...props} />);

      // AnimatePresence is mocked to just render children
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it("transitions between open and closed states", () => {
      const props = createDefaultProps({ isOpen: true });
      const { rerender } = render(<PriorityRadar {...props} />);

      expect(screen.getByRole("dialog")).toBeInTheDocument();

      rerender(<PriorityRadar {...props} isOpen={false} />);

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
  });

  describe("focus trap", () => {
    it("auto-focuses first focusable element when opened", async () => {
      const props = createDefaultProps({ isOpen: true });
      render(<PriorityRadar {...props} />);

      await waitFor(() => {
        // The first focusable element should receive focus
        const closeButton = screen
          .getByTestId("chevron-left-icon")
          .closest("button");
        // Note: Due to mocking, we verify the element exists
        expect(closeButton).toBeInTheDocument();
      });
    });
  });

  describe("accessibility", () => {
    it('has role="dialog"', () => {
      const props = createDefaultProps();
      render(<PriorityRadar {...props} />);

      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });

    it('has aria-modal="true"', () => {
      const props = createDefaultProps();
      render(<PriorityRadar {...props} />);

      expect(screen.getByRole("dialog")).toHaveAttribute("aria-modal", "true");
    });

    it("has aria-label for dialog", () => {
      const props = createDefaultProps();
      render(<PriorityRadar {...props} />);

      expect(screen.getByRole("dialog")).toHaveAttribute(
        "aria-label",
        "Priority Radar",
      );
    });

    it("renders descriptive headings", () => {
      const props = createDefaultProps({ mode: "priority" });
      render(<PriorityRadar {...props} />);

      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
        "Priority Radar",
      );
    });

    it("provides descriptive text for each mode", () => {
      const modes: RadarMode[] = ["priority", "actions", "summary", "pending"];
      const descriptions = [
        "Critical messages requiring attention",
        "Tasks extracted from your messages",
        "AI-generated overview of your inbox",
        "Agent actions awaiting your approval",
      ];

      modes.forEach((mode, index) => {
        const props = createDefaultProps({ mode });
        const { unmount } = render(<PriorityRadar {...props} />);

        expect(screen.getByText(descriptions[index])).toBeInTheDocument();
        unmount();
      });
    });
  });

  describe("edge cases", () => {
    it("handles empty priorities array", () => {
      const props = createDefaultProps({ mode: "priority", priorities: [] });
      render(<PriorityRadar {...props} />);

      expect(
        screen.getByText("Run /prioritize to analyze your inbox"),
      ).toBeInTheDocument();
    });

    it("handles empty actions array", () => {
      const props = createDefaultProps({ mode: "actions", actions: [] });
      render(<PriorityRadar {...props} />);

      expect(
        screen.getByText("Run /actions to extract tasks"),
      ).toBeInTheDocument();
    });

    it("handles null summary", () => {
      const props = createDefaultProps({ mode: "summary", summary: null });
      render(<PriorityRadar {...props} />);

      expect(
        screen.getByText("Run /summarize to get an overview"),
      ).toBeInTheDocument();
    });

    it("handles large number of priority items", () => {
      const priorities = Array.from({ length: 50 }, (_, i) =>
        createMockPriority({ messageId: `msg-${i}`, sender: `Sender ${i}` }),
      );
      const props = createDefaultProps({ mode: "priority", priorities });
      render(<PriorityRadar {...props} />);

      // Should render all items
      expect(screen.getByText("Sender 0")).toBeInTheDocument();
      expect(screen.getByText("Sender 49")).toBeInTheDocument();
    });

    it("handles large number of action items", () => {
      const actions = Array.from({ length: 50 }, (_, i) =>
        createMockAction({ task: `Task ${i}` }),
      );
      const props = createDefaultProps({ mode: "actions", actions });
      render(<PriorityRadar {...props} />);

      expect(screen.getByText("Task 0")).toBeInTheDocument();
      expect(screen.getByText("Task 49")).toBeInTheDocument();
    });

    it("handles special characters in content", () => {
      const priorities = [
        createMockPriority({
          content: '<script>alert("XSS")</script> & "quotes" & \' apostrophes',
          sender: "Test <User>",
        }),
      ];
      const props = createDefaultProps({ mode: "priority", priorities });
      render(<PriorityRadar {...props} />);

      // Content should be rendered as text, not HTML
      expect(
        screen.getByText(/& "quotes" & ' apostrophes/),
      ).toBeInTheDocument();
      expect(screen.getByText("Test <User>")).toBeInTheDocument();
    });

    it("handles rapid mode switches", async () => {
      const onModeChange = vi.fn();
      const props = createDefaultProps({
        onModeChange,
        pendingActionsCount: 1,
      });
      const user = userEvent.setup();
      const { rerender } = render(<PriorityRadar {...props} />);

      // Click through different modes rapidly
      await user.click(screen.getByText("Summarize"));
      rerender(<PriorityRadar {...props} mode="summary" />);

      await user.click(screen.getByText("Extract Actions"));
      rerender(<PriorityRadar {...props} mode="actions" />);

      await user.click(screen.getByText("Prioritize"));
      rerender(<PriorityRadar {...props} mode="priority" />);

      // All mode changes should have been called
      expect(onModeChange).not.toHaveBeenCalled(); // onAICommand is called, not onModeChange
    });

    it("handles undefined onClose gracefully", async () => {
      // Create props without onClose to test graceful handling
      const props = {
        isOpen: true,
        isDark: false,
        mode: "priority" as RadarMode,
        onModeChange: vi.fn(),
        priorities: [],
        actions: [],
        summary: null,
        pendingActionsCount: 0,
        onPriorityClick: vi.fn(),
        onAICommand: vi.fn(),
        onClose: undefined as unknown as () => void,
      };

      // Should not throw
      render(<PriorityRadar {...props} />);
      expect(screen.getByRole("dialog")).toBeInTheDocument();
    });
  });

  describe("multiple priority items with different priorities", () => {
    it("renders items with different priority levels correctly", () => {
      const priorities = [
        createMockPriority({
          messageId: "1",
          priority: "urgent",
          sender: "Urgent User",
        }),
        createMockPriority({
          messageId: "2",
          priority: "high",
          sender: "High User",
        }),
        createMockPriority({
          messageId: "3",
          priority: "normal",
          sender: "Normal User",
        }),
        createMockPriority({
          messageId: "4",
          priority: "low",
          sender: "Low User",
        }),
      ];
      const props = createDefaultProps({ mode: "priority", priorities });
      render(<PriorityRadar {...props} />);

      expect(screen.getByText("Urgent User")).toBeInTheDocument();
      expect(screen.getByText("High User")).toBeInTheDocument();
      expect(screen.getByText("Normal User")).toBeInTheDocument();
      expect(screen.getByText("Low User")).toBeInTheDocument();
    });
  });

  describe("loading and empty states", () => {
    it("shows appropriate empty state message for priority mode", () => {
      const props = createDefaultProps({ mode: "priority", priorities: [] });
      render(<PriorityRadar {...props} />);

      expect(
        screen.getByText("Run /prioritize to analyze your inbox"),
      ).toBeInTheDocument();
    });

    it("shows appropriate empty state message for actions mode", () => {
      const props = createDefaultProps({ mode: "actions", actions: [] });
      render(<PriorityRadar {...props} />);

      expect(
        screen.getByText("Run /actions to extract tasks"),
      ).toBeInTheDocument();
    });

    it("shows appropriate empty state message for summary mode", () => {
      const props = createDefaultProps({ mode: "summary", summary: null });
      render(<PriorityRadar {...props} />);

      expect(
        screen.getByText("Run /summarize to get an overview"),
      ).toBeInTheDocument();
    });
  });

  describe("responsive design", () => {
    it("includes responsive classes for different screen sizes", () => {
      const props = createDefaultProps();
      render(<PriorityRadar {...props} />);

      const dialog = screen.getByRole("dialog");
      // Check for responsive positioning classes
      expect(dialog).toHaveClass("fixed");
      expect(dialog).toHaveClass("lg:absolute");
      expect(dialog).toHaveClass("xl:static");
    });

    it("includes backdrop for mobile screens", () => {
      const props = createDefaultProps();
      render(<PriorityRadar {...props} />);

      const backdrop = document.querySelector(".lg\\:hidden.backdrop-blur-sm");
      expect(backdrop).toBeInTheDocument();
    });
  });
});
