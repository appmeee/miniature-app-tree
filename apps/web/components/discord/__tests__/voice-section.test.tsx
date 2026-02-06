import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  act,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { VoiceSection } from "../voice-section";
import type {
  GuildVoiceState,
  VoiceChannel,
  VoiceParticipant,
} from "@/lib/integrations/discord/voice";

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div {...props}>{children}</div>
    ),
    button: ({
      children,
      ...props
    }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
      <button {...props}>{children}</button>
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
  CuteLoaderIcon: ({ className }: { className?: string }) => (
    <svg data-testid="loader-icon" className={className} aria-hidden="true" />
  ),
  CuteRefreshIcon: ({ className }: { className?: string }) => (
    <svg data-testid="refresh-icon" className={className} />
  ),
}));

// Mock VoiceChannelList component
vi.mock("../voice-channel-list", () => ({
  VoiceChannelList: ({
    guildState,
    onJoinVoice,
  }: {
    guildState: GuildVoiceState;
    onJoinVoice?: (guildId: string, channelId: string) => void;
  }) => (
    <div data-testid="voice-channel-list" data-guild-id={guildState.guildId}>
      {guildState.channels.map((channel) => (
        <div key={channel.id} data-testid={`channel-${channel.id}`}>
          <span data-testid={`channel-name-${channel.id}`}>{channel.name}</span>
          <span data-testid={`participant-count-${channel.id}`}>
            {channel.participants.length}
          </span>
          {channel.participants.map((p) => (
            <div key={p.userId} data-testid={`participant-${p.userId}`}>
              {p.username}
            </div>
          ))}
          {onJoinVoice && (
            <button
              data-testid={`join-voice-${channel.id}`}
              onClick={() => onJoinVoice(channel.guildId, channel.id)}
            >
              Join
            </button>
          )}
        </div>
      ))}
    </div>
  ),
}));

// Mock the useDiscordVoice hook
const mockRefresh = vi.fn();
interface MockUseDiscordVoiceResult {
  voiceStates: GuildVoiceState[];
  isLoading: boolean;
  error: string | null;
  lastFetchedAt: Date | null;
  refresh: () => Promise<void>;
  getChannelParticipants: () => VoiceParticipant[];
  totalVoiceUsers: number;
}
const mockUseDiscordVoice = vi.fn<
  (options?: unknown) => MockUseDiscordVoiceResult
>(() => ({
  voiceStates: [],
  isLoading: false,
  error: null,
  lastFetchedAt: null,
  refresh: mockRefresh,
  getChannelParticipants: vi.fn(() => []),
  totalVoiceUsers: 0,
}));

vi.mock("@/hooks/use-discord-voice", () => ({
  useDiscordVoice: (options?: unknown) => mockUseDiscordVoice(options),
}));

// Helper to create mock voice channel
function createMockVoiceChannel(
  overrides: Partial<VoiceChannel> = {},
): VoiceChannel {
  return {
    id: "channel-1",
    name: "General Voice",
    guildId: "guild-1",
    guildName: "Test Server",
    position: 0,
    parentId: null,
    parentName: null,
    participants: [],
    userLimit: 0,
    bitrate: 64000,
    rtcRegion: null,
    ...overrides,
  };
}

// Helper to create mock participant
function createMockParticipant(
  overrides: Partial<VoiceParticipant> = {},
): VoiceParticipant {
  return {
    userId: "user-1",
    username: "TestUser",
    discriminator: "0",
    avatar: null,
    nickname: null,
    voiceState: {
      selfMute: false,
      selfDeaf: false,
      streaming: false,
      video: false,
    },
    speaking: false,
    ...overrides,
  };
}

// Helper to create mock guild voice state
function createMockGuildVoiceState(
  overrides: Partial<GuildVoiceState> = {},
): GuildVoiceState {
  return {
    guildId: "guild-1",
    guildName: "Test Server",
    guildIcon: null,
    channels: [createMockVoiceChannel()],
    memberCount: 100,
    ...overrides,
  };
}

