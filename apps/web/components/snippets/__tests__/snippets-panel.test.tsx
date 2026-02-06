import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderHook } from "@testing-library/react";
import { createRef } from "react";
import { SnippetsPanel, useSnippetTrigger } from "../snippets-panel";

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
  CutePlusIcon: ({ className }: { className?: string }) => (
    <span data-testid="plus-icon" className={className}>
      +
    </span>
  ),
  CuteSearchIcon: ({ className }: { className?: string }) => (
    <span data-testid="search-icon" className={className}>
      search
    </span>
  ),
  CuteEditIcon: ({ className }: { className?: string }) => (
    <span data-testid="edit-icon" className={className}>
      edit
    </span>
  ),
  CuteTrashIcon: ({ className }: { className?: string }) => (
    <span data-testid="trash-icon" className={className}>
      trash
    </span>
  ),
  CuteCopyIcon: ({ className }: { className?: string }) => (
    <span data-testid="copy-icon" className={className}>
      copy
    </span>
  ),
  CuteChevronRightIcon: ({ className }: { className?: string }) => (
    <span data-testid="chevron-icon" className={className}>
      &gt;
    </span>
  ),
  CuteSnippetIcon: ({ className }: { className?: string }) => (
    <span data-testid="snippet-icon" className={className}>
      snippet
    </span>
  ),
  CuteXIcon: ({ className }: { className?: string }) => (
    <span data-testid="x-icon" className={className}>
      x
    </span>
  ),
}));

// Mock clipboard API
const mockWriteText = vi.fn().mockResolvedValue(undefined);
Object.defineProperty(navigator, "clipboard", {
  value: {
    writeText: mockWriteText,
  },
  writable: true,
  configurable: true,
});

// Snippet interface for test data
interface TestSnippet {
  id: string;
  name: string;
  content: string;
  shortcut: string | null;
  category: string | null;
  isTeam: boolean;
  usageCount: number;
  variables: string[];
  createdAt: string;
  updatedAt: string;
}

// Helper to create mock snippet data
function createMockSnippet(overrides: Partial<TestSnippet> = {}): TestSnippet {
  return {
    id: "snippet-1",
    name: "Test Snippet",
    content: "Hello, this is a test snippet",
    shortcut: "test",
    category: null,
    isTeam: false,
    usageCount: 5,
    variables: [],
    createdAt: new Date("2024-01-15").toISOString(),
    updatedAt: new Date("2024-01-15").toISOString(),
    ...overrides,
  };
}

// Setup mock fetch
const mockFetch = vi.fn();

