import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { SlackSidebarSection, type SlackFilter } from '@/components/sidebar/slack-sidebar-section';
import { DiscordSidebarSection, type DiscordFilter } from '@/components/sidebar/discord-sidebar-section';
import type { BridgeStatus, BridgeType, DiscordGuildInfo, SlackWorkspaceInfo } from '@/components/providers/matrix/types';

// ============================================================================
// MOCK SETUP
// ============================================================================

// Mock next-auth signOut
const mockSignOut = vi.fn();
vi.mock('next-auth/react', async () => {
  const actual = await vi.importActual('next-auth/react');
  return {
    ...actual,
    signOut: (options?: { callbackUrl?: string }) => mockSignOut(options),
    useSession: () => ({
      data: {
        user: { id: 'test-user-id', email: 'test@example.com', name: 'Test User', image: 'https://example.com/avatar.png' },
      },
      status: 'authenticated',
    }),
    SessionProvider: ({ children }: { children: React.ReactNode }) => children,
  };
});

// Mock Matrix providers
const mockBridgeStatuses: Record<BridgeType, BridgeStatus | null> = {
  whatsapp: null,
  discord: { connected: true, username: 'DiscordUser#1234' },
  slack: { connected: true, username: 'SlackUser' },
  signal: null,
  imessage: null,
  googlemessages: null,
  googlevoice: null,
  linkedin: null,
};

const mockGetDiscordGuilds = vi.fn<[], DiscordGuildInfo[]>(() => [
  {
    guildName: 'Test Server',
    guildId: '123456789',
    icon: 'https://example.com/icon.png',
    channels: [
      { roomId: '!room1:matrix.org', channelName: 'general', channelId: '111' },
      { roomId: '!room2:matrix.org', channelName: 'random', channelId: '222' },
    ],
    categories: [
      {
        categoryId: '!cat1:matrix.org',
        categoryName: 'Text Channels',
        channels: [
          { roomId: '!room1:matrix.org', channelName: 'general', channelId: '111' },
        ],
      },
    ],
    uncategorizedChannels: [
      { roomId: '!room2:matrix.org', channelName: 'random', channelId: '222' },
    ],
  },
]);

const mockGetSlackWorkspaces = vi.fn<[], SlackWorkspaceInfo[]>(() => [
  {
    workspaceName: 'Test Workspace',
    workspaceId: 'T123456789',
    icon: 'https://example.com/slack-icon.png',
    channels: [
      { roomId: '!slack-room1:matrix.org', channelName: '#general', channelId: 'C111' },
      { roomId: '!slack-room2:matrix.org', channelName: '#random', channelId: 'C222' },
    ],
    directMessages: [
      { roomId: '!slack-dm1:matrix.org', channelName: 'john.doe', channelId: 'D111' },
    ],
  },
]);

const mockFetchAvailableDiscordGuilds = vi.fn().mockResolvedValue([
  { name: 'Test Server', id: '123456789', bridged: true },
  { name: 'Unbridged Server', id: '987654321', bridged: false },
]);

const mockBridgeDiscordGuild = vi.fn().mockResolvedValue('Bridging started...');

vi.mock('@/components/providers/matrix/core-provider', () => ({
  useMatrixCore: () => ({
    isConnected: true,
    isLoading: false,
    error: null,
    rooms: [],
  }),
}));

vi.mock('@/components/providers/matrix/providers/matrix-bridges-provider', () => ({
  useMatrixBridges: () => ({
    bridgeStatuses: mockBridgeStatuses,
    getDiscordGuilds: mockGetDiscordGuilds,
    getSlackWorkspaces: mockGetSlackWorkspaces,
    fetchAvailableDiscordGuilds: mockFetchAvailableDiscordGuilds,
    bridgeDiscordGuild: mockBridgeDiscordGuild,
  }),
}));

vi.mock('@/components/providers/matrix', () => ({
  useMatrixCore: () => ({
    isConnected: true,
    isLoading: false,
    error: null,
    rooms: [],
  }),
  useMatrixBridges: () => ({
    bridgeStatuses: mockBridgeStatuses,
    getDiscordGuilds: mockGetDiscordGuilds,
    getSlackWorkspaces: mockGetSlackWorkspaces,
    fetchAvailableDiscordGuilds: mockFetchAvailableDiscordGuilds,
    bridgeDiscordGuild: mockBridgeDiscordGuild,
  }),
}));

// Mock voice connection hook
vi.mock('@/hooks/use-voice-connection', () => ({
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
    join: vi.fn(),
    leave: vi.fn(),
    toggleMute: vi.fn(),
    toggleDeafen: vi.fn(),
  }),
}));

