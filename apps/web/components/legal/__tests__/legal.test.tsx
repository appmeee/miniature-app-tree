import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { I18nProvider } from "@/lib/i18n";
import en from "@/lib/i18n/dictionaries/en.json";
import { LegalPage } from "../legal-page";
import { LegalSection } from "../legal-section";
import { LegalSubsection } from "../legal-subsection";
import { LegalList } from "../legal-list";
import { LegalNote } from "../legal-note";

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

const sections = [
  { id: "first", title: "First part", body: <p>First body</p> },
  { id: "second", title: "Second part", body: <p>Second body</p> },
  { id: "third", title: "Third part", body: <p>Third body</p> },
];

const renderPage = () =>
  render(
    <I18nProvider locale="en" dictionary={en}>
      <LegalPage
        title="Sample policy"
        lastUpdated="Last updated: December 2026"
        sections={sections}
        intro={<LegalNote>Read this first</LegalNote>}
      />
    </I18nProvider>,
  );

describe("LegalSection", () => {
  it("renders a numbered h2 carrying the id", () => {
    render(
      <LegalSection id="intro" number={3} title="Introduction">
        <p>Body</p>
      </LegalSection>,
    );
    const heading = screen.getByRole("heading", { level: 2, name: "3. Introduction" });
    expect(heading).toHaveAttribute("id", "intro");
    expect(heading).toHaveClass("text-xl", "font-semibold", "text-foreground", "scroll-mt-28");
  });

  it("spaces its content with space-y-4", () => {
    const { container } = render(
      <LegalSection id="intro" number={1} title="Introduction">
        <p>Body</p>
      </LegalSection>,
    );
    expect(container.querySelector("section")).toHaveClass("space-y-4");
  });
});

describe("LegalSubsection", () => {
  it("renders an h3 above its content", () => {
    const { container } = render(
      <LegalSubsection title="Cookies">
        <p>Body</p>
      </LegalSubsection>,
    );
    const heading = screen.getByRole("heading", { level: 3, name: "Cookies" });
    expect(heading).toHaveClass("text-base", "font-semibold", "text-foreground");
    expect(container.firstElementChild).toHaveClass("mt-6", "space-y-4");
  });
});

describe("LegalList", () => {
  it("renders a disc list with padding and spaced items", () => {
    render(
      <LegalList>
        <li>One</li>
      </LegalList>,
    );
    expect(screen.getByRole("list")).toHaveClass("list-disc", "pl-5", "space-y-2");
  });
});

describe("LegalNote", () => {
  it("renders a muted bordered box", () => {
    render(<LegalNote>Noted</LegalNote>);
    const note = screen.getByText("Noted");
    expect(note).toHaveClass(
      "rounded-lg",
      "border",
      "border-border",
      "bg-muted/40",
      "p-4",
      "text-sm",
      "leading-6",
    );
    expect(note.className).not.toMatch(/green|brand/);
  });
});

describe("LegalPage", () => {
  it("shows the title as the h1 and the last updated line", () => {
    renderPage();
    expect(screen.getByRole("heading", { level: 1, name: "Sample policy" })).toBeInTheDocument();
    expect(screen.getByText("Last updated: December 2026")).toBeInTheDocument();
  });

  it("links back to the app", () => {
    renderPage();
    expect(screen.getByRole("link", { name: en.legal.backToApp })).toHaveAttribute("href", "/");
  });

  it("lists every section in order in a contents navigation", () => {
    renderPage();
    const contents = screen.getByRole("navigation", { name: "On this page" });
    const links = within(contents).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "#first",
      "#second",
      "#third",
    ]);
    expect(links.map((link) => link.textContent)).toEqual([
      "1. First part",
      "2. Second part",
      "3. Third part",
    ]);
  });

  it("renders a heading with a matching id for each contents link", () => {
    renderPage();
    const headings = screen.getAllByRole("heading", { level: 2 });
    expect(headings.map((heading) => heading.id)).toEqual(["first", "second", "third"]);
    expect(headings.map((heading) => heading.textContent)).toEqual([
      "1. First part",
      "2. Second part",
      "3. Third part",
    ]);
  });

  it("renders the intro before the first section", () => {
    renderPage();
    const intro = screen.getByText("Read this first");
    const firstHeading = screen.getByRole("heading", { level: 2, name: "1. First part" });
    expect(
      intro.compareDocumentPosition(firstHeading) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("keeps the text column to 68 characters with the section spacing", () => {
    const { container } = renderPage();
    const column = container.querySelector(".max-w-\\[68ch\\]");
    expect(column).not.toBeNull();
    expect(column).toHaveClass("space-y-12", "text-base", "leading-7", "text-foreground/80");
  });

  it("sits under the navigation bar with room before the footer", () => {
    const { container } = renderPage();
    const main = container.querySelector("main");
    expect(main).toHaveClass("pt-32", "pb-24");
  });

  it("shows the footer", () => {
    renderPage();
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
  });

  it("uses only semantic tokens", () => {
    const { container } = renderPage();
    expect(container.querySelector("main")?.innerHTML).not.toMatch(
      /gray-|zinc-|slate-|prose|style=|green-|brand-/,
    );
  });
});
