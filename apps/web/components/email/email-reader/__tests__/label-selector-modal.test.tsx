import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { LabelSelectorModal } from "../label-selector-modal";

const darkOnlyClasses = /text-white\/|border-white\/|bg-white\//;

const respondWith = (body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));

describe("LabelSelectorModal", () => {
  beforeEach(() => {
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url === "/api/labels") {
        return respondWith({
          labels: [
            { id: "l1", name: "Clients", color: "#4A8968", icon: null },
            { id: "l2", name: "Travel", color: null, icon: null },
          ],
        });
      }
      return respondWith({ labels: [{ id: "l1", name: "Clients", color: "#4A8968", icon: null }] });
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("titles the card in the foreground colour", async () => {
    render(<LabelSelectorModal conversationId="c1" onClose={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Add Labels" })).toHaveClass("text-foreground");
    await screen.findByText("Travel");
  });

  it("shows selected and unselected labels in theme colours", async () => {
    const { container } = render(<LabelSelectorModal conversationId="c1" onClose={vi.fn()} />);
    const travel = await screen.findByText("Travel");
    expect(travel.closest("button")).toHaveClass("text-muted-foreground");
    expect(screen.getByText("Clients").closest("button")).toHaveClass("text-foreground");
    expect(container.innerHTML).not.toMatch(darkOnlyClasses);
  });

  it("shows the empty state in theme colours", async () => {
    vi.mocked(globalThis.fetch).mockImplementation(() => respondWith({ labels: [] }));
    const { container } = render(<LabelSelectorModal conversationId="c1" onClose={vi.fn()} />);
    await waitFor(() => expect(screen.getByText("No labels yet")).toHaveClass("text-muted-foreground"));
    expect(container.innerHTML).not.toMatch(darkOnlyClasses);
  });

  it("shows a load error in a red that reads in both themes", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(globalThis.fetch).mockImplementation(() => Promise.reject(new Error("Labels unavailable")));
    render(<LabelSelectorModal conversationId="c1" onClose={vi.fn()} />);
    const message = await screen.findByText("Labels unavailable");
    expect(message).toHaveClass("text-red-600", "dark:text-red-400");
    expect(message).not.toHaveClass("text-destructive");
  });
});
