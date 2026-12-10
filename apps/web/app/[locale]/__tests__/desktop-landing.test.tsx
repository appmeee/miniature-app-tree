import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { I18nProvider } from "@/lib/i18n";
import en from "@/lib/i18n/dictionaries/en.json";
import LandingPage from "../page";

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

vi.mock("@/components/landing/hero-section", () => ({ StarLightHero: () => null }));
vi.mock("@/components/landing/problem-section", () => ({ ProblemSection: () => null }));
vi.mock("@/components/landing/bento-grid", () => ({ StarLightBento: () => null }));
vi.mock("@/components/landing/animated-inbox-demo", () => ({ AnimatedInboxDemo: () => null }));
vi.mock("@/components/landing/trust-section", () => ({ StarLightTrust: () => null }));
vi.mock("@/components/ui/atmospheric-background", () => ({ AtmosphericBackground: () => null }));
vi.mock("@/components/public/public-nav", () => ({ PublicNav: () => null }));
vi.mock("@/components/public/public-footer", () => ({ PublicFooter: () => null }));

const renderInDesktopApp = () =>
  render(
    <I18nProvider locale="en" dictionary={en}>
      <LandingPage />
    </I18nProvider>,
  );

describe("DesktopLandingPage", () => {
  beforeEach(() => {
    Object.defineProperty(window, "electronAPI", {
      value: { isElectron: () => true },
      configurable: true,
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(window, "electronAPI");
  });

  it("follows the theme with the background and foreground tokens", async () => {
    const { container } = renderInDesktopApp();
    const heading = await screen.findByRole("heading", { level: 1, name: "Welcome to AppMeee" });
    expect(heading).toHaveClass("text-foreground");
    expect(container.firstElementChild).toHaveClass("bg-background", "text-foreground");
  });

  it("uses no fixed dark colours", async () => {
    const { container } = renderInDesktopApp();
    await screen.findByRole("heading", { level: 1, name: "Welcome to AppMeee" });
    expect(container.innerHTML).not.toMatch(/#121210|text-white|bg-white|border-white|text-black/);
  });

  it("shows Sign In as the main action and Create Account as the second", async () => {
    renderInDesktopApp();
    const signIn = await screen.findByRole("button", { name: "Sign In" });
    expect(signIn).toHaveClass("bg-primary", "text-primary-foreground");
    expect(signIn.closest("a")).toHaveAttribute("href", "/auth/signin");
    const createAccount = screen.getByRole("button", { name: "Create Account" });
    expect(createAccount).toHaveClass("border-input", "bg-background");
    expect(createAccount.closest("a")).toHaveAttribute("href", "/auth/signup");
  });

  it("centres the logo above the heading", async () => {
    renderInDesktopApp();
    await screen.findByRole("heading", { level: 1, name: "Welcome to AppMeee" });
    const logos = screen.getAllByAltText("AppMeee");
    const heroLogo = logos[logos.length - 1].parentElement;
    expect(heroLogo).toHaveClass("mx-auto", "w-fit");
  });
});