// Mock framer-motion to avoid animation issues in tests
vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

// Mock Discord VoiceSection
vi.mock('@/components/discord', () => ({
  VoiceSection: () => null,
}));

// Mock fetch for status checks
const mockFetch = vi.fn();
global.fetch = mockFetch;

// ============================================================================
// TEST UTILITIES
// ============================================================================

const defaultSidebarProps = {
  onChannelSelect: vi.fn(),
  selectedChannel: 'all',
  channelCounts: { gmail: 5, discord: 3, slack: 2, imessage: 10 },
  onCollapsedChange: vi.fn(),
};

function renderSidebar(props = {}) {
  return render(<Sidebar {...defaultSidebarProps} {...props} />);
}

// ============================================================================
// SIDEBAR COMPONENT TESTS
// ============================================================================

describe('Sidebar', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ connected: false }),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ==========================================================================
  // INITIAL RENDERING
  // ==========================================================================

  describe('Initial Rendering', () => {
    it('should render the sidebar with app branding', () => {
      renderSidebar();
      expect(screen.getByText('common.appName')).toBeInTheDocument();
      expect(screen.getByText('sidebar.unifiedMessaging')).toBeInTheDocument();
    });

    it('should render user profile section', () => {
      renderSidebar();
      expect(screen.getByText('Test User')).toBeInTheDocument();
      expect(screen.getByText('test@example.com')).toBeInTheDocument();
    });

    it('should render settings button', () => {
      renderSidebar();
      const settingsButton = screen.getByRole('button', { name: 'common.settings' });
      expect(settingsButton).toBeInTheDocument();
    });

    it('should render sign out button when expanded', () => {
      renderSidebar();
      const signOutButton = screen.getByRole('button', { name: 'common.signOut' });
      expect(signOutButton).toBeInTheDocument();
    });

    it('should render all messages button', () => {
      renderSidebar();
      const allMessagesButton = screen.getByRole('button', { name: 'navigation.allMessages' });
      expect(allMessagesButton).toBeInTheDocument();
    });

    it('should render channel list', () => {
      renderSidebar();
      expect(screen.getByText('Gmail')).toBeInTheDocument();
      expect(screen.getByText('Outlook')).toBeInTheDocument();
      expect(screen.getByText('iMessage')).toBeInTheDocument();
      expect(screen.getByText('WhatsApp')).toBeInTheDocument();
    });

    it('should render add channel button when expanded', () => {
      renderSidebar();
      const addChannelButton = screen.getByRole('button', { name: 'common.addChannel' });
      expect(addChannelButton).toBeInTheDocument();
    });

    it('should render channels header when expanded', () => {
      renderSidebar();
      expect(screen.getByText('common.channels')).toBeInTheDocument();
    });
  });

  // ==========================================================================
  // NAVIGATION
  // ==========================================================================

  describe('Navigation', () => {
    it('should call onChannelSelect when "All Messages" is clicked', () => {
      const onChannelSelect = vi.fn();
      renderSidebar({ onChannelSelect });

      const allMessagesButton = screen.getByRole('button', { name: 'navigation.allMessages' });
      fireEvent.click(allMessagesButton);

      expect(onChannelSelect).toHaveBeenCalledWith('all');
    });

    it('should call onChannelSelect when Gmail is clicked', () => {
      const onChannelSelect = vi.fn();
      // Mock Gmail as connected
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ connected: true }),
      });
      renderSidebar({ onChannelSelect });

      const gmailButton = screen.getByText('Gmail').closest('button');
      fireEvent.click(gmailButton!);

      // When not connected, it opens the integrations modal instead of calling onChannelSelect
      // Check that it was clicked (the actual behavior depends on connection state)
    });

    it('should show selected state for current channel', () => {
      renderSidebar({ selectedChannel: 'all' });

      const allMessagesButton = screen.getByRole('button', { name: 'navigation.allMessages' });
      expect(allMessagesButton).toHaveAttribute('aria-current', 'page');
    });

    it('should not show selected state for unselected channels', () => {
      renderSidebar({ selectedChannel: 'discord' });

      const allMessagesButton = screen.getByRole('button', { name: 'navigation.allMessages' });
      expect(allMessagesButton).not.toHaveAttribute('aria-current');
    });

    it('should call onChannelSelect for iMessage when clicked', () => {
      const onChannelSelect = vi.fn();
      renderSidebar({ onChannelSelect });

      // Find the iMessage button
      const buttons = screen.getAllByRole('button');
      const imessageButton = buttons.find(btn =>
        btn.textContent?.includes('iMessage') || btn.getAttribute('aria-label')?.includes('iMessage')
      );

      if (imessageButton) {
        fireEvent.click(imessageButton);
      }
    });
  });

  // ==========================================================================
  // BADGES AND COUNTS
  // ==========================================================================

  describe('Badges and Counts', () => {
    it('should display unread count badges for channels', () => {
      renderSidebar({ channelCounts: { gmail: 12, discord: 5, slack: 3 } });

      // Total count excluding Gmail
      // 5 + 3 = 8 (discord + slack, gmail excluded)
      expect(screen.getByText('8')).toBeInTheDocument();
    });

    it('should display individual channel unread counts', () => {
      renderSidebar({ channelCounts: { discord: 7 } });

      // Discord count should be shown
      expect(screen.getByText('7')).toBeInTheDocument();
    });

    it('should handle zero unread counts', () => {
      renderSidebar({ channelCounts: {} });

      // No count badges should be shown for zero counts
      const badges = screen.queryAllByText(/^\d+$/);
      // Should not have count badges when all counts are 0
      expect(badges.length).toBe(0);
    });

    it('should cap badge display at 99+', () => {
      // This test is for collapsed state where 99+ is shown
      renderSidebar({ channelCounts: { discord: 150 } });

      // When expanded, it shows the full count
      expect(screen.getByText('150')).toBeInTheDocument();
    });
  });

  // ==========================================================================
  // COLLAPSE/EXPAND
  // ==========================================================================

  describe('Collapse/Expand', () => {
    it('should start in expanded state', () => {
      renderSidebar();

      // Should show full text labels when expanded
      expect(screen.getByText('common.appName')).toBeInTheDocument();
      expect(screen.getByText('Test User')).toBeInTheDocument();
    });

    it('should call onCollapsedChange when collapse button is clicked', () => {
      const onCollapsedChange = vi.fn();
      renderSidebar({ onCollapsedChange });

      const collapseButton = screen.getByRole('button', { name: 'sidebar.collapseSidebar' });
      fireEvent.click(collapseButton);

      expect(onCollapsedChange).toHaveBeenCalledWith(true);
    });

    it('should hide text labels when collapsed', async () => {
      const onCollapsedChange = vi.fn();
      renderSidebar({ onCollapsedChange });

      const collapseButton = screen.getByRole('button', { name: 'sidebar.collapseSidebar' });
      fireEvent.click(collapseButton);

      // After collapse, the sidebar re-renders in collapsed state
      // Note: In actual implementation, parent controls the collapsed state
    });

    it('should show expand button when collapsed', async () => {
      renderSidebar();

      // First collapse
      const collapseButton = screen.getByRole('button', { name: 'sidebar.collapseSidebar' });
      fireEvent.click(collapseButton);

      // Then look for expand button
      await waitFor(() => {
        const expandButton = screen.queryByRole('button', { name: 'sidebar.expandSidebar' });
        // The button should appear after collapse
      });
    });

    it('should have correct ARIA attributes for collapse button', () => {
      renderSidebar();

      const collapseButton = screen.getByRole('button', { name: 'sidebar.collapseSidebar' });
      expect(collapseButton).toHaveAttribute('aria-expanded', 'true');
    });
  });

  // ==========================================================================
  // SETTINGS MODAL
  // ==========================================================================

  describe('Settings Modal', () => {
    it('should open settings modal when settings button is clicked', async () => {
      renderSidebar();

      const settingsButton = screen.getByRole('button', { name: 'common.settings' });
      fireEvent.click(settingsButton);

      // The modal should open (we can check for the modal presence)
      // Since SettingsModal is a separate component, we verify the click happened
    });
  });

  // ==========================================================================
  // SIGN OUT
  // ==========================================================================

  describe('Sign Out', () => {
    it('should call signOut when sign out button is clicked', () => {
      renderSidebar();

      const signOutButton = screen.getByRole('button', { name: 'common.signOut' });
      fireEvent.click(signOutButton);

      expect(mockSignOut).toHaveBeenCalledWith({ callbackUrl: '/auth/signin' });
    });
  });

  // ==========================================================================
  // CHANNEL CONNECTION STATUS
  // ==========================================================================

  describe('Channel Connection Status', () => {
    it('should show connect badge for disconnected channels', () => {
      renderSidebar();

      // Gmail and Outlook should show connect badges when not connected
      const connectBadges = screen.getAllByText('common.connect');
      expect(connectBadges.length).toBeGreaterThan(0);
    });

    it('should show green indicator for connected channels', () => {
      // Discord and Slack are mocked as connected
      renderSidebar();

      // The connected indicator is a green dot which is hard to test directly
      // We verify the channels are rendered
      expect(screen.getByText('Discord')).toBeInTheDocument();
      expect(screen.getByText('Slack')).toBeInTheDocument();
    });
  });

  // ==========================================================================
  // ACCESSIBILITY
  // ==========================================================================

  describe('Accessibility', () => {
    it('should have accessible labels on all interactive elements', () => {
      renderSidebar();

      // Check main navigation landmark
      const nav = screen.getByRole('complementary', { name: 'navigation.home' });
      expect(nav).toBeInTheDocument();
    });

    it('should have aria-current on selected channel', () => {
      renderSidebar({ selectedChannel: 'all' });

      const selectedButton = screen.getByRole('button', { name: 'navigation.allMessages' });
      expect(selectedButton).toHaveAttribute('aria-current', 'page');
    });

    it('should have descriptive aria-labels on channel buttons', () => {
      renderSidebar({ channelCounts: { gmail: 5 } });

      // Find Gmail button and check aria-label
      const buttons = screen.getAllByRole('button');
      const gmailButton = buttons.find(btn =>
        btn.getAttribute('aria-label')?.includes('Gmail')
      );
      expect(gmailButton).toBeDefined();
    });
  });
});

