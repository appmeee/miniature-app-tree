import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CalendarModal } from "../calendar-modal";

const fetchMock = vi.fn(async () => ({
  ok: true,
  json: async () => ({ events: [] }),
}));

describe("CalendarModal", () => {
  beforeEach(() => {
    fetchMock.mockClear();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("uses the dialog surface without a glow", async () => {
    render(<CalendarModal open onOpenChange={vi.fn()} />);
    await screen.findByText("All clear!");

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveClass("bg-background/95", "border-border/50");
    expect(dialog.querySelector("[class*='blur-3xl']")).toBeNull();
    expect(dialog.querySelector("[class*='gradient']")).toBeNull();
  });

  it("shows the empty day with the EmptyState layout", async () => {
    render(<CalendarModal open onOpenChange={vi.fn()} />);
    const title = await screen.findByText("All clear!");
    expect(title).toHaveClass("text-foreground");
  });

  it("uses the primitive focus ring on the view switch", async () => {
    render(<CalendarModal open onOpenChange={vi.fn()} />);
    await screen.findByText("All clear!");

    const day = screen.getByRole("tab", { name: "Day" });
    expect(day).toHaveClass("focus-visible:ring-ring");
    expect(day.className).not.toMatch(/ring-brand/);
  });

  it("makes Create Event a default button that still creates an event", async () => {
    const user = userEvent.setup();
    const onCreateEvent = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <CalendarModal
        open
        onOpenChange={onOpenChange}
        onCreateEvent={onCreateEvent}
      />,
    );
    await screen.findByText("All clear!");

    const create = screen.getByRole("button", { name: /Create Event/ });
    expect(create).toHaveClass("bg-primary", "text-primary-foreground");
    expect(create.className).not.toMatch(/brand-/);

    await user.click(create);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(onCreateEvent).toHaveBeenCalledTimes(1);
  });
});
