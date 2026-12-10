import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { I18nProvider } from "@/lib/i18n";
import en from "@/lib/i18n/dictionaries/en.json";
import { PricingOffers } from "../pricing-offers";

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

const renderOffers = (priceUsd: number | null) =>
  render(
    <I18nProvider locale="en" dictionary={en}>
      <PricingOffers priceUsd={priceUsd} />
    </I18nProvider>,
  );

const getOffer = (name: string) =>
  screen.getByRole("heading", { name }).closest("article") as HTMLElement;

describe("PricingOffers", () => {
  it("shows exactly two offers", () => {
    renderOffers(null);
    expect(screen.getAllByRole("article")).toHaveLength(2);
    expect(screen.getByRole("heading", { name: "Run it yourself" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "We set it up for you" })).toBeInTheDocument();
  });

  it("says the self-hosted offer is free and open source under AGPL v3", () => {
    renderOffers(null);
    const offer = within(getOffer("Run it yourself"));
    expect(offer.getByText("Free")).toBeInTheDocument();
    expect(offer.getByText(/AGPL v3/)).toBeInTheDocument();
  });

  it("says who hosts what and no longer claims the data stays on the machine", () => {
    renderOffers(null);
    const offer = within(getOffer("Run it yourself"));
    expect(offer.getByText("You host the app, its database and its message server")).toBeInTheDocument();
    expect(offer.queryByText("Your data stays on the machine you run it on")).not.toBeInTheDocument();
  });

  it("links Set it up to the setup page", () => {
    renderOffers(null);
    expect(screen.getByRole("link", { name: "Set it up" })).toHaveAttribute("href", "/setup");
  });

  it("links View the code to the repository", () => {
    renderOffers(null);
    expect(screen.getByRole("link", { name: "View the code" })).toHaveAttribute(
      "href",
      "https://github.com/appmeee/miniature-app-tree",
    );
  });

  it("links Request setup to the contact page and offers no other action there", () => {
    renderOffers(null);
    const offer = within(getOffer("We set it up for you"));
    expect(offer.getByRole("link", { name: "Request setup" })).toHaveAttribute("href", "/contact");
    expect(offer.getAllByRole("link")).toHaveLength(1);
  });

  it("shows Price on request and no amount while the price is unset", () => {
    const { container } = renderOffers(null);
    expect(screen.getByText("Price on request")).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/\$\s?\d/);
  });

  it("shows the formatted one-time amount when a price is passed in", () => {
    renderOffers(4321);
    expect(screen.getByText("$4,321")).toBeInTheDocument();
    expect(screen.getByText("One-time")).toBeInTheDocument();
    expect(screen.queryByText("Price on request")).not.toBeInTheDocument();
  });

  it("drops the old plans, prices and Coming Soon", () => {
    const { container } = renderOffers(null);
    const text = container.textContent ?? "";
    for (const removed of ["Pro", "Business", "Enterprise", "Coming Soon", "Contact Sales", "Get Started Free", "Monthly", "Yearly", "$20", "$45"]) {
      expect(text).not.toContain(removed);
    }
  });
});
