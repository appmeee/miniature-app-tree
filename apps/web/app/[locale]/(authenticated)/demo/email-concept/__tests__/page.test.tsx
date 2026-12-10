import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import EmailConceptPage from "../page";

vi.mock("@/components/email/email-reader-concept", () => ({
  demoEmails: [],
  EmailReaderConcept: () => <div data-testid="reader" />,
}));

vi.mock("sonner", () => ({ toast: { success: vi.fn() } }));

describe("EmailConceptPage", () => {
  it("sits on the theme background", () => {
    render(<EmailConceptPage />);
    const page = screen.getByTestId("reader").parentElement;
    expect(page).toHaveClass("bg-background");
    expect(page).not.toHaveClass("bg-black");
  });
});
