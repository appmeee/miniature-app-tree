import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { AuthCard, AuthCardFallback } from "../auth-card";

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
