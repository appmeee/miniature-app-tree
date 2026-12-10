import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "fs";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { I18nProvider } from "@/lib/i18n";
import en from "@/lib/i18n/dictionaries/en.json";
import { setupPromptPath } from "@/lib/setup/setup-prompt";
import SetupPage, { generateStaticParams } from "../page";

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

const promptText = readFileSync(setupPromptPath, "utf8");

const renderPage = () =>
  render(
    <I18nProvider locale="en" dictionary={en}>
      <SetupPage />
    </I18nProvider>,
  );

describe("SetupPage", () => {
  it("leads with a heading and says it is open source, runs on your devices and sets up from the prompt", () => {
    renderPage();
    expect(
      screen.getByRole("heading", { level: 1, name: "Set up AppMeee with your AI assistant" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "AppMeee is open source and runs on your own devices. Your AI assistant can set it up with this prompt.",
      ),
    ).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/stays? with you|never leaves|entirely on/i);
  });

  it("shows exactly the text of docs/setup-prompt.md in the prompt block", () => {
    renderPage();
    expect(promptText.length).toBeGreaterThan(1000);
    expect(screen.getByLabelText("Setup prompt").textContent).toBe(promptText);
  });

  it("copies exactly that text and says it did", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole("button", { name: "Copy prompt" }));
    expect(await navigator.clipboard.readText()).toBe(promptText);
    expect(screen.getByRole("status")).toHaveTextContent("Prompt copied");
  });

  it("lists the three steps in order", () => {
    renderPage();
    const steps = within(screen.getByRole("list", { name: "How it works" })).getAllByRole(
      "listitem",
    );
    expect(steps).toHaveLength(3);
    expect(steps[0]).toHaveTextContent(/empty folder/);
    expect(steps[1]).toHaveTextContent(/Paste the prompt/);
    expect(steps[2]).toHaveTextContent(/Follow along/);
  });

  it("says what to have ready", () => {
    renderPage();
    const ready = within(screen.getByRole("list", { name: "What to have ready" })).getAllByRole(
      "listitem",
    );
    expect(ready.length).toBeGreaterThanOrEqual(3);
    expect(ready.map((item) => item.textContent).join(" ")).toMatch(/WSL/);
  });

  it("offers paid setup with one link to the contact page and no price", () => {
    renderPage();
    expect(
      screen.getByRole("heading", { name: "Prefer to have it done for you?" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Contact us" })).toHaveAttribute("href", "/contact");
    const pageText = document.body.textContent ?? "";
    expect(pageText).not.toMatch(/[$€£]\s?\d/);
    expect(pageText).not.toMatch(/\b(Free|Pro|Business|Enterprise) plan\b/);
  });

  it("is built for every locale", () => {
    expect(generateStaticParams().map(({ locale }) => locale)).toEqual(
      expect.arrayContaining(["en", "es", "fr", "de"]),
    );
  });
});
