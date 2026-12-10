import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ContactsModal } from "../contacts-modal";

const contacts = [
  {
    id: "c1",
    name: "Indigo Lane",
    email: "indigo@example.com",
    avatarUrl: null,
    metadata: { platforms: ["GMAIL"] },
    conversationCount: 2,
    updatedAt: new Date().toISOString(),
  },
  {
    id: "c2",
    name: "Devon Park",
    email: "devon@example.com",
    avatarUrl: null,
    metadata: { platforms: ["SLACK"] },
    conversationCount: 3,
    updatedAt: new Date().toISOString(),
  },
];

const fetchMock = vi.fn(async () => ({
  ok: true,
  json: async () => ({ contacts }),
}));

function requestedSorts() {
  return fetchMock.mock.calls.map((call: unknown[]) => {
    const url = String(call[0]);
    return new URL(url, "http://localhost").searchParams.get("sortBy");
  });
}

describe("ContactsModal", () => {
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
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("switches the sort order with tabs", async () => {
    const user = userEvent.setup();
    render(<ContactsModal open onOpenChange={vi.fn()} />);

    await screen.findByText("Indigo Lane");
    expect(requestedSorts()).toEqual(["recent"]);

    const tablist = screen.getByRole("tablist", { name: "Sort contacts" });
    expect(tablist).toHaveClass("bg-muted");
    const recent = screen.getByRole("tab", { name: "Recent" });
    const name = screen.getByRole("tab", { name: "Name" });
    expect(screen.getByRole("tab", { name: "Frequent" })).toBeInTheDocument();
    expect(recent).toHaveAttribute("aria-selected", "true");

    await user.click(name);

    await waitFor(() => expect(requestedSorts()).toEqual(["recent", "name"]));
    expect(name).toHaveAttribute("aria-selected", "true");
    expect(recent).toHaveAttribute("aria-selected", "false");
  });

  it("uses the dialog surface and semantic tokens", async () => {
    render(<ContactsModal open onOpenChange={vi.fn()} />);
    await screen.findByText("Indigo Lane");

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveClass("bg-background/95", "border-border/50");
    const rawPalette = /\b(?:gray|slate|zinc|cyan)-\d/;
    const classNames = [dialog, ...Array.from(dialog.querySelectorAll("*"))].map(
      (element) => element.getAttribute("class") ?? "",
    );
    expect(classNames.filter((name) => rawPalette.test(name))).toEqual([]);
  });

  it("marks the selected contact with the accent surface", async () => {
    render(<ContactsModal open onOpenChange={vi.fn()} />);
    await screen.findByText("Indigo Lane");

    const selected = screen.getByRole("option", { selected: true });
    expect(selected).toHaveClass("bg-accent");
    expect(selected.className).not.toMatch(/ring-cyan/);
  });

  it("selects a contact on click", async () => {
    const user = userEvent.setup();
    const onSelectContact = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <ContactsModal
        open
        onOpenChange={onOpenChange}
        onSelectContact={onSelectContact}
      />,
    );

    await user.click(await screen.findByText("Devon Park"));

    expect(onSelectContact).toHaveBeenCalledWith(
      expect.objectContaining({ id: "c2" }),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