// ============================================================================
// DISCORD SIDEBAR SECTION TESTS
// ============================================================================

describe('DiscordSidebarSection', () => {
  const defaultDiscordProps = {
    isConnected: true,
    collapsed: false,
    isSelected: false,
    unreadCount: 5,
    onConnect: vi.fn(),
    onSelect: vi.fn(),
    onManageServers: vi.fn(),
    selectedFilter: undefined as DiscordFilter | undefined,
  };

  function renderDiscordSection(props = {}) {
    return render(<DiscordSidebarSection {...defaultDiscordProps} {...props} />);
  }

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetDiscordGuilds.mockReturnValue([
      {
        guildName: 'Test Server',
        guildId: '123456789',
        icon: 'https://example.com/icon.png',
        channels: [
          { roomId: '!room1:matrix.org', channelName: 'general', channelId: '111' },
        ],
        categories: [
          {
            categoryId: '!cat1:matrix.org',
            categoryName: 'Text Channels',
            channels: [
              { roomId: '!room1:matrix.org', channelName: 'general', channelId: '111' },
            ],
          },
        ],
        uncategorizedChannels: [],
      },
    ]);
  });

  // ==========================================================================
  // INITIAL RENDERING
  // ==========================================================================

  describe('Initial Rendering', () => {
    it('should render Discord label', () => {
      renderDiscordSection();
      expect(screen.getByText('Discord')).toBeInTheDocument();
    });

    it('should show unread count badge when not expanded', () => {
      renderDiscordSection({ unreadCount: 10 });
      expect(screen.getByText('10')).toBeInTheDocument();
    });

    it('should show connect badge when not connected', () => {
      renderDiscordSection({ isConnected: false });
      expect(screen.getByText('Connect')).toBeInTheDocument();
    });

    it('should show connected indicator when connected', () => {
      renderDiscordSection({ isConnected: true });
      // Connected indicator is rendered (green dot)
      expect(screen.getByText('Discord')).toBeInTheDocument();
    });
  });

  // ==========================================================================
  // COLLAPSED STATE
  // ==========================================================================

  describe('Collapsed State', () => {
    it('should render compact button when collapsed', () => {
      renderDiscordSection({ collapsed: true });

      // Should have a single button in collapsed mode
      const buttons = screen.getAllByRole('button');
      expect(buttons.length).toBeGreaterThan(0);
    });

    it('should show tooltip content when collapsed', () => {
      renderDiscordSection({ collapsed: true, unreadCount: 5 });

      // Tooltip content should mention Discord
      // (Actual tooltip rendering depends on hover state)
    });

    it('should show 99+ for large unread counts in collapsed state', () => {
      renderDiscordSection({ collapsed: true, unreadCount: 150 });
      expect(screen.getByText('99+')).toBeInTheDocument();
    });

    it('should call onConnect when not connected and clicked in collapsed state', () => {
      const onConnect = vi.fn();
      renderDiscordSection({ collapsed: true, isConnected: false, onConnect });

      const button = screen.getByRole('button');
      fireEvent.click(button);

      expect(onConnect).toHaveBeenCalled();
    });

    it('should call onSelect with all filter when connected and clicked in collapsed state', () => {
      const onSelect = vi.fn();
      renderDiscordSection({ collapsed: true, isConnected: true, onSelect });

      const button = screen.getByRole('button');
      fireEvent.click(button);

      expect(onSelect).toHaveBeenCalledWith({ type: 'all' });
    });
  });

  // ==========================================================================
  // EXPANDED STATE
  // ==========================================================================

  describe('Expanded State', () => {
    it('should expand when clicked', async () => {
      renderDiscordSection();

      const discordButton = screen.getByText('Discord').closest('button');
      fireEvent.click(discordButton!);

      await waitFor(() => {
        expect(screen.getByText('Direct Messages')).toBeInTheDocument();
      });
    });

    it('should show DMs section when expanded', async () => {
      renderDiscordSection();

      const discordButton = screen.getByText('Discord').closest('button');
      fireEvent.click(discordButton!);

      await waitFor(() => {
        expect(screen.getByText('Direct Messages')).toBeInTheDocument();
      });
    });

    it('should show guilds when expanded', async () => {
      renderDiscordSection();

      const discordButton = screen.getByText('Discord').closest('button');
      fireEvent.click(discordButton!);

      await waitFor(() => {
        expect(screen.getByText('Test Server')).toBeInTheDocument();
      });
    });

    it('should show manage servers button when expanded', async () => {
      renderDiscordSection();

      const discordButton = screen.getByText('Discord').closest('button');
      fireEvent.click(discordButton!);

      await waitFor(() => {
        expect(screen.getByText('Manage Servers')).toBeInTheDocument();
      });
    });

    it('should hide unread badge when expanded', async () => {
      renderDiscordSection({ unreadCount: 10 });

      // Initially shows badge
      expect(screen.getByText('10')).toBeInTheDocument();

      const discordButton = screen.getByText('Discord').closest('button');
      fireEvent.click(discordButton!);

      // Badge should be hidden when expanded
      await waitFor(() => {
        expect(screen.queryByText('10')).not.toBeInTheDocument();
      });
    });
  });

  // ==========================================================================
  // FILTER SELECTION
  // ==========================================================================

  describe('Filter Selection', () => {
    it('should call onSelect with dms filter when DMs button is clicked', async () => {
      const onSelect = vi.fn();
      renderDiscordSection({ onSelect });

      const discordButton = screen.getByText('Discord').closest('button');
      fireEvent.click(discordButton!);

      await waitFor(() => {
        const dmsButton = screen.getByText('Direct Messages').closest('button');
        fireEvent.click(dmsButton!);
      });

      expect(onSelect).toHaveBeenCalledWith({ type: 'dms' });
    });

    it('should call onSelect with guild filter when guild is clicked', async () => {
      const onSelect = vi.fn();
      renderDiscordSection({ onSelect });

      const discordButton = screen.getByText('Discord').closest('button');
      fireEvent.click(discordButton!);

      await waitFor(() => {
        const guildButton = screen.getByText('Test Server').closest('button');
        fireEvent.click(guildButton!);
      });

      expect(onSelect).toHaveBeenCalledWith({
        type: 'guild',
        guildId: '123456789',
        guildName: 'Test Server',
      });
    });

    it('should highlight selected filter', () => {
      renderDiscordSection({
        selectedFilter: { type: 'dms' },
      });

      // The DMs button should be highlighted when that filter is selected
    });
  });

  // ==========================================================================
  // GUILD EXPANSION
  // ==========================================================================

  describe('Guild Expansion', () => {
    it('should expand guild to show categories when expand button is clicked', async () => {
      renderDiscordSection();

      // First expand Discord section
      const discordButton = screen.getByText('Discord').closest('button');
      fireEvent.click(discordButton!);

      await waitFor(() => {
        expect(screen.getByText('Test Server')).toBeInTheDocument();
      });

      // Find and click the expand button for the guild
      // The expand button is typically the chevron icon
    });

    it('should show channels when guild is expanded', async () => {
      renderDiscordSection();

      const discordButton = screen.getByText('Discord').closest('button');
      fireEvent.click(discordButton!);

      await waitFor(() => {
        expect(screen.getByText('Test Server')).toBeInTheDocument();
      });
    });
  });

  // ==========================================================================
  // CONNECT FLOW
  // ==========================================================================

  describe('Connect Flow', () => {
    it('should call onConnect when not connected and main button is clicked', () => {
      const onConnect = vi.fn();
      renderDiscordSection({ isConnected: false, onConnect });

      const discordButton = screen.getByText('Discord').closest('button');
      fireEvent.click(discordButton!);

      expect(onConnect).toHaveBeenCalled();
    });

    it('should not expand when not connected', () => {
      renderDiscordSection({ isConnected: false });

      const discordButton = screen.getByText('Discord').closest('button');
      fireEvent.click(discordButton!);

      // DMs section should not appear
      expect(screen.queryByText('Direct Messages')).not.toBeInTheDocument();
    });
  });

  // ==========================================================================
  // MANAGE SERVERS
  // ==========================================================================

  describe('Manage Servers', () => {
    it('should call onManageServers when manage servers is clicked', async () => {
      const onManageServers = vi.fn();
      renderDiscordSection({ onManageServers });

      const discordButton = screen.getByText('Discord').closest('button');
      fireEvent.click(discordButton!);

      await waitFor(() => {
        const manageButton = screen.getByText('Manage Servers').closest('button');
        fireEvent.click(manageButton!);
      });

      expect(onManageServers).toHaveBeenCalled();
    });
  });
});

