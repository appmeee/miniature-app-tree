import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { I18nProvider } from "@/lib/i18n";
import en from "@/lib/i18n/dictionaries/en.json";
import { EmailList } from "../email-list";
import type { EmailThread } from "../types";

Element.prototype.scrollIntoView = vi.fn();

const thread = (id: string, aiPriority: EmailThread["aiPriority"]): EmailThread => ({
  id,
  from: { name: `Sender ${id}`, email: `${id}@example.com` },
  subject: `Subject ${id}`,
  preview: "Preview",
  timestamp: new Date("2026-12-01T10:00:00Z"),
  isRead: false,
  isStarred: false,
  aiPriority,
});

const renderList = (emails: EmailThread[]) =>
  render(
    <I18nProvider locale="en" dictionary={en}>
      <EmailList emails={emails} selectedIndex={0} onSelect={vi.fn()} onStar={vi.fn()} isCompact={false} />
    </I18nProvider>,
  );

describe("EmailList priority chip", () => {
  it("shows a low priority chip that stays readable in light", () => {
    renderList([thread("a", "low")]);
    const chip = screen.getByText("low");
    expect(chip).toHaveClass("bg-muted", "text-muted-foreground");
    expect(chip.className).not.toMatch(/white\//);
  });

  it("keeps the critical and high chips on their status tints", () => {
    renderList([thread("a", "critical"), thread("b", "high")]);
    expect(screen.getByText("critical")).toHaveClass("bg-red-500/20", "text-red-600", "dark:text-red-400");
    expect(screen.getByText("high")).toHaveClass("bg-amber-500/20", "text-amber-600", "dark:text-amber-400");
  });
});
