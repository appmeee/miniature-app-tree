import { describe, it, expect, vi } from "vitest";
import type { ReactElement, ReactNode } from "react";
import { render as renderInDom, screen } from "@testing-library/react";
import { I18nProvider } from "@/lib/i18n";
import en from "@/lib/i18n/dictionaries/en.json";
import { AuthCard, AuthCardFallback } from "../auth-card";

vi.mock("next-themes", () => ({
  useTheme: () => ({ setTheme: vi.fn(), resolvedTheme: "light" }),
}));

const WithI18n = ({ children }: { children: ReactNode }) => (
  <I18nProvider locale="en" dictionary={en}>
    {children}
  </I18nProvider>
);

const render = (ui: ReactElement) => renderInDom(ui, { wrapper: WithI18n });

describe("AuthCard", () => {
  it("renders the logo, title and subtitle", () => {
    render(
      <AuthCard title="Welcome Back" subtitle="Your inbox awaits">
        <p>content</p>
      </AuthCard>,
    );

    expect(screen.getByAltText("AppMeee")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 1, name: "Welcome Back" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Your inbox awaits")).toBeInTheDocument();
  });

  it("renders its children inside the card", () => {
    render(
      <AuthCard title="Title" subtitle="Subtitle">
        <button type="button">Go</button>
      </AuthCard>,
    );

    expect(screen.getByRole("button", { name: "Go" })).toBeInTheDocument();
  });

  it("renders the note as one muted line under the subtitle", () => {
    render(
      <AuthCard title="Title" subtitle="Subtitle" note="Verified sessions">
        <p>content</p>
      </AuthCard>,
    );

    const note = screen.getByText("Verified sessions");
    expect(note).toHaveClass("text-muted-foreground");
    expect(note.closest("[role='alert']")).toBeNull();
  });

  it("renders the footer below the content when given", () => {
    render(
      <AuthCard
        title="Title"
        subtitle="Subtitle"
        footer={<p>legal sentence</p>}
      >
        <p>content</p>
      </AuthCard>,
    );

    const content = screen.getByText("content");
    const footer = screen.getByText("legal sentence");
    expect(
      content.compareDocumentPosition(footer) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("omits the footer when none is given", () => {
    const { container } = render(
      <AuthCard title="Title" subtitle="Subtitle">
        <p>content</p>
      </AuthCard>,
    );

    expect(container.querySelector("[data-auth-footer]")).toBeNull();
  });

  it("centres the card with equal space above and below and lets the page scroll", () => {
    const { container } = render(
      <AuthCard title="Title" subtitle="Subtitle">
        <p>content</p>
      </AuthCard>,
    );

    const page = container.firstElementChild;
    expect(page).toHaveClass(
      "min-h-dvh",
      "flex",
      "flex-col",
      "justify-center",
      "py-10",
    );
    expect(page).not.toHaveClass("h-screen");
    expect(page).not.toHaveClass("items-start");
  });

  it("offers one theme switch at the top right of the page", () => {
    const { container } = render(
      <AuthCard title="Title" subtitle="Subtitle">
        <p>content</p>
      </AuthCard>,
    );

    const switches = screen.getAllByRole("button", { name: "Switch to dark theme" });
    expect(switches).toHaveLength(1);
    const corner = switches[0].parentElement;
    expect(corner?.parentElement).toBe(container.firstElementChild);
    expect(corner).toHaveClass("sm:absolute", "sm:top-4", "sm:right-4", "z-20");
  });

  it("keeps the switch above the card on narrow screens instead of over it", () => {
    render(
      <AuthCard title="Title" subtitle="Subtitle">
        <p>content</p>
      </AuthCard>,
    );

    const corner = screen.getByRole("button", { name: "Switch to dark theme" }).parentElement;
    if (!corner) throw new Error("the theme switch has no wrapper");
    expect(corner).toHaveClass("flex", "w-full", "max-w-md", "justify-end");
    expect(corner).not.toHaveClass("absolute");
    const heading = screen.getByRole("heading", { level: 1, name: "Title" });
    expect(
      corner.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("uses the brand scale only, with no cyan or gradient colours", () => {
    const { container } = render(
      <AuthCard title="Title" subtitle="Subtitle" note="Note">
        <p>content</p>
      </AuthCard>,
    );

    expect(container.innerHTML).not.toMatch(/cyan|teal|emerald|bg-gradient/);
  });
});

describe("AuthCardFallback", () => {
  it("renders a spinner with the same page frame", () => {
    const { container } = render(<AuthCardFallback />);

    expect(container.firstElementChild).toHaveClass("min-h-dvh");
    expect(container.innerHTML).not.toMatch(/cyan|teal|emerald|bg-gradient/);
  });
});