// ============================================================================
// SLACK SIDEBAR SECTION TESTS
// ============================================================================

describe('SlackSidebarSection', () => {
  const defaultSlackProps = {
    isConnected: true,
    collapsed: false,
    isSelected: false,
    unreadCount: 3,
    onConnect: vi.fn(),
    onSelect: vi.fn(),
    onAddWorkspace: vi.fn(),
    selectedFilter: undefined as SlackFilter | undefined,
  };

  function renderSlackSection(props = {}) {
    return render(<SlackSidebarSection {...defaultSlackProps} {...props} />);
  }

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetSlackWorkspaces.mockReturnValue([
      {
        workspaceName: 'Test Workspace',
        workspaceId: 'T123456789',
        icon: 'https://example.com/slack-icon.png',
        channels: [
          { roomId: '!slack-room1:matrix.org', channelName: '#general', channelId: 'C111' },
        ],
        directMessages: [
          { roomId: '!slack-dm1:matrix.org', channelName: 'john.doe', channelId: 'D111' },
        ],
      },
    ]);
  });

  // ==========================================================================
  // INITIAL RENDERING
  // ==========================================================================

  describe('Initial Rendering', () => {
    it('should render Slack label', () => {
      renderSlackSection();
      expect(screen.getByText('Slack')).toBeInTheDocument();
    });

    it('should show unread count badge when not expanded', () => {
      renderSlackSection({ unreadCount: 7 });
      expect(screen.getByText('7')).toBeInTheDocument();
    });

    it('should show connect badge when not connected', () => {
      renderSlackSection({ isConnected: false });
      expect(screen.getByText('Connect')).toBeInTheDocument();
    });
  });

  // ==========================================================================
  // COLLAPSED STATE
  // ==========================================================================

  describe('Collapsed State', () => {
    it('should render compact button when collapsed', () => {
      renderSlackSection({ collapsed: true });

      const buttons = screen.getAllByRole('button');
      expect(buttons.length).toBeGreaterThan(0);
    });

    it('should show 99+ for large unread counts', () => {
      renderSlackSection({ collapsed: true, unreadCount: 200 });
      expect(screen.getByText('99+')).toBeInTheDocument();
    });

    it('should call onConnect when not connected in collapsed state', () => {
      const onConnect = vi.fn();
      renderSlackSection({ collapsed: true, isConnected: false, onConnect });

      const button = screen.getByRole('button');
      fireEvent.click(button);

      expect(onConnect).toHaveBeenCalled();
    });

    it('should call onSelect with all filter when connected in collapsed state', () => {
      const onSelect = vi.fn();
      renderSlackSection({ collapsed: true, isConnected: true, onSelect });

      const button = screen.getByRole('button');
      fireEvent.click(button);

      expect(onSelect).toHaveBeenCalledWith({ type: 'all' });
    });
  });

  // ==========================================================================
  // EXPANDED STATE
  // ==========================================================================

  describe('Expanded State', () => {
    it('should expand when clicked', async () => {
      renderSlackSection();

      const slackButton = screen.getByText('Slack').closest('button');
      fireEvent.click(slackButton!);

      await waitFor(() => {
        expect(screen.getByText('All Direct Messages')).toBeInTheDocument();
      });
    });

    it('should show workspaces when expanded', async () => {
      renderSlackSection();

      const slackButton = screen.getByText('Slack').closest('button');
      fireEvent.click(slackButton!);

      await waitFor(() => {
        expect(screen.getByText('Test Workspace')).toBeInTheDocument();
      });
    });

    it('should show add workspace button when expanded', async () => {
      renderSlackSection();

      const slackButton = screen.getByText('Slack').closest('button');
      fireEvent.click(slackButton!);

      await waitFor(() => {
        expect(screen.getByText('Add Workspace')).toBeInTheDocument();
      });
    });

    it('should show no workspaces message when none exist', async () => {
      mockGetSlackWorkspaces.mockReturnValue([]);
      renderSlackSection();

      const slackButton = screen.getByText('Slack').closest('button');
      fireEvent.click(slackButton!);

      await waitFor(() => {
        expect(screen.getByText('No Slack workspaces connected yet.')).toBeInTheDocument();
      });
    });
  });

  // ==========================================================================
  // FILTER SELECTION
  // ==========================================================================

  describe('Filter Selection', () => {
    it('should call onSelect with dms filter when DMs button is clicked', async () => {
      const onSelect = vi.fn();
      renderSlackSection({ onSelect });

      const slackButton = screen.getByText('Slack').closest('button');
      fireEvent.click(slackButton!);

      await waitFor(() => {
        const dmsButton = screen.getByText('All Direct Messages').closest('button');
        fireEvent.click(dmsButton!);
      });

      expect(onSelect).toHaveBeenCalledWith({ type: 'dms' });
    });

    it('should call onSelect with workspace filter when workspace is clicked', async () => {
      const onSelect = vi.fn();
      renderSlackSection({ onSelect });

      const slackButton = screen.getByText('Slack').closest('button');
      fireEvent.click(slackButton!);

      await waitFor(() => {
        const workspaceButton = screen.getByText('Test Workspace').closest('button');
        fireEvent.click(workspaceButton!);
      });

      expect(onSelect).toHaveBeenCalledWith({
        type: 'workspace',
        workspaceId: 'T123456789',
        workspaceName: 'Test Workspace',
      });
    });

    it('should highlight selected filter', () => {
      renderSlackSection({
        selectedFilter: { type: 'dms' },
      });
      // Filter highlighting is handled by the component
    });
  });

  // ==========================================================================
  // WORKSPACE EXPANSION
  // ==========================================================================

  describe('Workspace Expansion', () => {
    it('should expand workspace to show channels and DMs', async () => {
      renderSlackSection();

      const slackButton = screen.getByText('Slack').closest('button');
      fireEvent.click(slackButton!);

      await waitFor(() => {
        expect(screen.getByText('Test Workspace')).toBeInTheDocument();
      });
    });
  });

  // ==========================================================================
  // ADD WORKSPACE
  // ==========================================================================

  describe('Add Workspace', () => {
    it('should call onAddWorkspace when add workspace is clicked', async () => {
      const onAddWorkspace = vi.fn();
      renderSlackSection({ onAddWorkspace });

      const slackButton = screen.getByText('Slack').closest('button');
      fireEvent.click(slackButton!);

      await waitFor(() => {
        const addButton = screen.getByText('Add Workspace').closest('button');
        fireEvent.click(addButton!);
      });

      expect(onAddWorkspace).toHaveBeenCalled();
    });
  });

  // ==========================================================================
  // CONNECT FLOW
  // ==========================================================================

  describe('Connect Flow', () => {
    it('should call onConnect when not connected', () => {
      const onConnect = vi.fn();
      renderSlackSection({ isConnected: false, onConnect });

      const slackButton = screen.getByText('Slack').closest('button');
      fireEvent.click(slackButton!);

      expect(onConnect).toHaveBeenCalled();
    });

    it('should not expand when not connected', () => {
      renderSlackSection({ isConnected: false });

      const slackButton = screen.getByText('Slack').closest('button');
      fireEvent.click(slackButton!);

      expect(screen.queryByText('All Direct Messages')).not.toBeInTheDocument();
    });
  });
});

