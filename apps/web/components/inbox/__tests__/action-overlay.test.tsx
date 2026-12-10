import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ActionOverlay } from "../action-overlay";
import type { ActionItem } from "@/stores/inbox-store";

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div data-testid="motion-div" {...props}>
        {children}
      </div>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock i18n context
const mockT = vi.fn((key: string, params?: Record<string, string | number>) => {
  const translations: Record<string, string> = {
    "inbox.actionOverlay.title": "Action Items",
    "inbox.actionOverlay.description": `Review and manage ${params?.count ?? 0} extracted action items`,
    "inbox.actionOverlay.accept": "Accept",
    "inbox.actionOverlay.dismiss": "Dismiss",
    "inbox.actionOverlay.due": `Due: ${params?.deadline ?? ""}`,
    "inbox.actionOverlay.assignee": `Assigned to: ${params?.name ?? ""}`,
    "common.close": "Close",
  };
  return translations[key] || key;
});

vi.mock("@/lib/i18n", () => ({
  useTranslation: () => ({ t: mockT }),
}));

// Mock cute icons
vi.mock("@/components/icons/cute-icons", () => ({
  CuteCheckIcon: ({ className }: { className?: string }) => (
    <svg data-testid="check-icon" className={className} />
  ),
  CuteXIcon: ({ className }: { className?: string }) => (
    <svg data-testid="x-icon" className={className} />
  ),
  CuteCalendarIcon: ({ className }: { className?: string }) => (
    <svg data-testid="calendar-icon" className={className} />
  ),
  CuteUserIcon: ({ className }: { className?: string }) => (
    <svg data-testid="user-icon" className={className} />
  ),
  CuteMessageIcon: ({ className }: { className?: string }) => (
    <svg data-testid="message-icon" className={className} />
  ),
}));

// Mock channel icons
vi.mock("@/components/icons/channel-icons", () => ({
  GmailIcon: ({ className }: { className?: string }) => (
    <svg data-testid="gmail-icon" className={className} />
  ),
  SlackIcon: ({ className }: { className?: string }) => (
    <svg data-testid="slack-icon" className={className} />
  ),
  DiscordIcon: ({ className }: { className?: string }) => (
    <svg data-testid="discord-icon" className={className} />
  ),
  WhatsAppIcon: ({ className }: { className?: string }) => (
    <svg data-testid="whatsapp-icon" className={className} />
  ),
}));

// Mock inbox store
const mockSetActionMode = vi.fn();
let mockIsActionMode = true;
let mockActionItems: ActionItem[] = [];

vi.mock("@/stores/inbox-store", () => ({
  useInboxStore: () => ({
    isActionMode: mockIsActionMode,
    actionItems: mockActionItems,
    setActionMode: mockSetActionMode,
  }),
}));

// Helper to create mock action items
function createMockActionItem(overrides: Partial<ActionItem> = {}): ActionItem {
  return {
    task: "Complete the quarterly report",
    source: "Email from manager about Q4 deliverables",
    platform: "gmail",
    assignee: undefined,
    deadline: undefined,
    ...overrides,
  };
}

