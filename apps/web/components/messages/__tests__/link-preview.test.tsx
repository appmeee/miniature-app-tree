import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { LinkPreview, LinkPreviews } from "../link-preview";
import type { LinkPreviewData } from "@/lib/utils/link-preview";

// Mock the link-preview utility module
vi.mock("@/lib/utils/link-preview", () => ({
  extractUrls: vi.fn((text: string) => {
    const matches = text.match(
      /https?:\/\/(?:www\.)?[-a-zA-Z0-9@:%._+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b(?:[-a-zA-Z0-9()@:%_+.~#?&/=]*)/gi,
    );
    return matches ? [...new Set(matches)] : [];
  }),
  shouldSkipPreview: vi.fn((url: string) => {
    return url.includes("localhost") || url.includes("appmeee.com");
  }),
}));

// Helper to create mock preview data
function createMockPreview(
  overrides: Partial<LinkPreviewData> = {},
): LinkPreviewData {
  return {
    url: "https://example.com/article",
    title: "Example Article Title",
    description:
      "This is a description of the example article that provides useful information.",
    image: "https://example.com/og-image.jpg",
    siteName: "Example Site",
    favicon: "https://example.com/favicon.ico",
    type: "article",
    ...overrides,
  };
}

describe("LinkPreview", () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("loading state", () => {
    it("renders loading spinner and text while fetching", () => {
      // Never resolve the fetch to keep loading state
      mockFetch.mockImplementation(() => new Promise(() => {}));

      render(<LinkPreview url="https://example.com" />);

      expect(screen.getByText("Loading preview...")).toBeInTheDocument();
    });

    it("shows loading spinner with animation class", () => {
      mockFetch.mockImplementation(() => new Promise(() => {}));

      const { container } = render(<LinkPreview url="https://example.com" />);

      const spinner = container.querySelector(".animate-spin");
      expect(spinner).toBeInTheDocument();
    });

    it("applies custom className during loading", () => {
      mockFetch.mockImplementation(() => new Promise(() => {}));

      const { container } = render(
        <LinkPreview
          url="https://example.com"
          className="custom-loading-class"
        />,
      );

      expect(container.firstChild).toHaveClass("custom-loading-class");
    });
  });

  describe("successful fetch", () => {
    it("renders title when preview loads successfully", async () => {
      const mockPreview = createMockPreview({ title: "Test Article Title" });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        expect(screen.getByText("Test Article Title")).toBeInTheDocument();
      });
    });

    it("renders description when available", async () => {
      const mockPreview = createMockPreview({
        description: "A detailed description of the content",
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        expect(
          screen.getByText("A detailed description of the content"),
        ).toBeInTheDocument();
      });
    });

    it("renders site name when available", async () => {
      const mockPreview = createMockPreview({ siteName: "My Cool Website" });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        expect(screen.getByText("My Cool Website")).toBeInTheDocument();
      });
    });

    it("renders hostname when siteName is not available", async () => {
      const mockPreview = createMockPreview({ siteName: null });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      render(<LinkPreview url="https://www.example.com/article" />);

      await waitFor(() => {
        expect(screen.getByText("example.com")).toBeInTheDocument();
      });
    });

    it("strips www. from hostname", async () => {
      const mockPreview = createMockPreview({ siteName: null });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      render(<LinkPreview url="https://www.example.com" />);

      await waitFor(() => {
        expect(screen.getByText("example.com")).toBeInTheDocument();
      });
    });
  });

  describe("image preview", () => {
    it("renders image when preview.image is available", async () => {
      const mockPreview = createMockPreview({
        image: "https://example.com/preview-image.jpg",
        title: "Article with Image",
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        const image = screen.getByRole("img", { name: "Article with Image" });
        expect(image).toBeInTheDocument();
        expect(image).toHaveAttribute(
          "src",
          "https://example.com/preview-image.jpg",
        );
      });
    });

    it("uses title as alt text for image", async () => {
      const mockPreview = createMockPreview({
        image: "https://example.com/image.jpg",
        title: "Specific Alt Text",
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        const image = screen.getByRole("img", { name: "Specific Alt Text" });
        expect(image).toBeInTheDocument();
      });
    });

    it("uses fallback alt text when title is not available", async () => {
      const mockPreview = createMockPreview({
        image: "https://example.com/image.jpg",
        title: null,
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        const image = screen.getByRole("img", { name: "Link preview" });
        expect(image).toBeInTheDocument();
      });
    });

    it("shows placeholder icon when image fails to load", async () => {
      const mockPreview = createMockPreview({
        image: "https://example.com/broken-image.jpg",
        title: "Article Title",
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      const { container } = render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        expect(screen.getByText("Article Title")).toBeInTheDocument();
      });

      // Simulate image error
      const image = screen.getByRole("img", { name: "Article Title" });
      fireEvent.error(image);

      // Check that the ImageOff icon is shown (it has lucide-image-off class)
      await waitFor(() => {
        const placeholder = container.querySelector(".lucide-image-off");
        expect(placeholder).toBeInTheDocument();
      });
    });

    it("does not render image container when no image in preview", async () => {
      const mockPreview = createMockPreview({
        image: null,
        title: "Article Without Image",
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        expect(screen.getByText("Article Without Image")).toBeInTheDocument();
      });

      expect(
        screen.queryByRole("img", { name: "Article Without Image" }),
      ).not.toBeInTheDocument();
    });

    it("applies lazy loading to images", async () => {
      const mockPreview = createMockPreview({
        image: "https://example.com/image.jpg",
        title: "Test",
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        const image = screen.getByRole("img", { name: "Test" });
        expect(image).toHaveAttribute("loading", "lazy");
      });
    });

    it("applies no-referrer policy to images", async () => {
      const mockPreview = createMockPreview({
        image: "https://example.com/image.jpg",
        title: "Test",
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        const image = screen.getByRole("img", { name: "Test" });
        expect(image).toHaveAttribute("referrerPolicy", "no-referrer");
      });
    });
  });

  describe("favicon display", () => {
    it("renders favicon when available", async () => {
      const mockPreview = createMockPreview({
        favicon: "https://example.com/favicon.ico",
        title: "Test Article",
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      const { container } = render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        expect(screen.getByText("Test Article")).toBeInTheDocument();
      });

      // Favicon is a small img element in the header
      const faviconImages = container.querySelectorAll(
        'img[width="12"][height="12"]',
      );
      expect(faviconImages.length).toBeGreaterThan(0);
      expect(faviconImages[0]).toHaveAttribute(
        "src",
        "https://example.com/favicon.ico",
      );
    });

    it("shows globe icon when favicon fails to load", async () => {
      const mockPreview = createMockPreview({
        favicon: "https://example.com/broken-favicon.ico",
        title: "Test Article",
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      const { container } = render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        expect(screen.getByText("Test Article")).toBeInTheDocument();
      });

      // Simulate favicon error
      const faviconImages = container.querySelectorAll(
        'img[width="12"][height="12"]',
      );
      if (faviconImages[0]) {
        fireEvent.error(faviconImages[0]);
      }

      // Check that the Globe icon is shown
      await waitFor(() => {
        const globeIcon = container.querySelector(".lucide-globe");
        expect(globeIcon).toBeInTheDocument();
      });
    });

    it("shows globe icon when favicon is not available", async () => {
      const mockPreview = createMockPreview({
        favicon: null,
        title: "Test Article",
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      const { container } = render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        expect(screen.getByText("Test Article")).toBeInTheDocument();
      });

      const globeIcon = container.querySelector(".lucide-globe");
      expect(globeIcon).toBeInTheDocument();
    });
  });

  describe("error state", () => {
    it("renders nothing when fetch fails", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
      });

      const { container } = render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        expect(
          screen.queryByText("Loading preview..."),
        ).not.toBeInTheDocument();
      });

      expect(container.firstChild).toBeNull();
    });

    it("renders nothing when network error occurs", async () => {
      mockFetch.mockRejectedValueOnce(new Error("Network error"));

      const { container } = render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        expect(
          screen.queryByText("Loading preview..."),
        ).not.toBeInTheDocument();
      });

      expect(container.firstChild).toBeNull();
    });

    it("renders nothing when response has no preview data", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: null }),
      });

      const { container } = render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        expect(
          screen.queryByText("Loading preview..."),
        ).not.toBeInTheDocument();
      });

      expect(container.firstChild).toBeNull();
    });

    it("renders nothing when response is missing preview field", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({}),
      });

      const { container } = render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        expect(
          screen.queryByText("Loading preview..."),
        ).not.toBeInTheDocument();
      });

      expect(container.firstChild).toBeNull();
    });
  });

  describe("link behavior", () => {
    it("renders as an anchor tag", async () => {
      const mockPreview = createMockPreview();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      render(<LinkPreview url="https://example.com/article" />);

      await waitFor(() => {
        const link = screen.getByRole("link");
        expect(link).toBeInTheDocument();
      });
    });

    it("has correct href attribute", async () => {
      const mockPreview = createMockPreview();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      render(<LinkPreview url="https://example.com/specific-page" />);

      await waitFor(() => {
        const link = screen.getByRole("link");
        expect(link).toHaveAttribute(
          "href",
          "https://example.com/specific-page",
        );
      });
    });

    it('opens in new tab with target="_blank"', async () => {
      const mockPreview = createMockPreview();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        const link = screen.getByRole("link");
        expect(link).toHaveAttribute("target", "_blank");
      });
    });

    it("has security attributes for external links", async () => {
      const mockPreview = createMockPreview();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        const link = screen.getByRole("link");
        expect(link).toHaveAttribute("rel", "noopener noreferrer");
      });
    });

    it("shows external link icon", async () => {
      const mockPreview = createMockPreview();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      const { container } = render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        const externalLinkIcon = container.querySelector(
          ".lucide-external-link",
        );
        expect(externalLinkIcon).toBeInTheDocument();
      });
    });
  });

  describe("custom className", () => {
    it("applies custom className to the container", async () => {
      const mockPreview = createMockPreview();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      const { container } = render(
        <LinkPreview url="https://example.com" className="my-custom-class" />,
      );

      await waitFor(() => {
        expect(container.firstChild).toHaveClass("my-custom-class");
      });
    });
  });

  describe("API call", () => {
    it("calls /api/unfurl with correct method and body", async () => {
      const mockPreview = createMockPreview();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      render(<LinkPreview url="https://example.com/test-url" />);

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledWith("/api/unfurl", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: "https://example.com/test-url" }),
        });
      });
    });

    it("refetches when URL prop changes", async () => {
      const mockPreview1 = createMockPreview({ title: "First Article" });
      const mockPreview2 = createMockPreview({ title: "Second Article" });

      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ preview: mockPreview1 }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve({ preview: mockPreview2 }),
        });

      const { rerender } = render(
        <LinkPreview url="https://example.com/first" />,
      );

      await waitFor(() => {
        expect(screen.getByText("First Article")).toBeInTheDocument();
      });

      rerender(<LinkPreview url="https://example.com/second" />);

      await waitFor(() => {
        expect(screen.getByText("Second Article")).toBeInTheDocument();
      });

      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it("resets error state when URL changes", async () => {
      const mockPreview = createMockPreview({ title: "Success Article" });

      // First call fails
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
      });

      const { rerender, container } = render(
        <LinkPreview url="https://example.com/failing" />,
      );

      await waitFor(() => {
        expect(
          screen.queryByText("Loading preview..."),
        ).not.toBeInTheDocument();
      });

      // Should render nothing after error
      expect(container.firstChild).toBeNull();

      // Second call succeeds
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      rerender(<LinkPreview url="https://example.com/success" />);

      await waitFor(() => {
        expect(screen.getByText("Success Article")).toBeInTheDocument();
      });
    });
  });

  describe("fallback for missing metadata", () => {
    it("renders preview without title", async () => {
      const mockPreview = createMockPreview({
        title: null,
        description: "Description only",
        siteName: "Site Name",
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        expect(screen.getByText("Description only")).toBeInTheDocument();
        expect(screen.getByText("Site Name")).toBeInTheDocument();
      });
    });

    it("renders preview without description", async () => {
      const mockPreview = createMockPreview({
        title: "Title Only",
        description: null,
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        expect(screen.getByText("Title Only")).toBeInTheDocument();
      });
    });

    it("renders minimal preview with only hostname", async () => {
      const mockPreview = createMockPreview({
        title: null,
        description: null,
        image: null,
        favicon: null,
        siteName: null,
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      render(<LinkPreview url="https://minimal.example.com" />);

      await waitFor(() => {
        expect(screen.getByText("minimal.example.com")).toBeInTheDocument();
      });
    });
  });

  describe("accessibility", () => {
    it("has accessible link with proper attributes", async () => {
      const mockPreview = createMockPreview({ title: "Accessible Article" });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        const link = screen.getByRole("link");
        expect(link).toBeInTheDocument();
      });
    });

    it("has accessible image with alt text", async () => {
      const mockPreview = createMockPreview({
        image: "https://example.com/image.jpg",
        title: "Article with Alt Text",
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        const image = screen.getByRole("img", {
          name: "Article with Alt Text",
        });
        expect(image).toBeInTheDocument();
      });
    });

    it("favicon image has empty alt for decoration", async () => {
      const mockPreview = createMockPreview({
        favicon: "https://example.com/favicon.ico",
        title: "Test",
      });
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      const { container } = render(<LinkPreview url="https://example.com" />);

      await waitFor(() => {
        expect(screen.getByText("Test")).toBeInTheDocument();
      });

      // Favicon should have empty alt text (decorative)
      const faviconImages = container.querySelectorAll(
        'img[width="12"][height="12"]',
      );
      expect(faviconImages[0]).toHaveAttribute("alt", "");
    });
  });

  describe("cleanup on unmount", () => {
    it("does not update state after unmount", async () => {
      const mockPreview = createMockPreview();
      let resolvePromise: (value: unknown) => void;

      const delayedPromise = new Promise((resolve) => {
        resolvePromise = resolve;
      });

      mockFetch.mockImplementation(() => delayedPromise);

      const { unmount } = render(<LinkPreview url="https://example.com" />);

      expect(screen.getByText("Loading preview...")).toBeInTheDocument();

      // Unmount before fetch resolves
      unmount();

      // Resolve the fetch after unmount
      resolvePromise!({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview }),
      });

      // Wait a bit to ensure no state update errors occur
      await new Promise((resolve) => setTimeout(resolve, 100));

      // No assertion needed - test passes if no "setState on unmounted component" error
    });
  });
});