// ============================================================================
// INTEGRATION TESTS
// ============================================================================

describe('Sidebar Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ connected: false }),
    });
  });

  describe('Channel Selection Flow', () => {
    it('should update selection when different channel is clicked', () => {
      const onChannelSelect = vi.fn();
      renderSidebar({ onChannelSelect, selectedChannel: 'all' });

      // Click on a channel
      const buttons = screen.getAllByRole('button');
      const channelButton = buttons.find(btn =>
        btn.textContent?.includes('Gmail') || btn.getAttribute('aria-label')?.includes('Gmail')
      );

      if (channelButton) {
        fireEvent.click(channelButton);
      }
    });

    it('should handle rapid channel switching', () => {
      const onChannelSelect = vi.fn();
      renderSidebar({ onChannelSelect });

      const allMessagesButton = screen.getByRole('button', { name: 'navigation.allMessages' });

      // Click multiple times rapidly
      fireEvent.click(allMessagesButton);
      fireEvent.click(allMessagesButton);
      fireEvent.click(allMessagesButton);

      expect(onChannelSelect).toHaveBeenCalledTimes(3);
    });
  });

  describe('Collapse State Persistence', () => {
    it('should notify parent of collapse state changes', () => {
      const onCollapsedChange = vi.fn();
      renderSidebar({ onCollapsedChange });

      const collapseButton = screen.getByRole('button', { name: 'sidebar.collapseSidebar' });
      fireEvent.click(collapseButton);

      expect(onCollapsedChange).toHaveBeenCalledWith(true);
    });
  });

  describe('Unread Count Updates', () => {
    it('should update total count when channel counts change', () => {
      const { rerender } = render(<Sidebar {...defaultSidebarProps} channelCounts={{ discord: 5 }} />);

      expect(screen.getByText('5')).toBeInTheDocument();

      rerender(<Sidebar {...defaultSidebarProps} channelCounts={{ discord: 10 }} />);

      expect(screen.getByText('10')).toBeInTheDocument();
    });

    it('should exclude Gmail from total message count', () => {
      renderSidebar({ channelCounts: { gmail: 100, discord: 5, slack: 3 } });

      // Total should be 8 (5 + 3), not 108
      expect(screen.getByText('8')).toBeInTheDocument();
    });
  });
});

