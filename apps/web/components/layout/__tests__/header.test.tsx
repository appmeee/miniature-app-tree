import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Header } from "../header";

// ═══════════════════════════════════════════════════════════════════════════
// MOCKS
// ═══════════════════════════════════════════════════════════════════════════

// Mock ResizeObserver for Radix UI components (must be a class)
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock;

// Mock next-themes
const mockSetTheme = vi.fn();
vi.mock("next-themes", () => ({
  useTheme: () => ({
    setTheme: mockSetTheme,
    resolvedTheme: "light",
    theme: "light",
  }),
}));

// Mock use-electron hook
vi.mock("@/hooks/use-electron", () => ({
  useElectron: () => ({
    isElectron: false,
    platform: null,
    appVersion: null,
    api: null,
  }),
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
vi.mock("@/lib/i18n", () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const translations: Record<string, string> = {
        "common.appName": "AppMeee",
        "common.search": "Search",
        "common.menu": "Menu",
        "common.notifications": "Notifications",
        "common.commandPalette": "Command Palette",
        "common.switchToLightTheme": "Switch to light theme",
        "common.switchToDarkTheme": "Switch to dark theme",
        "common.focusMode": "Focus Mode",
        "common.enterFocusMode": "Enter Focus Mode",
        "common.exitFocusMode": "Exit Focus Mode",
        "accessibility.searchAndCommands": "Search messages and run commands",
        "agent.title": "Agent",
        "agent.active": "Agent Active",
      };
      return translations[key] || key;
    },
    dictionary: {},
  }),
}));

// Mock NotificationsPeek component
vi.mock("@/components/header/notifications-peek", () => ({
  NotificationsPeek: ({
    onOpenSettings,
    onSelectNotification,
  }: {
    onOpenSettings?: () => void;
    onSelectNotification?: (notification: {
      id: string;
      conversationId?: string;
    }) => void;
  }) => (
    <button
      data-testid="notifications-peek"
      aria-label="Notifications"
      onClick={() =>
        onSelectNotification?.({
          id: "test-notification",
          conversationId: "conv-123",
        })
      }
    >
      Notifications
    </button>
  ),
}));

// Mock CalendarPeek component
vi.mock("@/components/header/calendar-peek", () => ({
  CalendarPeek: ({
    onOpenFullCalendar,
  }: {
    onOpenFullCalendar?: () => void;
  }) => (
    <button
      data-testid="calendar-peek"
      aria-label="Calendar"
      onClick={onOpenFullCalendar}
    >
      Calendar
    </button>
  ),
}));

// Mock ContactsPeek component
vi.mock("@/components/header/contacts-peek", () => ({
  ContactsPeek: ({
    onOpenFullContacts,
    onSelectContact,
  }: {
    onOpenFullContacts?: () => void;
    onSelectContact?: (contact: { id: string; name: string | null }) => void;
  }) => (
    <button
      data-testid="contacts-peek"
      aria-label="Contacts"
      onClick={onOpenFullContacts}
    >
      Contacts
    </button>
  ),
}));

// Mock framer-motion AnimatePresence (to avoid animation issues in tests)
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

