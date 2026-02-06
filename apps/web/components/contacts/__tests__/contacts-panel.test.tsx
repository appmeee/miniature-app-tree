import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div {...props}>{children}</div>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock sonner toast - needs to be hoisted
const mockToastFn = vi.fn();
const mockToastErrorFn = vi.fn();
const mockToastSuccessFn = vi.fn();
vi.mock("sonner", () => {
  const toastFn = (...args: unknown[]) => mockToastFn(...args);
  toastFn.error = (...args: unknown[]) => mockToastErrorFn(...args);
  toastFn.success = (...args: unknown[]) => mockToastSuccessFn(...args);
  return { toast: toastFn };
});

// Mock ScrollArea component
vi.mock("@/components/ui/scroll-area", () => ({
  ScrollArea: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
  }) => (
    <div className={className} data-testid="scroll-area">
      {children}
    </div>
  ),
}));

// Mock cute icons
vi.mock("@/components/icons/cute-icons", () => ({
  CuteUsersIcon: ({ className }: { className?: string }) => (
    <span data-testid="users-icon" className={className} aria-hidden="true">
      users
    </span>
  ),
  CuteSearchIcon: ({ className }: { className?: string }) => (
    <span data-testid="search-icon" className={className} aria-hidden="true">
      search
    </span>
  ),
  CuteRefreshIcon: ({ className }: { className?: string }) => (
    <span data-testid="refresh-icon" className={className} aria-hidden="true">
      refresh
    </span>
  ),
  CuteChevronLeftIcon: ({ className }: { className?: string }) => (
    <span
      data-testid="chevron-left-icon"
      className={className}
      aria-hidden="true"
    >
      left
    </span>
  ),
  CuteChevronDownIcon: ({ className }: { className?: string }) => (
    <span
      data-testid="chevron-down-icon"
      className={className}
      aria-hidden="true"
    >
      down
    </span>
  ),
  CuteChevronRightIcon: ({ className }: { className?: string }) => (
    <span
      data-testid="chevron-right-icon"
      className={className}
      aria-hidden="true"
    >
      right
    </span>
  ),
  CuteMessageIcon: ({ className }: { className?: string }) => (
    <span data-testid="message-icon" className={className} aria-hidden="true">
      message
    </span>
  ),
  CuteMoreHorizontalIcon: ({ className }: { className?: string }) => (
    <span data-testid="more-icon" className={className} aria-hidden="true">
      more
    </span>
  ),
  CuteSortAscIcon: ({ className }: { className?: string }) => (
    <span data-testid="sort-icon" className={className} aria-hidden="true">
      sort
    </span>
  ),
  CuteClockIcon: ({ className }: { className?: string }) => (
    <span data-testid="clock-icon" className={className} aria-hidden="true">
      clock
    </span>
  ),
  CuteLoaderIcon: ({
    className,
    ...rest
  }: {
    className?: string;
    [key: string]: unknown;
  }) => (
    <span
      data-testid="loader-icon"
      className={className}
      aria-hidden="true"
      {...rest}
    >
      loading
    </span>
  ),
  CutePhoneIcon: ({ className }: { className?: string }) => (
    <span data-testid="phone-icon" className={className} aria-hidden="true">
      phone
    </span>
  ),
  CuteUsersRoundIcon: ({ className }: { className?: string }) => (
    <span
      data-testid="users-round-icon"
      className={className}
      aria-hidden="true"
    >
      users-round
    </span>
  ),
  CuteBotIcon: ({ className }: { className?: string }) => (
    <span data-testid="bot-icon" className={className} aria-hidden="true">
      bot
    </span>
  ),
  CuteXIcon: ({ className }: { className?: string }) => (
    <span data-testid="x-icon" className={className} aria-hidden="true">
      x
    </span>
  ),
}));

