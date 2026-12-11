import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Sidebar } from "../channel-sidebar";

const mockSignOut = vi.fn();

vi.mock("next-auth/react", () => ({
  useSession: () => ({
    data: { user: { id: "user-1", name: "Test User", email: "t@example.com" } },
    status: "authenticated",
  }),
  signOut: (options?: { callbackUrl?: string }) => mockSignOut(options),
}));

vi.mock("@/lib/i18n", () => ({
  useTranslation: () => ({
    t: (key: string) => {
      const translations: Record<string, string> = {
        "navigation.home": "Home",
        "navigation.allMessages": "All Messages",
        "common.addChannel": "Add Channel",
        "common.settings": "Settings",
        "common.signOut": "Sign Out",
        "common.collapse": "Collapse",
        "agent.active": "Active",
        "agent.idle": "Idle",
      };
      return translations[key] || key;
    },
  }),
}));

vi.mock("framer-motion", () => {
  type PassthroughProps = {
    children?: React.ReactNode;
    className?: string;
    role?: string;
    "aria-label"?: string;
  };
  const passthrough = (Tag: "nav" | "span" | "div") => {
    function Passthrough({
      children,
      className,
      role,
      "aria-label": ariaLabel,
    }: PassthroughProps) {
      return (
        <Tag className={className} role={role} aria-label={ariaLabel}>
          {children}
        </Tag>
      );
    }
    return Passthrough;
  };
  return {
    motion: {
      nav: passthrough("nav"),
      span: passthrough("span"),
      div: passthrough("div"),
    },
    AnimatePresence: ({ children }: { children: React.ReactNode }) => (
      <>{children}</>
    ),
  };
});

const rowLabels = [
  "All Messages",
  "Gmail",
  "Instagram",
  "Add Channel",
  "Idle",
  "Settings",
  "Sign Out",
];

function renderSidebar(
  overrides: Partial<React.ComponentProps<typeof Sidebar>> = {},
) {
  const props: React.ComponentProps<typeof Sidebar> = {
    collapsed: false,
    onToggleCollapse: vi.fn(),
    ...overrides,
  };
  render(<Sidebar {...props} />);
  return props;
}

describe("Sidebar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe.each([false, true])("rows when collapsed is %s", (collapsed) => {
    it("share one height, one padding and one icon size", () => {
      renderSidebar({ collapsed, selectedChannel: "gmail" });
      const toggle = screen.getByRole("button", {
        name: collapsed ? "Expand sidebar" : "Collapse sidebar",
      });
      const rows = [
        ...rowLabels.map((label) => screen.getByRole("button", { name: label })),
        toggle,
      ];
      rows.forEach((row) => {
        expect(row).toHaveClass("h-9", "px-2", "gap-3", "w-full");
        const icon = row.querySelector("svg, [data-slot='avatar']") ?? row.querySelector("span.rounded-full");
        expect(icon).not.toBeNull();
        expect(icon).toHaveClass("h-5", "w-5");
      });
    });

    it("keep the selected row in the same box as the others", () => {
      renderSidebar({ collapsed, selectedChannel: "gmail" });
      const selected = screen.getByRole("button", { name: "Gmail" });
      const other = screen.getByRole("button", { name: "Instagram" });
      expect(selected).toHaveAttribute("aria-current", "page");
      const boxClasses = (element: HTMLElement) =>
        Array.from(element.classList).filter((name) =>
          /^(h-|w-|p[xylr]?-|m[xylr]?-|gap-|justify-)/.test(name),
        );
      expect(boxClasses(selected)).toEqual(boxClasses(other));
    });
  });

  it("puts the list padding on its container so rows never overflow it", () => {
    renderSidebar();
    const allMessages = screen.getByRole("button", { name: "All Messages" });
    const list = allMessages.parentElement;
    expect(list).toHaveClass("px-2", "overflow-y-auto");
    rowLabels.forEach((label) => {
      const row = screen.getByRole("button", { name: label });
      expect(Array.from(row.classList).some((name) => /^m[xlr]-/.test(name))).toBe(false);
    });
  });

  it("puts the collapse control in the footer instead of on the edge", async () => {
    const user = userEvent.setup();
    const props = renderSidebar();
    const toggle = screen.getByRole("button", { name: "Collapse sidebar" });
    const footer = screen.getByRole("button", { name: "Settings" }).parentElement;
    if (!footer) throw new Error("Settings row has no footer container");
    expect(within(footer).getByRole("button", { name: "Collapse sidebar" })).toBe(toggle);
    expect(toggle).not.toHaveClass("absolute");
    expect(toggle).toHaveTextContent("Collapse");

    await user.click(toggle);
    expect(props.onToggleCollapse).toHaveBeenCalledTimes(1);
  });

  it("shows the expand control without a label when collapsed", () => {
    renderSidebar({ collapsed: true });
    const toggle = screen.getByRole("button", { name: "Expand sidebar" });
    expect(toggle).not.toHaveTextContent("Collapse");
  });

  it("keeps the agent row's active colour and signs out from the user row", async () => {
    const user = userEvent.setup();
    renderSidebar({ agentActive: true });
    expect(screen.getByRole("button", { name: "Active" })).toHaveClass(
      "text-brand-600",
    );
    await user.click(screen.getByRole("button", { name: "Sign Out" }));
    expect(mockSignOut).toHaveBeenCalledWith({ callbackUrl: "/auth/signin" });
  });

  it("forgets stored recovery keys before signing out", async () => {
    localStorage.clear();
    localStorage.setItem("appmeee_recovery_key_@first:test.local", "fake-one");
    localStorage.setItem("appmeee_recovery_key_@second:test.local", "fake-two");
    localStorage.setItem("unrelated-setting", "kept");
    let remainingAtSignOut: string[] | null = null;
    mockSignOut.mockImplementationOnce(() => {
      remainingAtSignOut = Object.keys(localStorage);
    });
    const user = userEvent.setup();
    renderSidebar();

    await user.click(screen.getByRole("button", { name: "Sign Out" }));

    expect(remainingAtSignOut).toEqual(["unrelated-setting"]);
    expect(mockSignOut).toHaveBeenCalledWith({ callbackUrl: "/auth/signin" });
    localStorage.clear();
  });

  it("uses the border token for its dividers", () => {
    renderSidebar();
    const nav = screen.getByRole("navigation", { name: "Home" });
    expect(nav).toHaveClass("border-r", "border-border");
  });
});