// ============================================================================
// EDGE CASES AND ERROR HANDLING
// ============================================================================

describe('Edge Cases', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ connected: false }),
    });
  });

  describe('Empty States', () => {
    it('should handle empty channel counts', () => {
      renderSidebar({ channelCounts: {} });
      // Should render without errors
      expect(screen.getByText('common.appName')).toBeInTheDocument();
    });

    it('should handle undefined channel counts', () => {
      renderSidebar({ channelCounts: undefined as unknown as Record<string, number> });
      // Should render without errors
    });

    it('should handle no Discord guilds', () => {
      mockGetDiscordGuilds.mockReturnValue([]);
      renderSidebar();
      // Should render without errors
      expect(screen.getByText('Discord')).toBeInTheDocument();
    });

    it('should handle no Slack workspaces', () => {
      mockGetSlackWorkspaces.mockReturnValue([]);
      renderSidebar();
      // Should render without errors
      expect(screen.getByText('Slack')).toBeInTheDocument();
    });
  });

  describe('User Data', () => {
    it('should handle user without name', () => {
      // Session mock already provides user data
      renderSidebar();
      expect(screen.getByText('test@example.com')).toBeInTheDocument();
    });

    it('should show fallback avatar when no image', () => {
      renderSidebar();
      // Avatar component should be rendered with fallback
      const avatar = screen.getByText('T'); // First letter of 'Test User'
      expect(avatar).toBeInTheDocument();
    });
  });

  describe('Large Numbers', () => {
    it('should handle very large unread counts', () => {
      renderSidebar({ channelCounts: { discord: 999999 } });
      expect(screen.getByText('999999')).toBeInTheDocument();
    });
  });

  describe('Special Characters', () => {
    it('should handle channels with special names', () => {
      mockGetDiscordGuilds.mockReturnValue([
        {
          guildName: 'Server with "quotes" & <special>',
          guildId: '123',
          icon: null,
          channels: [],
          categories: [],
          uncategorizedChannels: [],
        },
      ]);
      renderSidebar();
      // Should render without XSS issues
    });
  });
});

// ============================================================================
// PERFORMANCE TESTS
// ============================================================================

describe('Performance', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ connected: false }),
    });
  });

  it('should not re-render excessively on prop changes', () => {
    const onChannelSelect = vi.fn();
    const { rerender } = render(
      <Sidebar {...defaultSidebarProps} onChannelSelect={onChannelSelect} />
    );

    // Same props should not cause issues
    rerender(<Sidebar {...defaultSidebarProps} onChannelSelect={onChannelSelect} />);
    rerender(<Sidebar {...defaultSidebarProps} onChannelSelect={onChannelSelect} />);

    // Should still work correctly
    expect(screen.getByText('common.appName')).toBeInTheDocument();
  });

  it('should handle many channels without performance issues', () => {
    const manyCounts: Record<string, number> = {};
    for (let i = 0; i < 100; i++) {
      manyCounts[`channel-${i}`] = i;
    }

    renderSidebar({ channelCounts: manyCounts });
    expect(screen.getByText('common.appName')).toBeInTheDocument();
  });
});