// Mock channel icons
vi.mock("@/components/icons/channel-icons", () => ({
  GmailIcon: ({ className }: { className?: string }) => (
    <span data-testid="gmail-icon" className={className} aria-hidden="true">
      gmail
    </span>
  ),
  SlackIcon: ({ className }: { className?: string }) => (
    <span data-testid="slack-icon" className={className} aria-hidden="true">
      slack
    </span>
  ),
  DiscordIcon: ({ className }: { className?: string }) => (
    <span data-testid="discord-icon" className={className} aria-hidden="true">
      discord
    </span>
  ),
  IMessageIcon: ({ className }: { className?: string }) => (
    <span data-testid="imessage-icon" className={className} aria-hidden="true">
      imessage
    </span>
  ),
  WhatsAppIcon: ({ className }: { className?: string }) => (
    <span data-testid="whatsapp-icon" className={className} aria-hidden="true">
      whatsapp
    </span>
  ),
}));

// Mock Dialog components
vi.mock("@/components/ui/dialog", () => ({
  Dialog: ({ children, open }: { children: React.ReactNode; open: boolean }) =>
    open ? (
      <div data-testid="dialog" role="dialog">
        {children}
      </div>
    ) : null,
  DialogContent: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
  }) => (
    <div className={className} data-testid="dialog-content">
      {children}
    </div>
  ),
  DialogHeader: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="dialog-header">{children}</div>
  ),
  DialogTitle: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
  }) => <h2 className={className}>{children}</h2>,
  DialogDescription: ({ children }: { children: React.ReactNode }) => (
    <p data-testid="dialog-description">{children}</p>
  ),
}));

// Mock DropdownMenu components
vi.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="dropdown-menu">{children}</div>
  ),
  DropdownMenuTrigger: ({
    children,
    asChild,
  }: {
    children: React.ReactNode;
    asChild?: boolean;
  }) => <div data-testid="dropdown-trigger">{children}</div>,
  DropdownMenuContent: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="dropdown-content">{children}</div>
  ),
  DropdownMenuItem: ({
    children,
    className,
  }: {
    children: React.ReactNode;
    className?: string;
  }) => (
    <div className={className} role="menuitem">
      {children}
    </div>
  ),
  DropdownMenuSeparator: () => <hr />,
}));

// Import component after mocks
import { ContactsPanel } from "../contacts-panel";

// Re-export mock functions for tests
const mockToast = mockToastFn;
const mockToastError = mockToastErrorFn;
const mockToastSuccess = mockToastSuccessFn;

// Contact interface for test data
interface TestContact {
  id: string;
  name: string | null;
  email: string | null;
  avatarUrl: string | null;
  metadata: {
    platforms?: string[];
    phone?: string;
    autoCreated?: boolean;
  } | null;
  conversationCount: number;
  createdAt: string;
  updatedAt: string;
}

// Helper to create mock contact data
function createMockContact(overrides: Partial<TestContact> = {}): TestContact {
  return {
    id: "contact-1",
    name: "Test Contact",
    email: "test@example.com",
    avatarUrl: null,
    metadata: {
      platforms: ["IMESSAGE"],
      phone: "+1234567890",
    },
    conversationCount: 2,
    createdAt: new Date("2024-01-15").toISOString(),
    updatedAt: new Date("2024-01-15").toISOString(),
    ...overrides,
  };
}

// Setup mock fetch
const mockFetch = vi.fn();

