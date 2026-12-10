import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AppShell } from "../app-shell";
import type { PendingAction } from "../agent-bar";

// Type for the useElectron hook return value
interface UseElectronReturn {
  isElectron: boolean;
  platform: "darwin" | "win32" | "linux" | null;
  appVersion: string | null;
  api: unknown;
}

// ═══════════════════════════════════════════════════════════════════════════
// MOCKS
// ═══════════════════════════════════════════════════════════════════════════

// Mock ResizeObserver for Radix UI components
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;

// Mock next-themes
const mockSetTheme = vi.fn();
vi.mock("next-themes", () => ({
  useTheme: () => ({
    setTheme: mockSetTheme,
    resolvedTheme: "light",
    theme: "light",
  }),
}));

// Mock next-auth/react
const mockSignOut = vi.fn();
const mockSession = {
  user: {
    id: "user-123",
    name: "Test User",
    email: "test@example.com",
    image: "https://example.com/avatar.jpg",
  },
};

vi.mock("next-auth/react", () => ({
  useSession: () => ({
    data: mockSession,
    status: "authenticated",
  }),
  signOut: (options?: { callbackUrl?: string }) => mockSignOut(options),
}));

// Mock use-electron hook
const mockUseElectron = vi.fn(
  (): UseElectronReturn => ({
    isElectron: false,
    platform: null,
    appVersion: null,
    api: null,
  }),
);

vi.mock("@/hooks/use-electron", () => ({
  useElectron: () => mockUseElectron(),
}));

// Mock focus-mode context
const mockToggleFocusMode = vi.fn();
vi.mock("@/contexts/focus-mode-context", () => ({
  useFocusMode: () => ({
    isFocusMode: false,
    toggleFocusMode: mockToggleFocusMode,
    setFocusMode: vi.fn(),
    isSyncing: false,
  }),
}));

// Mock i18n
const mockTranslations: Record<string, string> = {
  "common.appName": "AppMeee",
  "common.search": "Search",
  "common.menu": "Menu",
  "common.notifications": "Notifications",
  "common.commandPalette": "Command Palette",
  "common.toggleTheme": "Toggle theme",
  "common.focusMode": "Focus Mode",
  "common.enterFocusMode": "Enter Focus Mode",
  "common.exitFocusMode": "Exit Focus Mode",
  "common.settings": "Settings",
  "common.addChannel": "Add Channel",
  "common.signOut": "Sign Out",
  "accessibility.searchAndCommands": "Search messages and run commands",
  "agent.title": "Agent",
  "agent.active": "Agent Active",
  "agent.idle": "Agent Idle",
  "agent.processing": "Processing...",
  "agent.actionReady": "action ready",
  "agent.actionsReady": "actions ready",
  "agent.review": "Review",
  "agent.approveAll": "Approve All",
  "agent.reject": "Reject",
  "navigation.home": "Home",
  "navigation.allMessages": "All Messages",
  "navigation.inbox": "Inbox",
  "navigation.mobile": "Mobile navigation",
};

vi.mock("@/lib/i18n", () => ({
  useTranslation: () => ({
    t: (key: string) => mockTranslations[key] || key,
    dictionary: {},
  }),
}));

// Mock Header component
vi.mock("../header", () => ({
  Header: ({
    className,
    title,
    subtitle,
    agentActive,
    agentProcessing,
    pendingActionsCount,
    onSearchClick,
    onCommandPaletteClick,
    onAgentClick,
    onNotificationsClick,
    onOpenNotificationSettings,
    onSelectNotification,
    onOpenFullCalendar,
    onOpenFullContacts,
    onSelectContact,
  }: {
    className?: string;
    title?: string;
    subtitle?: string;
    agentActive?: boolean;
    agentProcessing?: boolean;
    pendingActionsCount?: number;
    onSearchClick?: () => void;
    onCommandPaletteClick?: () => void;
    onAgentClick?: () => void;
    onNotificationsClick?: () => void;
    onOpenNotificationSettings?: () => void;
    onSelectNotification?: (notification: {
      id: string;
      conversationId?: string;
    }) => void;
    onOpenFullCalendar?: () => void;
    onOpenFullContacts?: () => void;
    onSelectContact?: (contact: unknown) => void;
  }) => (
    <header
      role="banner"
      data-testid="app-shell-header"
      className={className}
      data-agent-active={agentActive}
      data-agent-processing={agentProcessing}
      data-pending-actions={pendingActionsCount}
    >
      {title && <h1 data-testid="header-title">{title}</h1>}
      {subtitle && <span data-testid="header-subtitle">{subtitle}</span>}
      <button data-testid="search-button" onClick={onSearchClick}>
        Search
      </button>
      <button
        data-testid="command-palette-button"
        onClick={onCommandPaletteClick}
      >
        Command
      </button>
      <button data-testid="agent-button" onClick={onAgentClick}>
        Agent
      </button>
      <button data-testid="notifications-button" onClick={onNotificationsClick}>
        Notifications
      </button>
      <button
        data-testid="notification-settings-button"
        onClick={onOpenNotificationSettings}
      >
        Notification Settings
      </button>
      <button
        data-testid="select-notification-button"
        onClick={() => onSelectNotification?.({ id: "test-notification" })}
      >
        Select Notification
      </button>
      <button data-testid="calendar-button" onClick={onOpenFullCalendar}>
        Calendar
      </button>
      <button data-testid="contacts-button" onClick={onOpenFullContacts}>
        Contacts
      </button>
      <button
        data-testid="select-contact-button"
        onClick={() => onSelectContact?.({ id: "test-contact", name: "Test" })}
      >
        Select Contact
      </button>
    </header>
  ),
}));

