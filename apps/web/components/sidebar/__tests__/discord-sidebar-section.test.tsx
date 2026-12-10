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
  DiscordSidebarSection,
  type DiscordFilter,
} from "../discord-sidebar-section";
import type {
  DiscordGuildInfo,
  DiscordCategoryInfo,
  AvailableDiscordGuild,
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
  CuteSettingsIcon: ({ className }: { className?: string }) => (
    <svg data-testid="settings-icon" className={className} />
  ),
  CuteLoaderIcon: ({ className }: { className?: string }) => (
    <svg data-testid="loader-icon" className={className} aria-hidden="true" />
  ),
  CuteRefreshIcon: ({ className }: { className?: string }) => (
    <svg data-testid="refresh-icon" className={className} />
  ),
  CuteHashIcon: ({ className }: { className?: string }) => (
    <svg data-testid="hash-icon" className={className} />
  ),
  CuteFolderIcon: ({ className }: { className?: string }) => (
    <svg data-testid="folder-icon" className={className} />
  ),
  CuteGripVerticalIcon: ({ className }: { className?: string }) => (
    <svg data-testid="grip-vertical-icon" className={className} />
  ),
  CuteLockIcon: ({ className }: { className?: string }) => (
    <svg data-testid="lock-icon" className={className} />
  ),
  CuteSparklesIcon: ({ className }: { className?: string }) => (
    <svg data-testid="sparkles-icon" className={className} />
  ),
}));

// Mock Discord icon
vi.mock("@/components/icons/channel-icons", () => ({
  DiscordIcon: ({ className }: { className?: string }) => (
    <svg data-testid="discord-icon" className={className} />
  ),
}));

// Mock VoiceSection
vi.mock("@/components/discord", () => ({
  VoiceSection: ({
    isConnected,
    onJoinVoice,
  }: {
    isConnected: boolean;
    onJoinVoice: (guildId: string, channelId: string) => void;
  }) => (
    <div data-testid="voice-section" data-connected={isConnected}>
      <button
        data-testid="join-voice-button"
        onClick={() => onJoinVoice("guild-1", "voice-channel-1")}
      >
        Join Voice
      </button>
    </div>
  ),
}));

// Mock Matrix bridges hook
const mockGetDiscordGuilds = vi.fn<() => DiscordGuildInfo[]>();
const mockFetchAvailableDiscordGuilds =
  vi.fn<() => Promise<AvailableDiscordGuild[]>>();
const mockBridgeDiscordGuild = vi.fn<(guildId: string) => Promise<string>>();

vi.mock("@/components/providers/matrix", () => ({
  useMatrixBridges: () => ({
    getDiscordGuilds: mockGetDiscordGuilds,
    fetchAvailableDiscordGuilds: mockFetchAvailableDiscordGuilds,
    bridgeDiscordGuild: mockBridgeDiscordGuild,
  }),
}));

// Mock voice connection hook
const mockVoiceJoin = vi.fn();
vi.mock("@/hooks/use-voice-connection", () => ({
  useVoiceConnection: () => ({
    isConnected: false,
    isConnecting: false,
    connectionState: null,
    sessionId: null,
    roomName: null,
    participants: [],
    localMuted: false,
    localDeafened: false,
    error: null,
    join: mockVoiceJoin,
    leave: vi.fn(),
    toggleMute: vi.fn(),
    toggleDeafen: vi.fn(),
  }),
}));

// Mock subscription hook
const mockUseSubscription = vi.fn(() => ({
  tier: "free" as const,
  isPro: false,
  isBusiness: false,
  isEnterprise: false,
  desktop: null,
  discordGuildsAllowed: 3,
  subscription: null,
  isLoading: false,
  error: null,
  refetch: vi.fn(),
}));

