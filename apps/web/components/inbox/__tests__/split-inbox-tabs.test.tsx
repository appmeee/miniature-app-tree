import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, act } from "@testing-library/react";
import { renderHook } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  SplitInboxTabs,
  useSplitInbox,
  type InboxSection,
} from "../split-inbox-tabs";

// Mock framer-motion to simplify testing
vi.mock("framer-motion", () => ({
  motion: {
    button: ({
      children,
      className,
      onClick,
      style,
      whileHover,
      whileTap,
      "aria-label": ariaLabel,
      ...props
    }: React.ComponentProps<"button"> & {
      whileHover?: unknown;
      whileTap?: unknown;
    }) => (
      <button
        className={className as string}
        onClick={onClick}
        style={style as React.CSSProperties}
        aria-label={ariaLabel}
        {...props}
      >
        {children}
      </button>
    ),
    div: ({
      children,
      className,
      layoutId,
      style,
      transition,
      ...props
    }: React.ComponentProps<"div"> & {
      layoutId?: string;
      transition?: unknown;
    }) => (
      <div
        className={className as string}
        style={style as React.CSSProperties}
        {...props}
      >
        {children}
      </div>
    ),
    span: ({
      children,
      className,
      initial,
      animate,
      style,
      ...props
    }: React.ComponentProps<"span"> & {
      initial?: unknown;
      animate?: unknown;
    }) => (
      <span
        className={className as string}
        style={style as React.CSSProperties}
        {...props}
      >
        {children}
      </span>
    ),
  },
  Reorder: {
    Group: ({
      children,
      className,
      values,
      onReorder,
      axis,
      ...props
    }: {
      children: React.ReactNode;
      className?: string;
      values: unknown[];
      onReorder: (values: unknown[]) => void;
      axis?: string;
    }) => (
      <div className={className} data-testid="reorder-group" {...props}>
        {children}
      </div>
    ),
    Item: ({
      children,
      value,
      onDragStart,
      onDragEnd,
      className,
      whileDrag,
      ...props
    }: {
      children: React.ReactNode;
      value: unknown;
      onDragStart?: () => void;
      onDragEnd?: () => void;
      className?: string;
      whileDrag?: unknown;
    }) => (
      <div
        className={className}
        data-testid={`reorder-item-${(value as InboxSection).id}`}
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

// Mock i18n
vi.mock("@/lib/i18n", () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const translations: Record<string, string> = {
        "inbox.sections.all": "All",
        "inbox.sections.addSection": "Add Section",
        "inbox.sections.editSection": "Edit",
        "inbox.sections.hideSection": "Hide",
        "inbox.sections.showSection": "Show",
        "inbox.sections.deleteSection": "Delete",
      };
      return translations[key] || key;
    },
  }),
}));

// Mock radix tooltip
vi.mock("@/components/ui/tooltip", () => ({
  TooltipProvider: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
  Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipTrigger: ({
    children,
    asChild,
  }: {
    children: React.ReactNode;
    asChild?: boolean;
  }) => <>{children}</>,
  TooltipContent: ({ children }: { children: React.ReactNode }) => (
    <div role="tooltip">{children}</div>
  ),
}));

// Mock radix dropdown menu
vi.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="dropdown-menu">{children}</div>
  ),
  DropdownMenuContent: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
    align?: string;
  }) => (
    <div role="menu" className={className} data-testid="dropdown-content">
      {children}
    </div>
  ),
  DropdownMenuItem: ({
    children,
    onClick,
    className,
  }: {
    children: React.ReactNode;
    onClick?: () => void;
    className?: string;
  }) => (
    <button role="menuitem" onClick={onClick} className={className}>
      {children}
    </button>
  ),
  DropdownMenuSeparator: () => <hr />,
  DropdownMenuTrigger: ({
    children,
    asChild,
  }: {
    children: React.ReactNode;
    asChild?: boolean;
  }) => <div data-testid="dropdown-trigger">{children}</div>,
}));