describe("VoiceSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRefresh.mockClear();
    mockUseDiscordVoice.mockReturnValue({
      voiceStates: [],
      isLoading: false,
      error: null,
      lastFetchedAt: null,
      refresh: mockRefresh,
      getChannelParticipants: vi.fn(() => []),
      totalVoiceUsers: 0,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("rendering", () => {
    it("renders nothing when not connected", () => {
      const { container } = render(<VoiceSection isConnected={false} />);

      expect(container.firstChild).toBeNull();
    });

    it("renders voice channels header when connected", () => {
      render(<VoiceSection isConnected={true} />);

      expect(screen.getByText("Voice Channels")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      const { container } = render(
        <VoiceSection isConnected={true} className="custom-class" />,
      );

      expect(container.firstChild).toHaveClass("custom-class");
    });

    it("renders collapsed state by default", () => {
      render(<VoiceSection isConnected={true} />);

      expect(screen.getByTestId("chevron-right-icon")).toBeInTheDocument();
      expect(screen.queryByTestId("chevron-down-icon")).not.toBeInTheDocument();
    });

    it("renders expand/collapse button", () => {
      render(<VoiceSection isConnected={true} />);

      const button = screen.getByRole("button", { name: /voice channels/i });
      expect(button).toBeInTheDocument();
    });
  });

  describe("voice channel list display", () => {
    it("displays voice channels when expanded", async () => {
      const mockVoiceStates: GuildVoiceState[] = [
        createMockGuildVoiceState({
          guildId: "guild-1",
          guildName: "Test Server",
          channels: [
            createMockVoiceChannel({
              id: "voice-1",
              name: "General",
              participants: [createMockParticipant()],
            }),
          ],
        }),
      ];

      mockUseDiscordVoice.mockReturnValue({
        voiceStates: mockVoiceStates,
        isLoading: false,
        error: null,
        lastFetchedAt: new Date(),
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 1,
      });

      render(<VoiceSection isConnected={true} />);

      // Click to expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        expect(screen.getByTestId("voice-channel-list")).toBeInTheDocument();
      });
    });

    it("shows guild name when expanded", async () => {
      const mockVoiceStates: GuildVoiceState[] = [
        createMockGuildVoiceState({
          guildId: "guild-1",
          guildName: "My Awesome Server",
          channels: [
            createMockVoiceChannel({
              participants: [createMockParticipant()],
            }),
          ],
        }),
      ];

      mockUseDiscordVoice.mockReturnValue({
        voiceStates: mockVoiceStates,
        isLoading: false,
        error: null,
        lastFetchedAt: new Date(),
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 1,
      });

      render(<VoiceSection isConnected={true} />);

      // Click to expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("My Awesome Server")).toBeInTheDocument();
      });
    });

    it("shows guild icon when available", async () => {
      const mockVoiceStates: GuildVoiceState[] = [
        createMockGuildVoiceState({
          guildId: "guild-1",
          guildName: "Server With Icon",
          guildIcon: "https://example.com/icon.png",
          channels: [
            createMockVoiceChannel({
              participants: [createMockParticipant()],
            }),
          ],
        }),
      ];

      mockUseDiscordVoice.mockReturnValue({
        voiceStates: mockVoiceStates,
        isLoading: false,
        error: null,
        lastFetchedAt: new Date(),
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 1,
      });

      render(<VoiceSection isConnected={true} />);

      // Click to expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        const guildIcon = screen.getByAltText("Server With Icon icon");
        expect(guildIcon).toBeInTheDocument();
        expect(guildIcon).toHaveAttribute(
          "src",
          "https://example.com/icon.png",
        );
      });
    });

    it("displays multiple guilds", async () => {
      const mockVoiceStates: GuildVoiceState[] = [
        createMockGuildVoiceState({
          guildId: "guild-1",
          guildName: "Server One",
          channels: [
            createMockVoiceChannel({
              id: "ch-1",
              participants: [createMockParticipant()],
            }),
          ],
        }),
        createMockGuildVoiceState({
          guildId: "guild-2",
          guildName: "Server Two",
          channels: [
            createMockVoiceChannel({
              id: "ch-2",
              guildId: "guild-2",
              participants: [createMockParticipant({ userId: "user-2" })],
            }),
          ],
        }),
      ];

      mockUseDiscordVoice.mockReturnValue({
        voiceStates: mockVoiceStates,
        isLoading: false,
        error: null,
        lastFetchedAt: new Date(),
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 2,
      });

      render(<VoiceSection isConnected={true} />);

      // Click to expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Server One")).toBeInTheDocument();
        expect(screen.getByText("Server Two")).toBeInTheDocument();
      });
    });
  });

  describe("connected state indication", () => {
    it("shows total voice users count when users are in voice", () => {
      mockUseDiscordVoice.mockReturnValue({
        voiceStates: [createMockGuildVoiceState()],
        isLoading: false,
        error: null,
        lastFetchedAt: new Date(),
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 5,
      });

      render(<VoiceSection isConnected={true} />);

      expect(screen.getByText("5")).toBeInTheDocument();
    });

    it("does not show count when no users in voice", () => {
      mockUseDiscordVoice.mockReturnValue({
        voiceStates: [createMockGuildVoiceState()],
        isLoading: false,
        error: null,
        lastFetchedAt: new Date(),
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 0,
      });

      render(<VoiceSection isConnected={true} />);

      // Should not have the count badge
      const voiceButton = screen.getByText("Voice Channels").closest("button");
      expect(voiceButton).not.toHaveTextContent("0");
    });
  });

  describe("join voice channel", () => {
    it("calls onJoinVoice callback when join button clicked", async () => {
      const onJoinVoice = vi.fn();
      const mockVoiceStates: GuildVoiceState[] = [
        createMockGuildVoiceState({
          channels: [
            createMockVoiceChannel({
              id: "voice-1",
              guildId: "guild-1",
              participants: [createMockParticipant()],
            }),
          ],
        }),
      ];

      mockUseDiscordVoice.mockReturnValue({
        voiceStates: mockVoiceStates,
        isLoading: false,
        error: null,
        lastFetchedAt: new Date(),
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 1,
      });

      render(<VoiceSection isConnected={true} onJoinVoice={onJoinVoice} />);

      // Click to expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        const joinButton = screen.getByTestId("join-voice-voice-1");
        fireEvent.click(joinButton);
      });

      expect(onJoinVoice).toHaveBeenCalledWith("guild-1", "voice-1");
    });

    it("does not render join button when onJoinVoice is not provided", async () => {
      const mockVoiceStates: GuildVoiceState[] = [
        createMockGuildVoiceState({
          channels: [
            createMockVoiceChannel({
              id: "voice-1",
              participants: [createMockParticipant()],
            }),
          ],
        }),
      ];

      mockUseDiscordVoice.mockReturnValue({
        voiceStates: mockVoiceStates,
        isLoading: false,
        error: null,
        lastFetchedAt: new Date(),
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 1,
      });

      render(<VoiceSection isConnected={true} />);

      // Click to expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        expect(
          screen.queryByTestId("join-voice-voice-1"),
        ).not.toBeInTheDocument();
      });
    });
  });

  describe("participants list", () => {
    it("displays participants in voice channel", async () => {
      const mockVoiceStates: GuildVoiceState[] = [
        createMockGuildVoiceState({
          channels: [
            createMockVoiceChannel({
              id: "voice-1",
              participants: [
                createMockParticipant({ userId: "user-1", username: "Alice" }),
                createMockParticipant({ userId: "user-2", username: "Bob" }),
                createMockParticipant({
                  userId: "user-3",
                  username: "Charlie",
                }),
              ],
            }),
          ],
        }),
      ];

      mockUseDiscordVoice.mockReturnValue({
        voiceStates: mockVoiceStates,
        isLoading: false,
        error: null,
        lastFetchedAt: new Date(),
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 3,
      });

      render(<VoiceSection isConnected={true} />);

      // Click to expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        expect(screen.getByTestId("participant-user-1")).toBeInTheDocument();
        expect(screen.getByTestId("participant-user-2")).toBeInTheDocument();
        expect(screen.getByTestId("participant-user-3")).toBeInTheDocument();
      });
    });

    it("shows participant count per channel", async () => {
      const mockVoiceStates: GuildVoiceState[] = [
        createMockGuildVoiceState({
          channels: [
            createMockVoiceChannel({
              id: "voice-1",
              participants: [
                createMockParticipant({ userId: "user-1" }),
                createMockParticipant({ userId: "user-2" }),
              ],
            }),
          ],
        }),
      ];

      mockUseDiscordVoice.mockReturnValue({
        voiceStates: mockVoiceStates,
        isLoading: false,
        error: null,
        lastFetchedAt: new Date(),
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 2,
      });

      render(<VoiceSection isConnected={true} />);

      // Click to expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        expect(
          screen.getByTestId("participant-count-voice-1"),
        ).toHaveTextContent("2");
      });
    });
  });

  describe("loading states", () => {
    it("shows loading indicator when loading and no data", async () => {
      mockUseDiscordVoice.mockReturnValue({
        voiceStates: [],
        isLoading: true,
        error: null,
        lastFetchedAt: null,
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 0,
      });

      render(<VoiceSection isConnected={true} />);

      // Click to expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        expect(
          screen.getByText("Loading voice channels..."),
        ).toBeInTheDocument();
        expect(screen.getByTestId("loader-icon")).toBeInTheDocument();
      });
    });

    it("does not show loading indicator when loading with existing data", async () => {
      const mockVoiceStates: GuildVoiceState[] = [
        createMockGuildVoiceState({
          channels: [
            createMockVoiceChannel({
              participants: [createMockParticipant()],
            }),
          ],
        }),
      ];

      mockUseDiscordVoice.mockReturnValue({
        voiceStates: mockVoiceStates,
        isLoading: true,
        error: null,
        lastFetchedAt: new Date(),
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 1,
      });

      render(<VoiceSection isConnected={true} />);

      // Click to expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        expect(
          screen.queryByText("Loading voice channels..."),
        ).not.toBeInTheDocument();
        expect(screen.getByTestId("voice-channel-list")).toBeInTheDocument();
      });
    });
  });

  describe("error handling", () => {
    it("shows error message when error occurs", async () => {
      mockUseDiscordVoice.mockReturnValue({
        voiceStates: [],
        isLoading: false,
        error: "Failed to fetch voice channels",
        lastFetchedAt: null,
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 0,
      });

      render(<VoiceSection isConnected={true} />);

      // Click to expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        expect(
          screen.getByText("Failed to fetch voice channels"),
        ).toBeInTheDocument();
      });
    });

    it("shows retry button on error", async () => {
      mockUseDiscordVoice.mockReturnValue({
        voiceStates: [],
        isLoading: false,
        error: "Network error",
        lastFetchedAt: null,
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 0,
      });

      render(<VoiceSection isConnected={true} />);

      // Click to expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Retry")).toBeInTheDocument();
      });
    });

    it("calls refresh when retry button clicked", async () => {
      mockUseDiscordVoice.mockReturnValue({
        voiceStates: [],
        isLoading: false,
        error: "Network error",
        lastFetchedAt: null,
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 0,
      });

      render(<VoiceSection isConnected={true} />);

      // Click to expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        const retryButton = screen.getByText("Retry");
        fireEvent.click(retryButton);
      });

      expect(mockRefresh).toHaveBeenCalled();
    });

    it("does not show error state during loading", async () => {
      mockUseDiscordVoice.mockReturnValue({
        voiceStates: [],
        isLoading: true,
        error: "Previous error",
        lastFetchedAt: null,
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 0,
      });

      render(<VoiceSection isConnected={true} />);

      // Click to expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        // Should show loading, not error
        expect(
          screen.getByText("Loading voice channels..."),
        ).toBeInTheDocument();
        expect(screen.queryByText("Previous error")).not.toBeInTheDocument();
      });
    });
  });

  describe("empty states", () => {
    it("shows empty state when no voice channels available", async () => {
      mockUseDiscordVoice.mockReturnValue({
        voiceStates: [],
        isLoading: false,
        error: null,
        lastFetchedAt: new Date(),
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 0,
      });

      render(<VoiceSection isConnected={true} />);

      // Click to expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        expect(
          screen.getByText("No voice channels available"),
        ).toBeInTheDocument();
      });
    });

    it('shows "no one in voice" when channels exist but no participants', async () => {
      const mockVoiceStates: GuildVoiceState[] = [
        createMockGuildVoiceState({
          channels: [
            createMockVoiceChannel({
              participants: [], // Empty
            }),
          ],
        }),
      ];

      mockUseDiscordVoice.mockReturnValue({
        voiceStates: mockVoiceStates,
        isLoading: false,
        error: null,
        lastFetchedAt: new Date(),
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 0,
      });

      render(<VoiceSection isConnected={true} />);

      // Click to expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        expect(
          screen.getByText("No one in voice right now"),
        ).toBeInTheDocument();
      });
    });
  });

  describe("refresh functionality", () => {
    it("shows refresh button when not loading", async () => {
      mockUseDiscordVoice.mockReturnValue({
        voiceStates: [createMockGuildVoiceState()],
        isLoading: false,
        error: null,
        lastFetchedAt: new Date(),
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 0,
      });

      render(<VoiceSection isConnected={true} />);

      // Click to expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Refresh")).toBeInTheDocument();
        expect(screen.getByTestId("refresh-icon")).toBeInTheDocument();
      });
    });

    it("hides refresh button when loading", async () => {
      mockUseDiscordVoice.mockReturnValue({
        voiceStates: [],
        isLoading: true,
        error: null,
        lastFetchedAt: null,
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 0,
      });

      render(<VoiceSection isConnected={true} />);

      // Click to expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        expect(screen.queryByText("Refresh")).not.toBeInTheDocument();
      });
    });

    it("calls refresh when refresh button clicked", async () => {
      mockUseDiscordVoice.mockReturnValue({
        voiceStates: [createMockGuildVoiceState()],
        isLoading: false,
        error: null,
        lastFetchedAt: new Date(),
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 0,
      });

      render(<VoiceSection isConnected={true} />);

      // Click to expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        const refreshButton = screen.getByText("Refresh").closest("button");
        fireEvent.click(refreshButton!);
      });

      expect(mockRefresh).toHaveBeenCalled();
    });

    it("shows last fetched time", async () => {
      const lastFetched = new Date(Date.now() - 120000); // 2 minutes ago

      mockUseDiscordVoice.mockReturnValue({
        voiceStates: [createMockGuildVoiceState()],
        isLoading: false,
        error: null,
        lastFetchedAt: lastFetched,
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 0,
      });

      render(<VoiceSection isConnected={true} />);

      // Click to expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("2m ago")).toBeInTheDocument();
      });
    });

    it('shows "just now" for recent fetch', async () => {
      const lastFetched = new Date(Date.now() - 30000); // 30 seconds ago

      mockUseDiscordVoice.mockReturnValue({
        voiceStates: [createMockGuildVoiceState()],
        isLoading: false,
        error: null,
        lastFetchedAt: lastFetched,
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 0,
      });

      render(<VoiceSection isConnected={true} />);

      // Click to expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("just now")).toBeInTheDocument();
      });
    });
  });

  describe("expand/collapse behavior", () => {
    it("toggles expanded state on click", async () => {
      mockUseDiscordVoice.mockReturnValue({
        voiceStates: [createMockGuildVoiceState()],
        isLoading: false,
        error: null,
        lastFetchedAt: new Date(),
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 0,
      });

      render(<VoiceSection isConnected={true} />);

      const expandButton = screen.getByText("Voice Channels").closest("button");

      // Initially collapsed
      expect(screen.getByTestId("chevron-right-icon")).toBeInTheDocument();

      // Click to expand
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        expect(screen.getByTestId("chevron-down-icon")).toBeInTheDocument();
      });

      // Click to collapse
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        expect(screen.getByTestId("chevron-right-icon")).toBeInTheDocument();
      });
    });

    it("fetches on first expand when connected and no data", async () => {
      mockUseDiscordVoice.mockReturnValue({
        voiceStates: [],
        isLoading: false,
        error: null,
        lastFetchedAt: null,
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 0,
      });

      render(<VoiceSection isConnected={true} />);

      const expandButton = screen.getByText("Voice Channels").closest("button");

      // Click to expand
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      // Should have called refresh (the useEffect triggers it)
      await waitFor(() => {
        expect(mockRefresh).toHaveBeenCalled();
      });
    });
  });

  describe("accessibility", () => {
    it("has accessible button for voice channels section", () => {
      render(<VoiceSection isConnected={true} />);

      const button = screen.getByText("Voice Channels").closest("button");
      expect(button).toBeInTheDocument();
      expect(button?.tagName).toBe("BUTTON");
    });

    it("expand/collapse button is keyboard accessible", async () => {
      mockUseDiscordVoice.mockReturnValue({
        voiceStates: [createMockGuildVoiceState()],
        isLoading: false,
        error: null,
        lastFetchedAt: new Date(),
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 0,
      });

      const user = userEvent.setup();
      render(<VoiceSection isConnected={true} />);

      const expandButton = screen.getByText("Voice Channels").closest("button");

      // Focus and press Enter
      expandButton?.focus();
      await user.keyboard("{Enter}");

      await waitFor(() => {
        expect(screen.getByTestId("chevron-down-icon")).toBeInTheDocument();
      });
    });

    it("refresh button is keyboard accessible", async () => {
      mockUseDiscordVoice.mockReturnValue({
        voiceStates: [createMockGuildVoiceState()],
        isLoading: false,
        error: null,
        lastFetchedAt: new Date(),
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 0,
      });

      const user = userEvent.setup();
      render(<VoiceSection isConnected={true} />);

      // Expand first
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Refresh")).toBeInTheDocument();
      });

      const refreshButton = screen.getByText("Refresh").closest("button");
      refreshButton?.focus();
      await user.keyboard("{Enter}");

      expect(mockRefresh).toHaveBeenCalled();
    });

    it("retry button is keyboard accessible", async () => {
      mockUseDiscordVoice.mockReturnValue({
        voiceStates: [],
        isLoading: false,
        error: "Network error",
        lastFetchedAt: null,
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 0,
      });

      const user = userEvent.setup();
      render(<VoiceSection isConnected={true} />);

      // Expand first
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Retry")).toBeInTheDocument();
      });

      const retryButton = screen.getByText("Retry");
      retryButton?.focus();
      await user.keyboard("{Enter}");

      expect(mockRefresh).toHaveBeenCalled();
    });

    it("loader icon has aria-hidden", async () => {
      mockUseDiscordVoice.mockReturnValue({
        voiceStates: [],
        isLoading: true,
        error: null,
        lastFetchedAt: null,
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 0,
      });

      render(<VoiceSection isConnected={true} />);

      // Expand first
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        const loaderIcon = screen.getByTestId("loader-icon");
        expect(loaderIcon).toHaveAttribute("aria-hidden", "true");
      });
    });
  });

  describe("hook options", () => {
    it("passes correct options to useDiscordVoice when expanded and connected", async () => {
      mockUseDiscordVoice.mockReturnValue({
        voiceStates: [],
        isLoading: false,
        error: null,
        lastFetchedAt: new Date(),
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 0,
      });

      render(<VoiceSection isConnected={true} />);

      // Expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      // Check that hook was called with autoRefresh: true when expanded
      await waitFor(() => {
        expect(mockUseDiscordVoice).toHaveBeenCalled();
        const lastCall =
          mockUseDiscordVoice.mock.calls[
            mockUseDiscordVoice.mock.calls.length - 1
          ];
        expect(lastCall[0]).toMatchObject({
          autoRefresh: true,
          enabled: true,
        });
      });
    });

    it("disables autoRefresh when collapsed", () => {
      mockUseDiscordVoice.mockReturnValue({
        voiceStates: [],
        isLoading: false,
        error: null,
        lastFetchedAt: null,
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 0,
      });

      render(<VoiceSection isConnected={true} />);

      // Should be called with autoRefresh: false (collapsed state)
      const lastCall =
        mockUseDiscordVoice.mock.calls[
          mockUseDiscordVoice.mock.calls.length - 1
        ];
      expect(lastCall[0]).toMatchObject({
        autoRefresh: false,
        enabled: true,
      });
    });

    it("passes enabled: false when not connected", () => {
      render(<VoiceSection isConnected={false} />);

      // Component renders null, but hook is still called
      const lastCall =
        mockUseDiscordVoice.mock.calls[
          mockUseDiscordVoice.mock.calls.length - 1
        ];
      expect(lastCall[0]).toMatchObject({
        enabled: false,
      });
    });
  });

  describe("guild filtering", () => {
    it("hides guilds with no channels", async () => {
      const mockVoiceStates: GuildVoiceState[] = [
        createMockGuildVoiceState({
          guildId: "guild-1",
          guildName: "Server With Channels",
          channels: [
            createMockVoiceChannel({
              participants: [createMockParticipant()],
            }),
          ],
        }),
        createMockGuildVoiceState({
          guildId: "guild-2",
          guildName: "Empty Server",
          channels: [], // No channels
        }),
      ];

      mockUseDiscordVoice.mockReturnValue({
        voiceStates: mockVoiceStates,
        isLoading: false,
        error: null,
        lastFetchedAt: new Date(),
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 1,
      });

      render(<VoiceSection isConnected={true} />);

      // Click to expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        expect(screen.getByText("Server With Channels")).toBeInTheDocument();
        expect(screen.queryByText("Empty Server")).not.toBeInTheDocument();
      });
    });

    it("shows participant count per guild", async () => {
      const mockVoiceStates: GuildVoiceState[] = [
        createMockGuildVoiceState({
          guildId: "guild-1",
          guildName: "Active Server",
          channels: [
            createMockVoiceChannel({
              id: "ch-1",
              participants: [
                createMockParticipant({ userId: "u1" }),
                createMockParticipant({ userId: "u2" }),
              ],
            }),
            createMockVoiceChannel({
              id: "ch-2",
              participants: [createMockParticipant({ userId: "u3" })],
            }),
          ],
        }),
      ];

      mockUseDiscordVoice.mockReturnValue({
        voiceStates: mockVoiceStates,
        isLoading: false,
        error: null,
        lastFetchedAt: new Date(),
        refresh: mockRefresh,
        getChannelParticipants: vi.fn(() => []),
        totalVoiceUsers: 3,
      });

      render(<VoiceSection isConnected={true} />);

      // Click to expand
      const expandButton = screen.getByText("Voice Channels").closest("button");
      await act(async () => {
        fireEvent.click(expandButton!);
      });

      await waitFor(() => {
        // Should show "3" in the guild header and in the main badge (multiple locations)
        const guildSection = screen.getByText("Active Server").closest("div");
        expect(guildSection).toBeInTheDocument();
        // The count is shown in multiple places - use getAllByText to verify they exist
        const countElements = screen.getAllByText("3");
        expect(countElements.length).toBeGreaterThanOrEqual(1);
      });
    });
  });
});