// Mock NavRail component
vi.mock("../channel-sidebar", () => ({
  Sidebar: ({
    className,
    selectedChannel,
    channelCounts,
    channelConnected,
    agentActive,
    onChannelSelect,
    onSettingsClick,
    onAddChannelClick,
    onAgentClick,
  }: {
    className?: string;
    selectedChannel?: string;
    channelCounts?: Record<string, number>;
    channelConnected?: Record<string, boolean>;
    agentActive?: boolean;
    onChannelSelect?: (channelId: string) => void;
    onSettingsClick?: () => void;
    onAddChannelClick?: () => void;
    onAgentClick?: () => void;
  }) => (
    <nav
      role="navigation"
      aria-label="Main"
      data-testid="app-shell-nav-rail"
      className={className}
      data-selected-channel={selectedChannel}
      data-agent-active={agentActive}
      data-channel-counts={JSON.stringify(channelCounts)}
      data-channel-connected={JSON.stringify(channelConnected)}
    >
      <button
        data-testid="nav-channel-select"
        onClick={() => onChannelSelect?.("gmail")}
      >
        Gmail
      </button>
      <button data-testid="nav-settings" onClick={onSettingsClick}>
        Settings
      </button>
      <button data-testid="nav-add-channel" onClick={onAddChannelClick}>
        Add Channel
      </button>
      <button data-testid="nav-agent" onClick={onAgentClick}>
        Agent
      </button>
    </nav>
  ),
}));

// Mock MobileNav component
vi.mock("../mobile-nav", () => ({
  MobileNav: ({
    className,
    activeTab,
    selectedChannel,
    agentActive,
    pendingActionsCount,
    onTabChange,
    onChannelSelect,
  }: {
    className?: string;
    activeTab?: string;
    selectedChannel?: string;
    agentActive?: boolean;
    pendingActionsCount?: number;
    onTabChange?: (tab: string) => void;
    onChannelSelect?: (channelId: string) => void;
  }) => (
    <nav
      role="navigation"
      aria-label="Mobile navigation"
      data-testid="app-shell-mobile-nav"
      className={className}
      data-active-tab={activeTab}
      data-selected-channel={selectedChannel}
      data-agent-active={agentActive}
      data-pending-actions={pendingActionsCount}
    >
      <button
        data-testid="mobile-tab-inbox"
        onClick={() => onTabChange?.("inbox")}
      >
        Inbox
      </button>
      <button
        data-testid="mobile-tab-agent"
        onClick={() => onTabChange?.("agent")}
      >
        Agent
      </button>
      <button
        data-testid="mobile-channel-select"
        onClick={() => onChannelSelect?.("discord")}
      >
        Discord
      </button>
    </nav>
  ),
}));

// Mock AgentBar component
vi.mock("../agent-bar", () => ({
  AgentBar: ({
    className,
    pendingActions,
    isProcessing,
    onReview,
    onApproveAll,
    onDismiss,
  }: {
    className?: string;
    pendingActions?: PendingAction[];
    isProcessing?: boolean;
    onReview?: () => void;
    onApproveAll?: () => void;
    onDismiss?: () => void;
  }) => {
    const count = pendingActions?.length || 0;
    if (count === 0 && !isProcessing) return null;
    return (
      <div
        role="region"
        aria-label="Agent actions"
        data-testid="app-shell-agent-bar"
        className={className}
        data-pending-count={count}
        data-is-processing={isProcessing}
      >
        <span data-testid="agent-bar-count">{count} actions ready</span>
        <button data-testid="agent-review" onClick={onReview}>
          Review
        </button>
        <button data-testid="agent-approve-all" onClick={onApproveAll}>
          Approve All
        </button>
        <button data-testid="agent-dismiss" onClick={onDismiss}>
          Dismiss
        </button>
      </div>
    );
  },
}));

// Mock KeyboardShortcutsDialog component
vi.mock("@/components/ui/keyboard-shortcuts-dialog", () => ({
  KeyboardShortcutsDialog: () => (
    <div data-testid="keyboard-shortcuts-dialog">Keyboard Shortcuts</div>
  ),
}));

// Mock framer-motion AnimatePresence
vi.mock("framer-motion", async () => {
  const actual = await vi.importActual("framer-motion");
  return {
    ...actual,
    AnimatePresence: ({ children }: { children: React.ReactNode }) => (
      <>{children}</>
    ),
    motion: {
      div: ({
        children,
        className,
        ...props
      }: React.HTMLAttributes<HTMLDivElement>) => (
        <div className={className} {...props}>
          {children}
        </div>
      ),
    },
  };
});

// ═══════════════════════════════════════════════════════════════════════════
// TEST SUITES
// ═══════════════════════════════════════════════════════════════════════════

