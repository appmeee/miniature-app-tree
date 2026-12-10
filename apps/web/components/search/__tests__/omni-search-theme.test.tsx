import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { I18nProvider } from "@/lib/i18n";
import en from "@/lib/i18n/dictionaries/en.json";
import { OmniSearch } from "../omni-search";

const renderSearch = () =>
  render(
    <I18nProvider locale="en" dictionary={en}>
      <OmniSearch
        open
        onOpenChange={vi.fn()}
        selectedEmail={{ id: "e1", subject: "Lunch" }}
        onReply={vi.fn()}
        onArchive={vi.fn()}
      />
    </I18nProvider>,
  );

const dialog = () => screen.getByRole("dialog");

describe("OmniSearch theme colours", () => {
  it("draws the dialog edge and dividers with the border token", () => {
    renderSearch();
    expect(dialog()).toHaveClass("border-border");
    const input = within(dialog()).getByRole("textbox");
    expect(input.parentElement).toHaveClass("border-b", "border-border");
  });

  it("puts the action chips and key hints on the muted surface", () => {
    renderSearch();
    const reply = within(dialog()).getByRole("button", { name: /Reply/ });
    expect(reply).toHaveClass("bg-muted", "border-border");
    const aiChip = within(dialog()).getAllByRole("button").find((button) => button.textContent?.startsWith("/"));
    expect(aiChip).toHaveClass("bg-muted", "border-border");
    const escHint = within(dialog()).getByText("Esc");
    expect(escHint).toHaveClass("bg-muted", "border-border");
  });

  it("uses no white overlays that vanish on a light page", () => {
    renderSearch();
    expect(dialog().outerHTML).not.toMatch(/(bg|border)-white\//);
  });
});
