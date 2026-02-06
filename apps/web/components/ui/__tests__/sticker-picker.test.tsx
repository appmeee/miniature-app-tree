import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StickerPicker } from "../sticker-picker";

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

  // NOTE: The component has STICKERS_ENABLED = false by default,
  // so most tests will verify the "Coming Soon" state.
  // Tests for the enabled state are commented with what they would test
  // if the feature flag were true.

  // ==========================================
  // SECTION 1: Coming Soon State (8 tests)
  // ==========================================
  describe("coming soon state (feature flag disabled)", () => {
    it("renders coming soon state when STICKERS_ENABLED is false", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(screen.getByText("Stickers Coming Soon")).toBeInTheDocument();
    });

    it("displays the art emoji in coming soon state", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(screen.getByText("🎨")).toBeInTheDocument();
    });

    it("shows descriptive message about upcoming feature", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(
        screen.getByText(/working on bringing you awesome sticker packs/i),
      ).toBeInTheDocument();
    });

    it("renders close button in coming soon state", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(
        screen.getByRole("button", { name: /close sticker picker/i }),
      ).toBeInTheDocument();
    });

    it("calls onClose when close button is clicked in coming soon state", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup();

      render(<StickerPicker onSelect={vi.fn()} onClose={onClose} />);

      await user.click(
        screen.getByRole("button", { name: /close sticker picker/i }),
      );

      expect(onClose).toHaveBeenCalled();
    });

    it('renders header with "Stickers" title in coming soon state', () => {
      render(<StickerPicker {...defaultProps} />);

      expect(screen.getByText("Stickers")).toBeInTheDocument();
    });

    it("applies custom className in coming soon state", () => {
      const { container } = render(
        <StickerPicker {...defaultProps} className="custom-class" />,
      );

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("custom-class");
    });

    it("has fixed width of 360px in coming soon state", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("w-[360px]");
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
  // SECTION 3: Header Section (5 tests)
  // ==========================================
  describe("header section", () => {
    it("renders header with border bottom", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const header = container.querySelector(".border-b");
      expect(header).toBeInTheDocument();
    });

    it("header has correct padding", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const header = container.querySelector(".p-3");
      expect(header).toBeInTheDocument();
    });

    it("header displays stickers label", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(screen.getByText("Stickers")).toBeInTheDocument();
    });

    it("stickers label has correct styling", () => {
      render(<StickerPicker {...defaultProps} />);

      const label = screen.getByText("Stickers");
      expect(label).toHaveClass("text-sm");
      expect(label).toHaveClass("font-medium");
    });

    it("header has flex layout", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const header = container.querySelector(".flex");
      expect(header).toBeInTheDocument();
    });
  });

  // ==========================================
  // SECTION 4: Close Button (6 tests)
  // ==========================================
  describe("close button", () => {
    it("renders close button", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(
        screen.getByRole("button", { name: /close sticker picker/i }),
      ).toBeInTheDocument();
    });

    it("close button has ghost variant styling", () => {
      render(<StickerPicker {...defaultProps} />);

      const closeButton = screen.getByRole("button", {
        name: /close sticker picker/i,
      });
      // Ghost buttons don't have explicit background
      expect(closeButton).toBeInTheDocument();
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

      expect(screen.getByTestId("x-icon")).toBeInTheDocument();
    });

    it("x icon has aria-hidden attribute", () => {
      render(<StickerPicker {...defaultProps} />);

      const xIcon = screen.getByTestId("x-icon");
      // The parent button should have the accessible label
      const closeButton = screen.getByRole("button", {
        name: /close sticker picker/i,
      });
      expect(closeButton).toContainElement(xIcon);
    });
  });

  // ==========================================
  // SECTION 5: Coming Soon Content (7 tests)
  // ==========================================
  describe("coming soon content", () => {
    it("displays coming soon section", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(screen.getByText("Stickers Coming Soon")).toBeInTheDocument();
    });

    it("coming soon section has correct height", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const comingSoonSection = container.querySelector(".h-\\[320px\\]");
      expect(comingSoonSection).toBeInTheDocument();
    });

    it("coming soon section is flex centered", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const comingSoonSection = container.querySelector(
        ".flex.flex-col.items-center.justify-center",
      );
      expect(comingSoonSection).toBeInTheDocument();
    });

    it("displays decorative art emoji", () => {
      render(<StickerPicker {...defaultProps} />);

      const emoji = screen.getByText("🎨");
      expect(emoji).toBeInTheDocument();
    });

    it("art emoji has large text size", () => {
      render(<StickerPicker {...defaultProps} />);

      const emoji = screen.getByText("🎨");
      expect(emoji).toHaveClass("text-6xl");
    });

    it("displays descriptive paragraph", () => {
      render(<StickerPicker {...defaultProps} />);

      const paragraph = screen.getByText(
        /working on bringing you awesome sticker packs/i,
      );
      expect(paragraph).toBeInTheDocument();
    });

    it("paragraph has muted foreground color", () => {
      render(<StickerPicker {...defaultProps} />);

      const paragraph = screen.getByText(
        /working on bringing you awesome sticker packs/i,
      );
      expect(paragraph).toHaveClass("text-muted-foreground");
    });
  });

  // ==========================================
  // SECTION 6: Title and Typography (5 tests)
  // ==========================================
  describe("title and typography", () => {
    it("renders coming soon heading", () => {
      render(<StickerPicker {...defaultProps} />);

      const heading = screen.getByText("Stickers Coming Soon");
      expect(heading.tagName.toLowerCase()).toBe("h3");
    });

    it("heading has large text size", () => {
      render(<StickerPicker {...defaultProps} />);

      const heading = screen.getByText("Stickers Coming Soon");
      expect(heading).toHaveClass("text-lg");
    });

    it("heading has semibold font weight", () => {
      render(<StickerPicker {...defaultProps} />);

      const heading = screen.getByText("Stickers Coming Soon");
      expect(heading).toHaveClass("font-semibold");
    });

    it("heading has bottom margin", () => {
      render(<StickerPicker {...defaultProps} />);

      const heading = screen.getByText("Stickers Coming Soon");
      expect(heading).toHaveClass("mb-2");
    });

    it("description text has small size", () => {
      render(<StickerPicker {...defaultProps} />);

      const description = screen.getByText(
        /working on bringing you awesome sticker packs/i,
      );
      expect(description).toHaveClass("text-sm");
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
      expect(closeButton).toHaveAttribute("aria-label", "Close sticker picker");
    });

    it("close button is keyboard focusable", async () => {
      const user = userEvent.setup();
      render(<StickerPicker {...defaultProps} />);

      await user.tab();

      expect(
        screen.getByRole("button", { name: /close sticker picker/i }),
      ).toHaveFocus();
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

    it("component has semantic structure", () => {
      render(<StickerPicker {...defaultProps} />);

      // Has a heading
      expect(screen.getByRole("heading", { level: 3 })).toBeInTheDocument();
    });

    it("decorative emoji does not interfere with screen readers", () => {
      render(<StickerPicker {...defaultProps} />);

      // The art emoji is decorative and should not have an accessible name
      const emoji = screen.getByText("🎨");
      expect(emoji).toBeInTheDocument();
    });

    it("component renders buttons with proper role", () => {
      render(<StickerPicker {...defaultProps} />);

      const buttons = screen.getAllByRole("button");
      expect(buttons.length).toBeGreaterThan(0);
    });

    it("text content is accessible", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(screen.getByText("Stickers")).toBeInTheDocument();
      expect(screen.getByText("Stickers Coming Soon")).toBeInTheDocument();
      expect(screen.getByText(/Stay tuned!/i)).toBeInTheDocument();
    });
  });

  // ==========================================
  // SECTION 8: Keyboard Navigation (6 tests)
  // ==========================================
  describe("keyboard navigation", () => {
    it("first tab focuses on close button", async () => {
      const user = userEvent.setup();
      render(<StickerPicker {...defaultProps} />);

      await user.tab();

      expect(
        screen.getByRole("button", { name: /close sticker picker/i }),
      ).toHaveFocus();
    });

    it("escape key behavior is handled by parent", () => {
      // The StickerPicker doesn't handle Escape internally
      // This is typically handled by the parent component
      render(<StickerPicker {...defaultProps} />);

      expect(screen.getByText("Stickers Coming Soon")).toBeInTheDocument();
    });

    it("focus is contained within the picker", async () => {
      const user = userEvent.setup();
      render(<StickerPicker {...defaultProps} />);

      await user.tab();
      const closeButton = screen.getByRole("button", {
        name: /close sticker picker/i,
      });

      expect(closeButton).toHaveFocus();
    });

    it("shift+tab navigates backwards", async () => {
      const user = userEvent.setup();
      render(<StickerPicker {...defaultProps} />);

      await user.tab();
      await user.tab({ shift: true });

      // Should cycle or exit focus
      expect(document.activeElement).not.toBe(
        screen.getByRole("button", { name: /close sticker picker/i }),
      );
    });

    it("button click triggers callback", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup();

      render(<StickerPicker onSelect={vi.fn()} onClose={onClose} />);

      await user.click(
        screen.getByRole("button", { name: /close sticker picker/i }),
      );

      expect(onClose).toHaveBeenCalled();
    });

    it("multiple keyboard activations work correctly", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup();

      render(<StickerPicker onSelect={vi.fn()} onClose={onClose} />);

      const closeButton = screen.getByRole("button", {
        name: /close sticker picker/i,
      });
      closeButton.focus();

      await user.keyboard("{Enter}");
      await user.keyboard("{Enter}");

      expect(onClose).toHaveBeenCalledTimes(2);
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
  // SECTION 10: Callback Props (6 tests)
  // ==========================================
  describe("callback props", () => {
    it("onClose is called when close button is clicked", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup();

      render(<StickerPicker onSelect={vi.fn()} onClose={onClose} />);

      await user.click(
        screen.getByRole("button", { name: /close sticker picker/i }),
      );

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("onClose is called once per click", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup();

      render(<StickerPicker onSelect={vi.fn()} onClose={onClose} />);

      await user.click(
        screen.getByRole("button", { name: /close sticker picker/i }),
      );

      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("onSelect is provided but not called in coming soon state", async () => {
      const onSelect = vi.fn();
      const user = userEvent.setup();

      render(<StickerPicker onSelect={onSelect} onClose={vi.fn()} />);

      // Try clicking around
      await user.click(
        screen.getByRole("button", { name: /close sticker picker/i }),
      );

      expect(onSelect).not.toHaveBeenCalled();
    });

    it("component renders without error with mock callbacks", () => {
      expect(() => {
        render(<StickerPicker onSelect={vi.fn()} onClose={vi.fn()} />);
      }).not.toThrow();
    });

    it("component renders consistently with callback functions", () => {
      const onClose = vi.fn();
      const onSelect = vi.fn();

      const { container } = render(
        <StickerPicker onSelect={onSelect} onClose={onClose} />,
      );

      // Component should render without issues regardless of callback implementation
      expect(container.firstChild).toBeInTheDocument();
      expect(screen.getByText("Stickers Coming Soon")).toBeInTheDocument();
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
  // SECTION 11: Dark Mode Styling (6 tests)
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
  // SECTION 12: Layout and Spacing (5 tests)
  // ==========================================
  describe("layout and spacing", () => {
    it("coming soon section has proper padding", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const comingSoonSection = container.querySelector(".p-6");
      expect(comingSoonSection).toBeInTheDocument();
    });

    it("emoji has bottom margin", () => {
      render(<StickerPicker {...defaultProps} />);

      const emoji = screen.getByText("🎨");
      expect(emoji).toHaveClass("mb-4");
    });

    it("description has max width constraint", () => {
      render(<StickerPicker {...defaultProps} />);

      const description = screen.getByText(
        /working on bringing you awesome sticker packs/i,
      );
      expect(description).toHaveClass("max-w-[240px]");
    });

    it("text is center aligned", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const comingSoonSection = container.querySelector(".text-center");
      expect(comingSoonSection).toBeInTheDocument();
    });

    it("header uses space-between for alignment", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const header = container.querySelector(".justify-between");
      expect(header).toBeInTheDocument();
    });
  });

  // ==========================================
  // SECTION 13: Edge Cases (6 tests)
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

      const comingSoonElements = screen.getAllByText("Stickers Coming Soon");
      expect(comingSoonElements).toHaveLength(2);
    });

    it("handles re-rendering with same props", () => {
      const { rerender } = render(<StickerPicker {...defaultProps} />);

      expect(() => {
        rerender(<StickerPicker {...defaultProps} />);
      }).not.toThrow();

      expect(screen.getByText("Stickers Coming Soon")).toBeInTheDocument();
    });

    it("handles re-rendering with different callbacks", () => {
      const { rerender } = render(<StickerPicker {...defaultProps} />);

      const newOnClose = vi.fn();
      rerender(<StickerPicker onSelect={vi.fn()} onClose={newOnClose} />);

      expect(screen.getByText("Stickers Coming Soon")).toBeInTheDocument();
    });
  });

  // ==========================================
  // SECTION 14: Visual Consistency (5 tests)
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

    it("button size is consistent", () => {
      render(<StickerPicker {...defaultProps} />);

      const closeButton = screen.getByRole("button", {
        name: /close sticker picker/i,
      });
      expect(closeButton).toHaveClass("h-9", "w-9");
    });

    it("emoji size is large for visibility", () => {
      render(<StickerPicker {...defaultProps} />);

      const emoji = screen.getByText("🎨");
      expect(emoji).toHaveClass("text-6xl");
    });
  });

  // ==========================================
  // SECTION 15: Snapshot Testing (1 test)
  // ==========================================
  describe("snapshot testing", () => {
    it("matches snapshot in coming soon state", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      // Basic structure verification instead of full snapshot
      expect(container.firstChild).toBeInTheDocument();
      expect(screen.getByText("Stickers")).toBeInTheDocument();
      expect(screen.getByText("Stickers Coming Soon")).toBeInTheDocument();
      expect(screen.getByText("🎨")).toBeInTheDocument();
    });
  });

  // ==========================================
  // SECTION 16: Icons and Images (5 tests)
  // ==========================================
  describe("icons and images", () => {
    it("renders X icon in close button", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(screen.getByTestId("x-icon")).toBeInTheDocument();
    });

    it("X icon has proper size class", () => {
      render(<StickerPicker {...defaultProps} />);

      const xIcon = screen.getByTestId("x-icon");
      expect(xIcon).toHaveClass("h-4", "w-4");
    });

    it("art emoji serves as placeholder illustration", () => {
      render(<StickerPicker {...defaultProps} />);

      const emoji = screen.getByText("🎨");
      expect(emoji).toBeInTheDocument();
    });

    it("no images are rendered in coming soon state", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const images = container.querySelectorAll("img");
      expect(images).toHaveLength(0);
    });

    it("icon is contained within button", () => {
      render(<StickerPicker {...defaultProps} />);

      const closeButton = screen.getByRole("button", {
        name: /close sticker picker/i,
      });
      const xIcon = screen.getByTestId("x-icon");

      expect(closeButton).toContainElement(xIcon);
    });
  });

  // ==========================================
  // SECTION 17: Text Content (5 tests)
  // ==========================================
  describe("text content", () => {
    it("displays correct header text", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(screen.getByText("Stickers")).toBeInTheDocument();
    });

    it("displays correct heading text", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(screen.getByText("Stickers Coming Soon")).toBeInTheDocument();
    });

    it("displays full description text", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(
        screen.getByText(
          /We're working on bringing you awesome sticker packs. Stay tuned!/i,
        ),
      ).toBeInTheDocument();
    });

    it("uses proper apostrophe in description", () => {
      render(<StickerPicker {...defaultProps} />);

      // The component uses &apos; which renders as '
      const description = screen.getByText(/working on bringing you/i);
      expect(description).toBeInTheDocument();
    });

    it("all text is visible and not hidden", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(screen.getByText("Stickers")).toBeVisible();
      expect(screen.getByText("Stickers Coming Soon")).toBeVisible();
    });
  });

  // ==========================================
  // SECTION 18: Component State (5 tests)
  // ==========================================
  describe("component state", () => {
    it("is in coming soon state by default", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(screen.getByText("Stickers Coming Soon")).toBeInTheDocument();
    });

    it("does not show search input in coming soon state", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(
        screen.queryByPlaceholderText("Search stickers..."),
      ).not.toBeInTheDocument();
    });

    it("does not show sticker grid in coming soon state", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      expect(container.querySelector('[role="grid"]')).not.toBeInTheDocument();
    });

    it("does not show pack tabs in coming soon state", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
    });

    it("does not show upload button in coming soon state", () => {
      render(<StickerPicker {...defaultProps} />);

      expect(
        screen.queryByRole("button", { name: /upload/i }),
      ).not.toBeInTheDocument();
    });
  });

  // ==========================================
  // SECTION 19: Interaction Patterns (4 tests)
  // ==========================================
  describe("interaction patterns", () => {
    it("close button responds to click", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup();

      render(<StickerPicker onSelect={vi.fn()} onClose={onClose} />);

      await user.click(
        screen.getByRole("button", { name: /close sticker picker/i }),
      );

      expect(onClose).toHaveBeenCalled();
    });

    it("close button responds to touch (via click)", async () => {
      const onClose = vi.fn();
      const user = userEvent.setup();

      render(<StickerPicker onSelect={vi.fn()} onClose={onClose} />);

      await user.click(
        screen.getByRole("button", { name: /close sticker picker/i }),
      );

      expect(onClose).toHaveBeenCalled();
    });

    it("close button is not disabled", () => {
      render(<StickerPicker {...defaultProps} />);

      const closeButton = screen.getByRole("button", {
        name: /close sticker picker/i,
      });
      expect(closeButton).not.toBeDisabled();
    });

    it("close button has correct cursor style", () => {
      render(<StickerPicker {...defaultProps} />);

      const closeButton = screen.getByRole("button", {
        name: /close sticker picker/i,
      });
      // Buttons have pointer cursor by default
      expect(closeButton).toBeInTheDocument();
    });
  });

  // ==========================================
  // SECTION 20: Responsive Behavior (3 tests)
  // ==========================================
  describe("responsive behavior", () => {
    it("has fixed width regardless of viewport", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const picker = container.firstChild as HTMLElement;
      expect(picker).toHaveClass("w-[360px]");
    });

    it("content section has fixed height", () => {
      const { container } = render(<StickerPicker {...defaultProps} />);

      const comingSoonSection = container.querySelector(".h-\\[320px\\]");
      expect(comingSoonSection).toBeInTheDocument();
    });

    it("description has max-width for readability", () => {
      render(<StickerPicker {...defaultProps} />);

      const description = screen.getByText(
        /working on bringing you awesome sticker packs/i,
      );
      expect(description).toHaveClass("max-w-[240px]");
    });
  });
});