describe("AppShell", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseElectron.mockReturnValue({
      isElectron: false,
      platform: null,
      appVersion: null,
      api: null,
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // RENDERING TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("rendering", () => {
    it("renders without crashing", () => {
      render(<AppShell>Content</AppShell>);
      expect(screen.getByText("Content")).toBeInTheDocument();
    });

    it("renders children content", () => {
      render(
        <AppShell>
          <div data-testid="child-content">Test Child Content</div>
        </AppShell>,
      );
      expect(screen.getByTestId("child-content")).toBeInTheDocument();
      expect(screen.getByText("Test Child Content")).toBeInTheDocument();
    });

    it("renders multiple children", () => {
      render(
        <AppShell>
          <div data-testid="child-1">Child 1</div>
          <div data-testid="child-2">Child 2</div>
          <div data-testid="child-3">Child 3</div>
        </AppShell>,
      );
      expect(screen.getByTestId("child-1")).toBeInTheDocument();
      expect(screen.getByTestId("child-2")).toBeInTheDocument();
      expect(screen.getByTestId("child-3")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      const { container } = render(
        <AppShell className="custom-app-shell-class">Content</AppShell>,
      );
      const shellContainer = container.firstChild as HTMLElement;
      expect(shellContainer).toHaveClass("custom-app-shell-class");
    });

    it("applies base styling classes", () => {
      const { container } = render(<AppShell>Content</AppShell>);
      const shellContainer = container.firstChild as HTMLElement;
      expect(shellContainer).toHaveClass("flex");
      expect(shellContainer).toHaveClass("flex-col");
      expect(shellContainer).toHaveClass("h-dvh");
      expect(shellContainer).toHaveClass("w-full");
      expect(shellContainer).toHaveClass("overflow-hidden");
    });

    it("applies background styling classes", () => {
      const { container } = render(<AppShell>Content</AppShell>);
      const shellContainer = container.firstChild as HTMLElement;
      expect(shellContainer).toHaveClass("bg-background");
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // LAYOUT STRUCTURE TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("layout structure", () => {
    it("renders header component", () => {
      render(<AppShell>Content</AppShell>);
      expect(screen.getByTestId("app-shell-header")).toBeInTheDocument();
    });

    it("renders nav rail (sidebar) component", () => {
      render(<AppShell>Content</AppShell>);
      expect(screen.getByTestId("app-shell-nav-rail")).toBeInTheDocument();
    });

    it("renders mobile nav component", () => {
      render(<AppShell>Content</AppShell>);
      expect(screen.getByTestId("app-shell-mobile-nav")).toBeInTheDocument();
    });

    it("renders main content area", () => {
      render(<AppShell>Content</AppShell>);
      const main = screen.getByRole("main");
      expect(main).toBeInTheDocument();
    });

    it("renders keyboard shortcuts dialog", () => {
      render(<AppShell>Content</AppShell>);
      expect(
        screen.getByTestId("keyboard-shortcuts-dialog"),
      ).toBeInTheDocument();
    });

    it("does not render agent bar when no pending actions", () => {
      render(<AppShell pendingActions={[]}>Content</AppShell>);
      expect(
        screen.queryByTestId("app-shell-agent-bar"),
      ).not.toBeInTheDocument();
    });

    it("renders agent bar when pending actions exist", () => {
      const pendingActions: PendingAction[] = [
        { id: "1", type: "reply", title: "Reply to John" },
      ];
      render(<AppShell pendingActions={pendingActions}>Content</AppShell>);
      expect(screen.getByTestId("app-shell-agent-bar")).toBeInTheDocument();
    });

    it("renders the agent banner between the header and the panes", () => {
      const pendingActions: PendingAction[] = [
        { id: "1", type: "reply", title: "Reply to John" },
      ];
      render(<AppShell pendingActions={pendingActions}>Content</AppShell>);
      const header = screen.getByTestId("app-shell-header");
      const banner = screen.getByTestId("app-shell-agent-bar");
      const main = screen.getByRole("main");
      const following = Node.DOCUMENT_POSITION_FOLLOWING;

      expect(header.compareDocumentPosition(banner) & following).toBeTruthy();
      expect(banner.compareDocumentPosition(main) & following).toBeTruthy();
      expect(main).not.toContainElement(banner);
      expect(banner.parentElement).toBe(main.parentElement);
      expect(banner.parentElement).toHaveClass("flex", "flex-col", "min-w-0", "flex-1");
      expect(banner.parentElement).not.toContainElement(
        screen.getByTestId("app-shell-nav-rail"),
      );
    });

    it("renders components in correct order (header first, then main content area)", () => {
      const { container } = render(<AppShell>Content</AppShell>);
      const children = Array.from(container.firstChild?.childNodes || []);

      // First child should be header
      expect(children[0]).toBe(screen.getByTestId("app-shell-header"));

      // Main content should be within the layout
      expect(screen.getByRole("main")).toBeInTheDocument();
    });

    it("places children inside main content area", () => {
      render(
        <AppShell>
          <div data-testid="inner-content">Inner Content</div>
        </AppShell>,
      );
      const main = screen.getByRole("main");
      expect(within(main).getByTestId("inner-content")).toBeInTheDocument();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // HEADER INTEGRATION TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("header integration", () => {
    it("passes headerTitle to Header component", () => {
      render(<AppShell headerTitle="My Inbox">Content</AppShell>);
      expect(screen.getByTestId("header-title")).toHaveTextContent("My Inbox");
    });

    it("passes headerSubtitle to Header component", () => {
      render(
        <AppShell headerTitle="Inbox" headerSubtitle="5 unread messages">
          Content
        </AppShell>,
      );
      expect(screen.getByTestId("header-subtitle")).toHaveTextContent(
        "5 unread messages",
      );
    });

    it("passes agentActive to Header component", () => {
      render(<AppShell agentActive={true}>Content</AppShell>);
      const header = screen.getByTestId("app-shell-header");
      expect(header).toHaveAttribute("data-agent-active", "true");
    });

    it("passes agentProcessing to Header component", () => {
      render(<AppShell agentProcessing={true}>Content</AppShell>);
      const header = screen.getByTestId("app-shell-header");
      expect(header).toHaveAttribute("data-agent-processing", "true");
    });

    it("passes pendingActionsCount to Header component", () => {
      const pendingActions: PendingAction[] = [
        { id: "1", type: "reply", title: "Reply 1" },
        { id: "2", type: "archive", title: "Archive 2" },
      ];
      render(<AppShell pendingActions={pendingActions}>Content</AppShell>);
      const header = screen.getByTestId("app-shell-header");
      expect(header).toHaveAttribute("data-pending-actions", "2");
    });

    it("calls onSearchClick when Header search is clicked", async () => {
      const user = userEvent.setup();
      const handleSearchClick = vi.fn();
      render(<AppShell onSearchClick={handleSearchClick}>Content</AppShell>);

      await user.click(screen.getByTestId("search-button"));
      expect(handleSearchClick).toHaveBeenCalledTimes(1);
    });

    it("calls onCommandPaletteClick when Header command palette is clicked", async () => {
      const user = userEvent.setup();
      const handleCommandPaletteClick = vi.fn();
      render(
        <AppShell onCommandPaletteClick={handleCommandPaletteClick}>
          Content
        </AppShell>,
      );

      await user.click(screen.getByTestId("command-palette-button"));
      expect(handleCommandPaletteClick).toHaveBeenCalledTimes(1);
    });

    it("calls onAgentClick when Header agent button is clicked", async () => {
      const user = userEvent.setup();
      const handleAgentClick = vi.fn();
      render(<AppShell onAgentClick={handleAgentClick}>Content</AppShell>);

      await user.click(screen.getByTestId("agent-button"));
      expect(handleAgentClick).toHaveBeenCalledTimes(1);
    });

    it("calls onNotificationsClick when Header notifications is clicked", async () => {
      const user = userEvent.setup();
      const handleNotificationsClick = vi.fn();
      render(
        <AppShell onNotificationsClick={handleNotificationsClick}>
          Content
        </AppShell>,
      );

      await user.click(screen.getByTestId("notifications-button"));
      expect(handleNotificationsClick).toHaveBeenCalledTimes(1);
    });

    it("calls onOpenNotificationSettings when Header notification settings is clicked", async () => {
      const user = userEvent.setup();
      const handleOpenNotificationSettings = vi.fn();
      render(
        <AppShell onOpenNotificationSettings={handleOpenNotificationSettings}>
          Content
        </AppShell>,
      );

      await user.click(screen.getByTestId("notification-settings-button"));
      expect(handleOpenNotificationSettings).toHaveBeenCalledTimes(1);
    });

    it("calls onSelectNotification when Header notification is selected", async () => {
      const user = userEvent.setup();
      const handleSelectNotification = vi.fn();
      render(
        <AppShell onSelectNotification={handleSelectNotification}>
          Content
        </AppShell>,
      );

      await user.click(screen.getByTestId("select-notification-button"));
      expect(handleSelectNotification).toHaveBeenCalledWith({
        id: "test-notification",
      });
    });

    it("calls onOpenFullCalendar when Header calendar is clicked", async () => {
      const user = userEvent.setup();
      const handleOpenFullCalendar = vi.fn();
      render(
        <AppShell onOpenFullCalendar={handleOpenFullCalendar}>
          Content
        </AppShell>,
      );

      await user.click(screen.getByTestId("calendar-button"));
      expect(handleOpenFullCalendar).toHaveBeenCalledTimes(1);
    });

    it("calls onOpenFullContacts when Header contacts is clicked", async () => {
      const user = userEvent.setup();
      const handleOpenFullContacts = vi.fn();
      render(
        <AppShell onOpenFullContacts={handleOpenFullContacts}>
          Content
        </AppShell>,
      );

      await user.click(screen.getByTestId("contacts-button"));
      expect(handleOpenFullContacts).toHaveBeenCalledTimes(1);
    });

    it("calls onSelectContact when Header contact is selected", async () => {
      const user = userEvent.setup();
      const handleSelectContact = vi.fn();
      render(
        <AppShell onSelectContact={handleSelectContact}>Content</AppShell>,
      );

      await user.click(screen.getByTestId("select-contact-button"));
      expect(handleSelectContact).toHaveBeenCalledWith({
        id: "test-contact",
        name: "Test",
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // NAV RAIL (SIDEBAR) INTEGRATION TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("nav rail (sidebar) integration", () => {
    it("passes selectedChannel to NavRail component", () => {
      render(<AppShell selectedChannel="gmail">Content</AppShell>);
      const navRail = screen.getByTestId("app-shell-nav-rail");
      expect(navRail).toHaveAttribute("data-selected-channel", "gmail");
    });

    it('defaults selectedChannel to "all"', () => {
      render(<AppShell>Content</AppShell>);
      const navRail = screen.getByTestId("app-shell-nav-rail");
      expect(navRail).toHaveAttribute("data-selected-channel", "all");
    });

    it("passes channelCounts to NavRail component", () => {
      const channelCounts = { gmail: 5, slack: 3 };
      render(<AppShell channelCounts={channelCounts}>Content</AppShell>);
      const navRail = screen.getByTestId("app-shell-nav-rail");
      expect(navRail).toHaveAttribute(
        "data-channel-counts",
        JSON.stringify(channelCounts),
      );
    });

    it("passes channelConnected to NavRail component", () => {
      const channelConnected = { gmail: true, slack: false };
      render(<AppShell channelConnected={channelConnected}>Content</AppShell>);
      const navRail = screen.getByTestId("app-shell-nav-rail");
      expect(navRail).toHaveAttribute(
        "data-channel-connected",
        JSON.stringify(channelConnected),
      );
    });

    it("passes agentActive to NavRail component", () => {
      render(<AppShell agentActive={true}>Content</AppShell>);
      const navRail = screen.getByTestId("app-shell-nav-rail");
      expect(navRail).toHaveAttribute("data-agent-active", "true");
    });

    it("calls onChannelSelect when NavRail channel is clicked", async () => {
      const user = userEvent.setup();
      const handleChannelSelect = vi.fn();
      render(
        <AppShell onChannelSelect={handleChannelSelect}>Content</AppShell>,
      );

      await user.click(screen.getByTestId("nav-channel-select"));
      expect(handleChannelSelect).toHaveBeenCalledWith("gmail");
    });

    it("calls onSettingsClick when NavRail settings is clicked", async () => {
      const user = userEvent.setup();
      const handleSettingsClick = vi.fn();
      render(
        <AppShell onSettingsClick={handleSettingsClick}>Content</AppShell>,
      );

      await user.click(screen.getByTestId("nav-settings"));
      expect(handleSettingsClick).toHaveBeenCalledTimes(1);
    });

    it("calls onAddChannelClick when NavRail add channel is clicked", async () => {
      const user = userEvent.setup();
      const handleAddChannelClick = vi.fn();
      render(
        <AppShell onAddChannelClick={handleAddChannelClick}>Content</AppShell>,
      );

      await user.click(screen.getByTestId("nav-add-channel"));
      expect(handleAddChannelClick).toHaveBeenCalledTimes(1);
    });

    it("calls onAgentClick when NavRail agent is clicked", async () => {
      const user = userEvent.setup();
      const handleAgentClick = vi.fn();
      render(<AppShell onAgentClick={handleAgentClick}>Content</AppShell>);

      await user.click(screen.getByTestId("nav-agent"));
      expect(handleAgentClick).toHaveBeenCalledTimes(1);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // MOBILE NAV INTEGRATION TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("mobile nav integration", () => {
    it("passes mobileTab to MobileNav component", () => {
      render(<AppShell mobileTab="agent">Content</AppShell>);
      const mobileNav = screen.getByTestId("app-shell-mobile-nav");
      expect(mobileNav).toHaveAttribute("data-active-tab", "agent");
    });

    it('defaults mobileTab to "inbox"', () => {
      render(<AppShell>Content</AppShell>);
      const mobileNav = screen.getByTestId("app-shell-mobile-nav");
      expect(mobileNav).toHaveAttribute("data-active-tab", "inbox");
    });

    it("passes selectedChannel to MobileNav component", () => {
      render(<AppShell selectedChannel="discord">Content</AppShell>);
      const mobileNav = screen.getByTestId("app-shell-mobile-nav");
      expect(mobileNav).toHaveAttribute("data-selected-channel", "discord");
    });

    it("passes agentActive to MobileNav component", () => {
      render(<AppShell agentActive={true}>Content</AppShell>);
      const mobileNav = screen.getByTestId("app-shell-mobile-nav");
      expect(mobileNav).toHaveAttribute("data-agent-active", "true");
    });

    it("passes pendingActionsCount to MobileNav component", () => {
      const pendingActions: PendingAction[] = [
        { id: "1", type: "reply", title: "Reply 1" },
        { id: "2", type: "archive", title: "Archive 2" },
        { id: "3", type: "label", title: "Label 3" },
      ];
      render(<AppShell pendingActions={pendingActions}>Content</AppShell>);
      const mobileNav = screen.getByTestId("app-shell-mobile-nav");
      expect(mobileNav).toHaveAttribute("data-pending-actions", "3");
    });

    it("calls onMobileTabChange when MobileNav tab is clicked", async () => {
      const user = userEvent.setup();
      const handleMobileTabChange = vi.fn();
      render(
        <AppShell onMobileTabChange={handleMobileTabChange}>Content</AppShell>,
      );

      await user.click(screen.getByTestId("mobile-tab-agent"));
      expect(handleMobileTabChange).toHaveBeenCalledWith("agent");
    });

    it("calls onChannelSelect when MobileNav channel is selected", async () => {
      const user = userEvent.setup();
      const handleChannelSelect = vi.fn();
      render(
        <AppShell onChannelSelect={handleChannelSelect}>Content</AppShell>,
      );

      await user.click(screen.getByTestId("mobile-channel-select"));
      expect(handleChannelSelect).toHaveBeenCalledWith("discord");
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // AGENT BAR INTEGRATION TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("agent bar integration", () => {
    it("does not render AgentBar when pendingActions is empty", () => {
      render(<AppShell pendingActions={[]}>Content</AppShell>);
      expect(
        screen.queryByTestId("app-shell-agent-bar"),
      ).not.toBeInTheDocument();
    });

    it("renders AgentBar when pendingActions has items", () => {
      const pendingActions: PendingAction[] = [
        { id: "1", type: "reply", title: "Reply to email" },
      ];
      render(<AppShell pendingActions={pendingActions}>Content</AppShell>);
      expect(screen.getByTestId("app-shell-agent-bar")).toBeInTheDocument();
    });

    it("passes pendingActions to AgentBar component", () => {
      const pendingActions: PendingAction[] = [
        { id: "1", type: "reply", title: "Reply 1" },
        { id: "2", type: "forward", title: "Forward 2" },
      ];
      render(<AppShell pendingActions={pendingActions}>Content</AppShell>);
      const agentBar = screen.getByTestId("app-shell-agent-bar");
      expect(agentBar).toHaveAttribute("data-pending-count", "2");
    });

    it("passes agentProcessing to AgentBar component", () => {
      const pendingActions: PendingAction[] = [
        { id: "1", type: "reply", title: "Reply" },
      ];
      render(
        <AppShell pendingActions={pendingActions} agentProcessing={true}>
          Content
        </AppShell>,
      );
      const agentBar = screen.getByTestId("app-shell-agent-bar");
      expect(agentBar).toHaveAttribute("data-is-processing", "true");
    });

    it("calls onAgentReview when AgentBar review is clicked", async () => {
      const user = userEvent.setup();
      const handleAgentReview = vi.fn();
      const pendingActions: PendingAction[] = [
        { id: "1", type: "reply", title: "Reply" },
      ];
      render(
        <AppShell
          pendingActions={pendingActions}
          onAgentReview={handleAgentReview}
        >
          Content
        </AppShell>,
      );

      await user.click(screen.getByTestId("agent-review"));
      expect(handleAgentReview).toHaveBeenCalledTimes(1);
    });

    it("calls onAgentApproveAll when AgentBar approve all is clicked", async () => {
      const user = userEvent.setup();
      const handleAgentApproveAll = vi.fn();
      const pendingActions: PendingAction[] = [
        { id: "1", type: "reply", title: "Reply" },
      ];
      render(
        <AppShell
          pendingActions={pendingActions}
          onAgentApproveAll={handleAgentApproveAll}
        >
          Content
        </AppShell>,
      );

      await user.click(screen.getByTestId("agent-approve-all"));
      expect(handleAgentApproveAll).toHaveBeenCalledTimes(1);
    });

    it("calls onAgentDismiss when AgentBar dismiss is clicked", async () => {
      const user = userEvent.setup();
      const handleAgentDismiss = vi.fn();
      const pendingActions: PendingAction[] = [
        { id: "1", type: "reply", title: "Reply" },
      ];
      render(
        <AppShell
          pendingActions={pendingActions}
          onAgentDismiss={handleAgentDismiss}
        >
          Content
        </AppShell>,
      );

      await user.click(screen.getByTestId("agent-dismiss"));
      expect(handleAgentDismiss).toHaveBeenCalledTimes(1);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // MAIN CONTENT AREA TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("main content area", () => {
    it("renders main element", () => {
      render(<AppShell>Content</AppShell>);
      const main = screen.getByRole("main");
      expect(main).toBeInTheDocument();
    });

    it("applies flex-1 to main for proper sizing", () => {
      render(<AppShell>Content</AppShell>);
      const main = screen.getByRole("main");
      expect(main).toHaveClass("flex-1");
    });

    it("lays its panes out as one row so side panels sit beside the view", () => {
      render(<AppShell>Content</AppShell>);
      const main = screen.getByRole("main");
      expect(main).toHaveClass("flex", "min-w-0");
    });

    it("applies overflow-hidden to main", () => {
      render(<AppShell>Content</AppShell>);
      const main = screen.getByRole("main");
      expect(main).toHaveClass("overflow-hidden");
    });

    it("applies relative positioning to main", () => {
      render(<AppShell>Content</AppShell>);
      const main = screen.getByRole("main");
      expect(main).toHaveClass("relative");
    });

    it("applies bottom padding for mobile nav", () => {
      render(<AppShell>Content</AppShell>);
      const main = screen.getByRole("main");
      expect(main).toHaveClass("pb-[calc(3.5rem+env(safe-area-inset-bottom))]");
      expect(main).toHaveClass("lg:pb-0");
    });

    it("renders complex children in main content area", () => {
      render(
        <AppShell>
          <header>Inner Header</header>
          <section>
            <article>Article Content</article>
          </section>
          <footer>Inner Footer</footer>
        </AppShell>,
      );
      const main = screen.getByRole("main");
      expect(within(main).getByText("Inner Header")).toBeInTheDocument();
      expect(within(main).getByText("Article Content")).toBeInTheDocument();
      expect(within(main).getByText("Inner Footer")).toBeInTheDocument();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // RESPONSIVE BEHAVIOR TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("responsive behavior", () => {
    it("main content has mobile-specific bottom padding", () => {
      render(<AppShell>Content</AppShell>);
      const main = screen.getByRole("main");
      expect(main).toHaveClass("pb-[calc(3.5rem+env(safe-area-inset-bottom))]");
    });

    it("main content removes bottom padding on large screens", () => {
      render(<AppShell>Content</AppShell>);
      const main = screen.getByRole("main");
      expect(main).toHaveClass("lg:pb-0");
    });

    it("renders both desktop nav rail and mobile nav", () => {
      render(<AppShell>Content</AppShell>);
      expect(screen.getByTestId("app-shell-nav-rail")).toBeInTheDocument();
      expect(screen.getByTestId("app-shell-mobile-nav")).toBeInTheDocument();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // ELECTRON INTEGRATION TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("electron integration", () => {
    it("renders correctly when not in Electron", () => {
      mockUseElectron.mockReturnValue({
        isElectron: false,
        platform: null,
        appVersion: null,
        api: null,
      });
      render(<AppShell>Content</AppShell>);
      expect(screen.getByTestId("app-shell-header")).toBeInTheDocument();
      expect(screen.getByTestId("app-shell-header")).not.toHaveClass("pt-7");
    });

    it("adds padding-top to header for macOS Electron (traffic lights)", () => {
      mockUseElectron.mockReturnValue({
        isElectron: true,
        platform: "darwin",
        appVersion: "1.0.0",
        api: {},
      });
      render(<AppShell>Content</AppShell>);
      const header = screen.getByTestId("app-shell-header");
      // The className will contain 'pt-7' when on macOS Electron
      expect(header.className).toContain("pt-7");
    });

    it("does not add extra padding for Windows Electron", () => {
      mockUseElectron.mockReturnValue({
        isElectron: true,
        platform: "win32",
        appVersion: "1.0.0",
        api: {},
      });
      render(<AppShell>Content</AppShell>);
      const header = screen.getByTestId("app-shell-header");
      expect(header.className).not.toContain("pt-7");
    });

    it("does not add extra padding for Linux Electron", () => {
      mockUseElectron.mockReturnValue({
        isElectron: true,
        platform: "linux",
        appVersion: "1.0.0",
        api: {},
      });
      render(<AppShell>Content</AppShell>);
      const header = screen.getByTestId("app-shell-header");
      expect(header.className).not.toContain("pt-7");
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // ACCESSIBILITY TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("accessibility", () => {
    it("has proper landmark roles", () => {
      render(<AppShell>Content</AppShell>);

      // Header (banner)
      expect(screen.getByRole("banner")).toBeInTheDocument();

      // Main content
      expect(screen.getByRole("main")).toBeInTheDocument();

      // Navigation (there are two - desktop and mobile)
      const navigations = screen.getAllByRole("navigation");
      expect(navigations.length).toBeGreaterThanOrEqual(2);
    });

    it("nav rail has proper aria-label", () => {
      render(<AppShell>Content</AppShell>);
      const navRail = screen.getByTestId("app-shell-nav-rail");
      expect(navRail).toHaveAttribute("aria-label", "Main");
    });

    it("mobile nav has proper aria-label", () => {
      render(<AppShell>Content</AppShell>);
      const mobileNav = screen.getByTestId("app-shell-mobile-nav");
      expect(mobileNav).toHaveAttribute("aria-label", "Mobile navigation");
    });

    it("agent bar has proper aria-label when visible", () => {
      const pendingActions: PendingAction[] = [
        { id: "1", type: "reply", title: "Reply" },
      ];
      render(<AppShell pendingActions={pendingActions}>Content</AppShell>);
      const agentBar = screen.getByTestId("app-shell-agent-bar");
      expect(agentBar).toHaveAttribute("aria-label", "Agent actions");
    });

    it("main content contains children", () => {
      render(
        <AppShell>
          <div data-testid="accessible-content">Accessible Content</div>
        </AppShell>,
      );
      const main = screen.getByRole("main");
      expect(
        within(main).getByTestId("accessible-content"),
      ).toBeInTheDocument();
    });

    it("all interactive elements are keyboard accessible", async () => {
      const user = userEvent.setup();
      render(<AppShell>Content</AppShell>);

      // Tab through the interface
      await user.tab();
      expect(document.activeElement).not.toBe(document.body);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // LOADING STATES TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("loading states", () => {
    it("passes agentProcessing state to child components", () => {
      const pendingActions: PendingAction[] = [
        { id: "1", type: "reply", title: "Reply" },
      ];
      render(
        <AppShell agentProcessing={true} pendingActions={pendingActions}>
          Content
        </AppShell>,
      );

      // Check header gets processing state
      const header = screen.getByTestId("app-shell-header");
      expect(header).toHaveAttribute("data-agent-processing", "true");

      // Check agent bar gets processing state
      const agentBar = screen.getByTestId("app-shell-agent-bar");
      expect(agentBar).toHaveAttribute("data-is-processing", "true");
    });

    it("renders children during processing state", () => {
      render(
        <AppShell agentProcessing={true}>
          <div data-testid="content-during-loading">Loading Content</div>
        </AppShell>,
      );
      expect(screen.getByTestId("content-during-loading")).toBeInTheDocument();
    });

    it("all child components remain interactive during processing", async () => {
      const user = userEvent.setup();
      const handleSearchClick = vi.fn();
      const handleChannelSelect = vi.fn();

      render(
        <AppShell
          agentProcessing={true}
          onSearchClick={handleSearchClick}
          onChannelSelect={handleChannelSelect}
        >
          Content
        </AppShell>,
      );

      await user.click(screen.getByTestId("search-button"));
      expect(handleSearchClick).toHaveBeenCalled();

      await user.click(screen.getByTestId("nav-channel-select"));
      expect(handleChannelSelect).toHaveBeenCalled();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // DEFAULT PROPS TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("default props", () => {
    it('defaults selectedChannel to "all"', () => {
      render(<AppShell>Content</AppShell>);
      const navRail = screen.getByTestId("app-shell-nav-rail");
      expect(navRail).toHaveAttribute("data-selected-channel", "all");
    });

    it("defaults channelCounts to empty object", () => {
      render(<AppShell>Content</AppShell>);
      const navRail = screen.getByTestId("app-shell-nav-rail");
      expect(navRail).toHaveAttribute("data-channel-counts", "{}");
    });

    it("defaults channelConnected to empty object", () => {
      render(<AppShell>Content</AppShell>);
      const navRail = screen.getByTestId("app-shell-nav-rail");
      expect(navRail).toHaveAttribute("data-channel-connected", "{}");
    });

    it('defaults mobileTab to "inbox"', () => {
      render(<AppShell>Content</AppShell>);
      const mobileNav = screen.getByTestId("app-shell-mobile-nav");
      expect(mobileNav).toHaveAttribute("data-active-tab", "inbox");
    });

    it("defaults agentActive to false", () => {
      render(<AppShell>Content</AppShell>);
      const header = screen.getByTestId("app-shell-header");
      expect(header).toHaveAttribute("data-agent-active", "false");
    });

    it("defaults agentProcessing to false", () => {
      render(<AppShell>Content</AppShell>);
      const header = screen.getByTestId("app-shell-header");
      expect(header).toHaveAttribute("data-agent-processing", "false");
    });

    it("defaults pendingActions to empty array", () => {
      render(<AppShell>Content</AppShell>);
      const header = screen.getByTestId("app-shell-header");
      expect(header).toHaveAttribute("data-pending-actions", "0");
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // EDGE CASES TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("edge cases", () => {
    it("handles undefined callback props gracefully", async () => {
      const user = userEvent.setup();
      render(<AppShell>Content</AppShell>);

      // These should not throw when clicked without handlers
      await user.click(screen.getByTestId("search-button"));
      await user.click(screen.getByTestId("nav-channel-select"));
      await user.click(screen.getByTestId("mobile-tab-inbox"));

      // Should still be rendered
      expect(screen.getByRole("main")).toBeInTheDocument();
    });

    it("handles empty children", () => {
      render(<AppShell>{null}</AppShell>);
      expect(screen.getByRole("main")).toBeInTheDocument();
    });

    it("handles undefined children", () => {
      render(<AppShell>{undefined}</AppShell>);
      expect(screen.getByRole("main")).toBeInTheDocument();
    });

    it("handles very long header title", () => {
      const longTitle = "A".repeat(100);
      render(<AppShell headerTitle={longTitle}>Content</AppShell>);
      expect(screen.getByTestId("header-title")).toHaveTextContent(longTitle);
    });

    it("handles many pending actions", () => {
      const manyActions: PendingAction[] = Array.from(
        { length: 100 },
        (_, i) => ({
          id: `action-${i}`,
          type: "reply" as const,
          title: `Action ${i}`,
        }),
      );
      render(<AppShell pendingActions={manyActions}>Content</AppShell>);
      const agentBar = screen.getByTestId("app-shell-agent-bar");
      expect(agentBar).toHaveAttribute("data-pending-count", "100");
    });

    it("handles all props being provided", () => {
      const pendingActions: PendingAction[] = [
        { id: "1", type: "reply", title: "Reply" },
      ];

      render(
        <AppShell
          className="custom-class"
          selectedChannel="gmail"
          channelCounts={{ gmail: 5, slack: 3 }}
          channelConnected={{ gmail: true }}
          mobileTab="channels"
          headerTitle="Test Title"
          headerSubtitle="Test Subtitle"
          agentActive={true}
          agentProcessing={false}
          pendingActions={pendingActions}
          onChannelSelect={vi.fn()}
          onMobileTabChange={vi.fn()}
          onSearchClick={vi.fn()}
          onCommandPaletteClick={vi.fn()}
          onSettingsClick={vi.fn()}
          onAddChannelClick={vi.fn()}
          onAgentClick={vi.fn()}
          onAgentReview={vi.fn()}
          onAgentApproveAll={vi.fn()}
          onAgentDismiss={vi.fn()}
          onNotificationsClick={vi.fn()}
          onOpenNotificationSettings={vi.fn()}
          onSelectNotification={vi.fn()}
          onOpenFullCalendar={vi.fn()}
          onOpenFullContacts={vi.fn()}
          onSelectContact={vi.fn()}
        >
          <div data-testid="all-props-content">Full Config Content</div>
        </AppShell>,
      );

      expect(screen.getByTestId("all-props-content")).toBeInTheDocument();
      expect(screen.getByTestId("app-shell-header")).toBeInTheDocument();
      expect(screen.getByTestId("app-shell-nav-rail")).toBeInTheDocument();
      expect(screen.getByTestId("app-shell-mobile-nav")).toBeInTheDocument();
      expect(screen.getByTestId("app-shell-agent-bar")).toBeInTheDocument();
    });

    it("re-renders correctly when props change", () => {
      const { rerender } = render(
        <AppShell selectedChannel="gmail">Content</AppShell>,
      );

      expect(screen.getByTestId("app-shell-nav-rail")).toHaveAttribute(
        "data-selected-channel",
        "gmail",
      );

      rerender(<AppShell selectedChannel="slack">Content</AppShell>);

      expect(screen.getByTestId("app-shell-nav-rail")).toHaveAttribute(
        "data-selected-channel",
        "slack",
      );
    });

    it("handles rapid callback invocations", async () => {
      const user = userEvent.setup();
      const handleChannelSelect = vi.fn();

      render(
        <AppShell onChannelSelect={handleChannelSelect}>Content</AppShell>,
      );

      await user.click(screen.getByTestId("nav-channel-select"));
      await user.click(screen.getByTestId("nav-channel-select"));
      await user.click(screen.getByTestId("nav-channel-select"));

      expect(handleChannelSelect).toHaveBeenCalledTimes(3);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // STYLING AND THEMING TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("styling and theming", () => {
    it("has light mode background classes", () => {
      const { container } = render(<AppShell>Content</AppShell>);
      const shellContainer = container.firstChild as HTMLElement;
      expect(shellContainer).toHaveClass("bg-background");
    });

    it("has dark mode background classes", () => {
      const { container } = render(<AppShell>Content</AppShell>);
      const shellContainer = container.firstChild as HTMLElement;
      expect(shellContainer).toHaveClass("bg-background");
    });

    it("merges custom className with base classes", () => {
      const { container } = render(
        <AppShell className="custom-bg-red-500">Content</AppShell>,
      );
      const shellContainer = container.firstChild as HTMLElement;
      expect(shellContainer).toHaveClass("custom-bg-red-500");
      expect(shellContainer).toHaveClass("flex");
      expect(shellContainer).toHaveClass("flex-col");
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // REAL-WORLD USAGE PATTERN TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("real-world usage patterns", () => {
    it("simulates typical app usage flow", async () => {
      const user = userEvent.setup();
      const handleChannelSelect = vi.fn();
      const handleSearchClick = vi.fn();
      const handleSettingsClick = vi.fn();
      const handleAgentApproveAll = vi.fn();

      const pendingActions: PendingAction[] = [
        {
          id: "1",
          type: "reply",
          title: "Reply to John",
          conversationId: "conv-1",
        },
        { id: "2", type: "archive", title: "Archive old email" },
      ];

      render(
        <AppShell
          selectedChannel="gmail"
          channelCounts={{ gmail: 10, slack: 5 }}
          channelConnected={{ gmail: true, slack: true }}
          headerTitle="Inbox"
          headerSubtitle="10 unread"
          agentActive={true}
          pendingActions={pendingActions}
          onChannelSelect={handleChannelSelect}
          onSearchClick={handleSearchClick}
          onSettingsClick={handleSettingsClick}
          onAgentApproveAll={handleAgentApproveAll}
        >
          <div data-testid="inbox-content">
            <h2>Email List</h2>
            <ul>
              <li>Email 1</li>
              <li>Email 2</li>
            </ul>
          </div>
        </AppShell>,
      );

      // Verify initial state
      expect(screen.getByTestId("header-title")).toHaveTextContent("Inbox");
      expect(screen.getByTestId("header-subtitle")).toHaveTextContent(
        "10 unread",
      );
      expect(screen.getByTestId("inbox-content")).toBeInTheDocument();
      expect(screen.getByTestId("app-shell-agent-bar")).toBeInTheDocument();

      // Simulate user interactions
      await user.click(screen.getByTestId("search-button"));
      expect(handleSearchClick).toHaveBeenCalled();

      await user.click(screen.getByTestId("nav-channel-select"));
      expect(handleChannelSelect).toHaveBeenCalled();

      await user.click(screen.getByTestId("nav-settings"));
      expect(handleSettingsClick).toHaveBeenCalled();

      await user.click(screen.getByTestId("agent-approve-all"));
      expect(handleAgentApproveAll).toHaveBeenCalled();
    });

    it("handles mobile user flow", async () => {
      const user = userEvent.setup();
      const handleMobileTabChange = vi.fn();
      const handleChannelSelect = vi.fn();

      render(
        <AppShell
          mobileTab="inbox"
          selectedChannel="all"
          onMobileTabChange={handleMobileTabChange}
          onChannelSelect={handleChannelSelect}
        >
          <div>Mobile Content</div>
        </AppShell>,
      );

      // Switch tabs
      await user.click(screen.getByTestId("mobile-tab-agent"));
      expect(handleMobileTabChange).toHaveBeenCalledWith("agent");

      // Select channel
      await user.click(screen.getByTestId("mobile-channel-select"));
      expect(handleChannelSelect).toHaveBeenCalledWith("discord");
    });

    it("handles agent workflow", async () => {
      const user = userEvent.setup();
      const handleAgentReview = vi.fn();
      const handleAgentApproveAll = vi.fn();
      const handleAgentDismiss = vi.fn();

      const pendingActions: PendingAction[] = [
        { id: "1", type: "reply", title: "Draft reply to support ticket" },
        { id: "2", type: "label", title: "Categorize as urgent" },
        { id: "3", type: "forward", title: "Forward to team lead" },
      ];

      render(
        <AppShell
          agentActive={true}
          pendingActions={pendingActions}
          onAgentReview={handleAgentReview}
          onAgentApproveAll={handleAgentApproveAll}
          onAgentDismiss={handleAgentDismiss}
        >
          <div>Agent Workflow Content</div>
        </AppShell>,
      );

      // Agent bar should show 3 actions
      expect(screen.getByTestId("agent-bar-count")).toHaveTextContent(
        "3 actions ready",
      );

      // Review actions
      await user.click(screen.getByTestId("agent-review"));
      expect(handleAgentReview).toHaveBeenCalled();

      // Approve all
      await user.click(screen.getByTestId("agent-approve-all"));
      expect(handleAgentApproveAll).toHaveBeenCalled();

      // Dismiss
      await user.click(screen.getByTestId("agent-dismiss"));
      expect(handleAgentDismiss).toHaveBeenCalled();
    });
  });
});
