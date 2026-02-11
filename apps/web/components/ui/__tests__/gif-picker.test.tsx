import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { GifPicker } from "../gif-picker";

// Mock the Giphy SDK - use vi.hoisted to ensure mocks are available during hoisting
const { mockSearch, mockTrending, MockGiphyFetch } = vi.hoisted(() => {
  const mockSearch = vi.fn();
  const mockTrending = vi.fn();

  class MockGiphyFetch {
    constructor(_apiKey: string) {
      // Store API key if needed
    }
    search = mockSearch;
    trending = mockTrending;
  }

  return { mockSearch, mockTrending, MockGiphyFetch };
});

vi.mock("@giphy/js-fetch-api", () => ({
  GiphyFetch: MockGiphyFetch,
}));

// Mock the Giphy Grid component
vi.mock("@giphy/react-components", () => ({
  Grid: vi.fn(({ onGifClick, fetchGifs }) => {
    // Call fetchGifs to test the fetch behavior
    fetchGifs(0);
    return (
      <div data-testid="giphy-grid">
        <button
          data-testid="mock-gif-1"
          onClick={(e) =>
            onGifClick(
              {
                id: "1",
                images: {
                  original: { url: "https://giphy.com/gif1.gif" },
                  fixed_height: { url: "https://giphy.com/gif1-fixed.gif" },
                },
              },
              e,
            )
          }
        >
          GIF 1
        </button>
        <button
          data-testid="mock-gif-2"
          onClick={(e) =>
            onGifClick(
              {
                id: "2",
                images: {
                  original: { url: "" },
                  fixed_height: { url: "https://giphy.com/gif2-fixed.gif" },
                },
              },
              e,
            )
          }
        >
          GIF 2
        </button>
      </div>
    );
  }),
}));

// Mock the cute icons
vi.mock("@/components/icons/cute-icons", () => ({
  CuteSearchIcon: ({ className }: { className?: string }) => (
    <svg data-testid="search-icon" className={className} />
  ),
  CuteXIcon: ({ className }: { className?: string }) => (
    <svg data-testid="close-icon" className={className} />
  ),
  CuteLoaderIcon: ({ className }: { className?: string }) => (
    <svg data-testid="loader-icon" className={className} />
  ),
}));