// Sample sections for testing
const createMockSections = (): InboxSection[] => [
  {
    id: "priority",
    name: "Priority",
    icon: "star",
    color: "#f59e0b",
    unreadCount: 5,
    isDefault: true,
    isVisible: true,
  },
  {
    id: "newsletters",
    name: "Newsletters",
    icon: "mail",
    color: "#3b82f6",
    unreadCount: 12,
    isDefault: false,
    isVisible: true,
  },
  {
    id: "social",
    name: "Social",
    icon: "users",
    color: "#10b981",
    unreadCount: 0,
    isDefault: false,
    isVisible: true,
  },
];

describe("SplitInboxTabs", () => {
  describe("rendering", () => {
    it("renders the component with sections", () => {
      const sections = createMockSections();
      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
        />,
      );

      expect(screen.getByText("All")).toBeInTheDocument();
      expect(screen.getByText("Priority")).toBeInTheDocument();
      expect(screen.getByText("Newsletters")).toBeInTheDocument();
      expect(screen.getByText("Social")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      const sections = createMockSections();
      const { container } = render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
          className="custom-class"
        />,
      );

      // The root div with the custom class
      const rootElement = container.querySelector(".custom-class");
      expect(rootElement).toBeInTheDocument();
    });

    it('renders "All Inbox" tab first', () => {
      const sections = createMockSections();
      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
        />,
      );

      const allButton = screen.getByText("All");
      expect(allButton).toBeInTheDocument();
    });

    it("renders section icons", () => {
      const sections = createMockSections();
      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
        />,
      );

      // Icons are rendered with aria-hidden="true"
      const hiddenIcons = document.querySelectorAll('[aria-hidden="true"]');
      expect(hiddenIcons.length).toBeGreaterThan(0);
    });

    it("renders add section button when onAddSection is provided", () => {
      const sections = createMockSections();
      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
          onAddSection={vi.fn()}
        />,
      );

      const addButton = screen.getByLabelText("Add Section");
      expect(addButton).toBeInTheDocument();
    });

    it("does not render add section button when onAddSection is not provided", () => {
      const sections = createMockSections();
      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
        />,
      );

      const addButton = screen.queryByLabelText("Add Section");
      expect(addButton).not.toBeInTheDocument();
    });
  });

  describe("tab labels", () => {
    it("displays section names correctly", () => {
      const sections = createMockSections();
      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
        />,
      );

      expect(screen.getByText("Priority")).toBeInTheDocument();
      expect(screen.getByText("Newsletters")).toBeInTheDocument();
      expect(screen.getByText("Social")).toBeInTheDocument();
    });

    it('displays "All" for the main inbox tab', () => {
      const sections = createMockSections();
      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
        />,
      );

      expect(screen.getByText("All")).toBeInTheDocument();
    });
  });

  describe("unread counts", () => {
    it("displays unread count for sections with unread messages", () => {
      const sections = createMockSections();
      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
        />,
      );

      expect(screen.getByText("5")).toBeInTheDocument();
      expect(screen.getByText("12")).toBeInTheDocument();
    });

    it("does not display unread count when count is 0", () => {
      const sections = createMockSections();
      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
        />,
      );

      // Social section has 0 unread, should not show a badge with "0"
      const badges = screen.getAllByText(/^\d+$/);
      const badgeValues = badges.map((b) => b.textContent);
      expect(badgeValues).not.toContain("0");
    });

    it('displays "99+" for counts over 99', () => {
      const sections: InboxSection[] = [
        {
          id: "overflow",
          name: "Overflow",
          icon: "inbox",
          color: "#f59e0b",
          unreadCount: 150,
          isVisible: true,
        },
      ];

      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
        />,
      );

      expect(screen.getByText("99+")).toBeInTheDocument();
    });
  });

  describe("tab switching", () => {
    it("calls onSectionChange with section id when clicking a section", async () => {
      const user = userEvent.setup();
      const sections = createMockSections();
      const onSectionChange = vi.fn();

      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={onSectionChange}
        />,
      );

      await user.click(screen.getByText("Priority"));
      expect(onSectionChange).toHaveBeenCalledWith("priority");
    });

    it('calls onSectionChange with null when clicking "All Inbox"', async () => {
      const user = userEvent.setup();
      const sections = createMockSections();
      const onSectionChange = vi.fn();

      render(
        <SplitInboxTabs
          sections={sections}
          activeSection="priority"
          onSectionChange={onSectionChange}
        />,
      );

      await user.click(screen.getByText("All"));
      expect(onSectionChange).toHaveBeenCalledWith(null);
    });

    it("handles multiple tab switches", async () => {
      const user = userEvent.setup();
      const sections = createMockSections();
      const onSectionChange = vi.fn();

      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={onSectionChange}
        />,
      );

      await user.click(screen.getByText("Priority"));
      await user.click(screen.getByText("Newsletters"));
      await user.click(screen.getByText("Social"));
      await user.click(screen.getByText("All"));

      expect(onSectionChange).toHaveBeenCalledTimes(4);
      expect(onSectionChange).toHaveBeenNthCalledWith(1, "priority");
      expect(onSectionChange).toHaveBeenNthCalledWith(2, "newsletters");
      expect(onSectionChange).toHaveBeenNthCalledWith(3, "social");
      expect(onSectionChange).toHaveBeenNthCalledWith(4, null);
    });
  });

  describe("active tab styling", () => {
    it('applies active styles to "All" tab when activeSection is null', () => {
      const sections = createMockSections();
      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
        />,
      );

      const allButton = screen.getByText("All").closest("button");
      expect(allButton).toHaveClass("text-brand-600", "dark:text-brand-300");
    });

    it("applies active styles to selected section tab", () => {
      const sections = createMockSections();
      render(
        <SplitInboxTabs
          sections={sections}
          activeSection="priority"
          onSectionChange={vi.fn()}
        />,
      );

      const priorityButton = screen.getByText("Priority").closest("button");
      expect(priorityButton).toHaveClass("text-foreground");
    });

    it("applies inactive styles to non-selected tabs", () => {
      const sections = createMockSections();
      render(
        <SplitInboxTabs
          sections={sections}
          activeSection="priority"
          onSectionChange={vi.fn()}
        />,
      );

      const newslettersButton = screen
        .getByText("Newsletters")
        .closest("button");
      expect(newslettersButton).toHaveClass("text-muted-foreground");
    });

    it("sits on the theme surface with theme colours only", () => {
      const sections = createMockSections();
      render(
        <SplitInboxTabs
          sections={sections}
          activeSection="priority"
          onSectionChange={vi.fn()}
          onAddSection={vi.fn()}
        />,
      );

      const bar = screen.getByText("All").closest("button")?.parentElement;
      expect(bar).toHaveClass("bg-background/80", "border-border");
      expect(bar?.outerHTML).not.toMatch(/zinc-|text-white/);
    });
  });

  describe("onClick handlers", () => {
    it("calls onAddSection when add button is clicked", async () => {
      const user = userEvent.setup();
      const sections = createMockSections();
      const onAddSection = vi.fn();

      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
          onAddSection={onAddSection}
        />,
      );

      await user.click(screen.getByLabelText("Add Section"));
      expect(onAddSection).toHaveBeenCalledTimes(1);
    });
  });

  describe("visibility", () => {
    it("only renders visible sections", () => {
      const sections: InboxSection[] = [
        ...createMockSections(),
        {
          id: "hidden",
          name: "Hidden Section",
          icon: "inbox",
          color: "#666666",
          isVisible: false,
        },
      ];

      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
        />,
      );

      expect(screen.queryByText("Hidden Section")).not.toBeInTheDocument();
    });

    it("renders sections where isVisible is undefined as visible", () => {
      const sections: InboxSection[] = [
        {
          id: "no-visibility-set",
          name: "No Visibility Set",
          icon: "inbox",
          color: "#666666",
          // isVisible is not set
        },
      ];

      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
        />,
      );

      expect(screen.getByText("No Visibility Set")).toBeInTheDocument();
    });
  });

  describe("empty state", () => {
    it('renders only "All Inbox" tab when no sections provided', () => {
      render(
        <SplitInboxTabs
          sections={[]}
          activeSection={null}
          onSectionChange={vi.fn()}
        />,
      );

      expect(screen.getByText("All")).toBeInTheDocument();
      // Only the All tab button should be present
      const buttons = screen.getAllByRole("button");
      expect(buttons.length).toBe(1);
    });

    it('renders "All Inbox" tab and add button when no sections but onAddSection provided', () => {
      render(
        <SplitInboxTabs
          sections={[]}
          activeSection={null}
          onSectionChange={vi.fn()}
          onAddSection={vi.fn()}
        />,
      );

      expect(screen.getByText("All")).toBeInTheDocument();
      expect(screen.getByLabelText("Add Section")).toBeInTheDocument();
    });
  });

  describe("custom tab configuration", () => {
    it("renders sections with different icons", () => {
      const sections: InboxSection[] = [
        {
          id: "1",
          name: "Star",
          icon: "star",
          color: "#f59e0b",
          isVisible: true,
        },
        {
          id: "2",
          name: "Mail",
          icon: "mail",
          color: "#3b82f6",
          isVisible: true,
        },
        {
          id: "3",
          name: "Users",
          icon: "users",
          color: "#10b981",
          isVisible: true,
        },
        {
          id: "4",
          name: "Chat",
          icon: "message-circle",
          color: "#8b5cf6",
          isVisible: true,
        },
        {
          id: "5",
          name: "Default",
          icon: "inbox",
          color: "#64748b",
          isVisible: true,
        },
      ];

      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
        />,
      );

      expect(screen.getByText("Star")).toBeInTheDocument();
      expect(screen.getByText("Mail")).toBeInTheDocument();
      expect(screen.getByText("Users")).toBeInTheDocument();
      expect(screen.getByText("Chat")).toBeInTheDocument();
      expect(screen.getByText("Default")).toBeInTheDocument();
    });

    it("renders sections with custom colors", () => {
      const sections: InboxSection[] = [
        {
          id: "custom",
          name: "Custom Color",
          icon: "star",
          color: "#ff00ff",
          isVisible: true,
        },
      ];

      render(
        <SplitInboxTabs
          sections={sections}
          activeSection="custom"
          onSectionChange={vi.fn()}
        />,
      );

      const customButton = screen.getByText("Custom Color").closest("button");
      expect(customButton).toHaveStyle({ backgroundColor: "#ff00ff20" });
      expect(customButton).toHaveStyle({ color: "#ff00ff" });
    });

    it("handles unknown icon gracefully by falling back to inbox icon", () => {
      const sections: InboxSection[] = [
        {
          id: "unknown",
          name: "Unknown Icon",
          icon: "nonexistent-icon",
          color: "#666666",
          isVisible: true,
        },
      ];

      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
        />,
      );

      // Should still render the section with the fallback Inbox icon
      expect(screen.getByText("Unknown Icon")).toBeInTheDocument();
    });
  });

  describe("section reordering", () => {
    it("renders reorder group", () => {
      const sections = createMockSections();
      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
          onReorder={vi.fn()}
        />,
      );

      expect(screen.getByTestId("reorder-group")).toBeInTheDocument();
    });

    it("renders reorder items for each visible section", () => {
      const sections = createMockSections();
      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
          onReorder={vi.fn()}
        />,
      );

      expect(screen.getByTestId("reorder-item-priority")).toBeInTheDocument();
      expect(
        screen.getByTestId("reorder-item-newsletters"),
      ).toBeInTheDocument();
      expect(screen.getByTestId("reorder-item-social")).toBeInTheDocument();
    });
  });

  describe("accessibility", () => {
    it("has aria-label on add section button", () => {
      const sections = createMockSections();
      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
          onAddSection={vi.fn()}
        />,
      );

      const addButton = screen.getByLabelText("Add Section");
      expect(addButton).toHaveAttribute("aria-label", "Add Section");
    });

    it("icons have aria-hidden attribute", () => {
      const sections = createMockSections();
      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
        />,
      );

      const hiddenElements = document.querySelectorAll('[aria-hidden="true"]');
      expect(hiddenElements.length).toBeGreaterThan(0);
    });

    it("tab buttons are focusable", () => {
      const sections = createMockSections();
      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
        />,
      );

      const allButton = screen.getByText("All").closest("button");
      const priorityButton = screen.getByText("Priority").closest("button");

      expect(allButton?.tagName).toBe("BUTTON");
      expect(priorityButton?.tagName).toBe("BUTTON");
    });
  });

  describe("keyboard navigation", () => {
    it("can trigger tab click with Enter key", async () => {
      const user = userEvent.setup();
      const sections = createMockSections();
      const onSectionChange = vi.fn();

      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={onSectionChange}
        />,
      );

      const priorityButton = screen.getByText("Priority").closest("button")!;
      priorityButton.focus();
      await user.keyboard("{Enter}");

      expect(onSectionChange).toHaveBeenCalledWith("priority");
    });

    it("can trigger tab click with Space key", async () => {
      const user = userEvent.setup();
      const sections = createMockSections();
      const onSectionChange = vi.fn();

      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={onSectionChange}
        />,
      );

      const allButton = screen.getByText("All").closest("button")!;
      allButton.focus();
      await user.keyboard(" ");

      expect(onSectionChange).toHaveBeenCalledWith(null);
    });

    it("tabs are keyboard navigable with Tab key", async () => {
      const user = userEvent.setup();
      const sections = createMockSections();

      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
          onAddSection={vi.fn()}
        />,
      );

      // Start tabbing through the component
      await user.tab();
      const allButton = screen.getByText("All").closest("button");
      expect(allButton).toHaveFocus();
    });
  });

  describe("dropdown menu actions", () => {
    it("renders dropdown menus for sections", () => {
      const sections = createMockSections();
      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
          onEditSection={vi.fn()}
          onToggleVisibility={vi.fn()}
          onDeleteSection={vi.fn()}
        />,
      );

      // Each section should have a dropdown menu
      const dropdownMenus = screen.getAllByTestId("dropdown-menu");
      expect(dropdownMenus.length).toBe(3); // 3 visible sections
    });

    it("renders edit option when onEditSection is provided", () => {
      const sections = createMockSections();
      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
          onEditSection={vi.fn()}
        />,
      );

      // Each section should have an edit option
      const editButtons = screen.getAllByText("Edit");
      expect(editButtons.length).toBe(3); // 3 visible sections
    });

    it("renders hide option when onToggleVisibility is provided", () => {
      const sections = createMockSections();
      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
          onToggleVisibility={vi.fn()}
        />,
      );

      const hideButtons = screen.getAllByText("Hide");
      expect(hideButtons.length).toBe(3); // 3 visible sections
    });

    it("renders delete option for non-default sections when onDeleteSection is provided", () => {
      const sections = createMockSections();
      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
          onDeleteSection={vi.fn()}
        />,
      );

      // Only non-default sections should have delete option
      // Priority is isDefault: true, so should have 2 delete buttons (newsletters, social)
      const deleteButtons = screen.getAllByText("Delete");
      expect(deleteButtons.length).toBe(2);
    });

    it("does not render delete option for default sections", () => {
      const sections: InboxSection[] = [
        {
          id: "default-only",
          name: "Default Only",
          icon: "inbox",
          color: "#666666",
          isDefault: true,
          isVisible: true,
        },
      ];

      render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
          onDeleteSection={vi.fn()}
        />,
      );

      const deleteButtons = screen.queryAllByRole("menuitem", {
        name: /Delete/i,
      });
      expect(deleteButtons.length).toBe(0);
    });
  });

  describe("base styles", () => {
    it("applies base container styles", () => {
      const sections = createMockSections();
      const { container } = render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
        />,
      );

      // Find the main container div with flex styles
      const rootElement = container.querySelector(".flex.items-center.gap-1");
      expect(rootElement).toBeInTheDocument();
    });

    it("has overflow-x-auto for horizontal scrolling", () => {
      const sections = createMockSections();
      const { container } = render(
        <SplitInboxTabs
          sections={sections}
          activeSection={null}
          onSectionChange={vi.fn()}
        />,
      );

      const rootElement = container.querySelector(".overflow-x-auto");
      expect(rootElement).toBeInTheDocument();
    });
  });
});