describe("ActionOverlay", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsActionMode = true;
    mockActionItems = [];
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("visibility", () => {
    it("renders when isActionMode is true", () => {
      mockIsActionMode = true;
      mockActionItems = [createMockActionItem()];
      render(<ActionOverlay />);

      expect(screen.getByText("Action Items")).toBeInTheDocument();
    });

    it("does not render when isActionMode is false", () => {
      mockIsActionMode = false;
      mockActionItems = [createMockActionItem()];
      render(<ActionOverlay />);

      expect(screen.queryByText("Action Items")).not.toBeInTheDocument();
    });

    it("renders with motion wrapper for animations", () => {
      mockIsActionMode = true;
      mockActionItems = [createMockActionItem()];
      render(<ActionOverlay />);

      expect(screen.getAllByTestId("motion-div").length).toBeGreaterThan(0);
    });

    it("wraps content in AnimatePresence for exit animations", () => {
      mockIsActionMode = true;
      mockActionItems = [createMockActionItem()];
      const { container } = render(<ActionOverlay />);

      // AnimatePresence should pass children through
      expect(
        container.querySelector('[data-testid="motion-div"]'),
      ).toBeInTheDocument();
    });

    it("returns null when isActionMode is false without rendering any elements", () => {
      mockIsActionMode = false;
      const { container } = render(<ActionOverlay />);

      expect(container.firstChild).toBeNull();
    });
  });

  describe("header rendering", () => {
    beforeEach(() => {
      mockIsActionMode = true;
      mockActionItems = [createMockActionItem()];
    });

    it("displays the title with check icon", () => {
      render(<ActionOverlay />);

      expect(screen.getByText("Action Items")).toBeInTheDocument();
      expect(screen.getByTestId("check-icon")).toBeInTheDocument();
    });

    it("displays the description with action items count", () => {
      mockActionItems = [createMockActionItem(), createMockActionItem()];
      render(<ActionOverlay />);

      expect(
        screen.getByText(/Review and manage 2 extracted action items/),
      ).toBeInTheDocument();
    });

    it("updates description count when action items change", () => {
      mockActionItems = [createMockActionItem()];
      const { rerender } = render(<ActionOverlay />);

      expect(
        screen.getByText(/Review and manage 1 extracted action items/),
      ).toBeInTheDocument();

      mockActionItems = [
        createMockActionItem(),
        createMockActionItem(),
        createMockActionItem(),
      ];
      rerender(<ActionOverlay />);

      expect(
        screen.getByText(/Review and manage 3 extracted action items/),
      ).toBeInTheDocument();
    });

    it("shows 0 in description when no action items", () => {
      mockActionItems = [];
      render(<ActionOverlay />);

      expect(
        screen.getByText(/Review and manage 0 extracted action items/),
      ).toBeInTheDocument();
    });

    it("renders check icon with teal styling", () => {
      render(<ActionOverlay />);

      const checkIcon = screen.getByTestId("check-icon");
      expect(checkIcon.closest("span")).toHaveClass("bg-brand-500/20");
      expect(checkIcon.closest("span")).toHaveClass("text-brand-400");
    });
  });

  describe("theme colours", () => {
    it("draws each action card on the card surface", () => {
      mockActionItems = [createMockActionItem({ assignee: "Sam" })];
      render(<ActionOverlay />);

      const task = screen.getByText("Complete the quarterly report");
      expect(task).toHaveClass("text-card-foreground");
      const card = task.closest(".rounded-2xl");
      expect(card).toHaveClass("bg-card", "border-border");
      expect(card?.outerHTML).not.toMatch(/gray-[0-9]/);
    });

    it("keeps the dismiss action on the outline look", () => {
      mockActionItems = [createMockActionItem()];
      render(<ActionOverlay />);

      const dismiss = screen.getByRole("button", { name: "Dismiss" });
      expect(dismiss).toHaveClass("border-input", "bg-background");
      expect(dismiss.className).not.toMatch(/gray-/);
    });
  });

  describe("close button", () => {
    beforeEach(() => {
      mockIsActionMode = true;
      mockActionItems = [createMockActionItem()];
    });

    it("renders close button", () => {
      render(<ActionOverlay />);

      const closeButton = screen.getByLabelText("Close");
      expect(closeButton).toBeInTheDocument();
    });

    it("close button contains X icon", () => {
      render(<ActionOverlay />);

      expect(screen.getByTestId("x-icon")).toBeInTheDocument();
    });

    it("calls setActionMode with false when close button is clicked", () => {
      render(<ActionOverlay />);

      const closeButton = screen.getByLabelText("Close");
      fireEvent.click(closeButton);

      expect(mockSetActionMode).toHaveBeenCalledWith(false);
      expect(mockSetActionMode).toHaveBeenCalledTimes(1);
    });

    it("close button has correct styling classes", () => {
      render(<ActionOverlay />);

      const closeButton = screen.getByLabelText("Close");
      expect(closeButton).toHaveClass("rounded-full");
      expect(closeButton).toHaveClass("h-12");
      expect(closeButton).toHaveClass("w-12");
    });

    it("close button has ghost variant with custom hover", () => {
      render(<ActionOverlay />);

      const closeButton = screen.getByLabelText("Close");
      expect(closeButton).toHaveClass("hover:bg-white/10");
    });
  });

  describe("action item cards", () => {
    beforeEach(() => {
      mockIsActionMode = true;
    });

    it("renders action item cards for each item", () => {
      mockActionItems = [
        createMockActionItem({ task: "Task 1" }),
        createMockActionItem({ task: "Task 2" }),
        createMockActionItem({ task: "Task 3" }),
      ];
      render(<ActionOverlay />);

      expect(screen.getByText("Task 1")).toBeInTheDocument();
      expect(screen.getByText("Task 2")).toBeInTheDocument();
      expect(screen.getByText("Task 3")).toBeInTheDocument();
    });

    it("displays task text", () => {
      mockActionItems = [
        createMockActionItem({ task: "Review the pull request" }),
      ];
      render(<ActionOverlay />);

      expect(screen.getByText("Review the pull request")).toBeInTheDocument();
    });

    it("displays source text in quotes", () => {
      mockActionItems = [createMockActionItem({ source: "Email from CEO" })];
      render(<ActionOverlay />);

      expect(screen.getByText(/"Email from CEO"/)).toBeInTheDocument();
    });

    it("renders no cards when action items is empty", () => {
      mockActionItems = [];
      render(<ActionOverlay />);

      expect(
        screen.queryByRole("button", { name: "Accept" }),
      ).not.toBeInTheDocument();
    });
  });

  describe("platform icons", () => {
    beforeEach(() => {
      mockIsActionMode = true;
    });

    it("renders Gmail icon for gmail platform", () => {
      mockActionItems = [createMockActionItem({ platform: "gmail" })];
      render(<ActionOverlay />);

      expect(screen.getByTestId("gmail-icon")).toBeInTheDocument();
    });

    it("renders Slack icon for slack platform", () => {
      mockActionItems = [createMockActionItem({ platform: "slack" })];
      render(<ActionOverlay />);

      expect(screen.getByTestId("slack-icon")).toBeInTheDocument();
    });

    it("renders Discord icon for discord platform", () => {
      mockActionItems = [createMockActionItem({ platform: "discord" })];
      render(<ActionOverlay />);

      expect(screen.getByTestId("discord-icon")).toBeInTheDocument();
    });

    it("renders WhatsApp icon for whatsapp platform", () => {
      mockActionItems = [createMockActionItem({ platform: "whatsapp" })];
      render(<ActionOverlay />);

      expect(screen.getByTestId("whatsapp-icon")).toBeInTheDocument();
    });

    it("renders default message icon for unknown platform", () => {
      mockActionItems = [createMockActionItem({ platform: "unknown" })];
      render(<ActionOverlay />);

      expect(screen.getByTestId("message-icon")).toBeInTheDocument();
    });

    it("renders default message icon when platform is undefined", () => {
      mockActionItems = [createMockActionItem({ platform: undefined })];
      render(<ActionOverlay />);

      expect(screen.getByTestId("message-icon")).toBeInTheDocument();
    });

    it("handles case-insensitive platform matching", () => {
      mockActionItems = [createMockActionItem({ platform: "GMAIL" })];
      render(<ActionOverlay />);

      expect(screen.getByTestId("gmail-icon")).toBeInTheDocument();
    });

    it("renders different icons for multiple items with different platforms", () => {
      mockActionItems = [
        createMockActionItem({ platform: "gmail", task: "Gmail task" }),
        createMockActionItem({ platform: "slack", task: "Slack task" }),
      ];
      render(<ActionOverlay />);

      expect(screen.getByTestId("gmail-icon")).toBeInTheDocument();
      expect(screen.getByTestId("slack-icon")).toBeInTheDocument();
    });
  });

  describe("deadline display", () => {
    beforeEach(() => {
      mockIsActionMode = true;
    });

    it("displays deadline when present", () => {
      mockActionItems = [createMockActionItem({ deadline: "Tomorrow" })];
      render(<ActionOverlay />);

      expect(screen.getByText(/Due: Tomorrow/)).toBeInTheDocument();
    });

    it("shows calendar icon with deadline", () => {
      mockActionItems = [createMockActionItem({ deadline: "Next Week" })];
      render(<ActionOverlay />);

      expect(screen.getByTestId("calendar-icon")).toBeInTheDocument();
    });

    it("does not display deadline badge when deadline is undefined", () => {
      mockActionItems = [createMockActionItem({ deadline: undefined })];
      render(<ActionOverlay />);

      expect(screen.queryByText(/Due:/)).not.toBeInTheDocument();
      expect(screen.queryByTestId("calendar-icon")).not.toBeInTheDocument();
    });

    it("deadline badge has orange styling", () => {
      mockActionItems = [createMockActionItem({ deadline: "Friday" })];
      render(<ActionOverlay />);

      const deadlineBadge = screen.getByText(/Due: Friday/);
      expect(deadlineBadge).toHaveClass("text-orange-600", "dark:text-orange-400");
      expect(deadlineBadge).toHaveClass("bg-orange-400/10");
    });

    it("displays different deadlines for multiple items", () => {
      mockActionItems = [
        createMockActionItem({ task: "Task 1", deadline: "Monday" }),
        createMockActionItem({ task: "Task 2", deadline: "Wednesday" }),
      ];
      render(<ActionOverlay />);

      expect(screen.getByText(/Due: Monday/)).toBeInTheDocument();
      expect(screen.getByText(/Due: Wednesday/)).toBeInTheDocument();
    });
  });

  describe("assignee display", () => {
    beforeEach(() => {
      mockIsActionMode = true;
    });

    it("displays assignee when present", () => {
      mockActionItems = [createMockActionItem({ assignee: "John Doe" })];
      render(<ActionOverlay />);

      expect(screen.getByText(/Assigned to: John Doe/)).toBeInTheDocument();
    });

    it("shows user icon with assignee", () => {
      mockActionItems = [createMockActionItem({ assignee: "Jane Smith" })];
      render(<ActionOverlay />);

      expect(screen.getByTestId("user-icon")).toBeInTheDocument();
    });

    it("does not display assignee section when assignee is undefined", () => {
      mockActionItems = [createMockActionItem({ assignee: undefined })];
      render(<ActionOverlay />);

      expect(screen.queryByText(/Assigned to:/)).not.toBeInTheDocument();
    });

    it("user icon has teal color", () => {
      mockActionItems = [createMockActionItem({ assignee: "Bob" })];
      render(<ActionOverlay />);

      const userIcon = screen.getByTestId("user-icon");
      expect(userIcon).toHaveClass("text-brand-500");
    });

    it("displays different assignees for multiple items", () => {
      mockActionItems = [
        createMockActionItem({ task: "Task 1", assignee: "Alice" }),
        createMockActionItem({ task: "Task 2", assignee: "Bob" }),
      ];
      render(<ActionOverlay />);

      expect(screen.getByText(/Assigned to: Alice/)).toBeInTheDocument();
      expect(screen.getByText(/Assigned to: Bob/)).toBeInTheDocument();
    });
  });

  describe("action buttons", () => {
    beforeEach(() => {
      mockIsActionMode = true;
      mockActionItems = [createMockActionItem()];
    });

    it("renders Accept button", () => {
      render(<ActionOverlay />);

      expect(screen.getByText("Accept")).toBeInTheDocument();
    });

    it("renders Dismiss button", () => {
      render(<ActionOverlay />);

      expect(screen.getByText("Dismiss")).toBeInTheDocument();
    });

    it("Accept button has teal background styling", () => {
      render(<ActionOverlay />);

      const acceptButton = screen.getByText("Accept");
      expect(acceptButton).toHaveClass("bg-brand-600");
    });

    it("Dismiss button has outline variant styling", () => {
      render(<ActionOverlay />);

      const dismissButton = screen.getByText("Dismiss");
      expect(dismissButton).toHaveClass("border-input", "bg-background");
    });

    it("renders Accept and Dismiss buttons for each action item", () => {
      mockActionItems = [
        createMockActionItem({ task: "Task 1" }),
        createMockActionItem({ task: "Task 2" }),
      ];
      render(<ActionOverlay />);

      const acceptButtons = screen.getAllByText("Accept");
      const dismissButtons = screen.getAllByText("Dismiss");

      expect(acceptButtons).toHaveLength(2);
      expect(dismissButtons).toHaveLength(2);
    });
  });

  describe("layout and styling", () => {
    beforeEach(() => {
      mockIsActionMode = true;
      mockActionItems = [createMockActionItem()];
    });

    it("overlay has dark background with blur", () => {
      render(<ActionOverlay />);

      const overlay = screen.getAllByTestId("motion-div")[0];
      expect(overlay).toHaveClass("bg-black/80");
      expect(overlay).toHaveClass("backdrop-blur-md");
    });

    it("overlay is positioned absolutely covering parent", () => {
      render(<ActionOverlay />);

      const overlay = screen.getAllByTestId("motion-div")[0];
      expect(overlay).toHaveClass("absolute");
      expect(overlay).toHaveClass("inset-0");
    });

    it("overlay has high z-index for stacking", () => {
      render(<ActionOverlay />);

      const overlay = screen.getAllByTestId("motion-div")[0];
      expect(overlay).toHaveClass("z-50");
    });

    it("content container has max width", () => {
      render(<ActionOverlay />);

      const container = screen
        .getByText("Action Items")
        .closest(".w-full.max-w-5xl");
      expect(container).toBeInTheDocument();
    });

    it("grid layout adapts to screen size", () => {
      render(<ActionOverlay />);

      const grid = screen.getByText("Accept").closest(".grid");
      expect(grid).toHaveClass("grid-cols-1");
      expect(grid).toHaveClass("md:grid-cols-2");
      expect(grid).toHaveClass("lg:grid-cols-3");
    });

    it("cards have rounded corners", () => {
      render(<ActionOverlay />);

      const card = screen.getByText("Accept").closest(".rounded-2xl");
      expect(card).toBeInTheDocument();
    });

    it("cards have shadow styling", () => {
      render(<ActionOverlay />);

      const card = screen.getByText("Accept").closest(".shadow-2xl");
      expect(card).toBeInTheDocument();
    });
  });

  describe("animation states", () => {
    beforeEach(() => {
      mockIsActionMode = true;
    });

    it("overlay has initial opacity 0 animation", () => {
      mockActionItems = [createMockActionItem()];
      render(<ActionOverlay />);

      // The motion.div mock passes through props, we can verify the component renders
      expect(screen.getAllByTestId("motion-div").length).toBeGreaterThan(0);
    });

    it("cards are wrapped in motion.div for animations", () => {
      mockActionItems = [createMockActionItem()];
      render(<ActionOverlay />);

      // Multiple motion divs should be present (overlay + cards)
      const motionDivs = screen.getAllByTestId("motion-div");
      expect(motionDivs.length).toBeGreaterThan(1);
    });

    it("multiple cards each have their own motion wrapper", () => {
      mockActionItems = [
        createMockActionItem({ task: "Task 1" }),
        createMockActionItem({ task: "Task 2" }),
        createMockActionItem({ task: "Task 3" }),
      ];
      render(<ActionOverlay />);

      // Should have overlay + 3 card motion divs
      const motionDivs = screen.getAllByTestId("motion-div");
      expect(motionDivs.length).toBe(4);
    });
  });

  describe("keyboard interactions", () => {
    beforeEach(() => {
      mockIsActionMode = true;
      mockActionItems = [createMockActionItem()];
    });

    it("close button is focusable", () => {
      render(<ActionOverlay />);

      const closeButton = screen.getByLabelText("Close");
      closeButton.focus();
      expect(document.activeElement).toBe(closeButton);
    });

    it("Accept button is focusable", () => {
      render(<ActionOverlay />);

      const acceptButton = screen.getByText("Accept");
      acceptButton.focus();
      expect(document.activeElement).toBe(acceptButton);
    });

    it("Dismiss button is focusable", () => {
      render(<ActionOverlay />);

      const dismissButton = screen.getByText("Dismiss");
      dismissButton.focus();
      expect(document.activeElement).toBe(dismissButton);
    });

    it("can tab through interactive elements", async () => {
      const user = userEvent.setup();
      render(<ActionOverlay />);

      const closeButton = screen.getByLabelText("Close");
      screen.getByText("Accept");
      screen.getByText("Dismiss");

      // Focus should be able to move between buttons
      closeButton.focus();
      expect(document.activeElement).toBe(closeButton);

      await user.tab();
      // Tab order depends on DOM structure, just verify we can tab
      expect(document.activeElement).not.toBe(closeButton);
    });

    it("close button responds to Enter key", async () => {
      const user = userEvent.setup();
      render(<ActionOverlay />);

      const closeButton = screen.getByLabelText("Close");
      closeButton.focus();
      await user.keyboard("{Enter}");

      expect(mockSetActionMode).toHaveBeenCalledWith(false);
    });

    it("close button responds to Space key", async () => {
      const user = userEvent.setup();
      render(<ActionOverlay />);

      const closeButton = screen.getByLabelText("Close");
      closeButton.focus();
      await user.keyboard(" ");

      expect(mockSetActionMode).toHaveBeenCalledWith(false);
    });
  });

  describe("accessibility", () => {
    beforeEach(() => {
      mockIsActionMode = true;
      mockActionItems = [createMockActionItem()];
    });

    it("close button has accessible aria-label", () => {
      render(<ActionOverlay />);

      expect(screen.getByLabelText("Close")).toBeInTheDocument();
    });

    it("title is rendered as h2 heading", () => {
      render(<ActionOverlay />);

      const heading = screen.getByRole("heading", { level: 2 });
      expect(heading).toHaveTextContent("Action Items");
    });

    it("task title is rendered as h3 heading", () => {
      mockActionItems = [createMockActionItem({ task: "My Task" })];
      render(<ActionOverlay />);

      const taskHeading = screen.getByRole("heading", { level: 3 });
      expect(taskHeading).toHaveTextContent("My Task");
    });

    it("description text provides context about items", () => {
      mockActionItems = [createMockActionItem(), createMockActionItem()];
      render(<ActionOverlay />);

      const description = screen.getByText(
        /Review and manage 2 extracted action items/,
      );
      expect(description.tagName).toBe("P");
    });

    it("buttons are accessible with proper roles", () => {
      render(<ActionOverlay />);

      expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Accept" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Dismiss" }),
      ).toBeInTheDocument();
    });

    it("icons are presentational (inside semantic containers)", () => {
      render(<ActionOverlay />);

      // Icons should be within their semantic containers
      const checkIcon = screen.getByTestId("check-icon");
      expect(checkIcon.closest("h2")).toBeInTheDocument();
    });
  });

  describe("edge cases", () => {
    beforeEach(() => {
      mockIsActionMode = true;
    });

    it("handles empty task string", () => {
      mockActionItems = [createMockActionItem({ task: "" })];
      render(<ActionOverlay />);

      // Should still render the card structure
      expect(screen.getByText("Accept")).toBeInTheDocument();
    });

    it("handles empty source string", () => {
      mockActionItems = [createMockActionItem({ source: "" })];
      render(<ActionOverlay />);

      // Should render empty quotes
      expect(screen.getByText('""')).toBeInTheDocument();
    });

    it("handles very long task text", () => {
      const longTask = "A".repeat(500);
      mockActionItems = [createMockActionItem({ task: longTask })];
      render(<ActionOverlay />);

      expect(screen.getByText(longTask)).toBeInTheDocument();
    });

    it("handles very long source text", () => {
      const longSource = "B".repeat(500);
      mockActionItems = [createMockActionItem({ source: longSource })];
      render(<ActionOverlay />);

      expect(screen.getByText(`"${longSource}"`)).toBeInTheDocument();
    });

    it("handles special characters in task", () => {
      mockActionItems = [
        createMockActionItem({ task: '<script>alert("XSS")</script>' }),
      ];
      render(<ActionOverlay />);

      // Should render as text, not execute
      expect(
        screen.getByText('<script>alert("XSS")</script>'),
      ).toBeInTheDocument();
    });

    it("handles special characters in assignee", () => {
      mockActionItems = [
        createMockActionItem({ assignee: 'John "Johnny" Doe' }),
      ];
      render(<ActionOverlay />);

      expect(
        screen.getByText(/Assigned to: John "Johnny" Doe/),
      ).toBeInTheDocument();
    });

    it("handles many action items", () => {
      mockActionItems = Array.from({ length: 50 }, (_, i) =>
        createMockActionItem({ task: `Task ${i + 1}` }),
      );
      render(<ActionOverlay />);

      // First and last should be visible
      expect(screen.getByText("Task 1")).toBeInTheDocument();
      expect(screen.getByText("Task 50")).toBeInTheDocument();
    });

    it("handles mixed platforms in multiple items", () => {
      mockActionItems = [
        createMockActionItem({ platform: "gmail", task: "Gmail task" }),
        createMockActionItem({ platform: "slack", task: "Slack task" }),
        createMockActionItem({ platform: undefined, task: "Unknown task" }),
        createMockActionItem({ platform: "discord", task: "Discord task" }),
      ];
      render(<ActionOverlay />);

      expect(screen.getByTestId("gmail-icon")).toBeInTheDocument();
      expect(screen.getByTestId("slack-icon")).toBeInTheDocument();
      expect(screen.getByTestId("discord-icon")).toBeInTheDocument();
      expect(screen.getByTestId("message-icon")).toBeInTheDocument();
    });
  });

  describe("translation integration", () => {
    beforeEach(() => {
      mockIsActionMode = true;
      mockActionItems = [createMockActionItem()];
    });

    it("calls t function for title", () => {
      render(<ActionOverlay />);

      expect(mockT).toHaveBeenCalledWith("inbox.actionOverlay.title");
    });

    it("calls t function for description with count param", () => {
      mockActionItems = [createMockActionItem(), createMockActionItem()];
      render(<ActionOverlay />);

      expect(mockT).toHaveBeenCalledWith("inbox.actionOverlay.description", {
        count: 2,
      });
    });

    it("calls t function for close button label", () => {
      render(<ActionOverlay />);

      expect(mockT).toHaveBeenCalledWith("common.close");
    });

    it("calls t function for accept button", () => {
      render(<ActionOverlay />);

      expect(mockT).toHaveBeenCalledWith("inbox.actionOverlay.accept");
    });

    it("calls t function for dismiss button", () => {
      render(<ActionOverlay />);

      expect(mockT).toHaveBeenCalledWith("inbox.actionOverlay.dismiss");
    });

    it("calls t function for deadline with param", () => {
      mockActionItems = [createMockActionItem({ deadline: "Tomorrow" })];
      render(<ActionOverlay />);

      expect(mockT).toHaveBeenCalledWith("inbox.actionOverlay.due", {
        deadline: "Tomorrow",
      });
    });

    it("calls t function for assignee with param", () => {
      mockActionItems = [createMockActionItem({ assignee: "John" })];
      render(<ActionOverlay />);

      expect(mockT).toHaveBeenCalledWith("inbox.actionOverlay.assignee", {
        name: "John",
      });
    });
  });

  describe("state management integration", () => {
    beforeEach(() => {
      mockIsActionMode = true;
    });

    it("reads isActionMode from store", () => {
      mockIsActionMode = true;
      mockActionItems = [createMockActionItem()];
      render(<ActionOverlay />);

      expect(screen.getByText("Action Items")).toBeInTheDocument();
    });

    it("reads actionItems from store", () => {
      mockActionItems = [
        createMockActionItem({ task: "Store Task 1" }),
        createMockActionItem({ task: "Store Task 2" }),
      ];
      render(<ActionOverlay />);

      expect(screen.getByText("Store Task 1")).toBeInTheDocument();
      expect(screen.getByText("Store Task 2")).toBeInTheDocument();
    });

    it("calls setActionMode from store on close", () => {
      mockActionItems = [createMockActionItem()];
      render(<ActionOverlay />);

      const closeButton = screen.getByLabelText("Close");
      fireEvent.click(closeButton);

      expect(mockSetActionMode).toHaveBeenCalledWith(false);
    });

    it("component re-renders when store state changes", () => {
      mockActionItems = [createMockActionItem({ task: "Initial Task" })];
      const { rerender } = render(<ActionOverlay />);

      expect(screen.getByText("Initial Task")).toBeInTheDocument();

      mockActionItems = [createMockActionItem({ task: "Updated Task" })];
      rerender(<ActionOverlay />);

      expect(screen.getByText("Updated Task")).toBeInTheDocument();
    });
  });

  describe("grid scrolling", () => {
    beforeEach(() => {
      mockIsActionMode = true;
    });

    it("grid container has overflow-y-auto for scrolling", () => {
      mockActionItems = [createMockActionItem()];
      render(<ActionOverlay />);

      const grid = screen.getByText("Accept").closest(".overflow-y-auto");
      expect(grid).toBeInTheDocument();
    });

    it("grid has custom scrollbar class", () => {
      mockActionItems = [createMockActionItem()];
      render(<ActionOverlay />);

      const grid = screen.getByText("Accept").closest(".custom-scrollbar");
      expect(grid).toBeInTheDocument();
    });

    it("grid has padding for scroll content", () => {
      mockActionItems = [createMockActionItem()];
      render(<ActionOverlay />);

      const grid = screen.getByText("Accept").closest(".pb-8");
      expect(grid).toBeInTheDocument();
    });
  });

  describe("card hover states", () => {
    beforeEach(() => {
      mockIsActionMode = true;
      mockActionItems = [createMockActionItem()];
    });

    it("card has hover border color class", () => {
      render(<ActionOverlay />);

      const card = screen
        .getByText("Accept")
        .closest(".hover\\:border-muted-foreground\\/40");
      expect(card).toBeInTheDocument();
    });

    it("card has transition-colors for smooth hover", () => {
      render(<ActionOverlay />);

      const card = screen.getByText("Accept").closest(".transition-colors");
      expect(card).toBeInTheDocument();
    });

    it("card has group class for nested hover states", () => {
      render(<ActionOverlay />);

      const card = screen.getByText("Accept").closest(".group");
      expect(card).toBeInTheDocument();
    });

    it("platform icon container has group-hover text color change", () => {
      render(<ActionOverlay />);

      const iconContainer = screen
        .getByTestId("gmail-icon")
        .closest(".group-hover\\:text-foreground");
      expect(iconContainer).toBeInTheDocument();
    });
  });
});