describe("SnippetsPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = mockFetch;
    mockWriteText.mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("rendering", () => {
    it("does not render dialog when closed", () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      render(<SnippetsPanel open={false} onOpenChange={vi.fn()} />);

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    it("renders dialog when open", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });
    });

    it("renders the dialog title", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Snippets")).toBeInTheDocument();
      });
    });

    it("renders the dialog description", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByText("Reusable text templates with variables"),
        ).toBeInTheDocument();
      });
    });

    it("renders snippet icon in header", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByTestId("snippet-icon")).toBeInTheDocument();
      });
    });
  });

  describe("loading state", () => {
    it("shows loading spinner while fetching snippets", async () => {
      // Create a never-resolving promise to keep loading state
      mockFetch.mockImplementationOnce(() => new Promise(() => {}));

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      // Wait for loading indicator to appear
      await waitFor(() => {
        // The loading spinner has a specific class for rotation animation
        const loadingSpinner = document.querySelector(".border-t-brand-500");
        expect(loadingSpinner).toBeInTheDocument();
      });
    });

    it("removes loading spinner after fetch completes", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        const loadingSpinner = document.querySelector(".border-t-brand-500");
        expect(loadingSpinner).not.toBeInTheDocument();
      });
    });
  });

  describe("empty state", () => {
    it("shows empty state message when no snippets", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("No snippets found")).toBeInTheDocument();
      });
    });

    it("shows create first snippet button in empty state", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByText("Create your first snippet"),
        ).toBeInTheDocument();
      });
    });

    it("opens create form when clicking create first snippet button", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByText("Create your first snippet"),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByText("Create your first snippet"));

      await waitFor(() => {
        expect(screen.getByText("Create Snippet")).toBeInTheDocument();
      });
    });
  });

  describe("list of snippets", () => {
    it("renders list of snippets", async () => {
      const snippets = [
        createMockSnippet({ id: "snippet-1", name: "First Snippet" }),
        createMockSnippet({ id: "snippet-2", name: "Second Snippet" }),
      ];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets, categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("First Snippet")).toBeInTheDocument();
        expect(screen.getByText("Second Snippet")).toBeInTheDocument();
      });
    });

    it("displays snippet content preview", async () => {
      const snippet = createMockSnippet({
        content: "This is the preview content",
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByText("This is the preview content"),
        ).toBeInTheDocument();
      });
    });

    it("displays team badge for team snippets", async () => {
      const snippet = createMockSnippet({ isTeam: true });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Team")).toBeInTheDocument();
      });
    });

    it("does not display team badge for personal snippets", async () => {
      const snippet = createMockSnippet({ isTeam: false });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Test Snippet")).toBeInTheDocument();
      });
      expect(screen.queryByText("Team")).not.toBeInTheDocument();
    });
  });

  describe("shortcut key display", () => {
    it("displays shortcut badge with semicolon prefix", async () => {
      const snippet = createMockSnippet({ shortcut: "hello" });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText(";hello")).toBeInTheDocument();
      });
    });

    it("does not display shortcut badge when shortcut is null", async () => {
      const snippet = createMockSnippet({ shortcut: null });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Test Snippet")).toBeInTheDocument();
      });
      // Should not find any text starting with semicolon
      expect(screen.queryByText(/^;/)).not.toBeInTheDocument();
    });
  });

  describe("variable display", () => {
    it("displays variable badges for snippets with variables", async () => {
      const snippet = createMockSnippet({
        content: "Hello {name}, welcome to {company}",
        variables: ["name", "company"],
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("name")).toBeInTheDocument();
        expect(screen.getByText("company")).toBeInTheDocument();
      });
    });

    it("highlights variables in content preview", async () => {
      const snippet = createMockSnippet({
        content: "Hello {name}",
        variables: ["name"],
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        // The variable {name} should be in a highlighted span
        expect(screen.getByText("{name}")).toBeInTheDocument();
      });
    });
  });

  describe("create new snippet button", () => {
    it("renders New Snippet button", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("New Snippet")).toBeInTheDocument();
      });
    });

    it("opens create form when New Snippet button is clicked", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("New Snippet")).toBeInTheDocument();
      });

      await user.click(screen.getByText("New Snippet"));

      await waitFor(() => {
        expect(screen.getByText("Create Snippet")).toBeInTheDocument();
        expect(
          screen.getByText("Create a reusable text template"),
        ).toBeInTheDocument();
      });
    });
  });

  describe("search/filter snippets", () => {
    it("renders search input", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByPlaceholderText("Search snippets..."),
        ).toBeInTheDocument();
      });
    });

    it("renders search icon", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByTestId("search-icon")).toBeInTheDocument();
      });
    });

    it("calls fetch with search parameter when typing", async () => {
      const user = userEvent.setup();

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ snippets: [], categories: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ snippets: [], categories: [] }),
        });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByPlaceholderText("Search snippets..."),
        ).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText("Search snippets...");
      await user.type(searchInput, "test");

      // Wait for debounced search
      await waitFor(
        () => {
          const calls = mockFetch.mock.calls;
          const searchCall = calls.find(
            (call) =>
              typeof call[0] === "string" && call[0].includes("search=test"),
          );
          expect(searchCall).toBeDefined();
        },
        { timeout: 500 },
      );
    });
  });

  describe("category/folder organization", () => {
    it("renders category filter buttons when categories exist", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () =>
          Promise.resolve({
            snippets: [],
            categories: ["Sales", "Support", "Marketing"],
          }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("All")).toBeInTheDocument();
        expect(screen.getByText("Sales")).toBeInTheDocument();
        expect(screen.getByText("Support")).toBeInTheDocument();
        expect(screen.getByText("Marketing")).toBeInTheDocument();
      });
    });

    it("does not render category buttons when no categories", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByPlaceholderText("Search snippets..."),
        ).toBeInTheDocument();
      });

      // "All" button should not appear when there are no categories
      expect(screen.queryByText("All")).not.toBeInTheDocument();
    });

    it("filters snippets by selected category", async () => {
      const user = userEvent.setup();
      const snippets = [
        createMockSnippet({
          id: "snippet-1",
          name: "Sales Snippet",
          category: "Sales",
        }),
        createMockSnippet({
          id: "snippet-2",
          name: "Support Snippet",
          category: "Support",
        }),
      ];

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              snippets,
              categories: ["Sales", "Support"],
            }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              snippets: [snippets[0]],
              categories: ["Sales", "Support"],
            }),
        });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Sales")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Sales"));

      await waitFor(() => {
        const calls = mockFetch.mock.calls;
        const categoryCall = calls.find(
          (call) =>
            typeof call[0] === "string" && call[0].includes("category=Sales"),
        );
        expect(categoryCall).toBeDefined();
      });
    });

    it("shows all snippets when All category is selected", async () => {
      const user = userEvent.setup();

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              snippets: [],
              categories: ["Sales", "Support"],
            }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              snippets: [],
              categories: ["Sales", "Support"],
            }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({
              snippets: [],
              categories: ["Sales", "Support"],
            }),
        });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Sales")).toBeInTheDocument();
      });

      // Select Sales category first
      await user.click(screen.getByText("Sales"));

      // Then click All to reset
      await user.click(screen.getByText("All"));

      await waitFor(() => {
        const lastCall = mockFetch.mock.calls[mockFetch.mock.calls.length - 1];
        // The "All" selection should not include category parameter
        expect(lastCall[0]).not.toContain("category=");
      });
    });
  });

  describe("insert snippet callback", () => {
    it("calls onInsert with snippet content when clicking snippet without variables", async () => {
      const user = userEvent.setup();
      const onInsert = vi.fn();
      const snippet = createMockSnippet({
        content: "Hello world",
        variables: [],
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
      });

      render(
        <SnippetsPanel
          open={true}
          onOpenChange={vi.fn()}
          onInsert={onInsert}
        />,
      );

      await waitFor(() => {
        expect(screen.getByText("Test Snippet")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Test Snippet"));

      expect(onInsert).toHaveBeenCalledWith("Hello world");
    });

    it("closes dialog after inserting snippet", async () => {
      const user = userEvent.setup();
      const onOpenChange = vi.fn();
      const snippet = createMockSnippet({
        content: "Hello world",
        variables: [],
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
      });

      render(
        <SnippetsPanel
          open={true}
          onOpenChange={onOpenChange}
          onInsert={vi.fn()}
        />,
      );

      await waitFor(() => {
        expect(screen.getByText("Test Snippet")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Test Snippet"));

      expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it("shows variable fill form when clicking snippet with variables", async () => {
      const user = userEvent.setup();
      const snippet = createMockSnippet({
        content: "Hello {name}",
        variables: ["name"],
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
      });

      render(
        <SnippetsPanel open={true} onOpenChange={vi.fn()} onInsert={vi.fn()} />,
      );

      await waitFor(() => {
        expect(screen.getByText("Test Snippet")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Test Snippet"));

      await waitFor(() => {
        expect(screen.getByText("Fill in variables")).toBeInTheDocument();
      });
    });

    it("shows variable input fields in expand view", async () => {
      const user = userEvent.setup();
      const snippet = createMockSnippet({
        content: "Hello {name}, welcome to {company}",
        variables: ["name", "company"],
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
      });

      render(
        <SnippetsPanel open={true} onOpenChange={vi.fn()} onInsert={vi.fn()} />,
      );

      await waitFor(() => {
        expect(screen.getByText("Test Snippet")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Test Snippet"));

      await waitFor(() => {
        expect(
          screen.getByPlaceholderText("Enter name..."),
        ).toBeInTheDocument();
        expect(
          screen.getByPlaceholderText("Enter company..."),
        ).toBeInTheDocument();
      });
    });

    it("shows live preview when filling variables", async () => {
      const user = userEvent.setup();
      const snippet = createMockSnippet({
        content: "Hello {name}",
        variables: ["name"],
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
      });

      render(
        <SnippetsPanel open={true} onOpenChange={vi.fn()} onInsert={vi.fn()} />,
      );

      await waitFor(() => {
        expect(screen.getByText("Test Snippet")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Test Snippet"));

      await waitFor(() => {
        expect(
          screen.getByPlaceholderText("Enter name..."),
        ).toBeInTheDocument();
      });

      await user.type(screen.getByPlaceholderText("Enter name..."), "John");

      await waitFor(() => {
        // Find the preview section
        expect(screen.getByText("Preview")).toBeInTheDocument();
        // The preview should show the replaced value
        expect(screen.getByText("Hello John")).toBeInTheDocument();
      });
    });

    it("calls expand API and inserts expanded content", async () => {
      const user = userEvent.setup();
      const onInsert = vi.fn();
      const onOpenChange = vi.fn();
      const snippet = createMockSnippet({
        id: "snippet-with-vars",
        content: "Hello {name}",
        variables: ["name"],
      });

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ expanded: "Hello John" }),
        });

      render(
        <SnippetsPanel
          open={true}
          onOpenChange={onOpenChange}
          onInsert={onInsert}
        />,
      );

      await waitFor(() => {
        expect(screen.getByText("Test Snippet")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Test Snippet"));

      await waitFor(() => {
        expect(
          screen.getByPlaceholderText("Enter name..."),
        ).toBeInTheDocument();
      });

      await user.type(screen.getByPlaceholderText("Enter name..."), "John");
      await user.click(screen.getByText("Insert Snippet"));

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/snippets/snippet-with-vars/expand",
          expect.objectContaining({
            method: "POST",
            body: JSON.stringify({ variables: { name: "John" } }),
          }),
        );
        expect(onInsert).toHaveBeenCalledWith("Hello John");
        expect(onOpenChange).toHaveBeenCalledWith(false);
      });
    });

    it("can navigate back from variable fill view", async () => {
      const user = userEvent.setup();
      const snippet = createMockSnippet({
        content: "Hello {name}",
        variables: ["name"],
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
      });

      render(
        <SnippetsPanel open={true} onOpenChange={vi.fn()} onInsert={vi.fn()} />,
      );

      await waitFor(() => {
        expect(screen.getByText("Test Snippet")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Test Snippet"));

      await waitFor(() => {
        expect(screen.getByText("Fill in variables")).toBeInTheDocument();
      });

      // Click back button (chevron icon with rotation)
      const backButton = screen.getByTestId("chevron-icon").closest("button");
      await user.click(backButton!);

      await waitFor(() => {
        expect(screen.getByText("Snippets")).toBeInTheDocument();
        expect(screen.queryByText("Fill in variables")).not.toBeInTheDocument();
      });
    });
  });

  describe("copy to clipboard", () => {
    it("copies snippet content when copy button is clicked", async () => {
      // Use pointerEventsCheck: 0 to bypass pointer-events: none on body from dialog overlay
      const user = userEvent.setup({ pointerEventsCheck: 0 });
      const snippet = createMockSnippet({ content: "Copy this text" });

      // Create a fresh mock for clipboard
      const clipboardWriteTextMock = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: clipboardWriteTextMock },
        writable: true,
        configurable: true,
      });

      // Use mockImplementation for persistent mock since debounced search might trigger additional fetches
      mockFetch.mockImplementation(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
        }),
      );

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Test Snippet")).toBeInTheDocument();
      });

      // The copy button is accessible via aria-label
      const copyButton = screen.getByLabelText("Copy");

      // Use act to wrap the click since it triggers async operations
      await act(async () => {
        await user.click(copyButton);
      });

      // Wait for the async clipboard operation
      await waitFor(() => {
        expect(clipboardWriteTextMock).toHaveBeenCalledWith("Copy this text");
      });
    });

    it("does not trigger insert when clicking copy button", async () => {
      const user = userEvent.setup();
      const onInsert = vi.fn();
      const snippet = createMockSnippet({ content: "Copy this text" });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
      });

      render(
        <SnippetsPanel
          open={true}
          onOpenChange={vi.fn()}
          onInsert={onInsert}
        />,
      );

      await waitFor(() => {
        expect(screen.getByText("Test Snippet")).toBeInTheDocument();
      });

      const copyButton = screen.getByLabelText("Copy");
      await user.click(copyButton);

      expect(onInsert).not.toHaveBeenCalled();
    });
  });

  describe("edit snippet", () => {
    it("opens edit form when edit button is clicked", async () => {
      const user = userEvent.setup();
      const snippet = createMockSnippet({ name: "Editable Snippet" });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Editable Snippet")).toBeInTheDocument();
      });

      const editButton = screen.getByLabelText("Edit");
      await user.click(editButton);

      await waitFor(() => {
        expect(screen.getByText("Edit Snippet")).toBeInTheDocument();
        expect(
          screen.getByText("Modify your text template"),
        ).toBeInTheDocument();
      });
    });

    it("pre-fills form with existing snippet data", async () => {
      const user = userEvent.setup();
      const snippet = createMockSnippet({
        name: "My Snippet",
        content: "My content",
        shortcut: "mysnip",
        category: "Work",
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("My Snippet")).toBeInTheDocument();
      });

      const editButton = screen.getByLabelText("Edit");
      await user.click(editButton);

      await waitFor(() => {
        expect(screen.getByDisplayValue("My Snippet")).toBeInTheDocument();
        expect(screen.getByDisplayValue("My content")).toBeInTheDocument();
        expect(screen.getByDisplayValue("mysnip")).toBeInTheDocument();
        expect(screen.getByDisplayValue("Work")).toBeInTheDocument();
      });
    });

    it("calls PATCH API when saving edited snippet", async () => {
      const user = userEvent.setup();
      const snippet = createMockSnippet({
        id: "edit-snippet",
        name: "Original Name",
      });

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () =>
            Promise.resolve({ snippet: { ...snippet, name: "Updated Name" } }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ snippets: [], categories: [] }),
        });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Original Name")).toBeInTheDocument();
      });

      const editButton = screen.getByLabelText("Edit");
      await user.click(editButton);

      await waitFor(() => {
        expect(screen.getByDisplayValue("Original Name")).toBeInTheDocument();
      });

      const nameInput = screen.getByDisplayValue("Original Name");
      await user.clear(nameInput);
      await user.type(nameInput, "Updated Name");

      await user.click(screen.getByText("Save Snippet"));

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/snippets/edit-snippet",
          expect.objectContaining({
            method: "PATCH",
          }),
        );
      });
    });

    it("can cancel editing and return to list", async () => {
      const user = userEvent.setup();
      const snippet = createMockSnippet({ name: "Editable Snippet" });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Editable Snippet")).toBeInTheDocument();
      });

      const editButton = screen.getByLabelText("Edit");
      await user.click(editButton);

      await waitFor(() => {
        expect(screen.getByText("Edit Snippet")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Cancel"));

      await waitFor(() => {
        expect(screen.getByText("Snippets")).toBeInTheDocument();
        expect(screen.queryByText("Edit Snippet")).not.toBeInTheDocument();
      });
    });
  });

  describe("delete snippet", () => {
    it("calls DELETE API when delete button is clicked", async () => {
      const user = userEvent.setup();
      const snippet = createMockSnippet({ id: "delete-snippet" });

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({}),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ snippets: [], categories: [] }),
        });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Test Snippet")).toBeInTheDocument();
      });

      const deleteButton = screen.getByLabelText("Delete");
      await user.click(deleteButton);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith("/api/snippets/delete-snippet", {
          method: "DELETE",
        });
      });
    });

    it("refreshes snippet list after deletion", async () => {
      const user = userEvent.setup();
      const snippet = createMockSnippet({ id: "delete-snippet" });

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({}),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ snippets: [], categories: [] }),
        });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Test Snippet")).toBeInTheDocument();
      });

      const deleteButton = screen.getByLabelText("Delete");
      await user.click(deleteButton);

      await waitFor(() => {
        // Third call should be the refresh
        expect(mockFetch).toHaveBeenCalledTimes(3);
      });
    });

    it("does not trigger insert when clicking delete button", async () => {
      const user = userEvent.setup();
      const onInsert = vi.fn();
      const snippet = createMockSnippet();

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({}),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ snippets: [], categories: [] }),
        });

      render(
        <SnippetsPanel
          open={true}
          onOpenChange={vi.fn()}
          onInsert={onInsert}
        />,
      );

      await waitFor(() => {
        expect(screen.getByText("Test Snippet")).toBeInTheDocument();
      });

      const deleteButton = screen.getByLabelText("Delete");
      await user.click(deleteButton);

      expect(onInsert).not.toHaveBeenCalled();
    });
  });

  describe("create snippet form", () => {
    it("renders all form fields", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("New Snippet")).toBeInTheDocument();
      });

      await user.click(screen.getByText("New Snippet"));

      await waitFor(() => {
        expect(screen.getByText("Name")).toBeInTheDocument();
        expect(screen.getByText("Content")).toBeInTheDocument();
        expect(screen.getByText("Shortcut")).toBeInTheDocument();
        expect(screen.getByText("Category")).toBeInTheDocument();
      });
    });

    it("shows variable syntax hint", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("New Snippet")).toBeInTheDocument();
      });

      await user.click(screen.getByText("New Snippet"));

      await waitFor(() => {
        expect(
          screen.getByText(/Use.*variable.*syntax for placeholders/),
        ).toBeInTheDocument();
      });
    });

    it("shows shortcut prefix hint", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("New Snippet")).toBeInTheDocument();
      });

      await user.click(screen.getByText("New Snippet"));

      await waitFor(() => {
        expect(
          screen.getByText("Type ;shortcut to insert"),
        ).toBeInTheDocument();
      });
    });

    it("extracts and displays variables from content", async () => {
      const user = userEvent.setup();
      // Mock multiple fetch calls since the debounced search may trigger
      mockFetch.mockImplementation(() =>
        Promise.resolve({
          ok: true,
          json: () => Promise.resolve({ snippets: [], categories: [] }),
        }),
      );

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("New Snippet")).toBeInTheDocument();
      });

      await user.click(screen.getByText("New Snippet"));

      await waitFor(() => {
        expect(
          screen.getByPlaceholderText(/Hi.*name.*following up on.*topic/),
        ).toBeInTheDocument();
      });

      const contentTextarea = screen.getByPlaceholderText(
        /Hi.*name.*following up on.*topic/,
      ) as HTMLTextAreaElement;

      // Clear and type new content - use double braces to escape { and }
      await user.clear(contentTextarea);
      await user.type(contentTextarea, "Hello {{first_name}}");

      // Wait for the typed content to appear in the textarea
      await waitFor(() => {
        expect(contentTextarea.value).toContain("{first_name}");
      });

      // Then check for variables display
      await waitFor(
        () => {
          expect(screen.getByText("Variables:")).toBeInTheDocument();
          expect(screen.getByText("first_name")).toBeInTheDocument();
        },
        { timeout: 2000 },
      );
    });

    it("disables save button when name is empty", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("New Snippet")).toBeInTheDocument();
      });

      await user.click(screen.getByText("New Snippet"));

      await waitFor(() => {
        expect(screen.getByText("Save Snippet")).toBeInTheDocument();
      });

      // Fill only content, leave name empty
      const contentTextarea = screen.getByPlaceholderText(
        /Hi.*name.*following up on.*topic/,
      );
      await user.type(contentTextarea, "Some content");

      expect(screen.getByText("Save Snippet")).toBeDisabled();
    });

    it("disables save button when content is empty", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("New Snippet")).toBeInTheDocument();
      });

      await user.click(screen.getByText("New Snippet"));

      await waitFor(() => {
        expect(
          screen.getByPlaceholderText("e.g., Follow-up email"),
        ).toBeInTheDocument();
      });

      // Fill only name, leave content empty
      const nameInput = screen.getByPlaceholderText("e.g., Follow-up email");
      await user.type(nameInput, "My Snippet");

      expect(screen.getByText("Save Snippet")).toBeDisabled();
    });

    it("enables save button when name and content are filled", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("New Snippet")).toBeInTheDocument();
      });

      await user.click(screen.getByText("New Snippet"));

      await waitFor(() => {
        expect(
          screen.getByPlaceholderText("e.g., Follow-up email"),
        ).toBeInTheDocument();
      });

      const nameInput = screen.getByPlaceholderText("e.g., Follow-up email");
      const contentTextarea = screen.getByPlaceholderText(
        /Hi.*name.*following up on.*topic/,
      );

      await user.type(nameInput, "My Snippet");
      await user.type(contentTextarea, "Some content");

      expect(screen.getByText("Save Snippet")).not.toBeDisabled();
    });

    it("calls POST API when creating new snippet", async () => {
      const user = userEvent.setup();
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ snippets: [], categories: [] }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ snippet: createMockSnippet() }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ snippets: [], categories: [] }),
        });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("New Snippet")).toBeInTheDocument();
      });

      await user.click(screen.getByText("New Snippet"));

      await waitFor(() => {
        expect(
          screen.getByPlaceholderText("e.g., Follow-up email"),
        ).toBeInTheDocument();
      });

      const nameInput = screen.getByPlaceholderText("e.g., Follow-up email");
      const contentTextarea = screen.getByPlaceholderText(
        /Hi.*name.*following up on.*topic/,
      );

      await user.type(nameInput, "New Snippet Name");
      await user.type(contentTextarea, "New snippet content");

      await user.click(screen.getByText("Save Snippet"));

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith(
          "/api/snippets",
          expect.objectContaining({
            method: "POST",
            headers: { "Content-Type": "application/json" },
          }),
        );
      });
    });

    it("sanitizes shortcut input to lowercase alphanumeric", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("New Snippet")).toBeInTheDocument();
      });

      await user.click(screen.getByText("New Snippet"));

      await waitFor(() => {
        expect(screen.getByPlaceholderText("followup")).toBeInTheDocument();
      });

      const shortcutInput = screen.getByPlaceholderText("followup");
      await user.type(shortcutInput, "Hello World 123!");

      // Should be sanitized to lowercase alphanumeric with underscore/hyphen
      await waitFor(() => {
        expect(shortcutInput).toHaveValue("helloworld123");
      });
    });
  });

  describe("accessibility", () => {
    it('has role="dialog" on the modal', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByRole("dialog")).toBeInTheDocument();
      });
    });

    it("action buttons have accessible labels", async () => {
      const snippet = createMockSnippet();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByLabelText("Copy")).toBeInTheDocument();
        expect(screen.getByLabelText("Edit")).toBeInTheDocument();
        expect(screen.getByLabelText("Delete")).toBeInTheDocument();
      });
    });

    it("search input is focusable", async () => {
      const user = userEvent.setup();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(
          screen.getByPlaceholderText("Search snippets..."),
        ).toBeInTheDocument();
      });

      const searchInput = screen.getByPlaceholderText("Search snippets...");
      await user.click(searchInput);

      expect(searchInput).toHaveFocus();
    });

    it("buttons have accessible titles", async () => {
      const snippet = createMockSnippet();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
      });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByTitle("Copy")).toBeInTheDocument();
        expect(screen.getByTitle("Edit")).toBeInTheDocument();
        expect(screen.getByTitle("Delete")).toBeInTheDocument();
      });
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

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(consoleSpy).toHaveBeenCalled();
      });

      consoleSpy.mockRestore();
    });

    it("handles delete error gracefully", async () => {
      const user = userEvent.setup();
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const snippet = createMockSnippet();

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 500,
        });

      render(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(screen.getByText("Test Snippet")).toBeInTheDocument();
      });

      const deleteButton = screen.getByLabelText("Delete");
      await user.click(deleteButton);

      await waitFor(() => {
        expect(consoleSpy).toHaveBeenCalled();
      });

      consoleSpy.mockRestore();
    });

    it("handles expand error gracefully", async () => {
      const user = userEvent.setup();
      const consoleSpy = vi
        .spyOn(console, "error")
        .mockImplementation(() => {});
      const snippet = createMockSnippet({
        content: "Hello {name}",
        variables: ["name"],
      });

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ snippets: [snippet], categories: [] }),
        })
        .mockResolvedValueOnce({
          ok: false,
          status: 500,
        });

      render(
        <SnippetsPanel open={true} onOpenChange={vi.fn()} onInsert={vi.fn()} />,
      );

      await waitFor(() => {
        expect(screen.getByText("Test Snippet")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Test Snippet"));

      await waitFor(() => {
        expect(
          screen.getByPlaceholderText("Enter name..."),
        ).toBeInTheDocument();
      });

      await user.type(screen.getByPlaceholderText("Enter name..."), "John");
      await user.click(screen.getByText("Insert Snippet"));

      await waitFor(() => {
        expect(consoleSpy).toHaveBeenCalled();
      });

      consoleSpy.mockRestore();
    });
  });

  describe("dialog open/close behavior", () => {
    it("fetches snippets when dialog opens", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ snippets: [], categories: [] }),
      });

      const { rerender } = render(
        <SnippetsPanel open={false} onOpenChange={vi.fn()} />,
      );

      expect(mockFetch).not.toHaveBeenCalled();

      rerender(<SnippetsPanel open={true} onOpenChange={vi.fn()} />);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith("/api/snippets?");
      });
    });

    it("does not fetch snippets when dialog is closed", () => {
      render(<SnippetsPanel open={false} onOpenChange={vi.fn()} />);

      expect(mockFetch).not.toHaveBeenCalled();
    });
  });
});