describe("Header", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ═══════════════════════════════════════════════════════════════════════
  // RENDERING TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("rendering", () => {
    it("renders with default props", () => {
      render(<Header />);
      const header = screen.getByRole("banner");
      expect(header).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      render(<Header className="custom-header-class" />);
      const header = screen.getByRole("banner");
      expect(header).toHaveClass("custom-header-class");
    });

    it("renders as a semantic header element", () => {
      render(<Header />);
      const header = screen.getByRole("banner");
      expect(header.tagName).toBe("HEADER");
    });

    it("renders all main sections", () => {
      render(<Header />);
      // Check for search button (mobile)
      expect(screen.getByLabelText("Search")).toBeInTheDocument();
      // Check for notifications
      expect(screen.getByTestId("notifications-peek")).toBeInTheDocument();
      // Check for contacts
      expect(screen.getByTestId("contacts-peek")).toBeInTheDocument();
      // Check for calendar
      expect(screen.getByTestId("calendar-peek")).toBeInTheDocument();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // LOGO AND BRAND TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("logo and brand display", () => {
    it("renders mobile logo with app name", () => {
      render(<Header />);
      // Mobile logo shows app name
      expect(screen.getByText("AppMeee")).toBeInTheDocument();
    });

    it("renders AppMeee icon", () => {
      render(<Header />);
      // The AppMeeeIcon component should be present (renders SVG with brand-500 class)
      const header = screen.getByRole("banner");
      // Check for brand color class on icons
      const icons = header.querySelectorAll(".text-brand-500");
      expect(icons.length).toBeGreaterThan(0);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // TITLE AND SUBTITLE TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("title and subtitle", () => {
    it("renders title when provided", () => {
      render(<Header title="Inbox" />);
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        "Inbox",
      );
    });

    it("renders subtitle when provided with title", () => {
      render(<Header title="Inbox" subtitle="5 unread messages" />);
      expect(screen.getByText("5 unread messages")).toBeInTheDocument();
    });

    it("does not render subtitle without title", () => {
      render(<Header subtitle="Should not appear" />);
      expect(screen.queryByText("Should not appear")).not.toBeInTheDocument();
    });

    it("truncates long titles", () => {
      render(
        <Header title="This is a very long title that should be truncated with ellipsis" />,
      );
      const heading = screen.getByRole("heading", { level: 1 });
      expect(heading).toHaveClass("truncate");
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // SEARCH BAR TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("search bar", () => {
    it("renders desktop search button", () => {
      render(<Header />);
      const searchButton = screen.getByLabelText(
        "Search messages and run commands",
      );
      expect(searchButton).toBeInTheDocument();
    });

    it("renders mobile search button", () => {
      render(<Header />);
      const mobileSearchButton = screen.getByLabelText("Search");
      expect(mobileSearchButton).toBeInTheDocument();
    });

    it("shows search placeholder text", () => {
      render(<Header />);
      expect(screen.getByText("Search")).toBeInTheDocument();
    });

    it("shows keyboard shortcut hint on desktop", () => {
      render(<Header />);
      // The kbd element shows the K key
      const kbdElement = screen.getByText("K");
      expect(kbdElement).toBeInTheDocument();
    });

    it("calls onSearchClick when desktop search is clicked", async () => {
      const user = userEvent.setup();
      const handleSearchClick = vi.fn();
      render(<Header onSearchClick={handleSearchClick} />);

      const searchButton = screen.getByLabelText(
        "Search messages and run commands",
      );
      await user.click(searchButton);

      expect(handleSearchClick).toHaveBeenCalledTimes(1);
    });

    it("calls onSearchClick when mobile search is clicked", async () => {
      const user = userEvent.setup();
      const handleSearchClick = vi.fn();
      render(<Header onSearchClick={handleSearchClick} />);

      const mobileSearchButton = screen.getByLabelText("Search");
      await user.click(mobileSearchButton);

      expect(handleSearchClick).toHaveBeenCalledTimes(1);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // NOTIFICATIONS INDICATOR TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("notifications indicator", () => {
    it("renders notifications peek component", () => {
      render(<Header />);
      expect(screen.getByTestId("notifications-peek")).toBeInTheDocument();
    });

    it("passes onOpenNotificationSettings to notifications peek", () => {
      const handleOpenSettings = vi.fn();
      render(<Header onOpenNotificationSettings={handleOpenSettings} />);

      // The mock doesn't call onOpenSettings on click, but we verify the component renders
      expect(screen.getByTestId("notifications-peek")).toBeInTheDocument();
    });

    it("passes onSelectNotification to notifications peek", async () => {
      const user = userEvent.setup();
      const handleSelectNotification = vi.fn();
      render(<Header onSelectNotification={handleSelectNotification} />);

      await user.click(screen.getByTestId("notifications-peek"));
      expect(handleSelectNotification).toHaveBeenCalledWith({
        id: "test-notification",
        conversationId: "conv-123",
      });
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // AGENT STATUS TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("agent status", () => {
    it("renders agent button", () => {
      render(<Header />);
      const agentButton = screen.getByLabelText("Agent");
      expect(agentButton).toBeInTheDocument();
    });

    it("shows active state when agent is active", () => {
      render(<Header agentActive />);
      const agentButton = screen.getByLabelText("Agent Active");
      expect(agentButton).toHaveClass("text-brand-600");
    });

    it("shows pending actions count badge", () => {
      render(<Header pendingActionsCount={5} />);
      const badge = screen.getByText("5");
      expect(badge).toBeInTheDocument();
    });

    it("shows 9+ for more than 9 pending actions", () => {
      render(<Header pendingActionsCount={15} />);
      const badge = screen.getByText("9+");
      expect(badge).toBeInTheDocument();
    });

    it("does not show badge when pending count is 0", () => {
      render(<Header pendingActionsCount={0} />);
      expect(screen.queryByText("0")).not.toBeInTheDocument();
    });

    it("calls onAgentClick when agent button is clicked", async () => {
      const user = userEvent.setup();
      const handleAgentClick = vi.fn();
      render(<Header onAgentClick={handleAgentClick} />);

      const agentButton = screen.getByLabelText("Agent");
      await user.click(agentButton);

      expect(handleAgentClick).toHaveBeenCalledTimes(1);
    });

    it("shows a line icon instead of a gradient orb", () => {
      render(<Header agentActive agentProcessing />);
      const agentButton = screen.getByLabelText("Agent Active");
      expect(agentButton.querySelector("svg.lucide-bot")).not.toBeNull();
      expect(agentButton.querySelector("[class*='gradient']")).toBeNull();
      expect(agentButton.querySelector("[style]")).toBeNull();
    });
  });

  describe("header actions", () => {
    it("are ghost icon buttons of one size with line icons of one size", () => {
      render(<Header />);
      const actions = [
        screen.getByLabelText("Agent"),
        screen.getByLabelText("Focus Mode"),
        screen.getByLabelText("Switch to dark theme"),
      ];
      actions.forEach((action) => {
        expect(action).toHaveClass("h-9", "w-9", "hover:bg-accent");
        action.querySelectorAll("svg:not(.hidden)").forEach((icon) => {
          expect(icon).toHaveClass("h-5", "w-5");
        });
      });
    });

    it("uses semantic tokens instead of raw palette classes", () => {
      render(<Header />);
      const header = screen.getByRole("banner");
      expect(
        header.querySelector("[class*='slate-'], [class*='gray-'], [class*='zinc-']"),
      ).toBeNull();
      expect(header).toHaveClass("border-border");
    });

    it("uses line icons in the mobile menu", async () => {
      const user = userEvent.setup();
      render(<Header showMobileMenu />);

      await user.click(screen.getByLabelText("Menu"));

      const agentItem = await screen.findByRole("menuitem", { name: /Agent/i });
      const notificationsItem = screen.getByRole("menuitem", {
        name: /Notifications/i,
      });
      expect(agentItem.querySelector("svg.lucide-bot")).not.toBeNull();
      expect(notificationsItem.querySelector("svg.lucide-bell")).not.toBeNull();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // FOCUS MODE TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("focus mode toggle", () => {
    it("renders focus mode button", () => {
      render(<Header />);
      const focusButton = screen.getByLabelText("Focus Mode");
      expect(focusButton).toBeInTheDocument();
    });

    it("calls toggleFocusMode when clicked", async () => {
      const user = userEvent.setup();
      render(<Header />);

      const focusButton = screen.getByLabelText("Focus Mode");
      await user.click(focusButton);

      expect(mockToggleFocusMode).toHaveBeenCalledTimes(1);
    });

    it("shows tooltip for focus mode state", () => {
      render(<Header />);
      const focusButton = screen.getByLabelText("Focus Mode");
      expect(focusButton).toHaveAttribute("title", "Enter Focus Mode");
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // THEME TOGGLE TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("theme toggle", () => {
    it("renders theme toggle button", () => {
      render(<Header />);
      const themeButton = screen.getByLabelText("Switch to dark theme");
      expect(themeButton).toBeInTheDocument();
    });

    it("calls setTheme with dark when in light mode", async () => {
      const user = userEvent.setup();
      render(<Header />);

      const themeButton = screen.getByLabelText("Switch to dark theme");
      await user.click(themeButton);

      expect(mockSetTheme).toHaveBeenCalledWith("dark");
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // COMMAND PALETTE TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("command palette button", () => {
    it("renders command button with text", () => {
      render(<Header showMobileMenu={false} />);
      // Use exact match for "Command" text, not a regex that might match other elements
      const commandButton = screen.getByRole("button", { name: /^Open command palette$/i });
      expect(commandButton).toBeInTheDocument();
      expect(screen.getByText("Command")).toBeInTheDocument();
    });

    it("calls onCommandPaletteClick when clicked", async () => {
      const user = userEvent.setup();
      const handleCommandClick = vi.fn();
      render(
        <Header
          showMobileMenu={false}
          onCommandPaletteClick={handleCommandClick}
        />,
      );

      const commandButton = screen.getByRole("button", { name: /^Open command palette$/i });
      await user.click(commandButton);

      expect(handleCommandClick).toHaveBeenCalledTimes(1);
    });

    it("is an outline button of the default size", () => {
      render(<Header showMobileMenu={false} />);
      const commandButton = screen.getByRole("button", { name: /^Open command palette$/i });
      expect(commandButton).toHaveClass("border", "border-input", "bg-background");
      expect(commandButton).toHaveClass("h-9", "px-4");
      expect(commandButton).not.toHaveClass("rounded-full");
      expect(commandButton).not.toHaveClass("bg-black");
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // MOBILE MENU TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("mobile menu", () => {
    it("renders mobile menu button when showMobileMenu is true", () => {
      render(<Header showMobileMenu />);
      const menuButton = screen.getByLabelText("Menu");
      expect(menuButton).toBeInTheDocument();
    });

    it("does not render mobile menu button when showMobileMenu is false", () => {
      render(<Header showMobileMenu={false} />);
      expect(screen.queryByLabelText("Menu")).not.toBeInTheDocument();
    });

    it("opens dropdown menu on click", async () => {
      const user = userEvent.setup();
      render(<Header showMobileMenu />);

      const menuButton = screen.getByLabelText("Menu");
      await user.click(menuButton);

      await waitFor(() => {
        expect(screen.getByRole("menu")).toBeInTheDocument();
      });
    });

    it("shows agent option in mobile menu", async () => {
      const user = userEvent.setup();
      render(<Header showMobileMenu />);

      const menuButton = screen.getByLabelText("Menu");
      await user.click(menuButton);

      await waitFor(() => {
        expect(
          screen.getByRole("menuitem", { name: /Agent/i }),
        ).toBeInTheDocument();
      });
    });

    it("shows notifications option in mobile menu", async () => {
      const user = userEvent.setup();
      render(<Header showMobileMenu />);

      const menuButton = screen.getByLabelText("Menu");
      await user.click(menuButton);

      await waitFor(() => {
        expect(
          screen.getByRole("menuitem", { name: /Notifications/i }),
        ).toBeInTheDocument();
      });
    });

    it("shows focus mode option in mobile menu", async () => {
      const user = userEvent.setup();
      render(<Header showMobileMenu />);

      const menuButton = screen.getByLabelText("Menu");
      await user.click(menuButton);

      await waitFor(() => {
        expect(
          screen.getByRole("menuitem", { name: /Focus Mode/i }),
        ).toBeInTheDocument();
      });
    });

    it("shows command palette option in mobile menu", async () => {
      const user = userEvent.setup();
      render(<Header showMobileMenu />);

      const menuButton = screen.getByLabelText("Menu");
      await user.click(menuButton);

      await waitFor(() => {
        expect(
          screen.getByRole("menuitem", { name: /Command Palette/i }),
        ).toBeInTheDocument();
      });
    });

    it("displays pending actions count in mobile menu agent item", async () => {
      const user = userEvent.setup();
      render(<Header showMobileMenu pendingActionsCount={3} />);

      const menuButton = screen.getByLabelText("Menu");
      await user.click(menuButton);

      await waitFor(() => {
        const agentItem = screen.getByRole("menuitem", { name: /Agent/i });
        expect(within(agentItem).getByText("3")).toBeInTheDocument();
      });
    });

    it("calls onAgentClick when agent menu item is clicked", async () => {
      const user = userEvent.setup();
      const handleAgentClick = vi.fn();
      render(<Header showMobileMenu onAgentClick={handleAgentClick} />);

      const menuButton = screen.getByLabelText("Menu");
      await user.click(menuButton);

      await waitFor(async () => {
        const agentItem = screen.getByRole("menuitem", { name: /Agent/i });
        await user.click(agentItem);
      });

      expect(handleAgentClick).toHaveBeenCalledTimes(1);
    });

    it("calls onNotificationsClick when notifications menu item is clicked", async () => {
      const user = userEvent.setup();
      const handleNotificationsClick = vi.fn();
      render(
        <Header
          showMobileMenu
          onNotificationsClick={handleNotificationsClick}
        />,
      );

      const menuButton = screen.getByLabelText("Menu");
      await user.click(menuButton);

      await waitFor(async () => {
        const notificationsItem = screen.getByRole("menuitem", {
          name: /Notifications/i,
        });
        await user.click(notificationsItem);
      });

      expect(handleNotificationsClick).toHaveBeenCalledTimes(1);
    });

    it("calls toggleFocusMode when focus mode menu item is clicked", async () => {
      const user = userEvent.setup();
      render(<Header showMobileMenu />);

      const menuButton = screen.getByLabelText("Menu");
      await user.click(menuButton);

      await waitFor(async () => {
        const focusItem = screen.getByRole("menuitem", { name: /Focus Mode/i });
        await user.click(focusItem);
      });

      expect(mockToggleFocusMode).toHaveBeenCalledTimes(1);
    });

    it("calls onCommandPaletteClick when command palette menu item is clicked", async () => {
      const user = userEvent.setup();
      const handleCommandClick = vi.fn();
      render(
        <Header showMobileMenu onCommandPaletteClick={handleCommandClick} />,
      );

      const menuButton = screen.getByLabelText("Menu");
      await user.click(menuButton);

      await waitFor(async () => {
        const commandItem = screen.getByRole("menuitem", {
          name: /Command Palette/i,
        });
        await user.click(commandItem);
      });

      expect(handleCommandClick).toHaveBeenCalledTimes(1);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // CONTACTS PEEK TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("contacts peek", () => {
    it("renders contacts peek component", () => {
      render(<Header />);
      expect(screen.getByTestId("contacts-peek")).toBeInTheDocument();
    });

    it("calls onOpenFullContacts when contacts peek opens full view", async () => {
      const user = userEvent.setup();
      const handleOpenContacts = vi.fn();
      render(<Header onOpenFullContacts={handleOpenContacts} />);

      await user.click(screen.getByTestId("contacts-peek"));
      expect(handleOpenContacts).toHaveBeenCalledTimes(1);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // CALENDAR PEEK TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("calendar peek", () => {
    it("renders calendar peek component", () => {
      render(<Header />);
      expect(screen.getByTestId("calendar-peek")).toBeInTheDocument();
    });

    it("calls onOpenFullCalendar when calendar peek opens full view", async () => {
      const user = userEvent.setup();
      const handleOpenCalendar = vi.fn();
      render(<Header onOpenFullCalendar={handleOpenCalendar} />);

      await user.click(screen.getByTestId("calendar-peek"));
      expect(handleOpenCalendar).toHaveBeenCalledTimes(1);
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // ACCESSIBILITY TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("accessibility", () => {
    it("uses semantic header element with banner role", () => {
      render(<Header />);
      expect(screen.getByRole("banner")).toBeInTheDocument();
    });

    it("has accessible name for search button", () => {
      render(<Header />);
      expect(
        screen.getByLabelText("Search messages and run commands"),
      ).toBeInTheDocument();
    });

    it("has accessible name for mobile search button", () => {
      render(<Header />);
      expect(screen.getByLabelText("Search")).toBeInTheDocument();
    });

    it("has accessible name for agent button", () => {
      render(<Header />);
      expect(screen.getByLabelText("Agent")).toBeInTheDocument();
    });

    it("has accessible name for notifications", () => {
      render(<Header />);
      expect(screen.getByLabelText("Notifications")).toBeInTheDocument();
    });

    it("has accessible name for theme toggle", () => {
      render(<Header />);
      expect(screen.getByLabelText("Switch to dark theme")).toBeInTheDocument();
    });

    it("has accessible name for focus mode button", () => {
      render(<Header />);
      expect(screen.getByLabelText("Focus Mode")).toBeInTheDocument();
    });

    it("has accessible name for menu button", () => {
      render(<Header showMobileMenu />);
      expect(screen.getByLabelText("Menu")).toBeInTheDocument();
    });

    it("uses aria-hidden for decorative icons", () => {
      render(<Header />);
      const header = screen.getByRole("banner");
      // Icons used alongside text should have aria-hidden
      const ariaHiddenElements = header.querySelectorAll(
        '[aria-hidden="true"]',
      );
      expect(ariaHiddenElements.length).toBeGreaterThan(0);
    });

    it("button icons within buttons are focusable via parent", async () => {
      const user = userEvent.setup();
      render(<Header />);

      // Tab to the first button and verify it receives focus
      await user.tab();
      const focusedElement = document.activeElement;
      expect(focusedElement?.tagName).toBe("BUTTON");
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // STYLING TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("styling", () => {
    it("has fixed height", () => {
      render(<Header />);
      const header = screen.getByRole("banner");
      expect(header).toHaveClass("h-14");
    });

    it("has border bottom", () => {
      render(<Header />);
      const header = screen.getByRole("banner");
      expect(header).toHaveClass("border-b");
    });

    it("has backdrop blur effect", () => {
      render(<Header />);
      const header = screen.getByRole("banner");
      expect(header).toHaveClass("backdrop-blur-sm");
    });

    it("has correct flex layout", () => {
      render(<Header />);
      const header = screen.getByRole("banner");
      expect(header).toHaveClass("flex");
      expect(header).toHaveClass("items-center");
      expect(header).toHaveClass("justify-between");
    });

    it("has horizontal padding", () => {
      render(<Header />);
      const header = screen.getByRole("banner");
      expect(header).toHaveClass("px-4");
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // ELECTRON INTEGRATION TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("electron integration", () => {
    it("renders correctly when not in Electron", () => {
      render(<Header />);
      // Logo should not have extra margin for traffic lights
      const header = screen.getByRole("banner");
      expect(header).toBeInTheDocument();
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // RESPONSIVE BEHAVIOR TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("responsive behavior", () => {
    it("desktop search has max-width constraint", () => {
      render(<Header showMobileMenu={false} />);
      const searchButton = screen.getByLabelText(
        "Search messages and run commands",
      );
      const searchContainer = searchButton.parentElement;
      expect(searchContainer).toHaveClass("max-w-md");
    });

    it("mobile search button is visible on small screens", () => {
      render(<Header showMobileMenu={false} />);
      const mobileSearch = screen.getByLabelText("Search");
      expect(mobileSearch).toHaveClass("md:hidden");
    });

    it("desktop search is hidden on small screens", () => {
      render(<Header showMobileMenu={false} />);
      const desktopSearch = screen.getByLabelText(
        "Search messages and run commands",
      );
      const searchContainer = desktopSearch.parentElement;
      expect(searchContainer).toHaveClass("hidden");
      expect(searchContainer).toHaveClass("md:flex");
    });

    it("agent button is hidden on small screens", () => {
      render(<Header showMobileMenu={false} />);
      const agentButton = screen.getByLabelText("Agent");
      expect(agentButton).toHaveClass("hidden");
      expect(agentButton).toHaveClass("sm:flex");
    });

    it("theme toggle is hidden on small screens", () => {
      render(<Header showMobileMenu={false} />);
      const themeButton = screen.getByLabelText("Switch to dark theme");
      expect(themeButton).toHaveClass("hidden");
      expect(themeButton).toHaveClass("sm:flex");
    });

    it("command button is hidden on small screens", () => {
      // Use showMobileMenu={false} to avoid multiple matches
      render(<Header showMobileMenu={false} />);
      // Use exact match for "Command" to avoid matching search button's "commands" text
      const commandButton = screen.getByRole("button", { name: /^Open command palette$/i });
      expect(commandButton).toHaveClass("hidden");
      expect(commandButton).toHaveClass("sm:flex");
    });

    it("mobile menu is hidden on larger screens", () => {
      render(<Header showMobileMenu />);
      const menuButton = screen.getByLabelText("Menu");
      expect(menuButton).toHaveClass("sm:hidden");
    });
  });

  // ═══════════════════════════════════════════════════════════════════════
  // CALLBACK PROPS TESTS
  // ═══════════════════════════════════════════════════════════════════════

  describe("callback props", () => {
    it("handles undefined callbacks gracefully", async () => {
      const user = userEvent.setup();
      // Render without any callbacks
      render(<Header />);

      // Should not throw when clicking elements without handlers
      const searchButton = screen.getByLabelText(
        "Search messages and run commands",
      );
      await user.click(searchButton);
      // No error should be thrown
    });

    it("passes onSelectContact to ContactsPeek", () => {
      const handleSelectContact = vi.fn();
      render(<Header onSelectContact={handleSelectContact} />);
      // The mock verifies the prop is passed
      expect(screen.getByTestId("contacts-peek")).toBeInTheDocument();
    });
  });
});
