import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CuteMailIcon } from "@/components/icons/cute-icons";
import { AuthField, PasswordToggle } from "../auth-field";

describe("AuthField", () => {
  it("labels the input and centres the leading icon", () => {
    const { container } = render(
      <AuthField id="email" label="Email" icon={CuteMailIcon} />,
    );

    expect(screen.getByLabelText("Email")).toHaveAttribute("id", "email");
    const iconWrapper = container.querySelector("span[aria-hidden='true']");
    expect(iconWrapper).toHaveClass("top-1/2", "-translate-y-1/2");
  });

  it("uses the Input primitive without hand-styled colours", () => {
    render(<AuthField id="email" label="Email" icon={CuteMailIcon} />);

    const input = screen.getByLabelText("Email");
    expect(input).toHaveClass("h-9", "border-input");
    expect(input.className).not.toMatch(/black\/|white\/|brand-/);
  });

  it("shows the hint, and the error instead of it when both are set", () => {
    const { rerender } = render(
      <AuthField id="pw" label="Password" icon={CuteMailIcon} hint="8+ chars" />,
    );
    const input = screen.getByLabelText("Password");
    expect(screen.getByText("8+ chars")).toHaveClass("text-xs");
    expect(input).toHaveAttribute("aria-describedby", "pw-message");

    rerender(
      <AuthField
        id="pw"
        label="Password"
        icon={CuteMailIcon}
        hint="8+ chars"
        error="Too short"
      />,
    );
    expect(screen.queryByText("8+ chars")).toBeNull();
    expect(screen.getByText("Too short")).toHaveClass(
      "text-xs",
      "text-destructive",
    );
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  it("renders the label action beside the label", () => {
    render(
      <AuthField
        id="pw"
        label="Password"
        icon={CuteMailIcon}
        labelAction={<button type="button">Forgot</button>}
      />,
    );

    expect(screen.getByRole("button", { name: "Forgot" })).toBeInTheDocument();
  });
});

describe("PasswordToggle", () => {
  it("is no taller than the field on touch screens", () => {
    render(
      <PasswordToggle
        visible={false}
        onToggle={() => {}}
        showLabel="Show"
        hideLabel="Hide"
      />,
    );

    const button = screen.getByRole("button", { name: "Show" });
    expect(button).toHaveClass("h-full", "touch:min-h-0", "touch:min-w-0");
    expect(button).not.toHaveClass("touch:min-h-[44px]");
  });

  it("switches its label and calls onToggle", async () => {
    const onToggle = vi.fn();
    const { rerender } = render(
      <PasswordToggle
        visible={false}
        onToggle={onToggle}
        showLabel="Show"
        hideLabel="Hide"
      />,
    );

    await userEvent.click(screen.getByRole("button", { name: "Show" }));
    expect(onToggle).toHaveBeenCalledTimes(1);

    rerender(
      <PasswordToggle
        visible
        onToggle={onToggle}
        showLabel="Show"
        hideLabel="Hide"
      />,
    );
    expect(screen.getByRole("button", { name: "Hide" })).toBeInTheDocument();
  });
});