describe("useSnippetTrigger hook", () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("returns checkForTrigger function", () => {
    const inputRef = createRef<HTMLTextAreaElement>();
    const { result } = renderHook(() => useSnippetTrigger(inputRef, vi.fn()));

    expect(result.current.checkForTrigger).toBeDefined();
    expect(typeof result.current.checkForTrigger).toBe("function");
  });

  it("does nothing when input ref is null", async () => {
    const inputRef = createRef<HTMLTextAreaElement>();
    const onSnippetFound = vi.fn();

    const { result } = renderHook(() =>
      useSnippetTrigger(inputRef, onSnippetFound),
    );

    await act(async () => {
      await result.current.checkForTrigger();
    });

    expect(mockFetch).not.toHaveBeenCalled();
    expect(onSnippetFound).not.toHaveBeenCalled();
  });

  it("checks for shortcut pattern in input value", async () => {
    const textarea = document.createElement("textarea");
    textarea.value = "Hello ;hello";
    textarea.selectionStart = 12; // cursor at end

    const inputRef = { current: textarea };
    const onSnippetFound = vi.fn();

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          snippet: { id: "snippet-1", content: "Hello World", variables: [] },
        }),
    });

    const { result } = renderHook(() =>
      useSnippetTrigger(
        inputRef as React.RefObject<HTMLTextAreaElement>,
        onSnippetFound,
      ),
    );

    await act(async () => {
      await result.current.checkForTrigger();
    });

    expect(mockFetch).toHaveBeenCalledWith("/api/snippets/by-shortcut?s=hello");
  });

  it("calls onSnippetFound when snippet is found", async () => {
    const textarea = document.createElement("textarea");
    textarea.value = "Message ;greet";
    textarea.selectionStart = 14;

    const inputRef = { current: textarea };
    const onSnippetFound = vi.fn();
    const mockSnippet = { id: "snippet-1", content: "Hello!", variables: [] };

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () => Promise.resolve({ snippet: mockSnippet }),
    });

    const { result } = renderHook(() =>
      useSnippetTrigger(
        inputRef as React.RefObject<HTMLTextAreaElement>,
        onSnippetFound,
      ),
    );

    await act(async () => {
      await result.current.checkForTrigger();
    });

    expect(onSnippetFound).toHaveBeenCalledWith(mockSnippet);
  });

  it("does not call onSnippetFound when no shortcut pattern found", async () => {
    const textarea = document.createElement("textarea");
    textarea.value = "Hello world";
    textarea.selectionStart = 11;

    const inputRef = { current: textarea };
    const onSnippetFound = vi.fn();

    const { result } = renderHook(() =>
      useSnippetTrigger(
        inputRef as React.RefObject<HTMLTextAreaElement>,
        onSnippetFound,
      ),
    );

    await act(async () => {
      await result.current.checkForTrigger();
    });

    expect(mockFetch).not.toHaveBeenCalled();
    expect(onSnippetFound).not.toHaveBeenCalled();
  });

  it("does not call onSnippetFound when fetch fails", async () => {
    const textarea = document.createElement("textarea");
    textarea.value = ";notfound";
    textarea.selectionStart = 9;

    const inputRef = { current: textarea };
    const onSnippetFound = vi.fn();

    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 404,
    });

    const { result } = renderHook(() =>
      useSnippetTrigger(
        inputRef as React.RefObject<HTMLTextAreaElement>,
        onSnippetFound,
      ),
    );

    await act(async () => {
      await result.current.checkForTrigger();
    });

    expect(onSnippetFound).not.toHaveBeenCalled();
  });

  it("handles network errors gracefully", async () => {
    const textarea = document.createElement("textarea");
    textarea.value = ";test";
    textarea.selectionStart = 5;

    const inputRef = { current: textarea };
    const onSnippetFound = vi.fn();

    mockFetch.mockRejectedValueOnce(new Error("Network error"));

    const { result } = renderHook(() =>
      useSnippetTrigger(
        inputRef as React.RefObject<HTMLTextAreaElement>,
        onSnippetFound,
      ),
    );

    // Should not throw
    await act(async () => {
      await result.current.checkForTrigger();
    });

    expect(onSnippetFound).not.toHaveBeenCalled();
  });

  it("only looks for pattern before cursor position", async () => {
    const textarea = document.createElement("textarea");
    textarea.value = "Hello ;test more text";
    textarea.selectionStart = 11; // cursor at 't' in 'test'

    const inputRef = { current: textarea };
    const onSnippetFound = vi.fn();

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          snippet: { id: "snippet-1", content: "Test", variables: [] },
        }),
    });

    const { result } = renderHook(() =>
      useSnippetTrigger(
        inputRef as React.RefObject<HTMLTextAreaElement>,
        onSnippetFound,
      ),
    );

    await act(async () => {
      await result.current.checkForTrigger();
    });

    // Should find ;test even though there's text after
    expect(mockFetch).toHaveBeenCalledWith("/api/snippets/by-shortcut?s=test");
  });

  it("works with HTMLInputElement", async () => {
    const input = document.createElement("input");
    input.value = ";shortcut";
    input.selectionStart = 9;

    const inputRef = { current: input };
    const onSnippetFound = vi.fn();

    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: () =>
        Promise.resolve({
          snippet: {
            id: "snippet-1",
            content: "Shortcut content",
            variables: [],
          },
        }),
    });

    const { result } = renderHook(() =>
      useSnippetTrigger(
        inputRef as React.RefObject<HTMLInputElement>,
        onSnippetFound,
      ),
    );

    await act(async () => {
      await result.current.checkForTrigger();
    });

    expect(mockFetch).toHaveBeenCalledWith(
      "/api/snippets/by-shortcut?s=shortcut",
    );
    expect(onSnippetFound).toHaveBeenCalled();
  });
});
