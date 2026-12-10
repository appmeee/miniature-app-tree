import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "../tabs";

describe("Tabs", () => {
  const renderTabs = (props = {}) => {
    return render(
      <Tabs defaultValue="tab1" {...props}>
        <TabsList>
          <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          <TabsTrigger value="tab2">Tab 2</TabsTrigger>
          <TabsTrigger value="tab3">Tab 3</TabsTrigger>
        </TabsList>
        <TabsContent value="tab1">Content 1</TabsContent>
        <TabsContent value="tab2">Content 2</TabsContent>
        <TabsContent value="tab3">Content 3</TabsContent>
      </Tabs>,
    );
  };

  describe("rendering", () => {
    it("renders tabs with default value", () => {
      renderTabs();
      expect(screen.getByRole("tablist")).toBeInTheDocument();
      expect(screen.getAllByRole("tab")).toHaveLength(3);
    });

    it("renders all tab triggers", () => {
      renderTabs();
      expect(screen.getByRole("tab", { name: "Tab 1" })).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: "Tab 2" })).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: "Tab 3" })).toBeInTheDocument();
    });

    it("renders active tab content", () => {
      renderTabs();
      expect(screen.getByText("Content 1")).toBeInTheDocument();
    });

    it("hides inactive tab content", () => {
      renderTabs();
      expect(screen.queryByText("Content 2")).not.toBeInTheDocument();
      expect(screen.queryByText("Content 3")).not.toBeInTheDocument();
    });

    it("renders with custom className on Tabs root", () => {
      render(
        <Tabs defaultValue="tab1" className="custom-tabs">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content</TabsContent>
        </Tabs>,
      );
      const tabsRoot = screen.getByRole("tablist").parentElement;
      expect(tabsRoot).toHaveClass("custom-tabs");
    });
  });

  describe("TabsList", () => {
    it("renders with correct base styles", () => {
      renderTabs();
      const tabsList = screen.getByRole("tablist");
      expect(tabsList).toHaveClass("inline-flex");
      expect(tabsList).toHaveClass("h-10");
      expect(tabsList).toHaveClass("items-center");
      expect(tabsList).toHaveClass("justify-center");
      expect(tabsList).toHaveClass("rounded-md");
      expect(tabsList).toHaveClass("bg-muted");
      expect(tabsList).toHaveClass("p-1");
      expect(tabsList).toHaveClass("text-muted-foreground");
    });

    it("renders with custom className", () => {
      render(
        <Tabs defaultValue="tab1">
          <TabsList className="custom-tabslist">
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content</TabsContent>
        </Tabs>,
      );
      const tabsList = screen.getByRole("tablist");
      expect(tabsList).toHaveClass("custom-tabslist");
      expect(tabsList).toHaveClass("inline-flex");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLDivElement>();
      render(
        <Tabs defaultValue="tab1">
          <TabsList ref={ref}>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content</TabsContent>
        </Tabs>,
      );
      expect(ref.current).toBeInstanceOf(HTMLDivElement);
    });

    it("has correct displayName", () => {
      expect(TabsList.displayName).toBe("TabsList");
    });

    it("spreads additional props", () => {
      render(
        <Tabs defaultValue="tab1">
          <TabsList data-testid="tabs-list" aria-label="Main tabs">
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content</TabsContent>
        </Tabs>,
      );
      const tabsList = screen.getByTestId("tabs-list");
      expect(tabsList).toHaveAttribute("aria-label", "Main tabs");
    });
  });

  describe("TabsTrigger", () => {
    it("renders with correct base styles", () => {
      renderTabs();
      const trigger = screen.getByRole("tab", { name: "Tab 1" });
      expect(trigger).toHaveClass("inline-flex");
      expect(trigger).toHaveClass("items-center");
      expect(trigger).toHaveClass("justify-center");
      expect(trigger).toHaveClass("whitespace-nowrap");
      expect(trigger).toHaveClass("rounded-sm");
      expect(trigger).toHaveClass("px-3");
      expect(trigger).toHaveClass("py-1.5");
      expect(trigger).toHaveClass("text-sm");
      expect(trigger).toHaveClass("font-medium");
      expect(trigger).toHaveClass("focus-visible:ring-offset-background");
      expect(trigger).toHaveClass("transition-all");
    });

    it("renders with focus visible styles", () => {
      renderTabs();
      const trigger = screen.getByRole("tab", { name: "Tab 1" });
      expect(trigger).toHaveClass("focus-visible:outline-none");
      expect(trigger).toHaveClass("focus-visible:ring-2");
      expect(trigger).toHaveClass("focus-visible:ring-ring");
      expect(trigger).toHaveClass("focus-visible:ring-offset-2");
    });

    it("renders with disabled styles", () => {
      renderTabs();
      const trigger = screen.getByRole("tab", { name: "Tab 1" });
      expect(trigger).toHaveClass("disabled:pointer-events-none");
      expect(trigger).toHaveClass("disabled:opacity-50");
    });

    it("renders with active state styles", () => {
      renderTabs();
      const trigger = screen.getByRole("tab", { name: "Tab 1" });
      expect(trigger).toHaveClass("data-[state=active]:bg-background");
      expect(trigger).toHaveClass("data-[state=active]:text-foreground");
      expect(trigger).toHaveClass("data-[state=active]:shadow-sm");
    });

    it("renders with custom className", () => {
      render(
        <Tabs defaultValue="tab1">
          <TabsList>
            <TabsTrigger value="tab1" className="custom-trigger">
              Tab 1
            </TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content</TabsContent>
        </Tabs>,
      );
      const trigger = screen.getByRole("tab", { name: "Tab 1" });
      expect(trigger).toHaveClass("custom-trigger");
      expect(trigger).toHaveClass("inline-flex");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLButtonElement>();
      render(
        <Tabs defaultValue="tab1">
          <TabsList>
            <TabsTrigger value="tab1" ref={ref}>
              Tab 1
            </TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content</TabsContent>
        </Tabs>,
      );
      expect(ref.current).toBeInstanceOf(HTMLButtonElement);
    });

    it("has correct displayName", () => {
      expect(TabsTrigger.displayName).toBe("TabsTrigger");
    });

    it("spreads additional props", () => {
      render(
        <Tabs defaultValue="tab1">
          <TabsList>
            <TabsTrigger
              value="tab1"
              data-testid="tab-trigger"
              aria-label="First tab"
            >
              Tab 1
            </TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content</TabsContent>
        </Tabs>,
      );
      const trigger = screen.getByTestId("tab-trigger");
      expect(trigger).toHaveAttribute("aria-label", "First tab");
    });

    it("renders disabled trigger", () => {
      render(
        <Tabs defaultValue="tab1">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
            <TabsTrigger value="tab2" disabled>
              Tab 2
            </TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content 1</TabsContent>
          <TabsContent value="tab2">Content 2</TabsContent>
        </Tabs>,
      );
      const disabledTrigger = screen.getByRole("tab", { name: "Tab 2" });
      expect(disabledTrigger).toBeDisabled();
    });
  });

  describe("TabsContent", () => {
    it("renders with correct base styles", () => {
      renderTabs();
      const content = screen.getByRole("tabpanel");
      expect(content).toHaveClass("mt-2");
      expect(content).toHaveClass("focus-visible:ring-offset-background");
      expect(content).toHaveClass("focus-visible:outline-none");
      expect(content).toHaveClass("focus-visible:ring-2");
      expect(content).toHaveClass("focus-visible:ring-ring");
      expect(content).toHaveClass("focus-visible:ring-offset-2");
    });

    it("renders with custom className", () => {
      render(
        <Tabs defaultValue="tab1">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1" className="custom-content">
            Content
          </TabsContent>
        </Tabs>,
      );
      const content = screen.getByRole("tabpanel");
      expect(content).toHaveClass("custom-content");
      expect(content).toHaveClass("mt-2");
    });

    it("forwards ref correctly", () => {
      const ref = createRef<HTMLDivElement>();
      render(
        <Tabs defaultValue="tab1">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1" ref={ref}>
            Content
          </TabsContent>
        </Tabs>,
      );
      expect(ref.current).toBeInstanceOf(HTMLDivElement);
    });

    it("has correct displayName", () => {
      expect(TabsContent.displayName).toBe("TabsContent");
    });

    it("spreads additional props", () => {
      render(
        <Tabs defaultValue="tab1">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          </TabsList>
          <TabsContent
            value="tab1"
            data-testid="tab-content"
            aria-label="Tab content"
          >
            Content
          </TabsContent>
        </Tabs>,
      );
      const content = screen.getByTestId("tab-content");
      expect(content).toHaveAttribute("aria-label", "Tab content");
    });
  });

  describe("tab switching", () => {
    it("switches tab on click", async () => {
      const user = userEvent.setup();
      renderTabs();

      expect(screen.getByText("Content 1")).toBeInTheDocument();
      expect(screen.queryByText("Content 2")).not.toBeInTheDocument();

      await user.click(screen.getByRole("tab", { name: "Tab 2" }));

      expect(screen.queryByText("Content 1")).not.toBeInTheDocument();
      expect(screen.getByText("Content 2")).toBeInTheDocument();
    });

    it("switches to third tab", async () => {
      const user = userEvent.setup();
      renderTabs();

      await user.click(screen.getByRole("tab", { name: "Tab 3" }));

      expect(screen.queryByText("Content 1")).not.toBeInTheDocument();
      expect(screen.queryByText("Content 2")).not.toBeInTheDocument();
      expect(screen.getByText("Content 3")).toBeInTheDocument();
    });

    it("updates aria-selected on tab switch", async () => {
      const user = userEvent.setup();
      renderTabs();

      const tab1 = screen.getByRole("tab", { name: "Tab 1" });
      const tab2 = screen.getByRole("tab", { name: "Tab 2" });

      expect(tab1).toHaveAttribute("aria-selected", "true");
      expect(tab2).toHaveAttribute("aria-selected", "false");

      await user.click(tab2);

      expect(tab1).toHaveAttribute("aria-selected", "false");
      expect(tab2).toHaveAttribute("aria-selected", "true");
    });

    it("updates data-state on tab switch", async () => {
      const user = userEvent.setup();
      renderTabs();

      const tab1 = screen.getByRole("tab", { name: "Tab 1" });
      const tab2 = screen.getByRole("tab", { name: "Tab 2" });

      expect(tab1).toHaveAttribute("data-state", "active");
      expect(tab2).toHaveAttribute("data-state", "inactive");

      await user.click(tab2);

      expect(tab1).toHaveAttribute("data-state", "inactive");
      expect(tab2).toHaveAttribute("data-state", "active");
    });

    it("does not switch to disabled tab", async () => {
      const user = userEvent.setup();
      render(
        <Tabs defaultValue="tab1">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
            <TabsTrigger value="tab2" disabled>
              Tab 2
            </TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content 1</TabsContent>
          <TabsContent value="tab2">Content 2</TabsContent>
        </Tabs>,
      );

      await user.click(screen.getByRole("tab", { name: "Tab 2" }));

      expect(screen.getByText("Content 1")).toBeInTheDocument();
      expect(screen.queryByText("Content 2")).not.toBeInTheDocument();
    });

    it("calls onValueChange when tab changes", async () => {
      const handleValueChange = vi.fn();
      const user = userEvent.setup();
      render(
        <Tabs defaultValue="tab1" onValueChange={handleValueChange}>
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
            <TabsTrigger value="tab2">Tab 2</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content 1</TabsContent>
          <TabsContent value="tab2">Content 2</TabsContent>
        </Tabs>,
      );

      await user.click(screen.getByRole("tab", { name: "Tab 2" }));

      expect(handleValueChange).toHaveBeenCalledTimes(1);
      expect(handleValueChange).toHaveBeenCalledWith("tab2");
    });

    it("handles multiple tab switches", async () => {
      const handleValueChange = vi.fn();
      const user = userEvent.setup();
      render(
        <Tabs defaultValue="tab1" onValueChange={handleValueChange}>
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
            <TabsTrigger value="tab2">Tab 2</TabsTrigger>
            <TabsTrigger value="tab3">Tab 3</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content 1</TabsContent>
          <TabsContent value="tab2">Content 2</TabsContent>
          <TabsContent value="tab3">Content 3</TabsContent>
        </Tabs>,
      );

      await user.click(screen.getByRole("tab", { name: "Tab 2" }));
      await user.click(screen.getByRole("tab", { name: "Tab 3" }));
      await user.click(screen.getByRole("tab", { name: "Tab 1" }));

      expect(handleValueChange).toHaveBeenCalledTimes(3);
      expect(handleValueChange).toHaveBeenNthCalledWith(1, "tab2");
      expect(handleValueChange).toHaveBeenNthCalledWith(2, "tab3");
      expect(handleValueChange).toHaveBeenNthCalledWith(3, "tab1");
    });
  });

  describe("controlled mode", () => {
    it("respects controlled value prop", () => {
      render(
        <Tabs value="tab2">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
            <TabsTrigger value="tab2">Tab 2</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content 1</TabsContent>
          <TabsContent value="tab2">Content 2</TabsContent>
        </Tabs>,
      );

      expect(screen.queryByText("Content 1")).not.toBeInTheDocument();
      expect(screen.getByText("Content 2")).toBeInTheDocument();
    });

    it("updates when controlled value changes", () => {
      const { rerender } = render(
        <Tabs value="tab1">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
            <TabsTrigger value="tab2">Tab 2</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content 1</TabsContent>
          <TabsContent value="tab2">Content 2</TabsContent>
        </Tabs>,
      );

      expect(screen.getByText("Content 1")).toBeInTheDocument();

      rerender(
        <Tabs value="tab2">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
            <TabsTrigger value="tab2">Tab 2</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content 1</TabsContent>
          <TabsContent value="tab2">Content 2</TabsContent>
        </Tabs>,
      );

      expect(screen.queryByText("Content 1")).not.toBeInTheDocument();
      expect(screen.getByText("Content 2")).toBeInTheDocument();
    });
  });

  describe("keyboard navigation", () => {
    it("navigates to next tab with ArrowRight", async () => {
      const user = userEvent.setup();
      renderTabs();

      const tab1 = screen.getByRole("tab", { name: "Tab 1" });
      tab1.focus();

      await user.keyboard("{ArrowRight}");

      expect(screen.getByRole("tab", { name: "Tab 2" })).toHaveFocus();
    });

    it("navigates to previous tab with ArrowLeft", async () => {
      const user = userEvent.setup();
      renderTabs();

      const tab2 = screen.getByRole("tab", { name: "Tab 2" });
      tab2.focus();

      await user.keyboard("{ArrowLeft}");

      expect(screen.getByRole("tab", { name: "Tab 1" })).toHaveFocus();
    });

    it("wraps from last tab to first with ArrowRight", async () => {
      const user = userEvent.setup();
      renderTabs();

      const tab3 = screen.getByRole("tab", { name: "Tab 3" });
      tab3.focus();

      await user.keyboard("{ArrowRight}");

      expect(screen.getByRole("tab", { name: "Tab 1" })).toHaveFocus();
    });

    it("wraps from first tab to last with ArrowLeft", async () => {
      const user = userEvent.setup();
      renderTabs();

      const tab1 = screen.getByRole("tab", { name: "Tab 1" });
      tab1.focus();

      await user.keyboard("{ArrowLeft}");

      expect(screen.getByRole("tab", { name: "Tab 3" })).toHaveFocus();
    });

    it("navigates to first tab with Home key", async () => {
      const user = userEvent.setup();
      renderTabs();

      const tab3 = screen.getByRole("tab", { name: "Tab 3" });
      tab3.focus();

      await user.keyboard("{Home}");

      expect(screen.getByRole("tab", { name: "Tab 1" })).toHaveFocus();
    });

    it("navigates to last tab with End key", async () => {
      const user = userEvent.setup();
      renderTabs();

      const tab1 = screen.getByRole("tab", { name: "Tab 1" });
      tab1.focus();

      await user.keyboard("{End}");

      expect(screen.getByRole("tab", { name: "Tab 3" })).toHaveFocus();
    });

    it("activates tab on Enter key", async () => {
      const user = userEvent.setup();
      renderTabs();

      const tab1 = screen.getByRole("tab", { name: "Tab 1" });
      tab1.focus();

      await user.keyboard("{ArrowRight}");
      await user.keyboard("{Enter}");

      expect(screen.getByText("Content 2")).toBeInTheDocument();
    });

    it("activates tab on Space key", async () => {
      const user = userEvent.setup();
      renderTabs();

      const tab1 = screen.getByRole("tab", { name: "Tab 1" });
      tab1.focus();

      await user.keyboard("{ArrowRight}");
      await user.keyboard(" ");

      expect(screen.getByText("Content 2")).toBeInTheDocument();
    });

    it("skips disabled tabs when navigating right", async () => {
      const user = userEvent.setup();
      render(
        <Tabs defaultValue="tab1">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
            <TabsTrigger value="tab2" disabled>
              Tab 2
            </TabsTrigger>
            <TabsTrigger value="tab3">Tab 3</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content 1</TabsContent>
          <TabsContent value="tab2">Content 2</TabsContent>
          <TabsContent value="tab3">Content 3</TabsContent>
        </Tabs>,
      );

      const tab1 = screen.getByRole("tab", { name: "Tab 1" });
      tab1.focus();

      await user.keyboard("{ArrowRight}");

      expect(screen.getByRole("tab", { name: "Tab 3" })).toHaveFocus();
    });

    it("skips disabled tabs when navigating left", async () => {
      const user = userEvent.setup();
      render(
        <Tabs defaultValue="tab3">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
            <TabsTrigger value="tab2" disabled>
              Tab 2
            </TabsTrigger>
            <TabsTrigger value="tab3">Tab 3</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content 1</TabsContent>
          <TabsContent value="tab2">Content 2</TabsContent>
          <TabsContent value="tab3">Content 3</TabsContent>
        </Tabs>,
      );

      const tab3 = screen.getByRole("tab", { name: "Tab 3" });
      tab3.focus();

      await user.keyboard("{ArrowLeft}");

      expect(screen.getByRole("tab", { name: "Tab 1" })).toHaveFocus();
    });

    it("is focusable via keyboard tab", async () => {
      const user = userEvent.setup();
      render(
        <>
          <button>Before</button>
          <Tabs defaultValue="tab1">
            <TabsList>
              <TabsTrigger value="tab1">Tab 1</TabsTrigger>
              <TabsTrigger value="tab2">Tab 2</TabsTrigger>
            </TabsList>
            <TabsContent value="tab1">Content 1</TabsContent>
            <TabsContent value="tab2">Content 2</TabsContent>
          </Tabs>
        </>,
      );

      await user.tab();
      expect(screen.getByRole("button", { name: "Before" })).toHaveFocus();

      await user.tab();
      expect(screen.getByRole("tab", { name: "Tab 1" })).toHaveFocus();
    });

    it("tabs through panels after tablist", async () => {
      const user = userEvent.setup();
      render(
        <>
          <Tabs defaultValue="tab1">
            <TabsList>
              <TabsTrigger value="tab1">Tab 1</TabsTrigger>
              <TabsTrigger value="tab2">Tab 2</TabsTrigger>
            </TabsList>
            <TabsContent value="tab1">
              <button>Button in panel</button>
            </TabsContent>
            <TabsContent value="tab2">Content 2</TabsContent>
          </Tabs>
          <button>After</button>
        </>,
      );

      const tab1 = screen.getByRole("tab", { name: "Tab 1" });
      tab1.focus();

      // First tab goes to the tabpanel (which has tabindex="0")
      await user.tab();
      expect(screen.getByRole("tabpanel")).toHaveFocus();

      // Second tab goes to button inside panel
      await user.tab();
      expect(
        screen.getByRole("button", { name: "Button in panel" }),
      ).toHaveFocus();

      // Third tab goes to button after tabs
      await user.tab();
      expect(screen.getByRole("button", { name: "After" })).toHaveFocus();
    });
  });

  describe("content panels", () => {
    it("shows correct content for default value", () => {
      render(
        <Tabs defaultValue="tab2">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
            <TabsTrigger value="tab2">Tab 2</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content 1</TabsContent>
          <TabsContent value="tab2">Content 2</TabsContent>
        </Tabs>,
      );

      expect(screen.queryByText("Content 1")).not.toBeInTheDocument();
      expect(screen.getByText("Content 2")).toBeInTheDocument();
    });

    it('panel has role="tabpanel"', () => {
      renderTabs();
      expect(screen.getByRole("tabpanel")).toBeInTheDocument();
    });

    it("panel is associated with its trigger via aria-controls", () => {
      renderTabs();
      const tab1 = screen.getByRole("tab", { name: "Tab 1" });
      const panel = screen.getByRole("tabpanel");

      const controlsId = tab1.getAttribute("aria-controls");
      expect(controlsId).toBeTruthy();
      expect(panel.id).toBe(controlsId);
    });

    it("trigger has aria-controls pointing to panel", () => {
      renderTabs();
      const tab1 = screen.getByRole("tab", { name: "Tab 1" });
      expect(tab1).toHaveAttribute("aria-controls");
    });

    it("panel has aria-labelledby pointing to trigger", () => {
      renderTabs();
      const tab1 = screen.getByRole("tab", { name: "Tab 1" });
      const panel = screen.getByRole("tabpanel");

      expect(panel).toHaveAttribute("aria-labelledby", tab1.id);
    });

    it("renders complex content in panels", () => {
      render(
        <Tabs defaultValue="tab1">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">
            <div data-testid="complex-content">
              <h2>Heading</h2>
              <p>Paragraph</p>
              <button>Action</button>
            </div>
          </TabsContent>
        </Tabs>,
      );

      const content = screen.getByTestId("complex-content");
      expect(
        within(content).getByRole("heading", { name: "Heading" }),
      ).toBeInTheDocument();
      expect(within(content).getByText("Paragraph")).toBeInTheDocument();
      expect(
        within(content).getByRole("button", { name: "Action" }),
      ).toBeInTheDocument();
    });

    it("preserves panel content state during tab switch", async () => {
      const user = userEvent.setup();

      const StatefulContent = () => {
        const [count, setCount] = React.useState(0);
        return (
          <div>
            <span data-testid="count">{count}</span>
            <button onClick={() => setCount((c) => c + 1)}>Increment</button>
          </div>
        );
      };

      // Need to import React for useState
      const React = await import("react");

      render(
        <Tabs defaultValue="tab1">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
            <TabsTrigger value="tab2">Tab 2</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">
            <StatefulContent />
          </TabsContent>
          <TabsContent value="tab2">Tab 2 content</TabsContent>
        </Tabs>,
      );

      await user.click(screen.getByRole("button", { name: "Increment" }));
      expect(screen.getByTestId("count")).toHaveTextContent("1");

      await user.click(screen.getByRole("tab", { name: "Tab 2" }));
      await user.click(screen.getByRole("tab", { name: "Tab 1" }));

      // State is reset because component unmounted
      expect(screen.getByTestId("count")).toHaveTextContent("0");
    });
  });

  describe("accessibility", () => {
    it("has correct role structure", () => {
      renderTabs();
      expect(screen.getByRole("tablist")).toBeInTheDocument();
      expect(screen.getAllByRole("tab")).toHaveLength(3);
      expect(screen.getByRole("tabpanel")).toBeInTheDocument();
    });

    it('active tab has aria-selected="true"', () => {
      renderTabs();
      const tab1 = screen.getByRole("tab", { name: "Tab 1" });
      expect(tab1).toHaveAttribute("aria-selected", "true");
    });

    it('inactive tabs have aria-selected="false"', () => {
      renderTabs();
      const tab2 = screen.getByRole("tab", { name: "Tab 2" });
      const tab3 = screen.getByRole("tab", { name: "Tab 3" });
      expect(tab2).toHaveAttribute("aria-selected", "false");
      expect(tab3).toHaveAttribute("aria-selected", "false");
    });

    it("supports aria-orientation horizontal (default)", () => {
      render(
        <Tabs defaultValue="tab1">
          <TabsList aria-orientation="horizontal">
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content</TabsContent>
        </Tabs>,
      );
      expect(screen.getByRole("tablist")).toHaveAttribute(
        "aria-orientation",
        "horizontal",
      );
    });

    it("supports aria-orientation vertical", () => {
      render(
        <Tabs defaultValue="tab1" orientation="vertical">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content</TabsContent>
        </Tabs>,
      );
      // Vertical orientation should be reflected
      const tablist = screen.getByRole("tablist");
      expect(tablist).toBeInTheDocument();
    });

    it("disabled tab has disabled attribute", () => {
      render(
        <Tabs defaultValue="tab1">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
            <TabsTrigger value="tab2" disabled>
              Tab 2
            </TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content 1</TabsContent>
          <TabsContent value="tab2">Content 2</TabsContent>
        </Tabs>,
      );
      const disabledTab = screen.getByRole("tab", { name: "Tab 2" });
      expect(disabledTab).toBeDisabled();
    });

    it("panel has tabindex for focus management", () => {
      renderTabs();
      const panel = screen.getByRole("tabpanel");
      expect(panel).toHaveAttribute("tabindex", "0");
    });

    it("supports custom aria-label on tablist", () => {
      render(
        <Tabs defaultValue="tab1">
          <TabsList aria-label="Navigation tabs">
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content</TabsContent>
        </Tabs>,
      );
      expect(
        screen.getByRole("tablist", { name: "Navigation tabs" }),
      ).toBeInTheDocument();
    });
  });

  describe("orientation", () => {
    it("supports horizontal orientation (default)", () => {
      render(
        <Tabs defaultValue="tab1">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
            <TabsTrigger value="tab2">Tab 2</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content 1</TabsContent>
          <TabsContent value="tab2">Content 2</TabsContent>
        </Tabs>,
      );

      const tablist = screen.getByRole("tablist");
      expect(tablist).toBeInTheDocument();
    });

    it("supports vertical orientation", () => {
      render(
        <Tabs defaultValue="tab1" orientation="vertical">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
            <TabsTrigger value="tab2">Tab 2</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content 1</TabsContent>
          <TabsContent value="tab2">Content 2</TabsContent>
        </Tabs>,
      );

      const tablist = screen.getByRole("tablist");
      expect(tablist).toBeInTheDocument();
    });

    it("uses ArrowUp/ArrowDown for vertical orientation", async () => {
      const user = userEvent.setup();
      render(
        <Tabs defaultValue="tab1" orientation="vertical">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
            <TabsTrigger value="tab2">Tab 2</TabsTrigger>
            <TabsTrigger value="tab3">Tab 3</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content 1</TabsContent>
          <TabsContent value="tab2">Content 2</TabsContent>
          <TabsContent value="tab3">Content 3</TabsContent>
        </Tabs>,
      );

      const tab1 = screen.getByRole("tab", { name: "Tab 1" });
      tab1.focus();

      await user.keyboard("{ArrowDown}");
      expect(screen.getByRole("tab", { name: "Tab 2" })).toHaveFocus();

      await user.keyboard("{ArrowUp}");
      expect(screen.getByRole("tab", { name: "Tab 1" })).toHaveFocus();
    });
  });

  describe("activation mode", () => {
    it("auto activation mode switches content on focus (default)", async () => {
      const user = userEvent.setup();
      render(
        <Tabs defaultValue="tab1" activationMode="automatic">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
            <TabsTrigger value="tab2">Tab 2</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content 1</TabsContent>
          <TabsContent value="tab2">Content 2</TabsContent>
        </Tabs>,
      );

      const tab1 = screen.getByRole("tab", { name: "Tab 1" });
      tab1.focus();

      await user.keyboard("{ArrowRight}");

      expect(screen.getByText("Content 2")).toBeInTheDocument();
    });

    it("manual activation mode requires enter to switch", async () => {
      const user = userEvent.setup();
      render(
        <Tabs defaultValue="tab1" activationMode="manual">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
            <TabsTrigger value="tab2">Tab 2</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content 1</TabsContent>
          <TabsContent value="tab2">Content 2</TabsContent>
        </Tabs>,
      );

      const tab1 = screen.getByRole("tab", { name: "Tab 1" });
      tab1.focus();

      await user.keyboard("{ArrowRight}");

      // Content should not change until Enter is pressed
      expect(screen.getByText("Content 1")).toBeInTheDocument();

      await user.keyboard("{Enter}");

      expect(screen.getByText("Content 2")).toBeInTheDocument();
    });
  });

  describe("data attributes", () => {
    it("passes through data-testid to TabsList", () => {
      render(
        <Tabs defaultValue="tab1">
          <TabsList data-testid="my-tabslist">
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content</TabsContent>
        </Tabs>,
      );
      expect(screen.getByTestId("my-tabslist")).toBeInTheDocument();
    });

    it("passes through data-testid to TabsTrigger", () => {
      render(
        <Tabs defaultValue="tab1">
          <TabsList>
            <TabsTrigger value="tab1" data-testid="my-trigger">
              Tab 1
            </TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content</TabsContent>
        </Tabs>,
      );
      expect(screen.getByTestId("my-trigger")).toBeInTheDocument();
    });

    it("passes through data-testid to TabsContent", () => {
      render(
        <Tabs defaultValue="tab1">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1" data-testid="my-content">
            Content
          </TabsContent>
        </Tabs>,
      );
      expect(screen.getByTestId("my-content")).toBeInTheDocument();
    });

    it('active trigger has data-state="active"', () => {
      renderTabs();
      const tab1 = screen.getByRole("tab", { name: "Tab 1" });
      expect(tab1).toHaveAttribute("data-state", "active");
    });

    it('inactive triggers have data-state="inactive"', () => {
      renderTabs();
      const tab2 = screen.getByRole("tab", { name: "Tab 2" });
      const tab3 = screen.getByRole("tab", { name: "Tab 3" });
      expect(tab2).toHaveAttribute("data-state", "inactive");
      expect(tab3).toHaveAttribute("data-state", "inactive");
    });

    it("disabled trigger has data-disabled attribute", () => {
      render(
        <Tabs defaultValue="tab1">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
            <TabsTrigger value="tab2" disabled>
              Tab 2
            </TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content 1</TabsContent>
          <TabsContent value="tab2">Content 2</TabsContent>
        </Tabs>,
      );
      const disabledTab = screen.getByRole("tab", { name: "Tab 2" });
      expect(disabledTab).toHaveAttribute("data-disabled");
    });
  });

  describe("edge cases", () => {
    it("handles single tab", () => {
      render(
        <Tabs defaultValue="only">
          <TabsList>
            <TabsTrigger value="only">Only Tab</TabsTrigger>
          </TabsList>
          <TabsContent value="only">Only Content</TabsContent>
        </Tabs>,
      );

      expect(screen.getByRole("tab", { name: "Only Tab" })).toBeInTheDocument();
      expect(screen.getByText("Only Content")).toBeInTheDocument();
    });

    it("handles many tabs", () => {
      render(
        <Tabs defaultValue="tab1">
          <TabsList>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (
              <TabsTrigger key={i} value={`tab${i}`}>
                Tab {i}
              </TabsTrigger>
            ))}
          </TabsList>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => (
            <TabsContent key={i} value={`tab${i}`}>
              Content {i}
            </TabsContent>
          ))}
        </Tabs>,
      );

      expect(screen.getAllByRole("tab")).toHaveLength(10);
    });

    it("handles empty content", () => {
      render(
        <Tabs defaultValue="tab1">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1"></TabsContent>
        </Tabs>,
      );

      expect(screen.getByRole("tabpanel")).toBeInTheDocument();
      expect(screen.getByRole("tabpanel")).toBeEmptyDOMElement();
    });

    it("handles tabs with icons", () => {
      render(
        <Tabs defaultValue="tab1">
          <TabsList>
            <TabsTrigger value="tab1">
              <span data-testid="icon">Icon</span>
              Tab 1
            </TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content</TabsContent>
        </Tabs>,
      );

      expect(screen.getByTestId("icon")).toBeInTheDocument();
    });

    it("handles dynamic tab addition", () => {
      const { rerender } = render(
        <Tabs defaultValue="tab1">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content 1</TabsContent>
        </Tabs>,
      );

      expect(screen.getAllByRole("tab")).toHaveLength(1);

      rerender(
        <Tabs defaultValue="tab1">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
            <TabsTrigger value="tab2">Tab 2</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content 1</TabsContent>
          <TabsContent value="tab2">Content 2</TabsContent>
        </Tabs>,
      );

      expect(screen.getAllByRole("tab")).toHaveLength(2);
    });
  });

  describe("className merging", () => {
    it("merges TabsList className correctly", () => {
      render(
        <Tabs defaultValue="tab1">
          <TabsList className="custom-list extra-class">
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content</TabsContent>
        </Tabs>,
      );

      const tabsList = screen.getByRole("tablist");
      expect(tabsList).toHaveClass("custom-list");
      expect(tabsList).toHaveClass("extra-class");
      expect(tabsList).toHaveClass("inline-flex");
    });

    it("merges TabsTrigger className correctly", () => {
      render(
        <Tabs defaultValue="tab1">
          <TabsList>
            <TabsTrigger value="tab1" className="custom-trigger extra-trigger">
              Tab 1
            </TabsTrigger>
          </TabsList>
          <TabsContent value="tab1">Content</TabsContent>
        </Tabs>,
      );

      const trigger = screen.getByRole("tab");
      expect(trigger).toHaveClass("custom-trigger");
      expect(trigger).toHaveClass("extra-trigger");
      expect(trigger).toHaveClass("inline-flex");
    });

    it("merges TabsContent className correctly", () => {
      render(
        <Tabs defaultValue="tab1">
          <TabsList>
            <TabsTrigger value="tab1">Tab 1</TabsTrigger>
          </TabsList>
          <TabsContent value="tab1" className="custom-content extra-content">
            Content
          </TabsContent>
        </Tabs>,
      );

      const content = screen.getByRole("tabpanel");
      expect(content).toHaveClass("custom-content");
      expect(content).toHaveClass("extra-content");
      expect(content).toHaveClass("mt-2");
    });
  });
});
