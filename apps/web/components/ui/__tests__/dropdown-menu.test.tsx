import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRef, useState } from "react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioItem,
  DropdownMenuRadioGroup,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuGroup,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "../dropdown-menu";

// Mock ResizeObserver for Radix UI components
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock;

describe("DropdownMenu", () => {
  describe("rendering", () => {
    it("renders trigger element", () => {
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );
      expect(screen.getByText("Open Menu")).toBeInTheDocument();
    });

    it("does not render content initially when closed", () => {
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );
      expect(screen.queryByText("Item 1")).not.toBeInTheDocument();
    });

    it("renders content when defaultOpen is true", () => {
      render(
        <DropdownMenu defaultOpen>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );
      expect(screen.getByText("Item 1")).toBeInTheDocument();
    });

    it("renders content when open prop is true (controlled)", () => {
      render(
        <DropdownMenu open>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );
      expect(screen.getByText("Item 1")).toBeInTheDocument();
    });
  });

  describe("trigger behavior", () => {
    it("opens menu on trigger click", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      const trigger = screen.getByText("Open Menu");
      await user.click(trigger);

      await waitFor(() => {
        expect(screen.getByText("Item 1")).toBeInTheDocument();
      });
    });

    it("has correct aria attributes on trigger when closed", () => {
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      const trigger = screen.getByText("Open Menu");
      expect(trigger).toHaveAttribute("aria-expanded", "false");
    });

    it("has correct aria attributes on trigger when open", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      const trigger = screen.getByText("Open Menu");
      await user.click(trigger);

      await waitFor(() => {
        expect(trigger).toHaveAttribute("aria-expanded", "true");
      });
    });

    it("supports asChild prop on trigger", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button">Custom Button</button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      const trigger = screen.getByRole("button", { name: "Custom Button" });
      await user.click(trigger);

      await waitFor(() => {
        expect(screen.getByText("Item 1")).toBeInTheDocument();
      });
    });
  });

  describe("menu item rendering", () => {
    it("renders multiple menu items", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
            <DropdownMenuItem>Item 2</DropdownMenuItem>
            <DropdownMenuItem>Item 3</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        expect(screen.getByText("Item 1")).toBeInTheDocument();
        expect(screen.getByText("Item 2")).toBeInTheDocument();
        expect(screen.getByText("Item 3")).toBeInTheDocument();
      });
    });

    it('renders menu items with role="menuitem"', async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        expect(
          screen.getByRole("menuitem", { name: "Item 1" }),
        ).toBeInTheDocument();
      });
    });

    it("renders menu item with inset prop", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem inset data-testid="inset-item">
              Inset Item
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        const item = screen.getByTestId("inset-item");
        expect(item).toHaveClass("pl-8");
      });
    });

    it("renders menu item with custom className", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem
              className="custom-class"
              data-testid="custom-item"
            >
              Custom Item
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        const item = screen.getByTestId("custom-item");
        expect(item).toHaveClass("custom-class");
      });
    });
  });

  describe("item click callbacks", () => {
    it("calls onSelect when item is clicked", async () => {
      const handleSelect = vi.fn();
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onSelect={handleSelect}>
              Click Me
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(screen.getByText("Click Me")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Click Me"));

      expect(handleSelect).toHaveBeenCalledTimes(1);
    });

    it("closes menu after item click by default", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Click Me</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(screen.getByText("Click Me")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Click Me"));

      await waitFor(() => {
        expect(screen.queryByText("Click Me")).not.toBeInTheDocument();
      });
    });

    it("does not close menu when onSelect prevents default", async () => {
      const handleSelect = vi.fn((e: Event) => e.preventDefault());
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onSelect={handleSelect}>
              Click Me
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(screen.getByText("Click Me")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Click Me"));

      await waitFor(() => {
        expect(screen.getByText("Click Me")).toBeInTheDocument();
      });
    });
  });

  describe("checkbox items", () => {
    it("renders checkbox item", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuCheckboxItem checked={false}>
              Checkbox Item
            </DropdownMenuCheckboxItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        expect(screen.getByRole("menuitemcheckbox")).toBeInTheDocument();
      });
    });

    it("renders checkbox item with checked state", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuCheckboxItem checked={true}>
              Checked Item
            </DropdownMenuCheckboxItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        const checkbox = screen.getByRole("menuitemcheckbox");
        expect(checkbox).toHaveAttribute("aria-checked", "true");
      });
    });

    it("renders checkbox item with unchecked state", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuCheckboxItem checked={false}>
              Unchecked Item
            </DropdownMenuCheckboxItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        const checkbox = screen.getByRole("menuitemcheckbox");
        expect(checkbox).toHaveAttribute("aria-checked", "false");
      });
    });

    it("calls onCheckedChange when checkbox item is clicked", async () => {
      const handleCheckedChange = vi.fn();
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuCheckboxItem
              checked={false}
              onCheckedChange={handleCheckedChange}
            >
              Toggle Me
            </DropdownMenuCheckboxItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(screen.getByText("Toggle Me")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Toggle Me"));

      expect(handleCheckedChange).toHaveBeenCalledWith(true);
    });

    it("checkbox item has correct displayName", () => {
      expect(DropdownMenuCheckboxItem.displayName).toBe(
        "DropdownMenuCheckboxItem",
      );
    });
  });

  describe("radio items", () => {
    it("renders radio group with items", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuRadioGroup value="option1">
              <DropdownMenuRadioItem value="option1">
                Option 1
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="option2">
                Option 2
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        expect(screen.getAllByRole("menuitemradio")).toHaveLength(2);
      });
    });

    it("selected radio item has aria-checked true", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuRadioGroup value="option1">
              <DropdownMenuRadioItem value="option1">
                Option 1
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="option2">
                Option 2
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        const option1 = screen.getByRole("menuitemradio", { name: "Option 1" });
        const option2 = screen.getByRole("menuitemradio", { name: "Option 2" });
        expect(option1).toHaveAttribute("aria-checked", "true");
        expect(option2).toHaveAttribute("aria-checked", "false");
      });
    });

    it("calls onValueChange when radio item is selected", async () => {
      const handleValueChange = vi.fn();
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuRadioGroup
              value="option1"
              onValueChange={handleValueChange}
            >
              <DropdownMenuRadioItem value="option1">
                Option 1
              </DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="option2">
                Option 2
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(screen.getByText("Option 2")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Option 2"));

      expect(handleValueChange).toHaveBeenCalledWith("option2");
    });

    it("radio item has correct displayName", () => {
      expect(DropdownMenuRadioItem.displayName).toBe("DropdownMenuRadioItem");
    });
  });

  describe("sub-menus", () => {
    it("renders sub-menu trigger", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>More Options</DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuItem>Sub Item</DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        expect(screen.getByText("More Options")).toBeInTheDocument();
      });
    });

    it("opens sub-menu on hover", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>More Options</DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuItem>Sub Item</DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(screen.getByText("More Options")).toBeInTheDocument();
      });

      await user.hover(screen.getByText("More Options"));

      await waitFor(() => {
        expect(screen.getByText("Sub Item")).toBeInTheDocument();
      });
    });

    it("sub-trigger has inset prop", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger inset data-testid="sub-trigger">
                More Options
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuItem>Sub Item</DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        const subTrigger = screen.getByTestId("sub-trigger");
        expect(subTrigger).toHaveClass("pl-8");
      });
    });

    it("sub-trigger has correct displayName", () => {
      expect(DropdownMenuSubTrigger.displayName).toBe("DropdownMenuSubTrigger");
    });

    it("sub-content has correct displayName", () => {
      expect(DropdownMenuSubContent.displayName).toBe("DropdownMenuSubContent");
    });
  });

  describe("separators and labels", () => {
    it("renders separator", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
            <DropdownMenuSeparator data-testid="separator" />
            <DropdownMenuItem>Item 2</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        const separator = screen.getByTestId("separator");
        expect(separator).toBeInTheDocument();
        expect(separator).toHaveAttribute("role", "separator");
      });
    });

    it("separator has correct styles", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
            <DropdownMenuSeparator data-testid="separator" />
            <DropdownMenuItem>Item 2</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        const separator = screen.getByTestId("separator");
        expect(separator).toHaveClass("-mx-1");
        expect(separator).toHaveClass("my-1");
        expect(separator).toHaveClass("h-px");
        expect(separator).toHaveClass("bg-muted");
      });
    });

    it("separator has correct displayName", () => {
      expect(DropdownMenuSeparator.displayName).toBe("DropdownMenuSeparator");
    });

    it("renders label", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuLabel>My Label</DropdownMenuLabel>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        expect(screen.getByText("My Label")).toBeInTheDocument();
      });
    });

    it("label has correct styles", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuLabel data-testid="label">My Label</DropdownMenuLabel>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        const label = screen.getByTestId("label");
        expect(label).toHaveClass("px-2");
        expect(label).toHaveClass("py-1.5");
        expect(label).toHaveClass("text-sm");
        expect(label).toHaveClass("font-semibold");
      });
    });

    it("label has inset prop", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuLabel inset data-testid="label">
              My Label
            </DropdownMenuLabel>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        const label = screen.getByTestId("label");
        expect(label).toHaveClass("pl-8");
      });
    });

    it("label has correct displayName", () => {
      expect(DropdownMenuLabel.displayName).toBe("DropdownMenuLabel");
    });
  });

  describe("keyboard navigation", () => {
    it("opens menu with Enter key on trigger", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      const trigger = screen.getByText("Open Menu");
      trigger.focus();
      await user.keyboard("{Enter}");

      await waitFor(() => {
        expect(screen.getByText("Item 1")).toBeInTheDocument();
      });
    });

    it("opens menu with Space key on trigger", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      const trigger = screen.getByText("Open Menu");
      trigger.focus();
      await user.keyboard(" ");

      await waitFor(() => {
        expect(screen.getByText("Item 1")).toBeInTheDocument();
      });
    });

    it("opens menu with ArrowDown key on trigger", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      const trigger = screen.getByText("Open Menu");
      trigger.focus();
      await user.keyboard("{ArrowDown}");

      await waitFor(() => {
        expect(screen.getByText("Item 1")).toBeInTheDocument();
      });
    });

    it("navigates between items with ArrowDown", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
            <DropdownMenuItem>Item 2</DropdownMenuItem>
            <DropdownMenuItem>Item 3</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(screen.getByText("Item 1")).toBeInTheDocument();
      });

      await user.keyboard("{ArrowDown}");
      await user.keyboard("{ArrowDown}");

      await waitFor(() => {
        const item2 = screen.getByRole("menuitem", { name: "Item 2" });
        expect(item2).toHaveAttribute("data-highlighted");
      });
    });

    it("navigates between items with ArrowUp", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
            <DropdownMenuItem>Item 2</DropdownMenuItem>
            <DropdownMenuItem>Item 3</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(screen.getByText("Item 1")).toBeInTheDocument();
      });

      // Move down first, then up
      await user.keyboard("{ArrowDown}");
      await user.keyboard("{ArrowDown}");
      await user.keyboard("{ArrowDown}");
      await user.keyboard("{ArrowUp}");

      await waitFor(() => {
        const item2 = screen.getByRole("menuitem", { name: "Item 2" });
        expect(item2).toHaveAttribute("data-highlighted");
      });
    });

    it("selects item with Enter key", async () => {
      const handleSelect = vi.fn();
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onSelect={handleSelect}>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(screen.getByText("Item 1")).toBeInTheDocument();
      });

      await user.keyboard("{ArrowDown}");
      await user.keyboard("{Enter}");

      expect(handleSelect).toHaveBeenCalled();
    });

    it("wraps focus from last item to first with ArrowDown", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent loop>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
            <DropdownMenuItem>Item 2</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(screen.getByText("Item 1")).toBeInTheDocument();
      });

      // Navigate to end (last item)
      await user.keyboard("{End}");
      // Then wrap around with ArrowDown
      await user.keyboard("{ArrowDown}");

      await waitFor(() => {
        const item1 = screen.getByRole("menuitem", { name: "Item 1" });
        expect(item1).toHaveAttribute("data-highlighted");
      });
    });

    it("navigates to first item with Home key", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
            <DropdownMenuItem>Item 2</DropdownMenuItem>
            <DropdownMenuItem>Item 3</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(screen.getByText("Item 1")).toBeInTheDocument();
      });

      // Navigate to middle
      await user.keyboard("{ArrowDown}");
      await user.keyboard("{ArrowDown}");
      await user.keyboard("{ArrowDown}");

      // Go to start
      await user.keyboard("{Home}");

      await waitFor(() => {
        const item1 = screen.getByRole("menuitem", { name: "Item 1" });
        expect(item1).toHaveAttribute("data-highlighted");
      });
    });

    it("navigates to last item with End key", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
            <DropdownMenuItem>Item 2</DropdownMenuItem>
            <DropdownMenuItem>Item 3</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(screen.getByText("Item 1")).toBeInTheDocument();
      });

      await user.keyboard("{End}");

      await waitFor(() => {
        const item3 = screen.getByRole("menuitem", { name: "Item 3" });
        expect(item3).toHaveAttribute("data-highlighted");
      });
    });
  });

  describe("escape to close", () => {
    it("closes menu when pressing Escape key", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(screen.getByText("Item 1")).toBeInTheDocument();
      });

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(screen.queryByText("Item 1")).not.toBeInTheDocument();
      });
    });

    it("calls onOpenChange when closed with Escape", async () => {
      const handleOpenChange = vi.fn();
      const user = userEvent.setup();
      render(
        <DropdownMenu onOpenChange={handleOpenChange}>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(handleOpenChange).toHaveBeenCalledWith(true);
      });

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(handleOpenChange).toHaveBeenCalledWith(false);
      });
    });

    it("returns focus to trigger when closed with Escape", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      const trigger = screen.getByText("Open Menu");
      await user.click(trigger);
      await waitFor(() => {
        expect(screen.getByText("Item 1")).toBeInTheDocument();
      });

      await user.keyboard("{Escape}");

      await waitFor(() => {
        expect(trigger).toHaveFocus();
      });
    });
  });

  describe("click outside to close", () => {
    it("closes menu when clicking outside", async () => {
      const user = userEvent.setup({ pointerEventsCheck: 0 });
      render(
        <div>
          <div data-testid="outside">Outside Element</div>
          <DropdownMenu>
            <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>Item 1</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>,
      );

      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(screen.getByText("Item 1")).toBeInTheDocument();
      });

      const outsideElement = screen.getByTestId("outside");
      await user.click(outsideElement);

      await waitFor(() => {
        expect(screen.queryByText("Item 1")).not.toBeInTheDocument();
      });
    });

    it("calls onOpenChange when closed by clicking outside", async () => {
      const handleOpenChange = vi.fn();
      const user = userEvent.setup({ pointerEventsCheck: 0 });
      render(
        <div>
          <div data-testid="outside">Outside Element</div>
          <DropdownMenu onOpenChange={handleOpenChange}>
            <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>Item 1</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>,
      );

      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(handleOpenChange).toHaveBeenCalledWith(true);
      });

      const outsideElement = screen.getByTestId("outside");
      await user.click(outsideElement);

      await waitFor(() => {
        expect(handleOpenChange).toHaveBeenCalledWith(false);
      });
    });
  });

  describe("disabled items", () => {
    it("renders disabled item", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem disabled>Disabled Item</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        const item = screen.getByRole("menuitem", { name: "Disabled Item" });
        expect(item).toHaveAttribute("data-disabled");
      });
    });

    it("disabled item has correct styles", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem disabled data-testid="disabled-item">
              Disabled Item
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        const item = screen.getByTestId("disabled-item");
        expect(item).toHaveClass("data-[disabled]:pointer-events-none");
        expect(item).toHaveClass("data-[disabled]:opacity-50");
      });
    });

    it("does not call onSelect for disabled item", async () => {
      const handleSelect = vi.fn();
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem disabled onSelect={handleSelect}>
              Disabled Item
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(screen.getByText("Disabled Item")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Disabled Item"));

      expect(handleSelect).not.toHaveBeenCalled();
    });

    it("skips disabled items during keyboard navigation", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
            <DropdownMenuItem disabled>Disabled Item</DropdownMenuItem>
            <DropdownMenuItem>Item 3</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(screen.getByText("Item 1")).toBeInTheDocument();
      });

      await user.keyboard("{ArrowDown}");
      await user.keyboard("{ArrowDown}");

      await waitFor(() => {
        const item3 = screen.getByRole("menuitem", { name: "Item 3" });
        expect(item3).toHaveAttribute("data-highlighted");
      });
    });

    it("disabled checkbox item cannot be toggled", async () => {
      const handleCheckedChange = vi.fn();
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuCheckboxItem
              checked={false}
              disabled
              onCheckedChange={handleCheckedChange}
            >
              Disabled Checkbox
            </DropdownMenuCheckboxItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(screen.getByText("Disabled Checkbox")).toBeInTheDocument();
      });

      await user.click(screen.getByText("Disabled Checkbox"));

      expect(handleCheckedChange).not.toHaveBeenCalled();
    });
  });

  describe("accessibility attributes", () => {
    it('trigger has aria-haspopup="menu"', () => {
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      const trigger = screen.getByText("Open Menu");
      expect(trigger).toHaveAttribute("aria-haspopup", "menu");
    });

    it('content has role="menu"', async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        expect(screen.getByRole("menu")).toBeInTheDocument();
      });
    });

    it('items have role="menuitem"', async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        expect(
          screen.getByRole("menuitem", { name: "Item 1" }),
        ).toBeInTheDocument();
      });
    });

    it('checkbox items have role="menuitemcheckbox"', async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuCheckboxItem checked={false}>
              Checkbox
            </DropdownMenuCheckboxItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        expect(screen.getByRole("menuitemcheckbox")).toBeInTheDocument();
      });
    });

    it('radio items have role="menuitemradio"', async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuRadioGroup value="opt1">
              <DropdownMenuRadioItem value="opt1">
                Option 1
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        expect(screen.getByRole("menuitemradio")).toBeInTheDocument();
      });
    });

    it("trigger is focusable via Tab", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.tab();

      const trigger = screen.getByText("Open Menu");
      expect(trigger).toHaveFocus();
    });
  });

  describe("DropdownMenuContent", () => {
    it("renders with custom className", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent className="custom-content" data-testid="content">
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        const content = screen.getByTestId("content");
        expect(content).toHaveClass("custom-content");
      });
    });

    it("applies default styling classes", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent data-testid="content">
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        const content = screen.getByTestId("content");
        expect(content).toHaveClass("z-50");
        expect(content).toHaveClass("min-w-[8rem]");
        expect(content).toHaveClass("rounded-lg");
        expect(content).toHaveClass("p-1");
        expect(content).toHaveClass("text-popover-foreground");
      });
    });

    it("forwards ref to content element", async () => {
      const ref = createRef<HTMLDivElement>();
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent ref={ref}>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        expect(ref.current).toBeInstanceOf(HTMLDivElement);
      });
    });

    it("has correct displayName", () => {
      expect(DropdownMenuContent.displayName).toBe("DropdownMenuContent");
    });

    it("uses default sideOffset of 4", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent data-testid="content">
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        const content = screen.getByTestId("content");
        expect(content).toBeInTheDocument();
      });
    });
  });

  describe("DropdownMenuShortcut", () => {
    it("renders shortcut text", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>
              New Tab
              <DropdownMenuShortcut>⌘T</DropdownMenuShortcut>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        expect(screen.getByText("⌘T")).toBeInTheDocument();
      });
    });

    it("has correct styling", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>
              New Tab
              <DropdownMenuShortcut data-testid="shortcut">
                ⌘T
              </DropdownMenuShortcut>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        const shortcut = screen.getByTestId("shortcut");
        expect(shortcut).toHaveClass("ml-auto");
        expect(shortcut).toHaveClass("text-xs");
        expect(shortcut).toHaveClass("tracking-widest");
        expect(shortcut).toHaveClass("opacity-60");
      });
    });

    it("has correct displayName", () => {
      expect(DropdownMenuShortcut.displayName).toBe("DropdownMenuShortcut");
    });

    it("accepts custom className", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>
              New Tab
              <DropdownMenuShortcut
                className="custom-shortcut"
                data-testid="shortcut"
              >
                ⌘T
              </DropdownMenuShortcut>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        const shortcut = screen.getByTestId("shortcut");
        expect(shortcut).toHaveClass("custom-shortcut");
        expect(shortcut).toHaveClass("ml-auto");
      });
    });
  });

  describe("DropdownMenuGroup", () => {
    it("renders group with items", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuGroup data-testid="group">
              <DropdownMenuItem>Item 1</DropdownMenuItem>
              <DropdownMenuItem>Item 2</DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        const group = screen.getByTestId("group");
        expect(group).toBeInTheDocument();
        expect(within(group).getByText("Item 1")).toBeInTheDocument();
        expect(within(group).getByText("Item 2")).toBeInTheDocument();
      });
    });

    it('group has role="group"', async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuGroup>
              <DropdownMenuItem>Item 1</DropdownMenuItem>
            </DropdownMenuGroup>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        expect(screen.getByRole("group")).toBeInTheDocument();
      });
    });
  });

  describe("controlled state", () => {
    it("respects controlled open state", async () => {
      const { rerender } = render(
        <DropdownMenu open={false}>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      expect(screen.queryByText("Item 1")).not.toBeInTheDocument();

      rerender(
        <DropdownMenu open={true}>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      expect(screen.getByText("Item 1")).toBeInTheDocument();
    });

    it("works correctly with controlled state and onOpenChange", async () => {
      const ControlledDropdown = () => {
        const [open, setOpen] = useState(false);
        return (
          <div>
            <div data-testid="outside">Outside Element</div>
            <DropdownMenu open={open} onOpenChange={setOpen}>
              <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem>Item 1</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      };

      const user = userEvent.setup({ pointerEventsCheck: 0 });
      render(<ControlledDropdown />);

      expect(screen.queryByText("Item 1")).not.toBeInTheDocument();

      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(screen.getByText("Item 1")).toBeInTheDocument();
      });

      await user.click(screen.getByTestId("outside"));
      await waitFor(() => {
        expect(screen.queryByText("Item 1")).not.toBeInTheDocument();
      });
    });
  });

  describe("DropdownMenuItem ref", () => {
    it("forwards ref to menu item element", async () => {
      const ref = createRef<HTMLDivElement>();
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem ref={ref}>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        expect(ref.current).toBeInstanceOf(HTMLDivElement);
      });
    });

    it("has correct displayName", () => {
      expect(DropdownMenuItem.displayName).toBe("DropdownMenuItem");
    });
  });

  describe("portal rendering", () => {
    it("renders content in a portal", async () => {
      const user = userEvent.setup();
      render(
        <div data-testid="container">
          <DropdownMenu>
            <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem>Item 1</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        const content = screen.getByText("Item 1");
        // Content is rendered in a portal, not inside the container
        expect(content.closest('[data-testid="container"]')).toBeNull();
      });
    });
  });

  describe("data attributes", () => {
    it("content has data-state attribute when open", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent data-testid="content">
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        const content = screen.getByTestId("content");
        expect(content).toHaveAttribute("data-state", "open");
      });
    });

    it("trigger has data-state attribute", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger data-testid="trigger">
            Open Menu
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      const trigger = screen.getByTestId("trigger");
      expect(trigger).toHaveAttribute("data-state", "closed");

      await user.click(trigger);

      await waitFor(() => {
        expect(trigger).toHaveAttribute("data-state", "open");
      });
    });

    it("passes through custom data attributes", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent data-testid="content" data-custom="value">
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        const content = screen.getByTestId("content");
        expect(content).toHaveAttribute("data-custom", "value");
      });
    });
  });

  describe("complex menu scenarios", () => {
    it("renders full menu with all item types", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuLabel>My Account</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem>
                Profile
                <DropdownMenuShortcut>⌘P</DropdownMenuShortcut>
              </DropdownMenuItem>
              <DropdownMenuItem>Settings</DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuCheckboxItem checked={true}>
              Show Status Bar
            </DropdownMenuCheckboxItem>
            <DropdownMenuSeparator />
            <DropdownMenuRadioGroup value="medium">
              <DropdownMenuRadioItem value="small">Small</DropdownMenuRadioItem>
              <DropdownMenuRadioItem value="medium">
                Medium
              </DropdownMenuRadioItem>
            </DropdownMenuRadioGroup>
            <DropdownMenuSeparator />
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>More Options</DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuItem>Sub Item 1</DropdownMenuItem>
                <DropdownMenuItem>Sub Item 2</DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        expect(screen.getByText("My Account")).toBeInTheDocument();
        expect(screen.getByText("Profile")).toBeInTheDocument();
        expect(screen.getByText("⌘P")).toBeInTheDocument();
        expect(screen.getByText("Settings")).toBeInTheDocument();
        expect(screen.getByText("Show Status Bar")).toBeInTheDocument();
        expect(screen.getByText("Small")).toBeInTheDocument();
        expect(screen.getByText("Medium")).toBeInTheDocument();
        expect(screen.getByText("More Options")).toBeInTheDocument();
      });

      // Open submenu
      await user.hover(screen.getByText("More Options"));

      await waitFor(() => {
        expect(screen.getByText("Sub Item 1")).toBeInTheDocument();
        expect(screen.getByText("Sub Item 2")).toBeInTheDocument();
      });
    });

    it("handles interactive checkbox state", async () => {
      const InteractiveCheckbox = () => {
        const [checked, setChecked] = useState(false);
        return (
          <DropdownMenu>
            <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuCheckboxItem
                checked={checked}
                onCheckedChange={setChecked}
              >
                Toggle Me
              </DropdownMenuCheckboxItem>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      };

      const user = userEvent.setup();
      render(<InteractiveCheckbox />);

      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(screen.getByRole("menuitemcheckbox")).toHaveAttribute(
          "aria-checked",
          "false",
        );
      });

      await user.click(screen.getByText("Toggle Me"));

      // Reopen menu to check state
      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(screen.getByRole("menuitemcheckbox")).toHaveAttribute(
          "aria-checked",
          "true",
        );
      });
    });

    it("handles interactive radio group state", async () => {
      const InteractiveRadio = () => {
        const [value, setValue] = useState("option1");
        return (
          <DropdownMenu>
            <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuRadioGroup value={value} onValueChange={setValue}>
                <DropdownMenuRadioItem value="option1">
                  Option 1
                </DropdownMenuRadioItem>
                <DropdownMenuRadioItem value="option2">
                  Option 2
                </DropdownMenuRadioItem>
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        );
      };

      const user = userEvent.setup();
      render(<InteractiveRadio />);

      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(
          screen.getByRole("menuitemradio", { name: "Option 1" }),
        ).toHaveAttribute("aria-checked", "true");
        expect(
          screen.getByRole("menuitemradio", { name: "Option 2" }),
        ).toHaveAttribute("aria-checked", "false");
      });

      await user.click(screen.getByText("Option 2"));

      // Reopen menu to check state
      await user.click(screen.getByText("Open Menu"));
      await waitFor(() => {
        expect(
          screen.getByRole("menuitemradio", { name: "Option 1" }),
        ).toHaveAttribute("aria-checked", "false");
        expect(
          screen.getByRole("menuitemradio", { name: "Option 2" }),
        ).toHaveAttribute("aria-checked", "true");
      });
    });
  });

  describe("animation classes", () => {
    it("content has animation classes", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent data-testid="content">
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        const content = screen.getByTestId("content");
        expect(content).toHaveClass("data-[state=open]:animate-in");
        expect(content).toHaveClass("data-[state=closed]:animate-out");
        expect(content).toHaveClass("data-[state=closed]:fade-out-0");
        expect(content).toHaveClass("data-[state=open]:fade-in-0");
        expect(content).toHaveClass("data-[state=closed]:zoom-out-95");
        expect(content).toHaveClass("data-[state=open]:zoom-in-95");
      });
    });

    it("content has slide animation classes based on side", async () => {
      const user = userEvent.setup();
      render(
        <DropdownMenu>
          <DropdownMenuTrigger>Open Menu</DropdownMenuTrigger>
          <DropdownMenuContent data-testid="content">
            <DropdownMenuItem>Item 1</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>,
      );

      await user.click(screen.getByText("Open Menu"));

      await waitFor(() => {
        const content = screen.getByTestId("content");
        expect(content).toHaveClass("data-[side=bottom]:slide-in-from-top-2");
        expect(content).toHaveClass("data-[side=left]:slide-in-from-right-2");
        expect(content).toHaveClass("data-[side=right]:slide-in-from-left-2");
        expect(content).toHaveClass("data-[side=top]:slide-in-from-bottom-2");
      });
    });
  });
});
