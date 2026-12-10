import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { CommandPalette } from "../command-palette";

Element.prototype.scrollIntoView = vi.fn();

const darkOnlyClasses = /text-white|bg-gray-9|bg-white\/|border-white\//;

describe("CommandPalette", () => {
  it("draws the palette on the popover surface", () => {
    render(<CommandPalette onClose={vi.fn()} onReply={vi.fn()} />);
    const input = screen.getByPlaceholderText("Type a command or shortcut...");
    const panel = input.closest(".rounded-xl");
    expect(panel).toHaveClass("bg-popover", "text-popover-foreground", "border-border");
    expect(input).toHaveClass("text-foreground", "placeholder:text-muted-foreground");
  });

  it("uses theme colours for commands, hints and footer", () => {
    const { container } = render(
      <CommandPalette onClose={vi.fn()} onReply={vi.fn()} onArchive={vi.fn()} />,
    );
    expect(container.innerHTML).not.toMatch(darkOnlyClasses);
  });

  it("keeps the dark scrim behind the palette", () => {
    const { container } = render(<CommandPalette onClose={vi.fn()} />);
    expect(container.querySelector(".bg-black\\/60")).not.toBeNull();
  });
});