describe("useSplitInbox hook", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn();
  });

  it("initializes with empty sections and loading state", () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ sections: [] }),
    });

    const { result } = renderHook(() => useSplitInbox());

    expect(result.current.sections).toEqual([]);
    expect(result.current.isLoading).toBe(true);
    expect(result.current.activeSection).toBe(null);
  });

  it("provides setActiveSection function", () => {
    const { result } = renderHook(() => useSplitInbox());

    act(() => {
      result.current.setActiveSection("test-section");
    });

    expect(result.current.activeSection).toBe("test-section");
  });

  it("provides fetchSections function", async () => {
    const mockSections = createMockSections();
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ sections: mockSections }),
    });

    const { result } = renderHook(() => useSplitInbox());

    await act(async () => {
      await result.current.fetchSections();
    });

    await waitFor(() => {
      expect(result.current.sections).toEqual(mockSections);
      expect(result.current.isLoading).toBe(false);
    });
  });

  it("handles fetchSections error gracefully", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    (global.fetch as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
      new Error("Network error"),
    );

    const { result } = renderHook(() => useSplitInbox());

    await act(async () => {
      await result.current.fetchSections();
    });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(consoleSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it("provides reorderSections function", async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({}),
    });

    const { result } = renderHook(() => useSplitInbox());

    const newOrder = createMockSections().reverse();

    await act(async () => {
      await result.current.reorderSections(newOrder);
    });

    expect(result.current.sections).toEqual(newOrder);
  });

  it("provides toggleVisibility function", async () => {
    const mockSections = createMockSections();
    (global.fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ sections: mockSections }),
      })
      .mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({}),
      });

    const { result } = renderHook(() => useSplitInbox());

    await act(async () => {
      await result.current.fetchSections();
    });

    await act(async () => {
      await result.current.toggleVisibility("priority");
    });

    await waitFor(() => {
      const section = result.current.sections.find((s) => s.id === "priority");
      expect(section?.isVisible).toBe(false);
    });
  });

  it("provides deleteSection function", async () => {
    const mockSections = createMockSections();
    (global.fetch as ReturnType<typeof vi.fn>)
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ sections: mockSections }),
      })
      .mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({}),
      });

    const { result } = renderHook(() => useSplitInbox());

    await act(async () => {
      await result.current.fetchSections();
    });

    await act(async () => {
      await result.current.deleteSection("priority");
    });

    await waitFor(() => {
      const section = result.current.sections.find((s) => s.id === "priority");
      expect(section).toBeUndefined();
    });
  });

  it("provides initializeSections function", async () => {
    const mockSections = createMockSections();
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ sections: mockSections }),
    });

    const { result } = renderHook(() => useSplitInbox());

    await act(async () => {
      await result.current.initializeSections();
    });

    await waitFor(() => {
      expect(result.current.sections).toEqual(mockSections);
    });

    expect(global.fetch).toHaveBeenCalledWith(
      "/api/inbox/sections/initialize",
      {
        method: "POST",
      },
    );
  });
});
