import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { SettingsRow } from "../settings-row";
import { SettingsSection } from "../settings-section";

describe("SettingsRow", () => {
  it("renders the label, description and control", () => {
    render(
      <SettingsRow label="Language" description="Pick one">
        <button type="button">Change</button>
      </SettingsRow>,
    );
    expect(screen.getByText("Language")).toBeInTheDocument();
    expect(screen.getByText("Pick one")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Change" })).toBeInTheDocument();
  });

  it("omits the description when none is given", () => {
    const { container } = render(<SettingsRow label="Only label" />);
    expect(container.querySelectorAll("p")).toHaveLength(1);
  });

  it("puts label and description in one text block ahead of the control", () => {
    render(
      <SettingsRow label="Timezone" description="Local time">
        <span>control</span>
      </SettingsRow>,
    );
    const label = screen.getByText("Timezone");
    const description = screen.getByText("Local time");
    const control = screen.getByText("control");
    expect(label.parentElement).toBe(description.parentElement);
    expect(
      label.parentElement!.compareDocumentPosition(control) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it("uses the same label style in every row", () => {
    render(
      <>
        <SettingsRow label="First" />
        <SettingsRow label="Second" description="x" />
      </>,
    );
    expect(screen.getByText("First").className).toBe(
      screen.getByText("Second").className,
    );
    expect(screen.getByText("First")).toHaveClass("text-sm", "font-medium");
  });

  it("stacks on narrow screens and lines up from the sm breakpoint", () => {
    render(<SettingsRow label="Row" />);
    const row = screen.getByText("Row").closest("[data-settings-row]");
    expect(row).toHaveClass("flex-col", "sm:flex-row", "sm:justify-between");
  });

  it("keeps the control under the text when stacked", () => {
    render(
      <SettingsRow label="Theme" stacked>
        <span>swatches</span>
      </SettingsRow>,
    );
    const row = screen.getByText("Theme").closest("[data-settings-row]");
    expect(row).toHaveClass("flex-col");
    expect(row).not.toHaveClass("sm:flex-row");
    expect(screen.getByText("swatches").parentElement).toHaveClass("w-full");
  });

  it("merges a custom class name", () => {
    render(<SettingsRow label="Row" className="custom-class" />);
    expect(screen.getByText("Row").closest("[data-settings-row]")).toHaveClass(
      "custom-class",
    );
  });
});

describe("SettingsSection", () => {
  it("renders a heading and its rows", () => {
    render(
      <SettingsSection title="Account">
        <SettingsRow label="Language" />
      </SettingsSection>,
    );
    expect(
      screen.getByRole("heading", { level: 3, name: "Account" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Language")).toBeInTheDocument();
  });

  it("renders an optional description under the heading", () => {
    render(
      <SettingsSection title="Account" description="About you">
        <div />
      </SettingsSection>,
    );
    expect(screen.getByText("About you")).toBeInTheDocument();
  });

  it("omits the description when none is given", () => {
    const { container } = render(
      <SettingsSection title="Account">
        <div />
      </SettingsSection>,
    );
    expect(container.querySelectorAll("p")).toHaveLength(0);
  });

  it("labels the section by its heading", () => {
    render(
      <SettingsSection title="Privacy">
        <div />
      </SettingsSection>,
    );
    expect(screen.getByRole("region", { name: "Privacy" })).toBeInTheDocument();
  });

  it("uses one heading style for every section", () => {
    render(
      <>
        <SettingsSection title="One">
          <div />
        </SettingsSection>
        <SettingsSection title="Two">
          <div />
        </SettingsSection>
      </>,
    );
    expect(screen.getByText("One").className).toBe(
      screen.getByText("Two").className,
    );
    expect(screen.getByText("One")).toHaveClass("text-base", "font-semibold");
  });

  it("renders an action beside the heading", () => {
    render(
      <SettingsSection title="Keys" action={<button type="button">Add</button>}>
        <div />
      </SettingsSection>,
    );
    expect(screen.getByRole("button", { name: "Add" })).toBeInTheDocument();
  });
});
