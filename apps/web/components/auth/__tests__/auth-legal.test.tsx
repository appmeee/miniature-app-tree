import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { AuthLegal } from "../auth-legal";

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

vi.mock("@/lib/i18n", () => ({
  useTranslation: () => ({
    t: (key: string) =>
      ({
        "auth.signUp.termsLink": "Terms of Service",
        "auth.signUp.privacyLink": "Privacy Policy",
        "auth.footer.and": "and",
      })[key] ?? key,
  }),
}));

describe("AuthLegal", () => {
  it("wraps as one sentence inside a single paragraph", () => {
    const { container } = render(<AuthLegal prefix="By signing in, you agree to our" />);

    const paragraphs = container.querySelectorAll("p");
    expect(paragraphs).toHaveLength(1);
    expect(paragraphs[0].textContent).toBe(
      "By signing in, you agree to our Terms of Service and Privacy Policy",
    );
    expect(paragraphs[0]).not.toHaveClass("flex");
  });

  it("links to terms and privacy with brand colours and no forced height", () => {
    render(<AuthLegal prefix="Prefix" />);

    const terms = screen.getByRole("link", { name: "Terms of Service" });
    const privacy = screen.getByRole("link", { name: "Privacy Policy" });
    expect(terms).toHaveAttribute("href", "/terms");
    expect(privacy).toHaveAttribute("href", "/privacy");
    expect(terms).toHaveClass("text-brand-600");
    expect(terms.className).not.toMatch(/min-h/);
  });
});