describe("ContactsPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = mockFetch;
    mockToast.mockClear();
    mockToastError.mockClear();
    mockToastSuccess.mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("rendering", () => {
    it("does not render when isOpen is false", () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={false} onClose={vi.fn()} />);

      expect(screen.queryByText("Contacts")).not.toBeInTheDocument();
    });

    it("renders panel when isOpen is true", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Contacts")).toBeInTheDocument();
      });
    });

    it("renders the panel title", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Contacts")).toBeInTheDocument();
      });
    });

    it("renders the users icon in header", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getAllByTestId("users-icon").length,
        ).toBeGreaterThanOrEqual(1);
      });
    });

    it("renders search input", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByPlaceholderText("Search contacts..."),
        ).toBeInTheDocument();
      });
    });

    it("renders sync button", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Sync contacts from messages" }),
        ).toBeInTheDocument();
      });
    });

    it("renders close button", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Close contacts panel" }),
        ).toBeInTheDocument();
      });
    });

    it("applies custom className", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      const { container } = render(
        <ContactsPanel
          isOpen={true}
          onClose={vi.fn()}
          className="custom-class"
        />,
      );

      await waitFor(() => {
        const panel = container.firstChild;
        expect(panel).toHaveClass("custom-class");
      });
    });
  });

  describe("contact list rendering", () => {
    it("renders list of contacts", async () => {
      const contacts = [
        createMockContact({
          id: "contact-1",
          name: "Alice Smith",
        }),
        createMockContact({
          id: "contact-2",
          name: "Bob Jones",
        }),
      ];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Alice Smith")).toBeInTheDocument();
        expect(screen.getByText("Bob Jones")).toBeInTheDocument();
      });
    });

    it("displays contact email when name is null", async () => {
      const contact = createMockContact({
        name: null,
        email: "noname@example.com",
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [contact] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("noname@example.com")).toBeInTheDocument();
      });
    });

    it("displays Unknown when both name and email are null", async () => {
      const contact = createMockContact({
        name: null,
        email: null,
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [contact] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Unknown")).toBeInTheDocument();
      });
    });

    it("displays conversation count for contacts", async () => {
      const contact = createMockContact({
        conversationCount: 5,
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [contact] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("5 conversations")).toBeInTheDocument();
      });
    });

    it("displays singular conversation for count of 1", async () => {
      const contact = createMockContact({
        conversationCount: 1,
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [contact] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("1 conversation")).toBeInTheDocument();
      });
    });

    it("renders avatar initials from name", async () => {
      const contact = createMockContact({
        name: "John Doe",
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [contact] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("JD")).toBeInTheDocument();
      });
    });

    it("renders avatar initials from email when name is null", async () => {
      const contact = createMockContact({
        name: null,
        email: "test@example.com",
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [contact] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("TE")).toBeInTheDocument();
      });
    });

    it("renders ? for avatar when both name and email are null", async () => {
      const contact = createMockContact({
        name: null,
        email: null,
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [contact] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("?")).toBeInTheDocument();
      });
    });
  });

  describe("loading state", () => {
    it("shows loading spinner while fetching contacts", async () => {
      mockFetch.mockImplementationOnce(() => new Promise(() => {}));

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByTestId("loader-icon")).toBeInTheDocument();
      });
    });

    it("removes loading spinner after fetch completes", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.queryByTestId("loader-icon")).not.toBeInTheDocument();
      });
    });
  });

  describe("empty state", () => {
    it("shows empty state message when no contacts", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("No contacts yet")).toBeInTheDocument();
      });
    });

    it("shows sync button in empty state", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Sync from messages")).toBeInTheDocument();
      });
    });

    it("shows search empty state message when search returns no results", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByPlaceholderText("Search contacts..."),
        ).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText("Search contacts...");
      await user.type(searchInput, "nonexistent");

      await waitFor(
        () => {
          expect(
            screen.getByText("No contacts match your search"),
          ).toBeInTheDocument();
        },
        { timeout: 1000 },
      );
    });
  });

  describe("search/filter", () => {
    it("renders search input with placeholder", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByPlaceholderText("Search contacts..."),
        ).toBeInTheDocument();
      });
    });

    it("renders search icon", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByTestId("search-icon")).toBeInTheDocument();
      });
    });

    it("calls fetch with search parameter when typing", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByPlaceholderText("Search contacts..."),
        ).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText("Search contacts...");
      await user.type(searchInput, "alice");

      await waitFor(
        () => {
          const calls = mockFetch.mock.calls;
          const searchCall = calls.find(
            (call) =>
              typeof call[0] === "string" && call[0].includes("search=alice"),
          );
          expect(searchCall).toBeDefined();
        },
        { timeout: 500 },
      );
    });

    it("search input has accessible aria-label", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByRole("textbox", { name: "Search contacts" }),
        ).toBeInTheDocument();
      });
    });
  });

  describe("category filter tabs", () => {
    it("renders All filter tab", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByRole("tab", { name: "All" })).toBeInTheDocument();
      });
    });

    it("shows count for each category tab", async () => {
      const contacts = [
        createMockContact({
          id: "contact-1",
          name: "Phone Contact 1",
        }),
        createMockContact({
          id: "contact-2",
          name: "Phone Contact 2",
        }),
      ];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("(2)")).toBeInTheDocument();
      });
    });

    it("filter tabs have role tablist", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByRole("tablist", { name: "Filter contacts by category" }),
        ).toBeInTheDocument();
      });
    });

    it("selected tab has aria-selected=true", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByRole("tab", { name: "All" })).toHaveAttribute(
          "aria-selected",
          "true",
        );
      });
    });

    it("changes filter when category tab is clicked", async () => {
      const user = userEvent.setup();
      const contacts = [
        createMockContact({
          id: "contact-1",
          name: "Phone Contact",
        }),
      ];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Phone Contact")).toBeInTheDocument();
      });

      // Click Phone filter
      const phoneTab = screen.getByRole("tab", { name: /Phone/ });
      await user.click(phoneTab);

      expect(phoneTab).toHaveAttribute("aria-selected", "true");
    });
  });

  describe("sorting", () => {
    it("renders sort by name button", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Name/ }),
        ).toBeInTheDocument();
      });
    });

    it("renders sort by recent button", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Recent/ }),
        ).toBeInTheDocument();
      });
    });

    it("calls fetch with sortBy parameter when changing sort", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Recent/ }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Recent/ }));

      await waitFor(() => {
        const calls = mockFetch.mock.calls;
        const sortCall = calls.find(
          (call) =>
            typeof call[0] === "string" && call[0].includes("sortBy=recent"),
        );
        expect(sortCall).toBeDefined();
      });
    });

    it("renders sort icons", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByTestId("sort-icon")).toBeInTheDocument();
        expect(screen.getByTestId("clock-icon")).toBeInTheDocument();
      });
    });
  });

  describe("contact selection", () => {
    it("fetches conversations when contact is clicked", async () => {
      const user = userEvent.setup();
      const contact = createMockContact({
        id: "contact-123",
      });

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ contacts: [contact] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ conversations: [] }),
        });

      render(
        <ContactsPanel
          isOpen={true}
          onClose={vi.fn()}
          onSelectContact={vi.fn()}
        />,
      );

      await waitFor(() => {
        expect(screen.getByText("Test Contact")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Test Contact"));

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/contacts/conversations?contactId=contact-123",
        );
      });
    });

    it("contact items have tabIndex for keyboard navigation", async () => {
      const contact = createMockContact({});

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [contact] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        const contactItem = screen.getByRole("listitem");
        expect(contactItem).toHaveAttribute("tabIndex", "0");
      });
    });
  });

  describe("dropdown menu actions", () => {
    it("renders action dropdown for each contact", async () => {
      const contact = createMockContact({});

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [contact] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Actions for Test Contact/ }),
        ).toBeInTheDocument();
      });
    });

    it("shows dropdown menu items", async () => {
      const contact = createMockContact({});

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [contact] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        // Dropdown menu is always visible in our mock
        expect(screen.getByText("Start conversation")).toBeInTheDocument();
        expect(screen.getByText("Delete contact")).toBeInTheDocument();
      });
    });

    it("dropdown action button has aria-label", async () => {
      const contact = createMockContact({
        name: "John Doe",
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [contact] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Actions for John Doe" }),
        ).toBeInTheDocument();
      });
    });
  });

  describe("sync functionality", () => {
    it("calls sync API when sync button is clicked", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ contacts: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ stats: { created: 5, updated: 2 } }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ contacts: [] }),
        });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Sync contacts from messages" }),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: "Sync contacts from messages" }),
      );

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith("/api/contacts/sync", {
          method: "POST",
        });
      });
    });

    it("shows error toast when sync fails", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ contacts: [] }),
        })
        .mockResolvedValueOnce({
          ok: false,
        });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Sync contacts from messages" }),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: "Sync contacts from messages" }),
      );

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith("Failed to sync contacts");
      });
    });

    it("refreshes contacts after sync", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ contacts: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ stats: { created: 5, updated: 2 } }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ contacts: [] }),
        });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Sync contacts from messages" }),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: "Sync contacts from messages" }),
      );

      await waitFor(() => {
        // Should have called fetch at least 3 times: initial load, sync, refresh
        expect(mockFetch.mock.calls.length).toBeGreaterThanOrEqual(3);
      });
    });
  });

  describe("system contacts toggle", () => {
    it("shows system toggle button when system contacts exist", async () => {
      const contacts = [
        createMockContact({
          id: "contact-1",
          name: "@bridgebot:matrix.org",
          email: null,
          metadata: null,
        }),
      ];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText(/Show system/)).toBeInTheDocument();
      });
    });
  });

  describe("category collapsing", () => {
    it("category headers can be clicked to collapse", async () => {
      const user = userEvent.setup();
      const contacts = [
        createMockContact({
          id: "contact-1",
          name: "Phone Contact",
        }),
      ];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Phone Contact")).toBeInTheDocument();
      });

      // Find the category header button
      const categoryButtons = screen.getAllByRole("button");
      const phoneHeader = categoryButtons.find((btn) =>
        btn.getAttribute("aria-controls")?.includes("phone"),
      );

      if (phoneHeader) {
        expect(phoneHeader).toHaveAttribute("aria-expanded", "true");
        await user.click(phoneHeader);
        expect(phoneHeader).toHaveAttribute("aria-expanded", "false");
      }
    });
  });

  describe("close functionality", () => {
    it("calls onClose when close button is clicked", async () => {
      const user = userEvent.setup();
      const onClose = vi.fn();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={onClose} />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Close contacts panel" }),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: "Close contacts panel" }),
      );

      expect(onClose).toHaveBeenCalled();
    });
  });

  describe("platform badges", () => {
    it("shows platform badges for contacts on multiple platforms", async () => {
      const contact = createMockContact({
        metadata: { platforms: ["IMESSAGE", "WHATSAPP"], phone: "+1234567890" },
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [contact] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Test Contact")).toBeInTheDocument();
      });
      // Should have platform badge container with aria-label
      expect(
        screen.getByLabelText("Available on multiple platforms"),
      ).toBeInTheDocument();
    });

    it("does not show platform badges for single-platform contacts", async () => {
      const contact = createMockContact({
        metadata: { platforms: ["IMESSAGE"], phone: "+1234567890" },
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [contact] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Test Contact")).toBeInTheDocument();
      });
      expect(
        screen.queryByLabelText("Available on multiple platforms"),
      ).not.toBeInTheDocument();
    });
  });

  describe("error handling", () => {
    it("handles fetch error gracefully", async () => {
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith("Failed to load contacts");
      });

      consoleSpy.mockRestore();
    });
  });

  describe("total contact count", () => {
    it("displays visible contact count in header", async () => {
      const contacts = [
        createMockContact({
          id: "contact-1",
          name: "Phone Contact",
        }),
        createMockContact({
          id: "contact-2",
          name: "Discord User",
          metadata: { platforms: ["DISCORD"] },
        }),
      ];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByLabelText("2 contacts")).toBeInTheDocument();
      });
    });

    it("excludes system contacts from visible count by default", async () => {
      const contacts = [
        createMockContact({
          id: "contact-1",
          name: "Phone Contact",
        }),
        createMockContact({
          id: "contact-2",
          name: "@bridgebot:matrix.org",
          metadata: null,
        }),
      ];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByLabelText("1 contacts")).toBeInTheDocument();
      });
    });
  });

  describe("accessibility", () => {
    it("panel has accessible title", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByRole("heading", { name: "Contacts" }),
        ).toBeInTheDocument();
      });
    });

    it("contact list has role list", async () => {
      const contacts = [createMockContact({})];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByRole("list", { name: "Contacts grouped by category" }),
        ).toBeInTheDocument();
      });
    });

    it("category groups have role group", async () => {
      const contacts = [createMockContact({})];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByRole("group", { name: "Phone contacts" }),
        ).toBeInTheDocument();
      });
    });

    it("contact items have role listitem", async () => {
      const contacts = [createMockContact({})];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByRole("listitem")).toBeInTheDocument();
      });
    });

    it("sync button is focusable", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: "Sync contacts from messages" }),
        ).toBeInTheDocument();
      });

      const syncButton = screen.getByRole("button", {
        name: "Sync contacts from messages",
      });
      syncButton.focus();
      expect(syncButton).toHaveFocus();
    });

    it("search input is focusable", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByPlaceholderText("Search contacts..."),
        ).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText("Search contacts...");
      searchInput.focus();
      expect(searchInput).toHaveFocus();
    });

    it("icons have aria-hidden=true", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        const icons = screen.getAllByTestId("users-icon");
        icons.forEach((icon) => {
          expect(icon).toHaveAttribute("aria-hidden", "true");
        });
      });
    });
  });

  describe("data fetching on open", () => {
    it("fetches contacts when panel opens", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      const { rerender } = render(
        <ContactsPanel isOpen={false} onClose={vi.fn()} />,
      );

      expect(mockFetch).not.toHaveBeenCalled();

      rerender(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          expect.stringContaining("/api/contacts"),
        );
      });
    });

    it("does not fetch when panel is closed", () => {
      render(<ContactsPanel isOpen={false} onClose={vi.fn()} />);

      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("includes sortBy and limit in fetch", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          expect.stringMatching(/sortBy=name.*limit=100/),
        );
      });
    });
  });

  describe("contact categorization", () => {
    it("identifies bridge bots as system contacts", async () => {
      const contact = createMockContact({
        name: "@whatsappbot:matrix.org",
        metadata: null,
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [contact] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        // Should show system toggle since there are system contacts
        expect(screen.getByText(/Show system/)).toBeInTheDocument();
      });
      // Contact should not be visible by default
      expect(
        screen.queryByText("@whatsappbot:matrix.org"),
      ).not.toBeInTheDocument();
    });

    it("identifies short codes as system contacts", async () => {
      const contact = createMockContact({
        name: "22000",
        metadata: null,
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [contact] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText(/Show system/)).toBeInTheDocument();
      });
      expect(screen.queryByText("22000")).not.toBeInTheDocument();
    });

    it("categorizes phone contacts under Phone category", async () => {
      const contact = createMockContact({
        name: "Phone User",
        metadata: { platforms: ["IMESSAGE"], phone: "+1234567890" },
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [contact] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Phone User")).toBeInTheDocument();
      });
      // Check Phone category exists
      const phoneHeader = screen
        .getAllByRole("button")
        .find((btn) => btn.getAttribute("aria-controls")?.includes("phone"));
      expect(phoneHeader).toBeTruthy();
    });

    it("categorizes Discord contacts under Discord category", async () => {
      const contact = createMockContact({
        name: "Discord User",
        metadata: { platforms: ["DISCORD"] },
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [contact] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Discord User")).toBeInTheDocument();
      });
      // Check Discord category exists via tab
      const discordTab = screen.queryByRole("tab", { name: /Discord/ });
      expect(discordTab).toBeTruthy();
    });

    it("categorizes Slack contacts under Slack category", async () => {
      const contact = createMockContact({
        name: "Slack User",
        metadata: { platforms: ["SLACK"] },
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [contact] }),
      });

      render(<ContactsPanel isOpen={true} onClose={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Slack User")).toBeInTheDocument();
      });
      // Check Slack category exists via tab
      const slackTab = screen.queryByRole("tab", { name: /Slack/ });
      expect(slackTab).toBeTruthy();
    });
  });
});
