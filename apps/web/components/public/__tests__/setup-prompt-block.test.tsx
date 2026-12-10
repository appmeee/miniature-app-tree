import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SetupPromptBlock } from "../setup-prompt-block";

const prompt = "# Set up\n\nRun `pnpm install`.\n  Keep this indentation.\n";

describe("SetupPromptBlock", () => {
  it("shows the prompt as given, in a block that scrolls", () => {
    render(<SetupPromptBlock prompt={prompt} />);
    const block = screen.getByLabelText("Setup prompt");
    expect(block.textContent).toBe(prompt);
    expect(block).toHaveClass("font-mono", "overflow-auto");
  });

  it("copies the prompt exactly and confirms it", async () => {
    const user = userEvent.setup();
    render(<SetupPromptBlock prompt={prompt} />);
    expect(screen.getByRole("status")).toHaveTextContent("");
    await user.click(screen.getByRole("button", { name: "Copy prompt" }));
    expect(await navigator.clipboard.readText()).toBe(prompt);
    expect(screen.getByRole("status")).toHaveTextContent("Prompt copied");
  });

  it("uses the primary button, not the brand colour kept for Compose and approvals", () => {
    render(<SetupPromptBlock prompt={prompt} />);
    const button = screen.getByRole("button", { name: "Copy prompt" });
    expect(button).toHaveClass("bg-primary");
    expect(button).not.toHaveClass("bg-brand-500");
  });

  it("tells the person to copy by hand when the browser refuses", async () => {
    const user = userEvent.setup();
    render(<SetupPromptBlock prompt={prompt} />);
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValueOnce(new Error("denied"));
    await user.click(screen.getByRole("button", { name: "Copy prompt" }));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Could not copy. Select the text in the box and copy it.",
    );
  });
});