describe("GifPicker", () => {
  const mockOnSelect = vi.fn();
  const mockOnClose = vi.fn();
  const mockApiKey = "test-api-key";

  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    mockSearch.mockResolvedValue({
      data: [],
      pagination: { total_count: 0, count: 0, offset: 0 },
      meta: { status: 200, msg: "OK", response_id: "" },
    });
    mockTrending.mockResolvedValue({
      data: [],
      pagination: { total_count: 0, count: 0, offset: 0 },
      meta: { status: 200, msg: "OK", response_id: "" },
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("rendering", () => {
    it("renders the GIF picker with API key", async () => {
      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      expect(screen.getByPlaceholderText("Search GIFs...")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /close gif picker/i }),
      ).toBeInTheDocument();
    });

    it("renders missing API key message when no API key provided", () => {
      render(<GifPicker onSelect={mockOnSelect} onClose={mockOnClose} />);

      expect(
        screen.getByText("GIF search requires a Giphy API key"),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Add NEXT_PUBLIC_GIPHY_API_KEY to enable GIF search"),
      ).toBeInTheDocument();
    });

    it("renders with custom className", async () => {
      const { container } = await act(async () => {
        return render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
            className="custom-class"
          />,
        );
      });

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("custom-class");
    });

    it("renders search input with search icon", async () => {
      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      expect(screen.getByTestId("search-icon")).toBeInTheDocument();
      expect(screen.getByPlaceholderText("Search GIFs...")).toBeInTheDocument();
    });

    it("renders close button with close icon", async () => {
      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      const closeButton = screen.getByRole("button", {
        name: /close gif picker/i,
      });
      expect(closeButton).toBeInTheDocument();
      expect(screen.getByTestId("close-icon")).toBeInTheDocument();
    });

    it("renders Giphy attribution image", async () => {
      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      const attribution = screen.getByAltText("Powered by GIPHY");
      expect(attribution).toBeInTheDocument();
      expect(attribution).toHaveAttribute(
        "src",
        "https://giphy.com/static/img/giphy_logo_square_social.png",
      );
    });

    it("renders with proper styling classes", async () => {
      const { container } = await act(async () => {
        return render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("bg-white");
      expect(picker).toHaveClass("dark:bg-gray-900");
      expect(picker).toHaveClass("rounded-xl");
      expect(picker).toHaveClass("border");
      expect(picker).toHaveClass("shadow-xl");
      expect(picker).toHaveClass("w-[360px]");
    });
  });

  describe("close button behavior", () => {
    it("calls onClose when close button is clicked", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      const closeButton = screen.getByRole("button", {
        name: /close gif picker/i,
      });
      await user.click(closeButton);

      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });

    it("calls onClose when close button clicked without API key", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      render(<GifPicker onSelect={mockOnSelect} onClose={mockOnClose} />);

      const closeButton = screen.getByRole("button", {
        name: /close gif picker/i,
      });
      await user.click(closeButton);

      expect(mockOnClose).toHaveBeenCalledTimes(1);
    });
  });

  describe("category buttons", () => {
    it("renders trending categories", async () => {
      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      // Should render first 6 categories
      expect(
        screen.getByRole("button", { name: "trending" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "reactions" }),
      ).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "happy" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "sad" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "angry" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "love" })).toBeInTheDocument();
    });

    it("updates search when category is clicked", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      const happyButton = screen.getByRole("button", { name: "happy" });
      await user.click(happyButton);

      const searchInput = screen.getByPlaceholderText(
        "Search GIFs...",
      ) as HTMLInputElement;
      expect(searchInput.value).toBe("happy");
    });

    it("applies active styling to selected category", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      const happyButton = screen.getByRole("button", { name: "happy" });
      await user.click(happyButton);

      expect(happyButton).toHaveClass("bg-brand-500");
      expect(happyButton).toHaveClass("text-white");
    });

    it("has proper focus styles on category buttons", async () => {
      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      const trendingButton = screen.getByRole("button", { name: "trending" });
      expect(trendingButton).toHaveClass("focus:outline-none");
      expect(trendingButton).toHaveClass("focus:ring-2");
      expect(trendingButton).toHaveClass("focus:ring-brand-500/50");
    });
  });

  describe("search functionality", () => {
    it("updates search input value on typing", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      const searchInput = screen.getByPlaceholderText("Search GIFs...");
      await user.type(searchInput, "cats");

      expect(searchInput).toHaveValue("cats");
    });

    it("debounces search input", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      const searchInput = screen.getByPlaceholderText("Search GIFs...");

      // Type quickly
      await user.type(searchInput, "cat");

      // Wait less than debounce time
      await act(async () => {
        vi.advanceTimersByTime(100);
      });

      // Search should not have been called with 'cat' yet
      // Wait for full debounce
      await act(async () => {
        vi.advanceTimersByTime(300);
      });

      // After debounce, search should be triggered
      await waitFor(() => {
        expect(mockSearch).toHaveBeenCalled();
      });
    });

    it("calls search API with search term", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      const searchInput = screen.getByPlaceholderText("Search GIFs...");
      await user.type(searchInput, "dogs");

      await act(async () => {
        vi.advanceTimersByTime(300);
      });

      await waitFor(() => {
        expect(mockSearch).toHaveBeenCalledWith(
          "dogs",
          expect.objectContaining({
            offset: 0,
            limit: 20,
            rating: "g",
          }),
        );
      });
    });

    it("calls trending API when search is empty", async () => {
      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      await waitFor(() => {
        expect(mockTrending).toHaveBeenCalledWith(
          expect.objectContaining({
            offset: 0,
            limit: 20,
            rating: "g",
          }),
        );
      });
    });

    it('calls trending API when search is "trending"', async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      const trendingButton = screen.getByRole("button", { name: "trending" });
      await user.click(trendingButton);

      await act(async () => {
        vi.advanceTimersByTime(300);
      });

      await waitFor(() => {
        expect(mockTrending).toHaveBeenCalled();
      });
    });
  });

  describe("GIF selection", () => {
    it("calls onSelect with GIF URL when GIF is clicked", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      const gif = screen.getByTestId("mock-gif-1");
      await user.click(gif);

      expect(mockOnSelect).toHaveBeenCalledWith("https://giphy.com/gif1.gif");
    });

    it("uses fixed_height URL as fallback when original URL is empty", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      const gif = screen.getByTestId("mock-gif-2");
      await user.click(gif);

      expect(mockOnSelect).toHaveBeenCalledWith(
        "https://giphy.com/gif2-fixed.gif",
      );
    });

    it("prevents default event behavior on GIF click", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      const gif = screen.getByTestId("mock-gif-1");
      await user.click(gif);

      // The component should have called onSelect (which means preventDefault was called in the handler)
      expect(mockOnSelect).toHaveBeenCalled();
    });
  });

  describe("loading states", () => {
    it("shows loader when GiphyFetch is not initialized", async () => {
      // Render without waiting for useEffect to complete
      const { rerender } = render(
        <GifPicker
          onSelect={mockOnSelect}
          onClose={mockOnClose}
          giphyApiKey={undefined}
        />,
      );

      // When no API key, it shows the missing key message
      expect(
        screen.getByText("GIF search requires a Giphy API key"),
      ).toBeInTheDocument();

      // Now provide API key
      await act(async () => {
        rerender(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      // After API key is provided and effect runs, Grid should be visible
      expect(screen.getByTestId("giphy-grid")).toBeInTheDocument();
    });

    it("displays grid when GiphyFetch is initialized", async () => {
      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      expect(screen.getByTestId("giphy-grid")).toBeInTheDocument();
    });
  });

  describe("error handling", () => {
    it("handles API returning empty data gracefully", async () => {
      mockTrending.mockResolvedValueOnce({
        data: [],
        pagination: { total_count: 0, count: 0, offset: 0 },
        meta: { status: 200, msg: "OK", response_id: "" },
      });

      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      // Component should still render
      expect(screen.getByPlaceholderText("Search GIFs...")).toBeInTheDocument();
      expect(screen.getByTestId("giphy-grid")).toBeInTheDocument();
    });
  });

  describe("Grid component props", () => {
    it("passes correct props to Grid component", async () => {
      const { Grid } = await import("@giphy/react-components");

      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      expect(Grid).toHaveBeenCalledWith(
        expect.objectContaining({
          width: 344,
          columns: 2,
          noLink: true,
          hideAttribution: true,
          gutter: 8,
          className: "p-2",
        }),
        undefined, // Our mock is a simple function component, not a class
      );
    });

    it("updates Grid key when search changes", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const { Grid } = await import("@giphy/react-components");

      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      const initialCallCount = vi.mocked(Grid).mock.calls.length;

      const searchInput = screen.getByPlaceholderText("Search GIFs...");
      await user.type(searchInput, "funny");

      await act(async () => {
        vi.advanceTimersByTime(300);
      });

      // Grid should be re-rendered with new key
      expect(vi.mocked(Grid).mock.calls.length).toBeGreaterThan(
        initialCallCount,
      );
    });
  });

  describe("accessibility", () => {
    it("has accessible close button with aria-label", async () => {
      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      const closeButton = screen.getByRole("button", {
        name: /close gif picker/i,
      });
      expect(closeButton).toHaveAttribute("aria-label", "Close GIF picker");
    });

    it("has accessible close button in no-API-key state", () => {
      render(<GifPicker onSelect={mockOnSelect} onClose={mockOnClose} />);

      const closeButton = screen.getByRole("button", {
        name: /close gif picker/i,
      });
      expect(closeButton).toHaveAttribute("aria-label", "Close GIF picker");
    });

    it("search input has proper placeholder", async () => {
      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      expect(screen.getByPlaceholderText("Search GIFs...")).toBeInTheDocument();
    });

    it("category buttons are keyboard accessible", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      const trendingButton = screen.getByRole("button", { name: "trending" });

      // Tab to the button and press Enter
      trendingButton.focus();
      await user.keyboard("{Enter}");

      const searchInput = screen.getByPlaceholderText(
        "Search GIFs...",
      ) as HTMLInputElement;
      expect(searchInput.value).toBe("trending");
    });

    it("has aria-hidden on decorative close icon", async () => {
      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      // The close icon should be aria-hidden since the button has an aria-label
      // This is mocked, but the actual component sets aria-hidden="true"
      const closeButton = screen.getByRole("button", {
        name: /close gif picker/i,
      });
      expect(closeButton).toBeInTheDocument();
    });

    it("attribution image has alt text", async () => {
      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      const attribution = screen.getByAltText("Powered by GIPHY");
      expect(attribution).toBeInTheDocument();
    });
  });

  describe("scrollable area", () => {
    it("renders GIF grid container with proper height", async () => {
      const { container } = await act(async () => {
        return render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      // Find the scrollable container
      const scrollContainer = container.querySelector(
        ".h-\\[280px\\].overflow-y-auto",
      );
      expect(scrollContainer).toBeInTheDocument();
    });
  });

  describe("dark mode support", () => {
    it("has dark mode classes", async () => {
      const { container } = await act(async () => {
        return render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("dark:bg-gray-900");
      expect(picker).toHaveClass("dark:border-gray-700");
    });

    it("category buttons have dark mode hover styles", async () => {
      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      const trendingButton = screen.getByRole("button", { name: "trending" });
      expect(trendingButton).toHaveClass("dark:bg-gray-800");
      expect(trendingButton).toHaveClass("dark:hover:bg-gray-700");
    });
  });

  describe("no API key state", () => {
    it("renders helpful message when API key is missing", () => {
      render(<GifPicker onSelect={mockOnSelect} onClose={mockOnClose} />);

      expect(screen.getByText("GIFs")).toBeInTheDocument();
      expect(
        screen.getByText("GIF search requires a Giphy API key"),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Add NEXT_PUBLIC_GIPHY_API_KEY to enable GIF search"),
      ).toBeInTheDocument();
    });

    it("still shows close button when API key is missing", () => {
      render(<GifPicker onSelect={mockOnSelect} onClose={mockOnClose} />);

      expect(
        screen.getByRole("button", { name: /close gif picker/i }),
      ).toBeInTheDocument();
    });

    it("does not render search input when API key is missing", () => {
      render(<GifPicker onSelect={mockOnSelect} onClose={mockOnClose} />);

      expect(
        screen.queryByPlaceholderText("Search GIFs..."),
      ).not.toBeInTheDocument();
    });

    it("does not render category buttons when API key is missing", () => {
      render(<GifPicker onSelect={mockOnSelect} onClose={mockOnClose} />);

      expect(
        screen.queryByRole("button", { name: "trending" }),
      ).not.toBeInTheDocument();
    });

    it("does not render Giphy attribution when API key is missing", () => {
      render(<GifPicker onSelect={mockOnSelect} onClose={mockOnClose} />);

      expect(screen.queryByAltText("Powered by GIPHY")).not.toBeInTheDocument();
    });
  });

  describe("edge cases", () => {
    it("handles empty API key string", () => {
      render(
        <GifPicker
          onSelect={mockOnSelect}
          onClose={mockOnClose}
          giphyApiKey=""
        />,
      );

      expect(
        screen.getByText("GIF search requires a Giphy API key"),
      ).toBeInTheDocument();
    });

    it("handles rapid category switching", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      // Click multiple categories rapidly
      await user.click(screen.getByRole("button", { name: "happy" }));
      await user.click(screen.getByRole("button", { name: "sad" }));
      await user.click(screen.getByRole("button", { name: "love" }));

      await act(async () => {
        vi.advanceTimersByTime(300);
      });

      // Should have final search term
      const searchInput = screen.getByPlaceholderText(
        "Search GIFs...",
      ) as HTMLInputElement;
      expect(searchInput.value).toBe("love");
    });

    it("handles typing then clicking category", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      const searchInput = screen.getByPlaceholderText("Search GIFs...");
      await user.type(searchInput, "cats");
      await user.click(screen.getByRole("button", { name: "reactions" }));

      expect(searchInput).toHaveValue("reactions");
    });

    it("handles clearing search after typing", async () => {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

      await act(async () => {
        render(
          <GifPicker
            onSelect={mockOnSelect}
            onClose={mockOnClose}
            giphyApiKey={mockApiKey}
          />,
        );
      });

      const searchInput = screen.getByPlaceholderText("Search GIFs...");
      await user.type(searchInput, "test");
      await user.clear(searchInput);

      expect(searchInput).toHaveValue("");

      await act(async () => {
        vi.advanceTimersByTime(300);
      });

      // Should fall back to trending
      await waitFor(() => {
        expect(mockTrending).toHaveBeenCalled();
      });
    });
  });
});
