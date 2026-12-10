import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { I18nProvider } from "@/lib/i18n";
import en from "@/lib/i18n/dictionaries/en.json";
import PricingPage from "../page";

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

vi.mock("@/components/public/public-nav", () => ({
  PublicNav: () => <nav aria-label="Site navigation" />,
}));

vi.mock("@/components/public/public-footer", () => ({
  PublicFooter: () => <footer />,
}));

describe("PricingPage", () => {
  it("shows both offers and Price on request with no dollar amount", () => {
    const { container } = render(
      <I18nProvider locale="en" dictionary={en}>
        <PricingPage />
      </I18nProvider>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(2);
    expect(screen.getByText("Price on request")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\$\s?\d/);
  });
});
