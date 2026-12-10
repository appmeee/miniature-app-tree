import { beforeEach, describe, it, expect, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nProvider } from "@/lib/i18n";
import en from "@/lib/i18n/dictionaries/en.json";
import { PublicNav } from "../public-nav";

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

const renderNav = () =>
  render(
    <I18nProvider locale="en" dictionary={en}>
      <PublicNav />
    </I18nProvider>,
  );

const getNav = () => screen.getByRole("navigation", { name: "Site navigation" });

describe("PublicNav", () => {
  beforeEach(() => {
    databaseConfigured.mockReturnValue(true);
  });

  describe("brand", () => {
    it("shows the landing page brand label", () => {
      renderNav();
      expect(within(getNav()).getByText("AppMeee Inbox")).toBeInTheDocument();
    });

    it("links the brand to the home page", () => {
      renderNav();
      const brand = within(getNav()).getByText("AppMeee Inbox").closest("a");
      expect(brand).toHaveAttribute("href", "/");
    });

    it("shows the app logo beside the brand label", () => {
      renderNav();
      const brand = within(getNav()).getByText("AppMeee Inbox").closest("a");
      expect(brand?.querySelector("img")).toHaveAttribute("alt", "AppMeee");
    });
  });

  describe("links", () => {
    it("links to pricing", () => {
      renderNav();
      expect(screen.getByRole("link", { name: "Pricing" })).toHaveAttribute(
        "href",
        "/pricing",
      );
    });

    it("links to status", () => {
      renderNav();
      expect(screen.getByRole("link", { name: "Status" })).toHaveAttribute(
        "href",
        "/status",
      );
    });

    it("links to GitHub", () => {
      renderNav();
      expect(screen.getByRole("link", { name: "GitHub" })).toHaveAttribute(
        "href",
        "https://github.com/appmeee/miniature-app-tree",
      );
    });
  });

  describe("actions", () => {
    it("sends Sign In to the sign-in page", () => {
      renderNav();
      const signIn = screen.getByRole("button", { name: "Sign In" });
      expect(signIn.closest("a")).toHaveAttribute("href", "/auth/signin");
    });

    it("sends Download to the download page", () => {
      renderNav();
      const download = screen.getByRole("button", { name: "Download" });
      expect(download.closest("a")).toHaveAttribute("href", "/download");
    });

    it("shows Download as the main action with the primitive's default look", () => {
      renderNav();
      const download = screen.getByRole("button", { name: "Download" });
      expect(download).toHaveClass("bg-primary", "text-primary-foreground", "h-9");
      expect(download.className).not.toMatch(/rounded-full|bg-black|bg-white/);
    });

    it("shows Sign In as the second action with the outline look", () => {
      renderNav();
      const signIn = screen.getByRole("button", { name: "Sign In" });
      expect(signIn).toHaveClass("border", "border-input", "bg-background", "h-9");
      expect(signIn).not.toHaveClass("bg-primary");
    });
  });

  describe("surface", () => {
    it("floats above the page", () => {
      renderNav();
      expect(getNav()).toHaveClass("fixed", "top-4", "z-50", "max-w-5xl");
    });

    it("uses the semantic background and border tokens", () => {
      renderNav();
      expect(getNav()).toHaveClass("bg-background/80", "border-border");
      expect(getNav().className).not.toMatch(/bg-white|bg-black|border-black|border-white/);
    });
  });

  describe("on a site with no database", () => {
    beforeEach(() => {
      databaseConfigured.mockReturnValue(false);
    });

    it("leaves out the Status link", () => {
      renderNav();
      expect(screen.queryByRole("link", { name: "Status" })).not.toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Pricing" })).toBeInTheDocument();
    });

    it("leaves Status out of the mobile menu", async () => {
      const user = userEvent.setup();
      renderNav();
      await user.click(screen.getByRole("button", { name: "Open menu" }));
      expect(screen.queryByRole("link", { name: "Status" })).not.toBeInTheDocument();
      expect(screen.getAllByRole("link", { name: "Pricing" })).toHaveLength(2);
    });
  });

  describe("mobile menu", () => {
    it("starts closed", () => {
      renderNav();
      const toggle = screen.getByRole("button", { name: "Open menu" });
      expect(toggle).toHaveAttribute("aria-expanded", "false");
      expect(screen.queryByRole("button", { name: "Download App" })).not.toBeInTheDocument();
    });

    it("uses the ghost icon button for the toggle", () => {
      renderNav();
      const toggle = screen.getByRole("button", { name: "Open menu" });
      expect(toggle).toHaveClass("h-9", "w-9");
      expect(toggle).not.toHaveClass("bg-primary", "border-input");
    });

    it("opens with the landing page's mobile links and action", async () => {
      const user = userEvent.setup();
      renderNav();
      await user.click(screen.getByRole("button", { name: "Open menu" }));

      expect(screen.getByRole("button", { name: "Close menu" })).toHaveAttribute(
        "aria-expanded",
        "true",
      );
      expect(screen.getAllByRole("link", { name: "Pricing" })).toHaveLength(2);
      expect(screen.getAllByRole("link", { name: "Status" })).toHaveLength(2);
      const signInLinks = screen.getAllByRole("link", { name: "Sign In" });
      expect(signInLinks).toHaveLength(2);
      signInLinks.forEach((link) => expect(link).toHaveAttribute("href", "/auth/signin"));
      const downloadApp = screen.getByRole("button", { name: "Download App" });
      expect(downloadApp.closest("a")).toHaveAttribute("href", "/download");
      expect(downloadApp).toHaveClass("bg-primary", "w-full");
    });

    it("closes again from the same toggle", async () => {
      const user = userEvent.setup();
      renderNav();
      await user.click(screen.getByRole("button", { name: "Open menu" }));
      await user.click(screen.getByRole("button", { name: "Close menu" }));

      expect(screen.getByRole("button", { name: "Open menu" })).toHaveAttribute(
        "aria-expanded",
        "false",
      );
      await waitFor(() =>
        expect(screen.queryByRole("button", { name: "Download App" })).not.toBeInTheDocument(),
      );
    });
  });
});
