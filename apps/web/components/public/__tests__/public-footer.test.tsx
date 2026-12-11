import { beforeEach, describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { I18nProvider } from "@/lib/i18n";
import en from "@/lib/i18n/dictionaries/en.json";
import { PublicFooter } from "../public-footer";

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

const { databaseConfigured } = vi.hoisted(() => ({
  databaseConfigured: vi.fn(() => true),
}));

vi.mock("@/hooks/use-database-configured", () => ({
  useDatabaseConfigured: databaseConfigured,
}));

const renderFooter = () =>
  render(
    <I18nProvider locale="en" dictionary={en}>
      <PublicFooter />
    </I18nProvider>,
  );

const year = new Date().getFullYear();

const getFooter = () => screen.getByRole("contentinfo");

describe("PublicFooter", () => {
  beforeEach(() => {
    databaseConfigured.mockReturnValue(true);
  });

  describe("brand", () => {
    it("shows the landing footer brand label and tagline", () => {
      renderFooter();
      expect(within(getFooter()).getByText("AppMeee")).toBeInTheDocument();
      expect(within(getFooter()).getByText("One inbox for everything.")).toBeInTheDocument();
    });

    it("shows the app logo", () => {
      renderFooter();
      expect(within(getFooter()).getByRole("img", { name: "AppMeee" })).toBeInTheDocument();
    });
  });

  describe("product links", () => {
    it("heads the group with Product", () => {
      renderFooter();
      expect(within(getFooter()).getByRole("heading", { name: "Product" })).toBeInTheDocument();
    });

    it.each([
      ["Pricing", "/pricing"],
      ["Download", "/download"],
      ["Status", "/status"],
    ])("links %s to %s", (name, href) => {
      renderFooter();
      expect(within(getFooter()).getByRole("link", { name })).toHaveAttribute("href", href);
    });

    it("links GitHub to the repository", () => {
      renderFooter();
      expect(within(getFooter()).getByRole("link", { name: /GitHub/ })).toHaveAttribute(
        "href",
        "https://github.com/appmeee/miniature-app-tree",
      );
    });
  });

  describe("on a site with no database", () => {
    it("leaves out the Status link and keeps the rest", () => {
      databaseConfigured.mockReturnValue(false);
      renderFooter();
      expect(within(getFooter()).queryByRole("link", { name: "Status" })).not.toBeInTheDocument();
      expect(within(getFooter()).getByRole("link", { name: "Pricing" })).toBeInTheDocument();
      expect(within(getFooter()).getByRole("link", { name: "Download" })).toBeInTheDocument();
    });
  });

  describe("legal links", () => {
    it("heads the group with Legal", () => {
      renderFooter();
      expect(within(getFooter()).getByRole("heading", { name: "Legal" })).toBeInTheDocument();
    });

    it.each([
      ["Privacy", "/privacy"],
      ["Terms", "/terms"],
    ])("links %s to %s", (name, href) => {
      renderFooter();
      expect(within(getFooter()).getByRole("link", { name })).toHaveAttribute("href", href);
    });
  });

  describe("copyright", () => {
    it("shows the one copyright line with the company name", () => {
      renderFooter();
      expect(
        within(getFooter()).getByText(`© ${year} Judge Human, Inc. All rights reserved.`),
      ).toBeInTheDocument();
    });

    it("shows no other company name", () => {
      renderFooter();
      expect(getFooter().textContent).not.toMatch(/Corp\b|AppMeee Inc/i);
    });
  });

  describe("surface", () => {
    it("uses the semantic tokens for its text and background", () => {
      renderFooter();
      expect(getFooter()).toHaveClass("bg-background");
      expect(getFooter().className).not.toMatch(/gray-|zinc-|slate-|bg-white|bg-black/);
    });

    it("lays its groups out in one column on small screens and three on wide ones", () => {
      renderFooter();
      const grid = getFooter().querySelector(".grid");
      expect(grid).toHaveClass("grid-cols-1", "md:grid-cols-3");
    });
  });
});
