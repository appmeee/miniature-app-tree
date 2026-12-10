import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EmptyState } from "../empty-state";

const TestIcon = ({ className }: { className?: string }) => (
  <svg data-testid="empty-icon" className={className} />
);

describe("EmptyState", () => {
  it("renders the title and the text", () => {
    render(
      <EmptyState
        icon={TestIcon}
        title="No priorities yet"
        description="Run /prioritize to analyze your inbox"
      />,
    );
    expect(screen.getByText("No priorities yet")).toBeInTheDocument();
    expect(
      screen.getByText("Run /prioritize to analyze your inbox"),
    ).toBeInTheDocument();
  });

  it("renders the icon as decoration hidden from assistive technology", () => {
    render(<EmptyState icon={TestIcon} title="Empty" description="Nothing" />);
    const icon = screen.getByTestId("empty-icon");
    expect(icon).toHaveClass("h-5", "w-5", "text-muted-foreground");
    expect(icon.closest("[aria-hidden='true']")).not.toBeNull();
  });

  it("renders the action when one is given", async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <EmptyState
        icon={TestIcon}
        title="Empty"
        description="Nothing"
        action={<button onClick={onAction}>Connect</button>}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Connect" }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("renders no action area without an action", () => {
    render(<EmptyState icon={TestIcon} title="Empty" description="Nothing" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("uses the semantic text tokens and no monospace text", () => {
    const { container } = render(
      <EmptyState icon={TestIcon} title="Empty" description="Nothing" />,
    );
    expect(screen.getByText("Empty")).toHaveClass("text-foreground");
    expect(screen.getByText("Nothing")).toHaveClass("text-muted-foreground");
    expect(container.querySelector(".font-mono")).toBeNull();
  });

  it("merges a custom className and spreads other props onto the root", () => {
    render(
      <EmptyState
        icon={TestIcon}
        title="Empty"
        description="Nothing"
        className="py-6"
        data-testid="empty-root"
      />,
    );
    const root = screen.getByTestId("empty-root");
    expect(root).toHaveClass("py-6", "flex", "flex-col", "items-center", "text-center");
  });
});
