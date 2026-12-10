import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TemplateManager } from "../template-manager";

const templateState = {
  limit: -1,
  count: 0,
  canCreate: true,
};

vi.mock("@/hooks/use-templates", () => ({
  useTemplates: () => ({
    templates: [],
    categories: [],
    limit: templateState.limit,
    count: templateState.count,
    canCreate: templateState.canCreate,
    isLoading: false,
    error: null,
    isSaving: false,
    createTemplate: vi.fn(),
    updateTemplate: vi.fn(),
    deleteTemplate: vi.fn(),
  }),
}));

vi.mock("@/components/templates/ai-template-generator", () => ({
  AITemplateGenerator: () => null,
}));

describe("TemplateManager", () => {
  beforeEach(() => {
    templateState.limit = -1;
    templateState.count = 0;
    templateState.canCreate = true;
  });

  afterEach(() => {
    cleanup();
  });

  it("opens the editor for a new template", async () => {
    const user = userEvent.setup();
    templateState.count = 12;
    render(<TemplateManager />);

    expect(screen.getByText("Unlimited templates")).toBeInTheDocument();
    const newTemplate = screen.getByRole("button", { name: "New Template" });
    expect(newTemplate).toBeEnabled();
    await user.click(newTemplate);

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("names no plan when a template limit is reached", () => {
    templateState.limit = 3;
    templateState.count = 3;
    templateState.canCreate = false;
    render(<TemplateManager />);

    expect(
      screen.getByText("You have reached your template limit (3)."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Upgrade/)).not.toBeInTheDocument();
    expect(screen.queryByText(/\b(Pro|Business|Enterprise)\b/)).toBeNull();
    expect(
      screen.getByRole("button", { name: "New Template" }),
    ).not.toHaveAttribute("title");
  });
});
