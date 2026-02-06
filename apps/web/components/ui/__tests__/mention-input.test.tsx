import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { MentionInput } from "../mention-input";
import type { TeamMember } from "@/hooks/use-mention-autocomplete";

// Mock scrollIntoView since it's not available in jsdom
Element.prototype.scrollIntoView = vi.fn();

// Mock team members for testing
const mockTeamMembers: TeamMember[] = [
  {
    id: "user-1",
    name: "Alice Johnson",
    email: "alice@example.com",
    image: "https://example.com/alice.jpg",
  },
  { id: "user-2", name: "Bob Smith", email: "bob@example.com", image: null },
  {
    id: "user-3",
    name: "Charlie Brown",
    email: "charlie@example.com",
    image: "https://example.com/charlie.jpg",
  },
  { id: "user-4", name: null, email: "dave@example.com", image: null },
  { id: "user-5", name: "Eve Wilson", email: "eve@example.com", image: null },
];

// Helper function to create a mock fetch that returns filtered team members
function createMockFetchTeamMembers(delay = 0) {
  return vi.fn(async (query: string): Promise<TeamMember[]> => {
    if (delay > 0) {
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
    if (!query) return mockTeamMembers;
    return mockTeamMembers.filter(
      (m) =>
        m.name?.toLowerCase().includes(query.toLowerCase()) ||
        m.email?.toLowerCase().includes(query.toLowerCase()),
    );
  });
}

// Helper to advance timers and flush promises
async function advanceTimersAndFlush(ms: number) {
  await act(async () => {
    vi.advanceTimersByTime(ms);
    await Promise.resolve();
  });
}

describe("MentionInput", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  afterEach(() => {
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  describe("rendering", () => {
    it("renders a textarea element", () => {
      render(<MentionInput value="" onChange={() => {}} />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toBeInTheDocument();
      expect(textarea.tagName).toBe("TEXTAREA");
    });

    it("renders with placeholder text", () => {
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          placeholder="Type a message..."
        />,
      );
      const textarea = screen.getByPlaceholderText("Type a message...");
      expect(textarea).toBeInTheDocument();
    });

    it("renders with controlled value", () => {
      render(<MentionInput value="Hello world" onChange={() => {}} />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveValue("Hello world");
    });

    it("applies default styling classes", () => {
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          data-testid="styled-input"
        />,
      );
      const textarea = screen.getByTestId("styled-input");
      expect(textarea).toHaveClass("flex");
      expect(textarea).toHaveClass("min-h-[80px]");
      expect(textarea).toHaveClass("w-full");
      expect(textarea).toHaveClass("rounded-md");
      expect(textarea).toHaveClass("border");
    });

    it("merges custom className with default classes", () => {
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          className="custom-class"
          data-testid="custom-input"
        />,
      );
      const textarea = screen.getByTestId("custom-input");
      expect(textarea).toHaveClass("custom-class");
      expect(textarea).toHaveClass("flex");
      expect(textarea).toHaveClass("rounded-md");
    });

    it("has correct displayName", () => {
      expect(MentionInput.displayName).toBe("MentionInput");
    });

    it("renders within a container div", () => {
      const { container } = render(
        <MentionInput value="" onChange={() => {}} />,
      );
      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper.tagName).toBe("DIV");
      expect(wrapper).toHaveClass("relative");
    });
  });

  describe("text input", () => {
    it("calls onChange when value changes", async () => {
      const handleChange = vi.fn();
      render(<MentionInput value="" onChange={handleChange} />);
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "new value", selectionStart: 9 },
        });
      });

      expect(handleChange).toHaveBeenCalledWith("new value");
    });

    it("handles controlled input value updates", () => {
      const { rerender } = render(
        <MentionInput value="initial" onChange={() => {}} />,
      );
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveValue("initial");

      rerender(<MentionInput value="updated" onChange={() => {}} />);
      expect(textarea).toHaveValue("updated");
    });

    it("handles multiline input", () => {
      const multilineText = "Line 1\nLine 2\nLine 3";
      render(<MentionInput value={multilineText} onChange={() => {}} />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveValue(multilineText);
    });
  });

  describe("@ trigger for mentions", () => {
    it("opens dropdown when @ is typed", async () => {
      const mockFetch = createMockFetchTeamMembers();
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@", selectionStart: 1 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalled();
      });
    });

    it("does not open dropdown for regular text", async () => {
      const mockFetch = createMockFetchTeamMembers();
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "hello", selectionStart: 5 },
        });
      });

      await advanceTimersAndFlush(200);

      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("opens dropdown when @ is typed after whitespace", async () => {
      const mockFetch = createMockFetchTeamMembers();
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "Hello @", selectionStart: 7 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalled();
      });
    });
  });

  describe("mention popup display", () => {
    it("displays loading state while fetching", async () => {
      const mockFetch = createMockFetchTeamMembers(500);
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@", selectionStart: 1 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getByText("Searching...")).toBeInTheDocument();
      });
    });

    it("displays error state when fetch fails", async () => {
      const mockFetch = vi.fn().mockRejectedValue(new Error("Network error"));
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@", selectionStart: 1 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getByText("Network error")).toBeInTheDocument();
      });
    });

    it('displays "No teammates found" when search returns empty', async () => {
      const mockFetch = vi.fn().mockResolvedValue([]);
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@xyz", selectionStart: 4 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getByText("No teammates found")).toBeInTheDocument();
      });
    });

    it('displays "Type to search teammates" when no query', async () => {
      const mockFetch = vi.fn().mockResolvedValue([]);
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@", selectionStart: 1 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(
          screen.getByText("Type to search teammates"),
        ).toBeInTheDocument();
      });
    });

    it("applies custom dropdownClassName", async () => {
      const mockFetch = createMockFetchTeamMembers();
      const { container } = render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
          dropdownClassName="custom-dropdown"
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@", selectionStart: 1 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        const dropdown = container.querySelector(".custom-dropdown");
        expect(dropdown).toBeInTheDocument();
      });
    });
  });

  describe("user suggestions", () => {
    it("displays team member names in suggestions", async () => {
      const mockFetch = createMockFetchTeamMembers();
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@", selectionStart: 1 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getByText("Alice Johnson")).toBeInTheDocument();
        expect(screen.getByText("Bob Smith")).toBeInTheDocument();
      });
    });

    it("displays email when name is available", async () => {
      const mockFetch = createMockFetchTeamMembers();
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@alice", selectionStart: 6 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getByText("alice@example.com")).toBeInTheDocument();
      });
    });

    it("displays email as name when name is null", async () => {
      const mockFetch = createMockFetchTeamMembers();
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@dave", selectionStart: 5 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        // User with null name should show email as display name
        const options = screen.getAllByRole("option");
        expect(options.length).toBeGreaterThan(0);
      });
    });

    it("filters suggestions based on query", async () => {
      const mockFetch = createMockFetchTeamMembers();
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@alice", selectionStart: 6 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith("alice");
      });
    });

    it("limits results based on maxResults option", async () => {
      const mockFetch = createMockFetchTeamMembers();
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{
            fetchTeamMembers: mockFetch,
            maxResults: 2,
            debounceMs: 0,
          }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@", selectionStart: 1 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        const options = screen.getAllByRole("option");
        expect(options.length).toBeLessThanOrEqual(2);
      });
    });
  });

  describe("mention selection", () => {
    it("inserts mention when clicking on suggestion", async () => {
      const mockFetch = createMockFetchTeamMembers();
      const handleChange = vi.fn();
      render(
        <MentionInput
          value=""
          onChange={handleChange}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      // First, trigger the dropdown with @ali
      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@ali", selectionStart: 4 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getByText("Alice Johnson")).toBeInTheDocument();
      });

      await act(async () => {
        fireEvent.click(screen.getByText("Alice Johnson"));
        // Flush the setTimeout used to move cursor after selection
        vi.advanceTimersByTime(10);
      });

      expect(handleChange).toHaveBeenCalledWith(
        expect.stringContaining("@[Alice Johnson](user-1)"),
      );
    });

    it("calls onMentionSelect callback when mention is selected", async () => {
      const mockFetch = createMockFetchTeamMembers();
      const handleMentionSelect = vi.fn();
      const handleChange = vi.fn();
      render(
        <MentionInput
          value=""
          onChange={handleChange}
          onMentionSelect={handleMentionSelect}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@ali", selectionStart: 4 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getByText("Alice Johnson")).toBeInTheDocument();
      });

      await act(async () => {
        fireEvent.click(screen.getByText("Alice Johnson"));
        // Flush the setTimeout used to move cursor after selection
        vi.advanceTimersByTime(10);
      });

      expect(handleMentionSelect).toHaveBeenCalledWith(
        expect.objectContaining({ id: "user-1", name: "Alice Johnson" }),
      );
    });

    it("closes dropdown after selection", async () => {
      const mockFetch = createMockFetchTeamMembers();
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@ali", selectionStart: 4 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getByText("Alice Johnson")).toBeInTheDocument();
      });

      await act(async () => {
        fireEvent.click(screen.getByText("Alice Johnson"));
      });

      await waitFor(() => {
        expect(screen.queryByText("Alice Johnson")).not.toBeInTheDocument();
      });
    });

    it("inserts mention with email when name is null", async () => {
      const mockFetch = vi
        .fn()
        .mockResolvedValue([
          { id: "user-4", name: null, email: "dave@example.com", image: null },
        ]);
      const handleChange = vi.fn();
      render(
        <MentionInput
          value=""
          onChange={handleChange}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@dave", selectionStart: 5 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        const option = screen.getByRole("option");
        expect(option).toBeInTheDocument();
      });

      await act(async () => {
        fireEvent.click(screen.getByRole("option"));
        // Flush the setTimeout used to move cursor after selection
        vi.advanceTimersByTime(10);
      });

      expect(handleChange).toHaveBeenCalledWith(
        expect.stringContaining("@[dave@example.com](user-4)"),
      );
    });
  });

  describe("mention rendering in input", () => {
    it("displays mention format correctly in textarea", () => {
      const value = "Hello @[Alice Johnson](user-1) how are you?";
      render(<MentionInput value={value} onChange={() => {}} />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveValue(value);
    });

    it("preserves mention format on value change", () => {
      const value = "Hey @[Bob Smith](user-2)!";
      const { rerender } = render(
        <MentionInput value="" onChange={() => {}} />,
      );
      rerender(<MentionInput value={value} onChange={() => {}} />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveValue(value);
    });
  });

  describe("multiple mentions", () => {
    it("allows inserting multiple mentions", async () => {
      const mockFetch = createMockFetchTeamMembers();
      const handleChange = vi.fn();

      render(
        <MentionInput
          value=""
          onChange={handleChange}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );

      const textarea = screen.getByRole("textbox");

      // First mention
      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@ali", selectionStart: 4 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getByText("Alice Johnson")).toBeInTheDocument();
      });

      await act(async () => {
        fireEvent.click(screen.getByText("Alice Johnson"));
        vi.advanceTimersByTime(10);
      });

      // Get the value that was set
      const firstValue =
        handleChange.mock.calls[handleChange.mock.calls.length - 1][0];
      expect(firstValue).toContain("@[Alice Johnson](user-1)");

      // Now verify we can type a second mention query - the dropdown should appear
      // Simulate typing " and @bob" after the first mention
      const secondMentionValue = "@[Alice Johnson](user-1) and @bob";
      await act(async () => {
        fireEvent.change(textarea, {
          target: {
            value: secondMentionValue,
            selectionStart: secondMentionValue.length,
          },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getByText("Bob Smith")).toBeInTheDocument();
      });
    });
  });

  describe("keyboard navigation in suggestions", () => {
    it("moves selection down with ArrowDown", async () => {
      const mockFetch = createMockFetchTeamMembers();
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@", selectionStart: 1 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getAllByRole("option").length).toBeGreaterThan(0);
      });

      // First item should be selected by default
      const firstOption = screen.getAllByRole("option")[0];
      expect(firstOption).toHaveAttribute("aria-selected", "true");

      // Press ArrowDown
      await act(async () => {
        fireEvent.keyDown(textarea, { key: "ArrowDown" });
      });

      // Second item should now be selected
      await waitFor(() => {
        const options = screen.getAllByRole("option");
        expect(options[0]).toHaveAttribute("aria-selected", "false");
        expect(options[1]).toHaveAttribute("aria-selected", "true");
      });
    });

    it("moves selection up with ArrowUp", async () => {
      const mockFetch = createMockFetchTeamMembers();
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@", selectionStart: 1 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getAllByRole("option").length).toBeGreaterThan(1);
      });

      // Move down first
      await act(async () => {
        fireEvent.keyDown(textarea, { key: "ArrowDown" });
        fireEvent.keyDown(textarea, { key: "ArrowDown" });
      });

      // Now move back up
      await act(async () => {
        fireEvent.keyDown(textarea, { key: "ArrowUp" });
      });

      await waitFor(() => {
        const options = screen.getAllByRole("option");
        expect(options[1]).toHaveAttribute("aria-selected", "true");
      });
    });

    it("selects mention with Enter key", async () => {
      const mockFetch = createMockFetchTeamMembers();
      const handleChange = vi.fn();
      render(
        <MentionInput
          value=""
          onChange={handleChange}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@ali", selectionStart: 4 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getByText("Alice Johnson")).toBeInTheDocument();
      });

      await act(async () => {
        fireEvent.keyDown(textarea, { key: "Enter" });
        // Flush the setTimeout used to move cursor after selection
        vi.advanceTimersByTime(10);
      });

      expect(handleChange).toHaveBeenCalledWith(
        expect.stringContaining("@[Alice Johnson](user-1)"),
      );
    });

    it("selects mention with Tab key", async () => {
      const mockFetch = createMockFetchTeamMembers();
      const handleChange = vi.fn();
      render(
        <MentionInput
          value=""
          onChange={handleChange}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@ali", selectionStart: 4 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getByText("Alice Johnson")).toBeInTheDocument();
      });

      await act(async () => {
        fireEvent.keyDown(textarea, { key: "Tab" });
        // Flush the setTimeout used to move cursor after selection
        vi.advanceTimersByTime(10);
      });

      expect(handleChange).toHaveBeenCalledWith(
        expect.stringContaining("@[Alice Johnson](user-1)"),
      );
    });

    it("closes dropdown with Escape key", async () => {
      const mockFetch = createMockFetchTeamMembers();
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@", selectionStart: 1 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getAllByRole("option").length).toBeGreaterThan(0);
      });

      await act(async () => {
        fireEvent.keyDown(textarea, { key: "Escape" });
      });

      await waitFor(() => {
        expect(screen.queryByRole("option")).not.toBeInTheDocument();
      });
    });

    it("does not move selection past first item with ArrowUp", async () => {
      const mockFetch = createMockFetchTeamMembers();
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@", selectionStart: 1 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getAllByRole("option").length).toBeGreaterThan(0);
      });

      // Try to move up when already at first item
      await act(async () => {
        fireEvent.keyDown(textarea, { key: "ArrowUp" });
        fireEvent.keyDown(textarea, { key: "ArrowUp" });
      });

      await waitFor(() => {
        const options = screen.getAllByRole("option");
        expect(options[0]).toHaveAttribute("aria-selected", "true");
      });
    });

    it("does not move selection past last item with ArrowDown", async () => {
      const mockFetch = vi.fn().mockResolvedValue([
        { id: "user-1", name: "Alice", email: "alice@test.com", image: null },
        { id: "user-2", name: "Bob", email: "bob@test.com", image: null },
      ]);
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@", selectionStart: 1 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getAllByRole("option").length).toBe(2);
      });

      // Move down past the last item
      await act(async () => {
        fireEvent.keyDown(textarea, { key: "ArrowDown" });
        fireEvent.keyDown(textarea, { key: "ArrowDown" });
        fireEvent.keyDown(textarea, { key: "ArrowDown" });
      });

      await waitFor(() => {
        const options = screen.getAllByRole("option");
        expect(options[1]).toHaveAttribute("aria-selected", "true");
      });
    });

    it("calls original onKeyDown handler", async () => {
      const handleKeyDown = vi.fn();
      const mockFetch = createMockFetchTeamMembers();
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          onKeyDown={handleKeyDown}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@", selectionStart: 1 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getAllByRole("option").length).toBeGreaterThan(0);
      });

      await act(async () => {
        fireEvent.keyDown(textarea, { key: "ArrowDown" });
      });

      expect(handleKeyDown).toHaveBeenCalled();
    });
  });

  describe("onChange callback with mentions data", () => {
    it("provides full mention syntax in onChange", async () => {
      const mockFetch = createMockFetchTeamMembers();
      const handleChange = vi.fn();
      render(
        <MentionInput
          value=""
          onChange={handleChange}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "Hello @ali", selectionStart: 10 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getByText("Alice Johnson")).toBeInTheDocument();
      });

      await act(async () => {
        fireEvent.click(screen.getByText("Alice Johnson"));
        // Flush the setTimeout used to move cursor after selection
        vi.advanceTimersByTime(10);
      });

      // Check that the value includes the mention format
      expect(handleChange).toHaveBeenCalledWith(
        expect.stringMatching(/Hello @\[Alice Johnson\]\(user-1\)/),
      );
    });
  });

  describe("ref forwarding", () => {
    it("forwards ref to textarea element", () => {
      const ref = createRef<HTMLTextAreaElement>();
      render(<MentionInput ref={ref} value="" onChange={() => {}} />);

      expect(ref.current).toBeInstanceOf(HTMLTextAreaElement);
    });

    it("allows programmatic focus via ref", () => {
      const ref = createRef<HTMLTextAreaElement>();
      render(<MentionInput ref={ref} value="" onChange={() => {}} />);

      ref.current?.focus();

      expect(ref.current).toHaveFocus();
    });

    it("allows programmatic value access via ref", () => {
      const ref = createRef<HTMLTextAreaElement>();
      render(<MentionInput ref={ref} value="test value" onChange={() => {}} />);

      expect(ref.current?.value).toBe("test value");
    });
  });

  describe("disabled state", () => {
    it("renders as disabled when disabled prop is true", () => {
      render(<MentionInput value="" onChange={() => {}} disabled />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toBeDisabled();
    });

    it("applies disabled styling classes", () => {
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          disabled
          data-testid="disabled-input"
        />,
      );
      const textarea = screen.getByTestId("disabled-input");
      expect(textarea).toHaveClass("disabled:cursor-not-allowed");
      expect(textarea).toHaveClass("disabled:opacity-50");
    });
  });

  describe("custom renderMentionItem", () => {
    it("uses custom render function for mention items", async () => {
      const mockFetch = createMockFetchTeamMembers();
      const customRender = (member: TeamMember, isSelected: boolean) => (
        <div
          data-testid={`custom-item-${member.id}`}
          data-selected={isSelected}
        >
          Custom: {member.name}
        </div>
      );

      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
          renderMentionItem={customRender}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@ali", selectionStart: 4 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getByTestId("custom-item-user-1")).toBeInTheDocument();
        expect(screen.getByText("Custom: Alice Johnson")).toBeInTheDocument();
      });
    });
  });

  describe("closing dropdown on click outside", () => {
    it("closes dropdown when clicking outside", async () => {
      const mockFetch = createMockFetchTeamMembers();
      render(
        <div>
          <MentionInput
            value=""
            onChange={() => {}}
            mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
          />
          <button data-testid="outside-button">Outside</button>
        </div>,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@", selectionStart: 1 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getAllByRole("option").length).toBeGreaterThan(0);
      });

      // Click outside
      await act(async () => {
        fireEvent.mouseDown(screen.getByTestId("outside-button"));
      });

      await waitFor(() => {
        expect(screen.queryByRole("option")).not.toBeInTheDocument();
      });
    });
  });

  describe("accessibility", () => {
    it('has proper role="option" on suggestion items', async () => {
      const mockFetch = createMockFetchTeamMembers();
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@", selectionStart: 1 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        const options = screen.getAllByRole("option");
        expect(options.length).toBeGreaterThan(0);
        options.forEach((option) => {
          expect(option).toHaveAttribute("role", "option");
        });
      });
    });

    it("has proper aria-selected on suggestion items", async () => {
      const mockFetch = createMockFetchTeamMembers();
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@", selectionStart: 1 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        const options = screen.getAllByRole("option");
        expect(options[0]).toHaveAttribute("aria-selected", "true");
        if (options.length > 1) {
          expect(options[1]).toHaveAttribute("aria-selected", "false");
        }
      });
    });

    it("can be associated with a label via htmlFor", () => {
      render(
        <>
          <label htmlFor="labeled-input">Comment</label>
          <MentionInput id="labeled-input" value="" onChange={() => {}} />
        </>,
      );
      const textarea = screen.getByLabelText("Comment");
      expect(textarea).toBeInTheDocument();
    });

    it("supports aria-label attribute", () => {
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          aria-label="Mention input"
        />,
      );
      const textarea = screen.getByLabelText("Mention input");
      expect(textarea).toBeInTheDocument();
    });

    it("supports aria-describedby attribute", () => {
      render(
        <>
          <MentionInput
            value=""
            onChange={() => {}}
            aria-describedby="helper-text"
          />
          <span id="helper-text">Use @ to mention teammates</span>
        </>,
      );
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveAttribute("aria-describedby", "helper-text");
    });

    it("is focusable via keyboard", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      render(
        <>
          <button>First</button>
          <MentionInput
            value=""
            onChange={() => {}}
            data-testid="keyboard-input"
          />
        </>,
      );

      await user.tab();
      await user.tab();

      const textarea = screen.getByTestId("keyboard-input");
      expect(textarea).toHaveFocus();
    });

    it("prevents default on arrow keys when dropdown is open", async () => {
      const mockFetch = createMockFetchTeamMembers();
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@", selectionStart: 1 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getAllByRole("option").length).toBeGreaterThan(0);
      });

      const event = new KeyboardEvent("keydown", {
        key: "ArrowDown",
        bubbles: true,
        cancelable: true,
      });
      const preventDefaultSpy = vi.spyOn(event, "preventDefault");

      textarea.dispatchEvent(event);

      expect(preventDefaultSpy).toHaveBeenCalled();
    });
  });

  describe("HTML attributes", () => {
    it("passes through id attribute", () => {
      render(<MentionInput id="my-input" value="" onChange={() => {}} />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveAttribute("id", "my-input");
    });

    it("passes through name attribute", () => {
      render(<MentionInput name="comment" value="" onChange={() => {}} />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveAttribute("name", "comment");
    });

    it("passes through required attribute", () => {
      render(<MentionInput required value="" onChange={() => {}} />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toBeRequired();
    });

    it("passes through maxLength attribute", () => {
      render(<MentionInput maxLength={500} value="" onChange={() => {}} />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveAttribute("maxLength", "500");
    });

    it("passes through rows attribute", () => {
      render(<MentionInput rows={5} value="" onChange={() => {}} />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveAttribute("rows", "5");
    });

    it("passes through data-testid attribute", () => {
      render(
        <MentionInput data-testid="test-input" value="" onChange={() => {}} />,
      );
      const textarea = screen.getByTestId("test-input");
      expect(textarea).toBeInTheDocument();
    });
  });

  describe("debouncing", () => {
    it("debounces search requests", async () => {
      const mockFetch = vi.fn().mockResolvedValue(mockTeamMembers);
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 150 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      // Type rapidly - all within debounce window
      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@a", selectionStart: 2 },
        });
        // Wait a tiny bit but less than debounce
        vi.advanceTimersByTime(50);
        fireEvent.change(textarea, {
          target: { value: "@al", selectionStart: 3 },
        });
        // Wait a tiny bit but less than debounce
        vi.advanceTimersByTime(50);
        fireEvent.change(textarea, {
          target: { value: "@ali", selectionStart: 4 },
        });
      });

      // Advance past debounce time
      await advanceTimersAndFlush(200);

      await waitFor(() => {
        // Should call with the final debounced value
        expect(mockFetch).toHaveBeenCalledWith("ali");
      });
    });
  });

  describe("edge cases", () => {
    it("handles empty string value", () => {
      render(<MentionInput value="" onChange={() => {}} />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveValue("");
    });

    it("handles special characters in input", async () => {
      const handleChange = vi.fn();
      render(<MentionInput value="" onChange={handleChange} />);
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: {
            value: '<script>alert("xss")</script>',
            selectionStart: 30,
          },
        });
      });

      expect(handleChange).toHaveBeenCalledWith(
        '<script>alert("xss")</script>',
      );
    });

    it("handles unicode characters", () => {
      const unicode = "Hello \u{1F600} @user";
      render(<MentionInput value={unicode} onChange={() => {}} />);
      const textarea = screen.getByRole("textbox");
      expect(textarea).toHaveValue(unicode);
    });

    it("handles mentions at start of input", async () => {
      const mockFetch = createMockFetchTeamMembers();
      const handleChange = vi.fn();
      render(
        <MentionInput
          value=""
          onChange={handleChange}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@ali", selectionStart: 4 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getByText("Alice Johnson")).toBeInTheDocument();
      });

      await act(async () => {
        fireEvent.click(screen.getByText("Alice Johnson"));
      });

      expect(handleChange).toHaveBeenCalledWith(
        expect.stringContaining("@[Alice Johnson](user-1)"),
      );
    });

    it("handles @ in the middle of text", async () => {
      const mockFetch = createMockFetchTeamMembers();
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      // Type "Hello @ali" and position cursor after @ali
      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "Hello @ali", selectionStart: 10 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(screen.getByText("Alice Johnson")).toBeInTheDocument();
      });
    });

    it("handles cursor in middle of existing mention query", async () => {
      const mockFetch = createMockFetchTeamMembers();
      render(
        <MentionInput
          value=""
          onChange={() => {}}
          mentionOptions={{ fetchTeamMembers: mockFetch, debounceMs: 0 }}
        />,
      );
      const textarea = screen.getByRole("textbox");

      // Type "@ali" then position cursor after "@al" (before the "i")
      await act(async () => {
        fireEvent.change(textarea, {
          target: { value: "@ali", selectionStart: 3 },
        });
      });

      await advanceTimersAndFlush(10);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith("al");
      });
    });
  });
});
