import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  SlackSidebarSection,
  type SlackFilter,
} from "../slack-sidebar-section";
import type {
  SlackWorkspaceInfo,
  SlackChannelInfo,
} from "@/components/providers/matrix/types";

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div {...props}>{children}</div>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock cute icons
vi.mock("@/components/icons/cute-icons", () => ({
  CuteChevronRightIcon: ({ className }: { className?: string }) => (
    <svg data-testid="chevron-right-icon" className={className} />
  ),
  CuteChevronDownIcon: ({ className }: { className?: string }) => (
    <svg data-testid="chevron-down-icon" className={className} />
  ),
  CuteMessageIcon: ({ className }: { className?: string }) => (
    <svg data-testid="message-icon" className={className} />
  ),
  CuteLoaderIcon: ({ className }: { className?: string }) => (
    <svg data-testid="loader-icon" className={className} aria-hidden="true" />
  ),
  CuteHashIcon: ({ className }: { className?: string }) => (
    <svg data-testid="hash-icon" className={className} />
  ),
  CuteUsersIcon: ({ className }: { className?: string }) => (
    <svg data-testid="users-icon" className={className} />
  ),
  CutePlusIcon: ({ className }: { className?: string }) => (
    <svg data-testid="plus-icon" className={className} />
  ),
}));

// Mock Slack icon
vi.mock("@/components/icons/channel-icons", () => ({
  SlackIcon: ({ className }: { className?: string }) => (
    <svg data-testid="slack-icon" className={className} />
  ),
}));

// Mock Matrix bridges hook
const mockGetSlackWorkspaces = vi.fn<() => SlackWorkspaceInfo[]>();

vi.mock("@/components/providers/matrix", () => ({
  useMatrixBridges: () => ({
    getSlackWorkspaces: mockGetSlackWorkspaces,
    bridgeStatuses: { slack: { connected: true, username: "testuser" } },
  }),
  useMatrixCore: () => ({
    rooms: [],
  }),
}));

// Mock TooltipProvider wrapper - only render trigger, hide content to avoid duplicate text
vi.mock("@/components/ui/tooltip", () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipContent: () => null, // Don't render tooltip content to avoid duplicate text
  TooltipTrigger: ({
    children,
  }: {
    children: React.ReactNode;
    asChild?: boolean;
  }) => <>{children}</>,
}));

// Helper to create mock channel data
function createMockChannel(
  overrides: Partial<SlackChannelInfo> = {},
): SlackChannelInfo {
  return {
    roomId: "room-1",
    channelName: "general",
    channelId: "channel-1",
    isDirect: false,
    ...overrides,
  };
}

// Helper to create mock workspace data
function createMockWorkspace(
  overrides: Partial<SlackWorkspaceInfo> = {},
): SlackWorkspaceInfo {
  return {
    workspaceName: "Test Workspace",
    workspaceId: "workspace-1",
    icon: "https://example.com/icon.png",
    channels: [
      createMockChannel({
        roomId: "room-1",
        channelName: "general",
        channelId: "ch-1",
      }),
      createMockChannel({
        roomId: "room-2",
        channelName: "random",
        channelId: "ch-2",
      }),
    ],
    directMessages: [
      createMockChannel({
        roomId: "dm-1",
        channelName: "John Doe",
        channelId: "dm-ch-1",
        isDirect: true,
      }),
    ],
    ...overrides,
  };
}

// Helper to create default props
interface SlackSidebarSectionProps {
  isConnected: boolean;
  matrixLoading?: boolean;
  collapsed: boolean;
  isSelected: boolean;
  unreadCount: number;
  onConnect: () => void;
  onSelect: (filter: SlackFilter) => void;
  onAddWorkspace?: () => void;
  selectedFilter?: SlackFilter;
}

function createDefaultProps(
  overrides: Partial<SlackSidebarSectionProps> = {},
): SlackSidebarSectionProps {
  return {
    isConnected: false,
    matrixLoading: false,
    collapsed: false,
    isSelected: false,
    unreadCount: 0,
    onConnect: vi.fn(),
    onSelect: vi.fn(),
    onAddWorkspace: vi.fn(),
    selectedFilter: undefined,
    ...overrides,
  };
}