describe("LinkPreviews", () => {
  const mockFetch = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = mockFetch;
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders nothing when text has no URLs", async () => {
    const { container } = render(
      <LinkPreviews text="This is plain text without any links" />,
    );

    // Wait for the dynamic import to complete
    await waitFor(() => {
      expect(container.firstChild).toBeNull();
    });
  });

  it("renders single preview for text with one URL", async () => {
    const mockPreview = createMockPreview({ title: "Single Link Article" });
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ preview: mockPreview }),
    });

    render(
      <LinkPreviews text="Check out this link: https://example.com/article" />,
    );

    await waitFor(() => {
      expect(screen.getByText("Single Link Article")).toBeInTheDocument();
    });
  });

  it("renders multiple previews for text with multiple URLs", async () => {
    const mockPreview1 = createMockPreview({ title: "First Link" });
    const mockPreview2 = createMockPreview({ title: "Second Link" });

    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview1 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview2 }),
      });

    render(
      <LinkPreviews text="First: https://example.com/first Second: https://example.com/second" />,
    );

    await waitFor(() => {
      expect(screen.getByText("First Link")).toBeInTheDocument();
      expect(screen.getByText("Second Link")).toBeInTheDocument();
    });
  });

  it("respects maxPreviews limit", async () => {
    const mockPreview1 = createMockPreview({ title: "Link One" });
    const mockPreview2 = createMockPreview({ title: "Link Two" });

    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview1 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview2 }),
      });

    render(
      <LinkPreviews
        text="Link1: https://a.com Link2: https://b.com Link3: https://c.com"
        maxPreviews={2}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("Link One")).toBeInTheDocument();
      expect(screen.getByText("Link Two")).toBeInTheDocument();
    });

    // Should only have made 2 fetch calls due to maxPreviews
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it("defaults to maxPreviews of 3", async () => {
    const mockPreview = createMockPreview({ title: "Preview" });
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ preview: mockPreview }),
    });

    render(
      <LinkPreviews text="https://a.com https://b.com https://c.com https://d.com https://e.com" />,
    );

    await waitFor(() => {
      // Wait for previews to render
      expect(screen.getAllByText("Preview").length).toBe(3);
    });
  });

  it("filters out URLs that should be skipped", async () => {
    const mockPreview = createMockPreview({ title: "External Link" });
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ preview: mockPreview }),
    });

    render(
      <LinkPreviews text="Internal: https://appmeee.com/page External: https://example.com/page" />,
    );

    await waitFor(() => {
      expect(screen.getByText("External Link")).toBeInTheDocument();
    });

    // Should only fetch the non-skipped URL
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("filters out localhost URLs", async () => {
    const mockPreview = createMockPreview({ title: "External Link" });
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ preview: mockPreview }),
    });

    render(
      <LinkPreviews text="Local: http://localhost:3000/page External: https://example.com" />,
    );

    await waitFor(() => {
      expect(screen.getByText("External Link")).toBeInTheDocument();
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("applies custom className", async () => {
    const mockPreview = createMockPreview({ title: "Link" });
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ preview: mockPreview }),
    });

    const { container } = render(
      <LinkPreviews
        text="https://example.com"
        className="custom-previews-class"
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("Link")).toBeInTheDocument();
    });

    expect(container.firstChild).toHaveClass("custom-previews-class");
  });

  it("deduplicates URLs", async () => {
    const mockPreview = createMockPreview({ title: "Deduplicated Link" });
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ preview: mockPreview }),
    });

    render(
      <LinkPreviews text="First: https://example.com Second: https://example.com Third: https://example.com" />,
    );

    await waitFor(() => {
      expect(screen.getByText("Deduplicated Link")).toBeInTheDocument();
    });

    // Should only fetch once for the deduplicated URL
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("updates when text prop changes", async () => {
    const mockPreview1 = createMockPreview({ title: "Original Link" });
    const mockPreview2 = createMockPreview({ title: "New Link" });

    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview1 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview2 }),
      });

    const { rerender } = render(<LinkPreviews text="https://original.com" />);

    await waitFor(() => {
      expect(screen.getByText("Original Link")).toBeInTheDocument();
    });

    rerender(<LinkPreviews text="https://newsite.com" />);

    await waitFor(() => {
      expect(screen.getByText("New Link")).toBeInTheDocument();
    });
  });

  it("updates when maxPreviews prop changes", async () => {
    const mockPreview1 = createMockPreview({ title: "First" });
    const mockPreview2 = createMockPreview({ title: "Second" });
    const mockPreview3 = createMockPreview({ title: "Third" });

    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview1 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview2 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview3 }),
      });

    const { rerender } = render(
      <LinkPreviews
        text="https://a.com https://b.com https://c.com"
        maxPreviews={1}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("First")).toBeInTheDocument();
      expect(screen.queryByText("Second")).not.toBeInTheDocument();
    });

    // Clear the mock to reset call count
    mockFetch.mockClear();
    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview1 }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ preview: mockPreview2 }),
      });

    rerender(
      <LinkPreviews
        text="https://a.com https://b.com https://c.com"
        maxPreviews={2}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText("First")).toBeInTheDocument();
      expect(screen.getByText("Second")).toBeInTheDocument();
    });
  });
});
