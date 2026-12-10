import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HeroSection } from "../hero-section";

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...props
  }: {
    children: React.ReactNode;
    href: string;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

class StubObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

const chapterTitles = [
  "Every platform lands in one inbox",
  "One person, every platform",
  "Your rules run first",
  "AI drafts, you approve",
  "Five checks before anything sends",
  "Promises get tracked",
];

const openDialog = async () => {
  const user = userEvent.setup();
  render(<HeroSection />);
  await user.click(screen.getByRole("button", { name: "Watch it work" }));
  const dialog = await screen.findByRole("dialog", { name: "Watch it work" });
  return { user, dialog };
};

const currentChapter = (dialog: HTMLElement) =>
  within(dialog)
    .getAllByRole("button")
    .find((button) => button.getAttribute("aria-current") === "step")
    ?.textContent;

describe("SimulationDialog", () => {
  beforeEach(() => {
    vi.stubGlobal("IntersectionObserver", StubObserver);
    vi.stubGlobal("ResizeObserver", StubObserver);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("opens full screen from Watch it work", async () => {
    const { dialog } = await openDialog();
    expect(dialog).toHaveClass("inset-0");
    expect(within(dialog).getByText(/six chapters/)).toBeInTheDocument();
  });

  it("shows a rail of the six chapters, each with a progress bar", async () => {
    const { dialog } = await openDialog();
    const rail = within(dialog).getByRole("list", { name: "Chapters" });
    const buttons = within(rail).getAllByRole("button");
    expect(buttons.map((button) => button.textContent)).toEqual(chapterTitles);
    expect(rail.querySelectorAll("[data-chapter-progress]")).toHaveLength(6);
    expect(currentChapter(dialog)).toBe(chapterTitles[0]);
  });

  it("starts playing with focus on the pause control", async () => {
    const { dialog } = await openDialog();
    const pause = within(dialog).getByRole("button", { name: "Pause" });
    await waitFor(() => expect(pause).toHaveFocus());
  });

  it("jumps to a chapter when it is clicked", async () => {
    const { user, dialog } = await openDialog();
    await user.click(within(dialog).getByRole("button", { name: chapterTitles[3] }));
    expect(currentChapter(dialog)).toBe(chapterTitles[3]);
  });

  it("moves between chapters with previous and next", async () => {
    const { user, dialog } = await openDialog();
    await user.click(within(dialog).getByRole("button", { name: "Next chapter" }));
    expect(currentChapter(dialog)).toBe(chapterTitles[1]);
    await user.click(within(dialog).getByRole("button", { name: "Previous chapter" }));
    expect(currentChapter(dialog)).toBe(chapterTitles[0]);
  });

  it("changes chapter with the arrow keys", async () => {
    const { user, dialog } = await openDialog();
    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(currentChapter(dialog)).toBe(chapterTitles[2]);
    await user.keyboard("{ArrowLeft}");
    expect(currentChapter(dialog)).toBe(chapterTitles[1]);
  });

  it("toggles play with space, once per press", async () => {
    const { user, dialog } = await openDialog();
    await user.keyboard(" ");
    expect(within(dialog).getByRole("button", { name: "Play" })).toBeInTheDocument();
    dialog.focus();
    await user.keyboard(" ");
    expect(within(dialog).getByRole("button", { name: "Pause" })).toBeInTheDocument();
  });

  it("keeps the simulated window hidden from assistive technology", async () => {
    const { dialog } = await openDialog();
    const simulationWindow = dialog.querySelector("[data-simulation-window]");
    expect(simulationWindow).toHaveAttribute("aria-hidden", "true");
    expect(simulationWindow?.querySelectorAll("a, button, input, [tabindex]")).toHaveLength(0);
  });

  it("closes and returns focus to Watch it work", async () => {
    const { user, dialog } = await openDialog();
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(screen.getByRole("button", { name: "Watch it work" })).toHaveFocus());
  });

  it("closes on Escape and returns focus to Watch it work", async () => {
    const { user } = await openDialog();
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(screen.getByRole("button", { name: "Watch it work" })).toHaveFocus());
  });

  it("opens from the window's own control and returns focus there", async () => {
    const user = userEvent.setup();
    render(<HeroSection />);
    const expand = screen.getByRole("button", { name: "Watch it work full screen" });
    await user.click(expand);
    const dialog = await screen.findByRole("dialog", { name: "Watch it work" });
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(expand).toHaveFocus());
  });
});