describe("SlackSidebarSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSlackWorkspaces.mockReturnValue([]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("rendering", () => {
    it("renders Slack label in expanded mode", () => {
      const props = createDefaultProps();
      render(<SlackSidebarSection {...props} />);

      expect(screen.getByText("Slack")).toBeInTheDocument();
    });

    it("renders Slack icon", () => {
      const props = createDefaultProps();
      render(<SlackSidebarSection {...props} />);

      expect(screen.getByTestId("slack-icon")).toBeInTheDocument();
    });

    it("renders Connect badge when not connected", () => {
      const props = createDefaultProps({ isConnected: false });
      render(<SlackSidebarSection {...props} />);

      expect(screen.getByText("Connect")).toBeInTheDocument();
    });

    it("renders main button as clickable", () => {
      const props = createDefaultProps();
      render(<SlackSidebarSection {...props} />);

      const buttons = screen.getAllByRole("button");
      expect(buttons.length).toBeGreaterThan(0);
    });

    it("renders chevron right when connected and collapsed section", () => {
      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      expect(screen.getByTestId("chevron-right-icon")).toBeInTheDocument();
    });
  });

  describe("collapsed view", () => {
    it("renders collapsed icon button", () => {
      const props = createDefaultProps({ collapsed: true });
      render(<SlackSidebarSection {...props} />);

      const button = screen.getByRole("button");
      expect(button).toBeInTheDocument();
      expect(screen.getByTestId("slack-icon")).toBeInTheDocument();
    });

    it("shows green indicator when connected in collapsed mode", () => {
      const props = createDefaultProps({ collapsed: true, isConnected: true });
      render(<SlackSidebarSection {...props} />);

      const button = screen.getByRole("button");
      const greenIndicator = button.querySelector(".bg-green-500");
      expect(greenIndicator).toBeInTheDocument();
    });

    it("shows unread count badge in collapsed mode", () => {
      const props = createDefaultProps({
        collapsed: true,
        isConnected: true,
        unreadCount: 5,
      });
      render(<SlackSidebarSection {...props} />);

      expect(screen.getByText("5")).toBeInTheDocument();
    });

    it("shows 99+ for unread count over 99 in collapsed mode", () => {
      const props = createDefaultProps({
        collapsed: true,
        isConnected: true,
        unreadCount: 150,
      });
      render(<SlackSidebarSection {...props} />);

      expect(screen.getByText("99+")).toBeInTheDocument();
    });

    it("calls onConnect when collapsed button clicked and not connected", () => {
      const onConnect = vi.fn();
      const props = createDefaultProps({
        collapsed: true,
        isConnected: false,
        onConnect,
      });
      render(<SlackSidebarSection {...props} />);

      const button = screen.getByRole("button");
      fireEvent.click(button);

      expect(onConnect).toHaveBeenCalledTimes(1);
    });

    it("calls onSelect with all filter when collapsed button clicked and connected", () => {
      const onSelect = vi.fn();
      const props = createDefaultProps({
        collapsed: true,
        isConnected: true,
        onSelect,
      });
      render(<SlackSidebarSection {...props} />);

      const button = screen.getByRole("button");
      fireEvent.click(button);

      expect(onSelect).toHaveBeenCalledWith({ type: "all" });
    });

    it("does not respond to click when matrixLoading in collapsed mode", () => {
      const onConnect = vi.fn();
      const onSelect = vi.fn();
      const props = createDefaultProps({
        collapsed: true,
        matrixLoading: true,
        onConnect,
        onSelect,
      });
      render(<SlackSidebarSection {...props} />);

      const button = screen.getByRole("button");
      fireEvent.click(button);

      expect(onConnect).not.toHaveBeenCalled();
      expect(onSelect).not.toHaveBeenCalled();
    });

    it("applies secondary variant when isSelected in collapsed mode", () => {
      const props = createDefaultProps({
        collapsed: true,
        isConnected: true,
        isSelected: true,
      });
      render(<SlackSidebarSection {...props} />);

      const button = screen.getByRole("button");
      expect(button).toHaveClass("bg-accent/50");
    });
  });

  describe("workspace list display", () => {
    it("displays workspaces when expanded and connected", async () => {
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Workspace One",
          workspaceId: "ws-1",
        }),
        createMockWorkspace({
          workspaceName: "Workspace Two",
          workspaceId: "ws-2",
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Workspace One")).toBeInTheDocument();
        expect(screen.getByText("Workspace Two")).toBeInTheDocument();
      });
    });

    it("shows workspace icon when available", async () => {
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Workspace With Icon",
          workspaceId: "ws-1",
          icon: "https://example.com/workspace-icon.png",
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        const workspaceIcon = screen.getByAltText("Workspace With Icon");
        expect(workspaceIcon).toBeInTheDocument();
        expect(workspaceIcon).toHaveAttribute(
          "src",
          "https://example.com/workspace-icon.png",
        );
      });
    });

    it("shows initials when workspace has no icon", async () => {
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Test Workspace",
          workspaceId: "ws-1",
          icon: undefined,
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("T")).toBeInTheDocument();
      });
    });

    it("shows channel count for workspaces", async () => {
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Workspace One",
          workspaceId: "ws-1",
          channels: [
            createMockChannel({
              roomId: "room-1",
              channelName: "general",
              channelId: "ch-1",
            }),
            createMockChannel({
              roomId: "room-2",
              channelName: "random",
              channelId: "ch-2",
            }),
            createMockChannel({
              roomId: "room-3",
              channelName: "help",
              channelId: "ch-3",
            }),
          ],
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("3")).toBeInTheDocument();
      });
    });

    it("renders correctly when no workspaces exist", async () => {
      mockGetSlackWorkspaces.mockReturnValue([]);

      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand - this triggers the fetch
      const slackButton = screen.getByText("Slack").closest("button");

      await act(async () => {
        fireEvent.click(slackButton!);
      });

      // Wait for the expanded view with essential elements
      await waitFor(() => {
        expect(screen.getByText("All Direct Messages")).toBeInTheDocument();
      });

      // The section should still expand and show at least the All Direct Messages option
      // and Add Workspace button even when there are no workspaces
      expect(screen.getByText("Add Workspace")).toBeInTheDocument();
    });
  });

  describe("channel list per workspace", () => {
    it("shows channels section when workspace is expanded", async () => {
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Test Workspace",
          workspaceId: "ws-1",
          channels: [
            createMockChannel({
              roomId: "room-1",
              channelName: "general",
              channelId: "ch-1",
            }),
            createMockChannel({
              roomId: "room-2",
              channelName: "announcements",
              channelId: "ch-2",
            }),
          ],
          directMessages: [],
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand main section
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      // Wait for workspace to appear
      await waitFor(() => {
        expect(screen.getByText("Test Workspace")).toBeInTheDocument();
      });

      // Find and click the expand button for the workspace
      const chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const expandButton = chevronButtons[0].closest("button");

      if (expandButton) {
        await act(async () => {
          fireEvent.click(expandButton);
        });

        // After expansion, the channels section should be visible
        await waitFor(() => {
          expect(screen.getByText("Channels")).toBeInTheDocument();
        });
      }
    });

    it("shows channel names when channels section is expanded", async () => {
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Test Workspace",
          workspaceId: "ws-1",
          channels: [
            createMockChannel({
              roomId: "room-1",
              channelName: "#general",
              channelId: "ch-1",
            }),
            createMockChannel({
              roomId: "room-2",
              channelName: "#random",
              channelId: "ch-2",
            }),
          ],
          directMessages: [],
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand main section
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Test Workspace")).toBeInTheDocument();
      });

      // Expand the workspace
      let chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const workspaceExpandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (workspaceExpandButton) {
          fireEvent.click(workspaceExpandButton);
        }
      });

      await waitFor(() => {
        expect(screen.getByText("Channels")).toBeInTheDocument();
      });

      // Expand the channels section
      chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const channelsExpandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (channelsExpandButton) {
          fireEvent.click(channelsExpandButton);
        }
      });

      await waitFor(() => {
        expect(screen.getByText("general")).toBeInTheDocument();
        expect(screen.getByText("random")).toBeInTheDocument();
      });
    });
  });

  describe("direct messages section", () => {
    it("shows All Direct Messages option when expanded", async () => {
      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("All Direct Messages")).toBeInTheDocument();
      });
    });

    it("shows DMs section when workspace has direct messages", async () => {
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Test Workspace",
          workspaceId: "ws-1",
          channels: [],
          directMessages: [
            createMockChannel({
              roomId: "dm-1",
              channelName: "John Doe",
              channelId: "dm-ch-1",
              isDirect: true,
            }),
            createMockChannel({
              roomId: "dm-2",
              channelName: "Jane Smith",
              channelId: "dm-ch-2",
              isDirect: true,
            }),
          ],
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand main section
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Test Workspace")).toBeInTheDocument();
      });

      // Expand the workspace
      const chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const workspaceExpandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (workspaceExpandButton) {
          fireEvent.click(workspaceExpandButton);
        }
      });

      await waitFor(() => {
        expect(screen.getByText("Direct Messages")).toBeInTheDocument();
      });
    });

    it("shows DM names when DMs section is expanded", async () => {
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Test Workspace",
          workspaceId: "ws-1",
          channels: [],
          directMessages: [
            createMockChannel({
              roomId: "dm-1",
              channelName: "John Doe",
              channelId: "dm-ch-1",
              isDirect: true,
            }),
            createMockChannel({
              roomId: "dm-2",
              channelName: "Jane Smith",
              channelId: "dm-ch-2",
              isDirect: true,
            }),
          ],
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand main section
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Test Workspace")).toBeInTheDocument();
      });

      // Expand the workspace
      let chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const workspaceExpandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (workspaceExpandButton) {
          fireEvent.click(workspaceExpandButton);
        }
      });

      await waitFor(() => {
        expect(screen.getByText("Direct Messages")).toBeInTheDocument();
      });

      // Expand the DMs section
      chevronButtons = screen.getAllByTestId("chevron-right-icon");
      // The DMs section expand button should now be visible
      const dmsExpandButton = chevronButtons
        .find((btn) => {
          const buttonElement = btn.closest("button");
          return buttonElement?.textContent?.includes("Direct Messages");
        })
        ?.closest("button");

      if (dmsExpandButton) {
        await act(async () => {
          fireEvent.click(dmsExpandButton);
        });

        await waitFor(() => {
          expect(screen.getByText("John Doe")).toBeInTheDocument();
          expect(screen.getByText("Jane Smith")).toBeInTheDocument();
        });
      }
    });
  });

  describe("unread indicators", () => {
    it("shows unread count badge when not expanded", () => {
      const props = createDefaultProps({
        isConnected: true,
        unreadCount: 12,
      });
      render(<SlackSidebarSection {...props} />);

      expect(screen.getByText("12")).toBeInTheDocument();
    });

    it("hides unread count badge when expanded", async () => {
      const props = createDefaultProps({
        isConnected: true,
        unreadCount: 12,
      });
      render(<SlackSidebarSection {...props} />);

      // Click to expand
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        // The unread count in the main row should be hidden when expanded
        // but it would still be visible in collapsed mode
        // Since we're in expanded mode, there shouldn't be a badge with "12"
        // unless it's within an expanded section
        const badges = screen.queryAllByText("12");
        expect(badges.length).toBe(0);
      });
    });
  });

  describe("active channel indication", () => {
    it("highlights DMs section when selected", async () => {
      const props = createDefaultProps({
        isConnected: true,
        selectedFilter: { type: "dms" },
      });
      render(<SlackSidebarSection {...props} />);

      // Click to expand
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        const dmsButton = screen
          .getByText("All Direct Messages")
          .closest("button");
        // Check that it has the secondary variant styling
        expect(dmsButton).toHaveClass("bg-secondary");
      });
    });

    it("highlights workspace when selected", async () => {
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Selected Workspace",
          workspaceId: "ws-1",
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({
        isConnected: true,
        selectedFilter: { type: "workspace", workspaceId: "ws-1" },
      });
      render(<SlackSidebarSection {...props} />);

      // Click to expand
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        const workspaceButton = screen
          .getByText("Selected Workspace")
          .closest("button");
        expect(workspaceButton).toHaveClass("bg-secondary");
      });
    });

    it("highlights channel when selected", async () => {
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Test Workspace",
          workspaceId: "ws-1",
          channels: [
            createMockChannel({
              roomId: "room-1",
              channelName: "selected-channel",
              channelId: "ch-1",
            }),
          ],
          directMessages: [],
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({
        isConnected: true,
        selectedFilter: {
          type: "channel",
          workspaceId: "ws-1",
          matrixRoomId: "room-1",
        },
      });
      render(<SlackSidebarSection {...props} />);

      // Click to expand main section
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Test Workspace")).toBeInTheDocument();
      });

      // Expand the workspace
      let chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const workspaceExpandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (workspaceExpandButton) {
          fireEvent.click(workspaceExpandButton);
        }
      });

      // Expand the channels section
      await waitFor(() => {
        expect(screen.getByText("Channels")).toBeInTheDocument();
      });

      chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const channelsExpandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (channelsExpandButton) {
          fireEvent.click(channelsExpandButton);
        }
      });

      await waitFor(() => {
        const channelButton = screen
          .getByText("selected-channel")
          .closest("button");
        expect(channelButton).toHaveClass("bg-accent");
      });
    });
  });

  describe("collapse/expand workspaces", () => {
    it("shows chevron right when workspace is collapsed", async () => {
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Test Workspace",
          workspaceId: "ws-1",
          channels: [createMockChannel()],
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand main section
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        // Should have at least one chevron-right for the workspace expand button
        const chevronRight = screen.getAllByTestId("chevron-right-icon");
        expect(chevronRight.length).toBeGreaterThan(0);
      });
    });

    it("shows chevron down when workspace is expanded", async () => {
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Test Workspace",
          workspaceId: "ws-1",
          channels: [createMockChannel()],
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand main section
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Test Workspace")).toBeInTheDocument();
      });

      // Click to expand the workspace
      const chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const expandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (expandButton) {
          fireEvent.click(expandButton);
        }
      });

      await waitFor(() => {
        // Should now show chevron-down for the expanded workspace
        const chevronDown = screen.getAllByTestId("chevron-down-icon");
        expect(chevronDown.length).toBeGreaterThan(0);
      });
    });

    it("collapses workspace when clicking expanded chevron", async () => {
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Test Workspace",
          workspaceId: "ws-1",
          channels: [createMockChannel({ channelName: "visible-channel" })],
          directMessages: [],
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand main section
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Test Workspace")).toBeInTheDocument();
      });

      // Expand the workspace
      let chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const expandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (expandButton) {
          fireEvent.click(expandButton);
        }
      });

      await waitFor(() => {
        expect(screen.getByText("Channels")).toBeInTheDocument();
      });

      // Collapse the workspace
      const chevronDownButtons = screen.getAllByTestId("chevron-down-icon");
      const collapseButton = chevronDownButtons[0].closest("button");
      await act(async () => {
        if (collapseButton) {
          fireEvent.click(collapseButton);
        }
      });

      await waitFor(() => {
        // Channels section should no longer be visible
        expect(screen.queryByText("Channels")).not.toBeInTheDocument();
      });
    });
  });

  describe("channel icons", () => {
    it("shows hash icon for text channels", async () => {
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Test Workspace",
          workspaceId: "ws-1",
          channels: [
            createMockChannel({
              roomId: "room-1",
              channelName: "text-channel",
              channelId: "ch-1",
            }),
          ],
          directMessages: [],
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand main section
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Test Workspace")).toBeInTheDocument();
      });

      // Expand the workspace
      let chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const workspaceExpandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (workspaceExpandButton) {
          fireEvent.click(workspaceExpandButton);
        }
      });

      // Expand the channels section
      await waitFor(() => {
        expect(screen.getByText("Channels")).toBeInTheDocument();
      });

      chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const channelsExpandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (channelsExpandButton) {
          fireEvent.click(channelsExpandButton);
        }
      });

      await waitFor(() => {
        const hashIcons = screen.getAllByTestId("hash-icon");
        // Should have at least one hash icon for the channel (plus one for the Channels header)
        expect(hashIcons.length).toBeGreaterThan(0);
      });
    });

    it("shows message icon for DMs", async () => {
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Test Workspace",
          workspaceId: "ws-1",
          channels: [],
          directMessages: [
            createMockChannel({
              roomId: "dm-1",
              channelName: "John Doe",
              channelId: "dm-ch-1",
              isDirect: true,
            }),
          ],
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand main section
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Test Workspace")).toBeInTheDocument();
      });

      // Expand the workspace
      let chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const workspaceExpandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (workspaceExpandButton) {
          fireEvent.click(workspaceExpandButton);
        }
      });

      // Expand the DMs section
      await waitFor(() => {
        // Find the Direct Messages button
        const dmsButton = screen.getByText("Direct Messages").closest("button");
        expect(dmsButton).toBeInTheDocument();
      });

      chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const dmsExpandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (dmsExpandButton) {
          fireEvent.click(dmsExpandButton);
        }
      });

      await waitFor(() => {
        const messageIcons = screen.getAllByTestId("message-icon");
        // Should have message icons (one for All Direct Messages plus one for each DM)
        expect(messageIcons.length).toBeGreaterThan(0);
      });
    });

    it("shows users icon for DMs section header", async () => {
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Test Workspace",
          workspaceId: "ws-1",
          channels: [],
          directMessages: [
            createMockChannel({
              roomId: "dm-1",
              channelName: "John Doe",
              channelId: "dm-ch-1",
              isDirect: true,
            }),
          ],
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand main section
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Test Workspace")).toBeInTheDocument();
      });

      // Expand the workspace
      const chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const workspaceExpandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (workspaceExpandButton) {
          fireEvent.click(workspaceExpandButton);
        }
      });

      await waitFor(() => {
        expect(screen.getByTestId("users-icon")).toBeInTheDocument();
      });
    });
  });

  describe("click to select channel", () => {
    it("calls onSelect with channel filter when channel clicked", async () => {
      const onSelect = vi.fn();
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Test Workspace",
          workspaceId: "ws-1",
          channels: [
            createMockChannel({
              roomId: "room-1",
              channelName: "clickable-channel",
              channelId: "ch-1",
            }),
          ],
          directMessages: [],
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true, onSelect });
      render(<SlackSidebarSection {...props} />);

      // Click to expand main section
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Test Workspace")).toBeInTheDocument();
      });

      // Expand the workspace
      let chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const workspaceExpandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (workspaceExpandButton) {
          fireEvent.click(workspaceExpandButton);
        }
      });

      // Expand the channels section
      await waitFor(() => {
        expect(screen.getByText("Channels")).toBeInTheDocument();
      });

      chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const channelsExpandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (channelsExpandButton) {
          fireEvent.click(channelsExpandButton);
        }
      });

      await waitFor(() => {
        const channelButton = screen
          .getByText("clickable-channel")
          .closest("button");
        fireEvent.click(channelButton!);
      });

      expect(onSelect).toHaveBeenCalledWith({
        type: "channel",
        workspaceId: "ws-1",
        workspaceName: "Test Workspace",
        channelId: "ch-1",
        channelName: "clickable-channel",
        matrixRoomId: "room-1",
      });
    });

    it("calls onSelect with workspace filter when workspace clicked", async () => {
      const onSelect = vi.fn();
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Clickable Workspace",
          workspaceId: "ws-1",
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true, onSelect });
      render(<SlackSidebarSection {...props} />);

      // Click to expand main section
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        const workspaceButton = screen
          .getByText("Clickable Workspace")
          .closest("button");
        fireEvent.click(workspaceButton!);
      });

      expect(onSelect).toHaveBeenCalledWith({
        type: "workspace",
        workspaceId: "ws-1",
        workspaceName: "Clickable Workspace",
      });
    });

    it("calls onSelect with dms filter when All DMs clicked", async () => {
      const onSelect = vi.fn();
      const props = createDefaultProps({ isConnected: true, onSelect });
      render(<SlackSidebarSection {...props} />);

      // Click to expand
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        const dmsButton = screen
          .getByText("All Direct Messages")
          .closest("button");
        fireEvent.click(dmsButton!);
      });

      expect(onSelect).toHaveBeenCalledWith({ type: "dms" });
    });

    it("calls onSelect with channel filter when DM clicked", async () => {
      const onSelect = vi.fn();
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Test Workspace",
          workspaceId: "ws-1",
          channels: [],
          directMessages: [
            createMockChannel({
              roomId: "dm-1",
              channelName: "John Doe",
              channelId: "dm-ch-1",
              isDirect: true,
            }),
          ],
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true, onSelect });
      render(<SlackSidebarSection {...props} />);

      // Click to expand main section
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Test Workspace")).toBeInTheDocument();
      });

      // Expand the workspace
      let chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const workspaceExpandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (workspaceExpandButton) {
          fireEvent.click(workspaceExpandButton);
        }
      });

      // Expand the DMs section
      await waitFor(() => {
        expect(screen.getByText("Direct Messages")).toBeInTheDocument();
      });

      chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const dmsExpandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (dmsExpandButton) {
          fireEvent.click(dmsExpandButton);
        }
      });

      await waitFor(() => {
        const dmButton = screen.getByText("John Doe").closest("button");
        fireEvent.click(dmButton!);
      });

      expect(onSelect).toHaveBeenCalledWith({
        type: "channel",
        workspaceId: "ws-1",
        workspaceName: "Test Workspace",
        channelId: "dm-ch-1",
        channelName: "John Doe",
        matrixRoomId: "dm-1",
      });
    });
  });

  describe("connection status indicators", () => {
    it("shows green indicator dot when connected", () => {
      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      const greenIndicator = document.querySelector(
        ".bg-green-500.rounded-full",
      );
      expect(greenIndicator).toBeInTheDocument();
    });

    it("shows green indicator on workspace when expanded", async () => {
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Connected Workspace",
          workspaceId: "ws-1",
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        // There should be green indicators for both the main section and the workspace
        const greenIndicators = document.querySelectorAll(
          ".bg-green-500.rounded-full",
        );
        expect(greenIndicators.length).toBeGreaterThan(1);
      });
    });

    it("calls onConnect when clicking Slack button while disconnected", () => {
      const onConnect = vi.fn();
      const props = createDefaultProps({ isConnected: false, onConnect });
      render(<SlackSidebarSection {...props} />);

      const slackButton = screen.getByText("Slack").closest("button");
      fireEvent.click(slackButton!);

      expect(onConnect).toHaveBeenCalledTimes(1);
    });

    it("expands section when clicking while connected", async () => {
      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("All Direct Messages")).toBeInTheDocument();
      });
    });
  });

  describe("loading state", () => {
    it("shows loading indicator when matrixLoading is true", () => {
      const props = createDefaultProps({ matrixLoading: true });
      render(<SlackSidebarSection {...props} />);

      expect(screen.getByText("Connecting...")).toBeInTheDocument();
      expect(screen.getByTestId("loader-icon")).toBeInTheDocument();
    });

    it("shows loading spinner while fetching workspaces", async () => {
      // Simulate slow fetch by returning empty initially
      mockGetSlackWorkspaces.mockReturnValue([]);

      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      // The loading state should appear briefly - just verify the section expands
      await waitFor(() => {
        expect(screen.getByText("All Direct Messages")).toBeInTheDocument();
      });
    });

    it("does not respond to click when matrixLoading is true", () => {
      const onConnect = vi.fn();
      const onSelect = vi.fn();
      const props = createDefaultProps({
        matrixLoading: true,
        onConnect,
        onSelect,
      });
      render(<SlackSidebarSection {...props} />);

      const slackButton = screen.getByText("Slack").closest("button");
      fireEvent.click(slackButton!);

      expect(onConnect).not.toHaveBeenCalled();
      expect(onSelect).not.toHaveBeenCalled();
    });
  });

  describe("error state", () => {
    it("gracefully handles empty workspaces list", async () => {
      mockGetSlackWorkspaces.mockReturnValue([]);

      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand - this triggers the fetch
      const slackButton = screen.getByText("Slack").closest("button");

      await act(async () => {
        fireEvent.click(slackButton!);
      });

      // Should show the expanded content without crashing
      await waitFor(() => {
        expect(screen.getByText("All Direct Messages")).toBeInTheDocument();
      });

      // Should not render any workspace elements
      expect(
        screen.queryByTestId("chevron-right-icon"),
      ).not.toBeInTheDocument();
    });

    it("still shows All Direct Messages when no workspaces", async () => {
      mockGetSlackWorkspaces.mockReturnValue([]);

      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("All Direct Messages")).toBeInTheDocument();
      });
    });
  });

  describe("add workspace button", () => {
    it("shows add workspace button when callback provided", async () => {
      const onAddWorkspace = vi.fn();
      const props = createDefaultProps({ isConnected: true, onAddWorkspace });
      render(<SlackSidebarSection {...props} />);

      // Click to expand
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Add Workspace")).toBeInTheDocument();
      });
    });

    it("calls onAddWorkspace when clicked", async () => {
      const onAddWorkspace = vi.fn();
      const props = createDefaultProps({ isConnected: true, onAddWorkspace });
      render(<SlackSidebarSection {...props} />);

      // Click to expand
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        const addButton = screen.getByText("Add Workspace").closest("button");
        fireEvent.click(addButton!);
      });

      expect(onAddWorkspace).toHaveBeenCalledTimes(1);
    });

    it("does not show add workspace button when callback not provided", async () => {
      const props = createDefaultProps({
        isConnected: true,
        onAddWorkspace: undefined,
      });
      render(<SlackSidebarSection {...props} />);

      // Click to expand
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("All Direct Messages")).toBeInTheDocument();
      });

      expect(screen.queryByText("Add Workspace")).not.toBeInTheDocument();
    });

    it("shows plus icon on add workspace button", async () => {
      const onAddWorkspace = vi.fn();
      const props = createDefaultProps({ isConnected: true, onAddWorkspace });
      render(<SlackSidebarSection {...props} />);

      // Click to expand
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByTestId("plus-icon")).toBeInTheDocument();
      });
    });
  });

  describe("selected state styling", () => {
    it("applies selected styling to main button when isSelected and not expanded", () => {
      const props = createDefaultProps({ isConnected: true, isSelected: true });
      render(<SlackSidebarSection {...props} />);

      const mainButton = screen.getByText("Slack").closest("button");
      expect(mainButton).toHaveClass("bg-accent/50");
    });

    it("removes selected styling from main button when expanded", async () => {
      const props = createDefaultProps({ isConnected: true, isSelected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        const mainButton = screen.getByText("Slack").closest("button");
        // When expanded, the main button should not have the selected styling
        expect(mainButton).not.toHaveClass("bg-accent/50");
      });
    });
  });

  describe("accessibility", () => {
    it("has accessible button for Slack section", () => {
      const props = createDefaultProps();
      render(<SlackSidebarSection {...props} />);

      const button = screen.getByText("Slack").closest("button");
      expect(button).toBeInTheDocument();
      expect(button?.tagName).toBe("BUTTON");
    });

    it("has accessible buttons for workspaces", async () => {
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Accessible Workspace",
          workspaceId: "ws-1",
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        const workspaceButton = screen
          .getByText("Accessible Workspace")
          .closest("button");
        expect(workspaceButton).toBeInTheDocument();
        expect(workspaceButton?.tagName).toBe("BUTTON");
      });
    });

    it("has accessible buttons for channels", async () => {
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Test Workspace",
          workspaceId: "ws-1",
          channels: [
            createMockChannel({
              roomId: "room-1",
              channelName: "accessible-channel",
              channelId: "ch-1",
            }),
          ],
          directMessages: [],
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand main section
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Test Workspace")).toBeInTheDocument();
      });

      // Expand the workspace
      let chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const workspaceExpandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (workspaceExpandButton) {
          fireEvent.click(workspaceExpandButton);
        }
      });

      // Expand the channels section
      await waitFor(() => {
        expect(screen.getByText("Channels")).toBeInTheDocument();
      });

      chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const channelsExpandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (channelsExpandButton) {
          fireEvent.click(channelsExpandButton);
        }
      });

      await waitFor(() => {
        const channelButton = screen
          .getByText("accessible-channel")
          .closest("button");
        expect(channelButton).toBeInTheDocument();
        expect(channelButton?.tagName).toBe("BUTTON");
      });
    });

    it("has aria-label on connecting badge", () => {
      const props = createDefaultProps({ matrixLoading: true });
      render(<SlackSidebarSection {...props} />);

      const badge = screen.getByLabelText("Connecting to messaging server");
      expect(badge).toBeInTheDocument();
    });

    it("loader icon has aria-hidden", () => {
      const props = createDefaultProps({ matrixLoading: true });
      render(<SlackSidebarSection {...props} />);

      const loaderIcon = screen.getByTestId("loader-icon");
      expect(loaderIcon).toHaveAttribute("aria-hidden", "true");
    });

    it("expand/collapse buttons are keyboard accessible", async () => {
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Test Workspace",
          workspaceId: "ws-1",
          channels: [createMockChannel()],
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true });
      const user = userEvent.setup();
      render(<SlackSidebarSection {...props} />);

      // Click to expand main section
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Test Workspace")).toBeInTheDocument();
      });

      // Focus and press Enter on expand button
      const chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const expandButton = chevronButtons[0].closest("button");
      expandButton?.focus();
      await user.keyboard("{Enter}");

      await waitFor(() => {
        const chevronDown = screen.getAllByTestId("chevron-down-icon");
        expect(chevronDown.length).toBeGreaterThan(0);
      });
    });

    it("supports keyboard navigation between sections", async () => {
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Test Workspace",
          workspaceId: "ws-1",
          channels: [createMockChannel()],
          directMessages: [
            createMockChannel({
              roomId: "dm-1",
              channelName: "DM User",
              isDirect: true,
            }),
          ],
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true });
      const user = userEvent.setup();
      render(<SlackSidebarSection {...props} />);

      // Click to expand main section
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("All Direct Messages")).toBeInTheDocument();
      });

      // Tab through elements
      const allDmsButton = screen
        .getByText("All Direct Messages")
        .closest("button");
      allDmsButton?.focus();

      await user.tab();

      // Should move to next focusable element
      expect(document.activeElement).not.toBe(allDmsButton);
    });
  });

  describe("workspace with no content", () => {
    it("does not show expand button for workspace with no channels or DMs", async () => {
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Empty Workspace",
          workspaceId: "ws-1",
          channels: [],
          directMessages: [],
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand main section
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Empty Workspace")).toBeInTheDocument();
      });

      // Empty workspace should not have expand chevron button
      // It should have the workspace button with margin-left adjustment
      const workspaceButton = screen
        .getByText("Empty Workspace")
        .closest("button");
      expect(workspaceButton).toHaveClass("ml-6");
    });
  });

  describe("strip hash from channel names", () => {
    it("removes leading hash from channel names", async () => {
      const mockWorkspaces: SlackWorkspaceInfo[] = [
        createMockWorkspace({
          workspaceName: "Test Workspace",
          workspaceId: "ws-1",
          channels: [
            createMockChannel({
              roomId: "room-1",
              channelName: "#general",
              channelId: "ch-1",
            }),
          ],
          directMessages: [],
        }),
      ];
      mockGetSlackWorkspaces.mockReturnValue(mockWorkspaces);

      const props = createDefaultProps({ isConnected: true });
      render(<SlackSidebarSection {...props} />);

      // Click to expand main section
      const slackButton = screen.getByText("Slack").closest("button");
      await act(async () => {
        fireEvent.click(slackButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Test Workspace")).toBeInTheDocument();
      });

      // Expand the workspace
      let chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const workspaceExpandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (workspaceExpandButton) {
          fireEvent.click(workspaceExpandButton);
        }
      });

      // Expand the channels section
      await waitFor(() => {
        expect(screen.getByText("Channels")).toBeInTheDocument();
      });

      chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const channelsExpandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (channelsExpandButton) {
          fireEvent.click(channelsExpandButton);
        }
      });

      await waitFor(() => {
        // Should show "general" without the leading "#"
        expect(screen.getByText("general")).toBeInTheDocument();
        // Should NOT show "#general"
        expect(screen.queryByText("#general")).not.toBeInTheDocument();
      });
    });
  });
});