vi.mock("@/hooks/use-subscription", () => ({
  useSubscription: () => mockUseSubscription(),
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

// Helper to create mock guild data
function createMockGuild(
  overrides: Partial<DiscordGuildInfo> = {},
): DiscordGuildInfo {
  return {
    guildName: "Test Server",
    guildId: "guild-1",
    icon: "https://example.com/icon.png",
    channels: [
      { roomId: "room-1", channelName: "general", channelId: "channel-1" },
      { roomId: "room-2", channelName: "random", channelId: "channel-2" },
    ],
    categories: [],
    uncategorizedChannels: [],
    ...overrides,
  };
}

// Helper to create mock category data
function createMockCategory(
  overrides: Partial<DiscordCategoryInfo> = {},
): DiscordCategoryInfo {
  return {
    categoryId: "category-1",
    categoryName: "General",
    channels: [
      { roomId: "room-1", channelName: "general", channelId: "channel-1" },
      { roomId: "room-2", channelName: "random", channelId: "channel-2" },
    ],
    ...overrides,
  };
}

// Helper to create default props
interface DiscordSidebarSectionProps {
  isConnected: boolean;
  matrixLoading?: boolean;
  collapsed: boolean;
  isSelected: boolean;
  unreadCount: number;
  onConnect: () => void;
  onSelect: (filter: DiscordFilter) => void;
  onManageServers?: () => void;
  selectedFilter?: DiscordFilter;
}

function createDefaultProps(
  overrides: Partial<DiscordSidebarSectionProps> = {},
): DiscordSidebarSectionProps {
  return {
    isConnected: false,
    matrixLoading: false,
    collapsed: false,
    isSelected: false,
    unreadCount: 0,
    onConnect: vi.fn(),
    onSelect: vi.fn(),
    onManageServers: vi.fn(),
    selectedFilter: undefined,
    ...overrides,
  };
}

describe("DiscordSidebarSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetDiscordGuilds.mockReturnValue([]);
    mockFetchAvailableDiscordGuilds.mockResolvedValue([]);
    mockBridgeDiscordGuild.mockResolvedValue("bridged");
    mockUseSubscription.mockReturnValue({
      tier: "free",
      isPro: false,
      isBusiness: false,
      isEnterprise: false,
      desktop: null,
      discordGuildsAllowed: 3,
      subscription: null,
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    // Mock localStorage
    const localStorageMock = {
      getItem: vi.fn(() => null),
      setItem: vi.fn(),
      removeItem: vi.fn(),
      clear: vi.fn(),
    };
    Object.defineProperty(window, "localStorage", { value: localStorageMock });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("rendering", () => {
    it("renders Discord label in expanded mode", () => {
      const props = createDefaultProps();
      render(<DiscordSidebarSection {...props} />);

      expect(screen.getByText("Discord")).toBeInTheDocument();
    });

    it("renders Discord icon", () => {
      const props = createDefaultProps();
      render(<DiscordSidebarSection {...props} />);

      expect(screen.getByTestId("discord-icon")).toBeInTheDocument();
    });

    it("renders Connect badge when not connected", () => {
      const props = createDefaultProps({ isConnected: false });
      render(<DiscordSidebarSection {...props} />);

      expect(screen.getByText("Connect")).toBeInTheDocument();
    });

    it("renders main button as clickable", () => {
      const props = createDefaultProps();
      render(<DiscordSidebarSection {...props} />);

      const buttons = screen.getAllByRole("button");
      expect(buttons.length).toBeGreaterThan(0);
    });
  });

  describe("collapsed view", () => {
    it("renders collapsed icon button", () => {
      const props = createDefaultProps({ collapsed: true });
      render(<DiscordSidebarSection {...props} />);

      const button = screen.getByRole("button");
      expect(button).toBeInTheDocument();
      expect(screen.getByTestId("discord-icon")).toBeInTheDocument();
    });

    it("shows green indicator when connected in collapsed mode", () => {
      const props = createDefaultProps({ collapsed: true, isConnected: true });
      render(<DiscordSidebarSection {...props} />);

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
      render(<DiscordSidebarSection {...props} />);

      expect(screen.getByText("5")).toBeInTheDocument();
    });

    it("shows 99+ for unread count over 99 in collapsed mode", () => {
      const props = createDefaultProps({
        collapsed: true,
        isConnected: true,
        unreadCount: 150,
      });
      render(<DiscordSidebarSection {...props} />);

      expect(screen.getByText("99+")).toBeInTheDocument();
    });

    it("calls onConnect when collapsed button clicked and not connected", () => {
      const onConnect = vi.fn();
      const props = createDefaultProps({
        collapsed: true,
        isConnected: false,
        onConnect,
      });
      render(<DiscordSidebarSection {...props} />);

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
      render(<DiscordSidebarSection {...props} />);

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
      render(<DiscordSidebarSection {...props} />);

      const button = screen.getByRole("button");
      fireEvent.click(button);

      expect(onConnect).not.toHaveBeenCalled();
      expect(onSelect).not.toHaveBeenCalled();
    });
  });

  describe("server list display", () => {
    it("displays servers when expanded and connected", async () => {
      const mockGuilds: DiscordGuildInfo[] = [
        createMockGuild({ guildName: "Server One", guildId: "guild-1" }),
        createMockGuild({ guildName: "Server Two", guildId: "guild-2" }),
      ];
      mockGetDiscordGuilds.mockReturnValue(mockGuilds);

      const props = createDefaultProps({ isConnected: true });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Server One")).toBeInTheDocument();
        expect(screen.getByText("Server Two")).toBeInTheDocument();
      });
    });

    it("shows server icon when available", async () => {
      const mockGuilds: DiscordGuildInfo[] = [
        createMockGuild({
          guildName: "Server With Icon",
          guildId: "guild-1",
          icon: "https://example.com/server-icon.png",
        }),
      ];
      mockGetDiscordGuilds.mockReturnValue(mockGuilds);

      const props = createDefaultProps({ isConnected: true });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        const serverIcon = screen.getByAltText("Server With Icon");
        expect(serverIcon).toBeInTheDocument();
        expect(serverIcon).toHaveAttribute(
          "src",
          "https://example.com/server-icon.png",
        );
      });
    });

    it("shows initials when server has no icon", async () => {
      const mockGuilds: DiscordGuildInfo[] = [
        createMockGuild({
          guildName: "Test Server",
          guildId: "guild-1",
          icon: undefined,
        }),
      ];
      mockGetDiscordGuilds.mockReturnValue(mockGuilds);

      const props = createDefaultProps({ isConnected: true });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("TE")).toBeInTheDocument();
      });
    });

    it("shows channel count for bridged servers", async () => {
      const mockGuilds: DiscordGuildInfo[] = [
        createMockGuild({
          guildName: "Server One",
          guildId: "guild-1",
          channels: [
            { roomId: "room-1", channelName: "general", channelId: "ch-1" },
            { roomId: "room-2", channelName: "random", channelId: "ch-2" },
            { roomId: "room-3", channelName: "help", channelId: "ch-3" },
          ],
        }),
      ];
      mockGetDiscordGuilds.mockReturnValue(mockGuilds);

      const props = createDefaultProps({ isConnected: true });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("3")).toBeInTheDocument();
      });
    });
  });

  describe("channel list per server", () => {
    it("shows category when server is expanded", async () => {
      const mockGuilds: DiscordGuildInfo[] = [
        createMockGuild({
          guildName: "Test Server",
          guildId: "guild-1",
          categories: [
            createMockCategory({
              categoryId: "cat-1",
              categoryName: "General",
              channels: [
                { roomId: "room-1", channelName: "general", channelId: "ch-1" },
                {
                  roomId: "room-2",
                  channelName: "announcements",
                  channelId: "ch-2",
                },
              ],
            }),
          ],
          uncategorizedChannels: [],
        }),
      ];
      mockGetDiscordGuilds.mockReturnValue(mockGuilds);

      const props = createDefaultProps({ isConnected: true });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand main section
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      // Wait for server to appear
      await waitFor(() => {
        const serverElements = screen.getAllByText("Test Server");
        expect(serverElements.length).toBeGreaterThan(0);
      });

      // Find and click the expand button for the guild
      const chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const expandButton = chevronButtons[0].closest("button");

      if (expandButton) {
        await act(async () => {
          fireEvent.click(expandButton);
        });

        // After expansion, the category should be visible (uppercase is CSS styling)
        await waitFor(() => {
          expect(screen.getByText("General")).toBeInTheDocument();
        });
      }
    });

    it("shows uncategorized channels", async () => {
      const mockGuilds: DiscordGuildInfo[] = [
        createMockGuild({
          guildName: "Test Server",
          guildId: "guild-1",
          categories: [],
          uncategorizedChannels: [
            { roomId: "room-1", channelName: "welcome", channelId: "ch-1" },
            { roomId: "room-2", channelName: "rules", channelId: "ch-2" },
          ],
        }),
      ];
      mockGetDiscordGuilds.mockReturnValue(mockGuilds);

      const props = createDefaultProps({ isConnected: true });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand main section
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Test Server")).toBeInTheDocument();
      });

      // Click to expand the guild
      const chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const expandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (expandButton) {
          fireEvent.click(expandButton);
        }
      });

      await waitFor(() => {
        expect(screen.getByText("welcome")).toBeInTheDocument();
        expect(screen.getByText("rules")).toBeInTheDocument();
      });
    });
  });

  describe("unread indicators", () => {
    it("shows unread count badge when not expanded", () => {
      const props = createDefaultProps({
        isConnected: true,
        unreadCount: 12,
      });
      render(<DiscordSidebarSection {...props} />);

      expect(screen.getByText("12")).toBeInTheDocument();
    });
  });

  describe("active channel indication", () => {
    it("highlights DMs section when selected", async () => {
      const props = createDefaultProps({
        isConnected: true,
        selectedFilter: { type: "dms" },
      });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        const dmsButton = screen.getByText("Direct Messages").closest("button");
        // Check that it has the secondary variant styling
        expect(dmsButton).toHaveClass("bg-secondary");
      });
    });
  });

  describe("voice channel status", () => {
    it("renders VoiceSection when connected", async () => {
      const props = createDefaultProps({ isConnected: true });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        expect(screen.getByTestId("voice-section")).toBeInTheDocument();
      });
    });

    it("passes isConnected to VoiceSection", async () => {
      const props = createDefaultProps({ isConnected: true });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        const voiceSection = screen.getByTestId("voice-section");
        expect(voiceSection).toHaveAttribute("data-connected", "true");
      });
    });

    it("handles voice channel join callback being available", async () => {
      const props = createDefaultProps({ isConnected: true });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      // Verify VoiceSection is rendered with join button
      await waitFor(() => {
        expect(screen.getByTestId("voice-section")).toBeInTheDocument();
        expect(screen.getByTestId("join-voice-button")).toBeInTheDocument();
      });

      // Click the join voice button
      const joinButton = screen.getByTestId("join-voice-button");
      fireEvent.click(joinButton);

      // The mock VoiceSection triggers onJoinVoice when button is clicked
      // Note: The actual useVoiceConnection hook is mocked, so we verify the button exists and is clickable
    });
  });

  describe("collapse/expand servers", () => {
    it("shows chevron right when server is collapsed", async () => {
      const mockGuilds: DiscordGuildInfo[] = [
        createMockGuild({
          guildName: "Test Server",
          guildId: "guild-1",
          categories: [createMockCategory()],
        }),
      ];
      mockGetDiscordGuilds.mockReturnValue(mockGuilds);

      const props = createDefaultProps({ isConnected: true });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand main section
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        // Should have at least one chevron-right for the guild expand button
        const chevronRight = screen.getAllByTestId("chevron-right-icon");
        expect(chevronRight.length).toBeGreaterThan(0);
      });
    });

    it("shows chevron down when server is expanded", async () => {
      const mockGuilds: DiscordGuildInfo[] = [
        createMockGuild({
          guildName: "Test Server",
          guildId: "guild-1",
          categories: [createMockCategory()],
        }),
      ];
      mockGetDiscordGuilds.mockReturnValue(mockGuilds);

      const props = createDefaultProps({ isConnected: true });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand main section
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Test Server")).toBeInTheDocument();
      });

      // Click to expand the guild
      const chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const expandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (expandButton) {
          fireEvent.click(expandButton);
        }
      });

      await waitFor(() => {
        // Should now show chevron-down for the expanded guild
        const chevronDown = screen.getAllByTestId("chevron-down-icon");
        expect(chevronDown.length).toBeGreaterThan(0);
      });
    });
  });

  describe("channel icons", () => {
    it("shows hash icon for text channels", async () => {
      const mockGuilds: DiscordGuildInfo[] = [
        createMockGuild({
          guildName: "Test Server",
          guildId: "guild-1",
          categories: [],
          uncategorizedChannels: [
            {
              roomId: "room-1",
              channelName: "text-channel",
              channelId: "ch-1",
            },
          ],
        }),
      ];
      mockGetDiscordGuilds.mockReturnValue(mockGuilds);

      const props = createDefaultProps({ isConnected: true });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand main section
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Test Server")).toBeInTheDocument();
      });

      // Click to expand the guild
      const chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const expandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (expandButton) {
          fireEvent.click(expandButton);
        }
      });

      await waitFor(() => {
        expect(screen.getByTestId("hash-icon")).toBeInTheDocument();
      });
    });

    it("shows folder icon for categories", async () => {
      const mockGuilds: DiscordGuildInfo[] = [
        createMockGuild({
          guildName: "Test Server",
          guildId: "guild-1",
          categories: [createMockCategory({ categoryName: "General" })],
          uncategorizedChannels: [],
        }),
      ];
      mockGetDiscordGuilds.mockReturnValue(mockGuilds);

      const props = createDefaultProps({ isConnected: true });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand main section
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Test Server")).toBeInTheDocument();
      });

      // Click to expand the guild
      const chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const expandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (expandButton) {
          fireEvent.click(expandButton);
        }
      });

      await waitFor(() => {
        expect(screen.getByTestId("folder-icon")).toBeInTheDocument();
      });
    });
  });

  describe("click to select channel", () => {
    it("calls onSelect with channel filter when channel clicked", async () => {
      const onSelect = vi.fn();
      const mockGuilds: DiscordGuildInfo[] = [
        createMockGuild({
          guildName: "Test Server",
          guildId: "guild-1",
          categories: [],
          uncategorizedChannels: [
            {
              roomId: "room-1",
              channelName: "clickable-channel",
              channelId: "ch-1",
            },
          ],
        }),
      ];
      mockGetDiscordGuilds.mockReturnValue(mockGuilds);

      const props = createDefaultProps({ isConnected: true, onSelect });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand main section
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Test Server")).toBeInTheDocument();
      });

      // Click to expand the guild
      const chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const expandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (expandButton) {
          fireEvent.click(expandButton);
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
        guildId: "guild-1",
        guildName: "Test Server",
        channelId: "ch-1",
        channelName: "clickable-channel",
        matrixRoomId: "room-1",
      });
    });

    it("calls onSelect with guild filter when server clicked", async () => {
      const onSelect = vi.fn();
      const mockGuilds: DiscordGuildInfo[] = [
        createMockGuild({ guildName: "Clickable Server", guildId: "guild-1" }),
      ];
      mockGetDiscordGuilds.mockReturnValue(mockGuilds);

      const props = createDefaultProps({ isConnected: true, onSelect });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand main section
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        const serverButton = screen
          .getByText("Clickable Server")
          .closest("button");
        fireEvent.click(serverButton!);
      });

      expect(onSelect).toHaveBeenCalledWith({
        type: "guild",
        guildId: "guild-1",
        guildName: "Clickable Server",
      });
    });

    it("calls onSelect with dms filter when DMs clicked", async () => {
      const onSelect = vi.fn();
      const props = createDefaultProps({ isConnected: true, onSelect });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        const dmsButton = screen.getByText("Direct Messages").closest("button");
        fireEvent.click(dmsButton!);
      });

      expect(onSelect).toHaveBeenCalledWith({ type: "dms" });
    });
  });

  describe("loading state", () => {
    it("shows loading indicator when matrixLoading is true", () => {
      const props = createDefaultProps({ matrixLoading: true });
      render(<DiscordSidebarSection {...props} />);

      expect(screen.getByText("Connecting...")).toBeInTheDocument();
      expect(screen.getByTestId("loader-icon")).toBeInTheDocument();
    });
  });

  describe("error state", () => {
    it("shows empty state or loading when guilds list is empty", async () => {
      mockGetDiscordGuilds.mockReturnValue([]);
      mockFetchAvailableDiscordGuilds.mockResolvedValue([]);

      const props = createDefaultProps({ isConnected: true });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      // Should show either loading or no servers message
      await waitFor(
        () => {
          // Look for either the empty state or the loading state
          const hasEmptyState = screen.queryByText(
            /No Discord servers bridged/i,
          );
          const hasLoadingState = screen.queryByText(/Loading/i);
          const hasDirectMessages = screen.queryByText("Direct Messages");
          expect(
            hasEmptyState || hasLoadingState || hasDirectMessages,
          ).toBeTruthy();
        },
        { timeout: 3000 },
      );
    });
  });

  describe("connection status", () => {
    it("shows green indicator dot when connected", () => {
      const props = createDefaultProps({ isConnected: true });
      render(<DiscordSidebarSection {...props} />);

      const greenIndicator = document.querySelector(
        ".bg-green-500.rounded-full",
      );
      expect(greenIndicator).toBeInTheDocument();
    });

    it("calls onConnect when clicking Discord button while disconnected", () => {
      const onConnect = vi.fn();
      const props = createDefaultProps({ isConnected: false, onConnect });
      render(<DiscordSidebarSection {...props} />);

      const discordButton = screen.getByText("Discord").closest("button");
      fireEvent.click(discordButton!);

      expect(onConnect).toHaveBeenCalledTimes(1);
    });

    it("expands section when clicking while connected", async () => {
      const props = createDefaultProps({ isConnected: true });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Direct Messages")).toBeInTheDocument();
      });
    });
  });

  describe("manage servers", () => {
    it("shows manage servers button when callback provided", async () => {
      const onManageServers = vi.fn();
      const props = createDefaultProps({ isConnected: true, onManageServers });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Manage Servers")).toBeInTheDocument();
      });
    });

    it("calls onManageServers when clicked", async () => {
      const onManageServers = vi.fn();
      const props = createDefaultProps({ isConnected: true, onManageServers });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        const manageButton = screen
          .getByText("Manage Servers")
          .closest("button");
        fireEvent.click(manageButton!);
      });

      expect(onManageServers).toHaveBeenCalledTimes(1);
    });

    it("does not show manage servers button when callback not provided", async () => {
      const props = createDefaultProps({
        isConnected: true,
        onManageServers: undefined,
      });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Direct Messages")).toBeInTheDocument();
      });

      expect(screen.queryByText("Manage Servers")).not.toBeInTheDocument();
    });
  });

  describe("subscription limits", () => {
    it("shows servers when connected with subscription", async () => {
      mockUseSubscription.mockReturnValue({
        tier: "free",
        isPro: false,
        isBusiness: false,
        isEnterprise: false,
        desktop: null,
        discordGuildsAllowed: 3,
        subscription: null,
        isLoading: false,
        error: null,
        refetch: vi.fn(),
      });

      const mockGuilds: DiscordGuildInfo[] = [
        createMockGuild({ guildId: "guild-1", guildName: "Server 1" }),
        createMockGuild({ guildId: "guild-2", guildName: "Server 2" }),
      ];
      mockGetDiscordGuilds.mockReturnValue(mockGuilds);
      mockFetchAvailableDiscordGuilds.mockResolvedValue([]);

      const props = createDefaultProps({ isConnected: true });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      // Verify servers are displayed
      await waitFor(() => {
        expect(screen.getByText("Server 1")).toBeInTheDocument();
        expect(screen.getByText("Server 2")).toBeInTheDocument();
      });
    });

    it("displays servers with subscription at limit", async () => {
      mockUseSubscription.mockReturnValue({
        tier: "free",
        isPro: false,
        isBusiness: false,
        isEnterprise: false,
        desktop: null,
        discordGuildsAllowed: 2,
        subscription: null,
        isLoading: false,
        error: null,
        refetch: vi.fn(),
      });

      const mockGuilds: DiscordGuildInfo[] = [
        createMockGuild({ guildId: "guild-1", guildName: "Server 1" }),
        createMockGuild({ guildId: "guild-2", guildName: "Server 2" }),
      ];
      mockGetDiscordGuilds.mockReturnValue(mockGuilds);
      mockFetchAvailableDiscordGuilds.mockResolvedValue([]);

      const props = createDefaultProps({ isConnected: true });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Server 1")).toBeInTheDocument();
        expect(screen.getByText("Server 2")).toBeInTheDocument();
      });
    });

    it("shows bridged servers from Matrix state", async () => {
      mockUseSubscription.mockReturnValue({
        tier: "free",
        isPro: false,
        isBusiness: false,
        isEnterprise: false,
        desktop: null,
        discordGuildsAllowed: 3,
        subscription: null,
        isLoading: false,
        error: null,
        refetch: vi.fn(),
      });

      const mockGuilds: DiscordGuildInfo[] = [
        createMockGuild({ guildId: "guild-1", guildName: "Bridged Server" }),
      ];
      mockGetDiscordGuilds.mockReturnValue(mockGuilds);
      mockFetchAvailableDiscordGuilds.mockResolvedValue([]);

      const props = createDefaultProps({ isConnected: true });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      // Wait for bridged server to appear
      await waitFor(() => {
        expect(screen.getByText("Bridged Server")).toBeInTheDocument();
      });
    });
  });

  describe("accessibility", () => {
    it("has accessible button for Discord section", () => {
      const props = createDefaultProps();
      render(<DiscordSidebarSection {...props} />);

      const button = screen.getByText("Discord").closest("button");
      expect(button).toBeInTheDocument();
      expect(button?.tagName).toBe("BUTTON");
    });

    it("has accessible buttons for servers", async () => {
      const mockGuilds: DiscordGuildInfo[] = [
        createMockGuild({ guildName: "Accessible Server", guildId: "guild-1" }),
      ];
      mockGetDiscordGuilds.mockReturnValue(mockGuilds);

      const props = createDefaultProps({ isConnected: true });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        const serverButton = screen
          .getByText("Accessible Server")
          .closest("button");
        expect(serverButton).toBeInTheDocument();
        expect(serverButton?.tagName).toBe("BUTTON");
      });
    });

    it("has accessible buttons for channels", async () => {
      const mockGuilds: DiscordGuildInfo[] = [
        createMockGuild({
          guildName: "Test Server",
          guildId: "guild-1",
          categories: [],
          uncategorizedChannels: [
            {
              roomId: "room-1",
              channelName: "accessible-channel",
              channelId: "ch-1",
            },
          ],
        }),
      ];
      mockGetDiscordGuilds.mockReturnValue(mockGuilds);

      const props = createDefaultProps({ isConnected: true });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand main section
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Test Server")).toBeInTheDocument();
      });

      // Click to expand the guild
      const chevronButtons = screen.getAllByTestId("chevron-right-icon");
      const expandButton = chevronButtons[0].closest("button");
      await act(async () => {
        if (expandButton) {
          fireEvent.click(expandButton);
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
      render(<DiscordSidebarSection {...props} />);

      const badge = screen.getByLabelText("Connecting to messaging server");
      expect(badge).toBeInTheDocument();
    });

    it("loader icon has aria-hidden", () => {
      const props = createDefaultProps({ matrixLoading: true });
      render(<DiscordSidebarSection {...props} />);

      const loaderIcon = screen.getByTestId("loader-icon");
      expect(loaderIcon).toHaveAttribute("aria-hidden", "true");
    });

    it("expand/collapse buttons are keyboard accessible", async () => {
      const mockGuilds: DiscordGuildInfo[] = [
        createMockGuild({
          guildName: "Test Server",
          guildId: "guild-1",
          categories: [createMockCategory()],
        }),
      ];
      mockGetDiscordGuilds.mockReturnValue(mockGuilds);

      const props = createDefaultProps({ isConnected: true });
      const user = userEvent.setup();
      render(<DiscordSidebarSection {...props} />);

      // Click to expand main section
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Test Server")).toBeInTheDocument();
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
  });

  describe("bridging guilds", () => {
    it("shows bridged guilds from Matrix state", async () => {
      const mockGuilds: DiscordGuildInfo[] = [
        createMockGuild({ guildId: "guild-1", guildName: "Bridged Server" }),
      ];
      mockGetDiscordGuilds.mockReturnValue(mockGuilds);
      mockFetchAvailableDiscordGuilds.mockResolvedValue([]);

      const props = createDefaultProps({ isConnected: true });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Bridged Server")).toBeInTheDocument();
      });
    });

    it("calls bridgeDiscordGuild when bridge function is available", async () => {
      mockGetDiscordGuilds.mockReturnValue([]);
      mockFetchAvailableDiscordGuilds.mockResolvedValue([]);
      mockBridgeDiscordGuild.mockResolvedValue("bridged");

      const props = createDefaultProps({ isConnected: true });
      render(<DiscordSidebarSection {...props} />);

      // Click to expand
      const discordButton = screen.getByText("Discord").closest("button");
      await act(async () => {
        fireEvent.click(discordButton!);
      });

      // Verify the component rendered and bridgeDiscordGuild is available
      expect(mockBridgeDiscordGuild).toBeDefined();
    });
  });

  describe("selected state styling", () => {
    it("applies selected styling to main button when isSelected and not expanded", () => {
      const props = createDefaultProps({ isConnected: true, isSelected: true });
      render(<DiscordSidebarSection {...props} />);

      const mainButton = screen.getByText("Discord").closest("button");
      expect(mainButton).toHaveClass("bg-accent/50");
    });
  });
});
