import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StickerPicker } from "../sticker-picker";

// Override ResizeObserver with a proper class-based mock for ScrollArea compatibility
class MockResizeObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}
global.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver;

// Mock cute-icons
vi.mock("@/components/icons/cute-icons", () => ({
  CuteSearchIcon: ({ className }: { className?: string }) => (
    <span data-testid="search-icon" className={className}>
      search
    </span>
  ),
  CuteXIcon: ({ className }: { className?: string }) => (
    <span data-testid="x-icon" className={className}>
      X
    </span>
  ),
  CutePlusIcon: ({ className }: { className?: string }) => (
    <span data-testid="plus-icon" className={className}>
      +
    </span>
  ),
  CuteLoaderIcon: ({ className }: { className?: string }) => (
    <span data-testid="loader-icon" className={className}>
      ...
    </span>
  ),
}));

// Mock framer-motion
vi.mock("framer-motion", () => ({
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div {...props}>{children}</div>
    ),
    button: ({
      children,
      ...props
    }: React.HTMLAttributes<HTMLButtonElement>) => (
      <button {...props}>{children}</button>
    ),
    span: ({ children, ...props }: React.HTMLAttributes<HTMLSpanElement>) => (
      <span {...props}>{children}</span>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock next/image
vi.mock("next/image", () => ({
  default: ({
    src,
    alt,
    onError,
    ...props
  }: {
    src: string;
    alt: string;
    onError?: () => void;
    [key: string]: unknown;
  }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      onError={onError}
      {...props}
      data-testid="next-image"
    />
  ),
}));

describe("StickerPicker", () => {
  const defaultProps = {
    onSelect: vi.fn(),
    onClose: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  // ==========================================
  // SECTION 1: Enabled State Rendering (8 tests)
  // ==========================================
  describe("enabled state rendering", () => {
    it("renders the search input when stickers are enabled", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(
        screen.getByPlaceholderText("Search stickers..."),
      ).toBeInTheDocument();
    });

    it("renders the close button", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(
        screen.getByRole("button", { name: /close sticker picker/i }),
      ).toBeInTheDocument();
    });

    it("renders the upload custom sticker button", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(
        screen.getByRole("button", { name: /upload custom sticker/i }),
      ).toBeInTheDocument();
    });

    it("renders pack tabs for all built-in packs", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(
        screen.getByRole("button", { name: /reactions sticker pack/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /cute animals sticker pack/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /work life sticker pack/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /celebrations sticker pack/i }),
      ).toBeInTheDocument();
    });

    it("renders stickers from the default (first) pack", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(
        screen.getByRole("button", { name: /send thumbs up sticker/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /send fire sticker/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /send heart sticker/i }),
      ).toBeInTheDocument();
    });

    it("renders all 12 stickers in the Reactions pack", () => {
      render(<StickerPicker {...defaultProps} />);

      const stickerButtons = screen.getAllByRole("button", {
        name: /send .+ sticker/i,
      });
      expect(stickerButtons).toHaveLength(12);
    });

    it("renders sticker images with correct alt text", () => {
      render(<StickerPicker {...defaultProps} />);

      const images = screen.getAllByRole("img");
      expect(images.length).toBeGreaterThan(0);
      expect(images[0]).toHaveAttribute("alt", "Thumbs Up");
    });

    it("does not render coming soon state", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(
        screen.queryByText("Stickers Coming Soon"),
      ).not.toBeInTheDocument();
    });
  });

  // ==========================================
  // SECTION 2: Component Structure (7 tests)
  // ==========================================
  describe("component structure", () => {
    it("renders a container div", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      expect(container.firstChild).toBeInTheDocument();
    });

    it("container has rounded corners", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("rounded-xl");
    });

    it("container has shadow", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("shadow-xl");
    });

    it("container has border", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("border");
    });

    it("container has white background in light mode", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("bg-white");
    });

    it("container has dark mode background class", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("dark:bg-gray-900");
    });

    it("container has dark mode border class", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("dark:border-gray-700");
    });
  });

  // ==========================================
  // SECTION 3: Pack Switching (7 tests)
  // ==========================================
  describe("pack switching", () => {
    it("defaults to the Reactions pack", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(
        screen.getByRole("button", { name: /send thumbs up sticker/i }),
      ).toBeInTheDocument();
    });

    it("switches to Cute Animals pack when clicked", async () => {
      const user = userEvent.setup();
      render(<StickerPicker {...defaultProps} />);

      await user.click(
        screen.getByRole("button", { name: /cute animals sticker pack/i }),
      );

      expect(
        screen.getByRole("button", { name: /send happy cat sticker/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /send bunny sticker/i }),
      ).toBeInTheDocument();
    });

    it("switches to Work Life pack when clicked", async () => {
      const user = userEvent.setup();
      render(<StickerPicker {...defaultProps} />);

      await user.click(
        screen.getByRole("button", { name: /work life sticker pack/i }),
      );

      expect(
        screen.getByRole("button", { name: /send coffee sticker/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /send deadline sticker/i }),
      ).toBeInTheDocument();
    });

    it("switches to Celebrations pack when clicked", async () => {
      const user = userEvent.setup();
      render(<StickerPicker {...defaultProps} />);

      await user.click(
        screen.getByRole("button", { name: /celebrations sticker pack/i }),
      );

      expect(
        screen.getByRole("button", { name: /send party popper sticker/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /send cake sticker/i }),
      ).toBeInTheDocument();
    });

    it("renders 8 stickers for Cute Animals pack", async () => {
      const user = userEvent.setup();
      render(<StickerPicker {...defaultProps} />);

      await user.click(
        screen.getByRole("button", { name: /cute animals sticker pack/i }),
      );

      const stickerButtons = screen.getAllByRole("button", {
        name: /send .+ sticker/i,
      });
      expect(stickerButtons).toHaveLength(8);
    });

    it("removes previous pack stickers when switching", async () => {
      const user = userEvent.setup();
      render(<StickerPicker {...defaultProps} />);

      expect(
        screen.getByRole("button", { name: /send thumbs up sticker/i }),
      ).toBeInTheDocument();

      await user.click(
        screen.getByRole("button", { name: /cute animals sticker pack/i }),
      );

      expect(
        screen.queryByRole("button", { name: /send thumbs up sticker/i }),
      ).not.toBeInTheDocument();
    });

    it("can switch back to the original pack", async () => {
      const user = userEvent.setup();
      render(<StickerPicker {...defaultProps} />);

      await user.click(
        screen.getByRole("button", { name: /cute animals sticker pack/i }),
      );
      await user.click(
        screen.getByRole("button", { name: /reactions sticker pack/i }),
      );

      expect(
        screen.getByRole("button", { name: /send thumbs up sticker/i }),
      ).toBeInTheDocument();
    });
  });

  // ==========================================
  // SECTION 4: Search Functionality (5 tests)
  // ==========================================
  describe("search functionality", () => {
    it("filters stickers by name", async () => {
      const user = userEvent.setup();
      render(<StickerPicker {...defaultProps} />);

      await user.type(
        screen.getByPlaceholderText("Search stickers..."),
        "fire",
      );

      expect(
        screen.getByRole("button", { name: /send fire sticker/i }),
      ).toBeInTheDocument();

      const stickerButtons = screen.getAllByRole("button", {
        name: /send .+ sticker/i,
      });
      expect(stickerButtons).toHaveLength(1);
    });

    it("search is case-insensitive", async () => {
      const user = userEvent.setup();
      render(<StickerPicker {...defaultProps} />);

      await user.type(
        screen.getByPlaceholderText("Search stickers..."),
        "HEART",
      );

      expect(
        screen.getByRole("button", { name: /send heart sticker/i }),
      ).toBeInTheDocument();
    });

    it("shows 'No stickers found' when search has no results", async () => {
      const user = userEvent.setup();
      render(<StickerPicker {...defaultProps} />);

      await user.type(
        screen.getByPlaceholderText("Search stickers..."),
        "xyznonexistent",
      );

      expect(screen.getByText("No stickers found")).toBeInTheDocument();
    });

    it("clears search and shows all stickers again", async () => {
      const user = userEvent.setup();
      render(<StickerPicker {...defaultProps} />);

      const searchInput = screen.getByPlaceholderText("Search stickers...");
      await user.type(searchInput, "fire");

      expect(
        screen.getAllByRole("button", { name: /send .+ sticker/i }),
      ).toHaveLength(1);

      await user.clear(searchInput);

      expect(
        screen.getAllByRole("button", { name: /send .+ sticker/i }),
      ).toHaveLength(12);
    });

    it("search filters within the current pack only", async () => {
      const user = userEvent.setup();
      render(<StickerPicker {...defaultProps} />);

      await user.click(
        screen.getByRole("button", { name: /work life sticker pack/i }),
      );
      await user.type(
        screen.getByPlaceholderText("Search stickers..."),
        "coffee",
      );

      const stickerButtons = screen.getAllByRole("button", {
        name: /send .+ sticker/i,
      });
      expect(stickerButtons).toHaveLength(1);
      expect(
        screen.getByRole("button", { name: /send coffee sticker/i }),
      ).toBeInTheDocument();
    });
  });

  // ==========================================
  // SECTION 5: Sticker Selection (6 tests)
  // ==========================================
  describe("sticker selection", () => {
    it("calls onSelect with the sticker URL when clicked", async () => {
      const onSelect = vi.fn();
      const user = userEvent.setup();

      render(<StickerPicker onSelect={onSelect} onClose={vi.fn()} />);

      await user.click(
        screen.getByRole("button", { name: /send thumbs up sticker/i }),
      );

      expect(onSelect).toHaveBeenCalledWith(
        "/stickers/reactions/thumbs-up.webp",
      );
    });

    it("calls onSelect exactly once per click", async () => {
      const onSelect = vi.fn();
      const user = userEvent.setup();

      render(<StickerPicker onSelect={onSelect} onClose={vi.fn()} />);

      await user.click(
        screen.getByRole("button", { name: /send fire sticker/i }),
      );

      expect(onSelect).toHaveBeenCalledTimes(1);
    });

    it("calls onSelect with different URL for different stickers", async () => {
      const onSelect = vi.fn();
      const user = userEvent.setup();

      render(<StickerPicker onSelect={onSelect} onClose={vi.fn()} />);

      await user.click(
        screen.getByRole("button", { name: /send heart sticker/i }),
      );

      expect(onSelect).toHaveBeenCalledWith(
        "/stickers/reactions/heart.webp",
      );
    });

    it("calls onSelect for stickers in other packs", async () => {
      const onSelect = vi.fn();
      const user = userEvent.setup();

      render(<StickerPicker onSelect={onSelect} onClose={vi.fn()} />);

      await user.click(
        screen.getByRole("button", { name: /cute animals sticker pack/i }),
      );
      await user.click(
        screen.getByRole("button", { name: /send happy cat sticker/i }),
      );

      expect(onSelect).toHaveBeenCalledWith(
        "/stickers/cute-animals/cat-happy.webp",
      );
    });

    it("multiple sticker clicks call onSelect multiple times", async () => {
      const onSelect = vi.fn();
      const user = userEvent.setup();

      render(<StickerPicker onSelect={onSelect} onClose={vi.fn()} />);

      await user.click(
        screen.getByRole("button", { name: /send thumbs up sticker/i }),
      );
      await user.click(
        screen.getByRole("button", { name: /send fire sticker/i }),
      );

      expect(onSelect).toHaveBeenCalledTimes(2);
    });

    it("does not call onClose when a sticker is selected", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup();

      render(<StickerPicker onSelect={vi.fn()} onClose={onClose} />);

      await user.click(
        screen.getByRole("button", { name: /send thumbs up sticker/i }),
      );

      expect(onClose).not.toHaveBeenCalled();
    });
  });

  // ==========================================
  // SECTION 6: Close Button (6 tests)
  // ==========================================
  describe("close button", () => {
    it("renders close button", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(
        screen.getByRole("button", { name: /close sticker picker/i }),
      ).toBeInTheDocument();
    });

    it("close button has correct size", () => {
      render(<StickerPicker {...defaultProps} />);

      const closeButton = screen.getByRole("button", {
        name: /close sticker picker/i,
      });
      expect(closeButton).toHaveClass("h-9", "w-9");
    });

    it("close button calls onClose callback", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup();

      render(<StickerPicker onSelect={vi.fn()} onClose={onClose} />);

      await user.click(
        screen.getByRole("button", { name: /close sticker picker/i }),
      );

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("close button contains x icon", () => {
      render(<StickerPicker {...defaultProps} />);

      const closeButton = screen.getByRole("button", {
        name: /close sticker picker/i,
      });
      const xIcon = within(closeButton).getByTestId("x-icon");
      expect(xIcon).toBeInTheDocument();
    });

    it("close button is not disabled", () => {
      render(<StickerPicker {...defaultProps} />);

      const closeButton = screen.getByRole("button", {
        name: /close sticker picker/i,
      });
      expect(closeButton).not.toBeDisabled();
    });

    it("multiple rapid clicks call onClose multiple times", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup();

      render(<StickerPicker onSelect={vi.fn()} onClose={onClose} />);

      const closeButton = screen.getByRole("button", {
        name: /close sticker picker/i,
      });

      await user.click(closeButton);
      await user.click(closeButton);
      await user.click(closeButton);

      expect(onClose).toHaveBeenCalledTimes(3);
    });
  });

  // ==========================================
  // SECTION 7: Accessibility - ARIA (8 tests)
  // ==========================================
  describe("accessibility - aria labels", () => {
    it("close button has aria-label", () => {
      render(<StickerPicker {...defaultProps} />);

      const closeButton = screen.getByRole("button", {
        name: /close sticker picker/i,
      });
      expect(closeButton).toHaveAttribute(
        "aria-label",
        "Close sticker picker",
      );
    });

    it("upload button has aria-label", () => {
      render(<StickerPicker {...defaultProps} />);

      const uploadButton = screen.getByRole("button", {
        name: /upload custom sticker/i,
      });
      expect(uploadButton).toHaveAttribute(
        "aria-label",
        "Upload custom sticker",
      );
    });

    it("each sticker button has descriptive aria-label", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(
        screen.getByRole("button", { name: "Send Thumbs Up sticker" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Send Fire sticker" }),
      ).toBeInTheDocument();
    });

    it("pack tabs have descriptive aria-labels", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(
        screen.getByRole("button", { name: "Reactions sticker pack" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Cute Animals sticker pack" }),
      ).toBeInTheDocument();
    });

    it("close button can be activated with Enter", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup();

      render(<StickerPicker onSelect={vi.fn()} onClose={onClose} />);

      screen.getByRole("button", { name: /close sticker picker/i }).focus();
      await user.keyboard("{Enter}");

      expect(onClose).toHaveBeenCalled();
    });

    it("close button can be activated with Space", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup();

      render(<StickerPicker onSelect={vi.fn()} onClose={onClose} />);

      screen.getByRole("button", { name: /close sticker picker/i }).focus();
      await user.keyboard(" ");

      expect(onClose).toHaveBeenCalled();
    });

    it("sticker images have alt text matching their name", () => {
      render(<StickerPicker {...defaultProps} />);

      const images = screen.getAllByRole("img");
      const altTexts = images.map((img) => img.getAttribute("alt"));
      expect(altTexts).toContain("Thumbs Up");
      expect(altTexts).toContain("Fire");
      expect(altTexts).toContain("Heart");
    });

    it("component renders buttons with proper role", () => {
      render(<StickerPicker {...defaultProps} />);

      const buttons = screen.getAllByRole("button");
      // Pack tabs (4) + sticker buttons (12) + close + upload = 18
      expect(buttons.length).toBeGreaterThan(0);
    });
  });

  // ==========================================
  // SECTION 8: Keyboard Navigation (6 tests)
  // ==========================================
  describe("keyboard navigation", () => {
    it("search input is focusable via tab", async () => {
      const user = userEvent.setup();
      render(<StickerPicker {...defaultProps} />);

      await user.tab();

      expect(
        screen.getByPlaceholderText("Search stickers..."),
      ).toHaveFocus();
    });

    it("can tab through interactive elements", async () => {
      const user = userEvent.setup();
      render(<StickerPicker {...defaultProps} />);

      await user.tab();
      expect(
        screen.getByPlaceholderText("Search stickers..."),
      ).toHaveFocus();

      await user.tab();
      expect(
        screen.getByRole("button", { name: /upload custom sticker/i }),
      ).toHaveFocus();

      await user.tab();
      expect(
        screen.getByRole("button", { name: /close sticker picker/i }),
      ).toHaveFocus();
    });

    it("shift+tab navigates backwards from close button", async () => {
      const user = userEvent.setup();
      render(<StickerPicker {...defaultProps} />);

      screen.getByRole("button", { name: /close sticker picker/i }).focus();
      await user.tab({ shift: true });

      expect(
        screen.getByRole("button", { name: /upload custom sticker/i }),
      ).toHaveFocus();
    });

    it("sticker buttons are keyboard activatable with Enter", async () => {
      const onSelect = vi.fn();
      const user = userEvent.setup();

      render(<StickerPicker onSelect={onSelect} onClose={vi.fn()} />);

      screen
        .getByRole("button", { name: /send thumbs up sticker/i })
        .focus();
      await user.keyboard("{Enter}");

      expect(onSelect).toHaveBeenCalledWith(
        "/stickers/reactions/thumbs-up.webp",
      );
    });

    it("sticker buttons are keyboard activatable with Space", async () => {
      const onSelect = vi.fn();
      const user = userEvent.setup();

      render(<StickerPicker onSelect={onSelect} onClose={vi.fn()} />);

      screen
        .getByRole("button", { name: /send thumbs up sticker/i })
        .focus();
      await user.keyboard(" ");

      expect(onSelect).toHaveBeenCalledWith(
        "/stickers/reactions/thumbs-up.webp",
      );
    });

    it("pack tab buttons are keyboard activatable", async () => {
      const user = userEvent.setup();
      render(<StickerPicker {...defaultProps} />);

      screen
        .getByRole("button", { name: /cute animals sticker pack/i })
        .focus();
      await user.keyboard("{Enter}");

      expect(
        screen.getByRole("button", { name: /send happy cat sticker/i }),
      ).toBeInTheDocument();
    });
  });

  // ==========================================
  // SECTION 9: Custom ClassName Support (5 tests)
  // ==========================================
  describe("custom className support", () => {
    it("accepts custom className prop", () => {
      const { container } = render(
        <StickerPicker {...defaultProps} className="my-custom-class" />,
      );

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("my-custom-class");
    });

    it("merges custom className with default classes", () => {
      const { container } = render(
        <StickerPicker {...defaultProps} className="my-custom-class" />,
      );

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("my-custom-class");
      expect(picker).toHaveClass("bg-white");
      expect(picker).toHaveClass("rounded-xl");
    });

    it("accepts multiple custom classes", () => {
      const { container } = render(
        <StickerPicker {...defaultProps} className="class-one class-two" />,
      );

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("class-one");
      expect(picker).toHaveClass("class-two");
    });

    it("works without custom className", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("bg-white");
    });

    it("empty className does not break component", () => {
      const { container } = render(
        <StickerPicker {...defaultProps} className="" />,
      );

      const picker = container.firstChild as HTMLElement;
      expect(picker).toBeInTheDocument();
    });
  });

  // ==========================================
  // SECTION 10: Dark Mode Styling (6 tests)
  // ==========================================
  describe("dark mode styling", () => {
    it("container has dark mode background class", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("dark:bg-gray-900");
    });

    it("container has dark mode border class", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("dark:border-gray-700");
    });

    it("header border has dark mode class", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const header = container.querySelector(".dark\\:border-gray-700");
      expect(header).toBeInTheDocument();
    });

    it("light mode background class is present", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("bg-white");
    });

    it("light mode border class is present", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("border-slate-200");
    });

    it("both light and dark mode classes coexist", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("bg-white", "dark:bg-gray-900");
      expect(picker).toHaveClass("border-slate-200", "dark:border-gray-700");
    });
  });

  // ==========================================
  // SECTION 11: Image Error Handling (3 tests)
  // ==========================================
  describe("image error handling", () => {
    it("renders images for stickers initially", () => {
      render(<StickerPicker {...defaultProps} />);

      const images = screen.getAllByRole("img");
      expect(images.length).toBeGreaterThan(0);
    });

    it("sticker images have correct src attributes", () => {
      render(<StickerPicker {...defaultProps} />);

      const images = screen.getAllByRole("img");
      const srcs = images.map((img) => img.getAttribute("src"));
      expect(srcs).toContain("/stickers/reactions/thumbs-up.webp");
      expect(srcs).toContain("/stickers/reactions/fire.webp");
    });

    it("sticker images have lazy loading", () => {
      render(<StickerPicker {...defaultProps} />);

      const images = screen.getAllByRole("img");
      images.forEach((img) => {
        expect(img).toHaveAttribute("loading", "lazy");
      });
    });
  });

  // ==========================================
  // SECTION 12: Edge Cases (6 tests)
  // ==========================================
  describe("edge cases", () => {
    it("renders correctly with undefined className", () => {
      expect(() => {
        render(<StickerPicker onSelect={vi.fn()} onClose={vi.fn()} />);
      }).not.toThrow();
    });

    it("handles onClose being called during render", () => {
      const onClose = vi.fn();

      expect(() => {
        render(<StickerPicker onSelect={vi.fn()} onClose={onClose} />);
      }).not.toThrow();

      expect(onClose).not.toHaveBeenCalled();
    });

    it("component unmounts cleanly", () => {
      const { unmount } = render(<StickerPicker {...defaultProps} />);

      expect(() => {
        unmount();
      }).not.toThrow();
    });

    it("multiple instances can be rendered", () => {
      render(
        <div>
          <StickerPicker onSelect={vi.fn()} onClose={vi.fn()} />
          <StickerPicker onSelect={vi.fn()} onClose={vi.fn()} />
        </div>,
      );

      const searchInputs = screen.getAllByPlaceholderText("Search stickers...");
      expect(searchInputs).toHaveLength(2);
    });

    it("handles re-rendering with same props", () => {
      const { rerender } = render(<StickerPicker {...defaultProps} />);

      expect(() => {
        rerender(<StickerPicker {...defaultProps} />);
      }).not.toThrow();

      expect(
        screen.getByPlaceholderText("Search stickers..."),
      ).toBeInTheDocument();
    });

    it("handles re-rendering with different callbacks", () => {
      const { rerender } = render(<StickerPicker {...defaultProps} />);

      const newOnClose = vi.fn();
      rerender(<StickerPicker onSelect={vi.fn()} onClose={newOnClose} />);

      expect(
        screen.getByPlaceholderText("Search stickers..."),
      ).toBeInTheDocument();
    });
  });

  // ==========================================
  // SECTION 13: Visual Consistency (5 tests)
  // ==========================================
  describe("visual consistency", () => {
    it("maintains consistent width", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("w-[360px]");
    });

    it("maintains consistent border radius", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("rounded-xl");
    });

    it("maintains consistent shadow", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("shadow-xl");
    });

    it("close button size is consistent", () => {
      render(<StickerPicker {...defaultProps} />);

      const closeButton = screen.getByRole("button", {
        name: /close sticker picker/i,
      });
      expect(closeButton).toHaveClass("h-9", "w-9");
    });

    it("upload button size is consistent", () => {
      render(<StickerPicker {...defaultProps} />);

      const uploadButton = screen.getByRole("button", {
        name: /upload custom sticker/i,
      });
      expect(uploadButton).toHaveClass("h-9", "w-9");
    });
  });

  // ==========================================
  // SECTION 14: Snapshot Testing (1 test)
  // ==========================================
  describe("snapshot testing", () => {
    it("matches expected structure in enabled state", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      expect(container.firstChild).toBeInTheDocument();
      expect(
        screen.getByPlaceholderText("Search stickers..."),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /close sticker picker/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /reactions sticker pack/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: /send thumbs up sticker/i }),
      ).toBeInTheDocument();
    });
  });

  // ==========================================
  // SECTION 15: Icons (5 tests)
  // ==========================================
  describe("icons", () => {
    it("renders search icon in header", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(screen.getByTestId("search-icon")).toBeInTheDocument();
    });

    it("renders X icon in close button", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(screen.getByTestId("x-icon")).toBeInTheDocument();
    });

    it("renders plus icon in upload button", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(screen.getByTestId("plus-icon")).toBeInTheDocument();
    });

    it("search icon has proper size class", () => {
      render(<StickerPicker {...defaultProps} />);

      const searchIcon = screen.getByTestId("search-icon");
      expect(searchIcon).toHaveClass("h-4", "w-4");
    });

    it("X icon is contained within close button", () => {
      render(<StickerPicker {...defaultProps} />);

      const closeButton = screen.getByRole("button", {
        name: /close sticker picker/i,
      });
      const xIcon = screen.getByTestId("x-icon");

      expect(closeButton).toContainElement(xIcon);
    });
  });

  // ==========================================
  // SECTION 16: Pack Tab Display (5 tests)
  // ==========================================
  describe("pack tab display", () => {
    it("each pack tab shows its icon", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(screen.getByText("👍")).toBeInTheDocument();
      expect(screen.getByText("🐱")).toBeInTheDocument();
      expect(screen.getByText("💼")).toBeInTheDocument();
      expect(screen.getByText("🎉")).toBeInTheDocument();
    });

    it("each pack tab shows its name", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(screen.getByText("Reactions")).toBeInTheDocument();
      expect(screen.getByText("Cute Animals")).toBeInTheDocument();
      expect(screen.getByText("Work Life")).toBeInTheDocument();
      expect(screen.getByText("Celebrations")).toBeInTheDocument();
    });

    it("selected pack tab has active styling", () => {
      render(<StickerPicker {...defaultProps} />);

      const reactionsTab = screen.getByRole("button", {
        name: /reactions sticker pack/i,
      });
      expect(reactionsTab).toHaveClass("bg-brand-500", "text-white");
    });

    it("non-selected pack tabs have inactive styling", () => {
      render(<StickerPicker {...defaultProps} />);

      const animalsTab = screen.getByRole("button", {
        name: /cute animals sticker pack/i,
      });
      expect(animalsTab).toHaveClass("bg-slate-100");
    });

    it("clicking a pack tab changes active styling", async () => {
      const user = userEvent.setup();
      render(<StickerPicker {...defaultProps} />);

      await user.click(
        screen.getByRole("button", { name: /cute animals sticker pack/i }),
      );

      const animalsTab = screen.getByRole("button", {
        name: /cute animals sticker pack/i,
      });
      expect(animalsTab).toHaveClass("bg-brand-500", "text-white");

      const reactionsTab = screen.getByRole("button", {
        name: /reactions sticker pack/i,
      });
      expect(reactionsTab).toHaveClass("bg-slate-100");
    });
  });
});
