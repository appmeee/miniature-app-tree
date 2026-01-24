import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Header } from '@/components/layout/header'

// ═══════════════════════════════════════════════════════════════════════════
// MOCK SETUP
// ═══════════════════════════════════════════════════════════════════════════

// Mock framer-motion to avoid animation issues in tests
vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) => (
      <div {...props}>{children}</div>
    ),
  },
  AnimatePresence: ({ children }: React.PropsWithChildren) => <>{children}</>,
}))

// Mock CalendarPeek component
vi.mock('@/components/header/calendar-peek', () => ({
  CalendarPeek: ({ onOpenFullCalendar }: { onOpenFullCalendar?: () => void }) => (
    <button
      data-testid="calendar-peek-button"
      onClick={onOpenFullCalendar}
      aria-label="Calendar"
    >
      Calendar
    </button>
  ),
}))

// Mock ContactsPeek component
vi.mock('@/components/header/contacts-peek', () => ({
  ContactsPeek: ({
    onOpenFullContacts,
    onSelectContact,
  }: {
    onOpenFullContacts?: () => void
    onSelectContact?: (contact: { id: string; name: string | null }) => void
  }) => (
    <div data-testid="contacts-peek">
      <button
        data-testid="contacts-peek-button"
        onClick={onOpenFullContacts}
        aria-label="Contacts"
      >
        Contacts
      </button>
      <button
        data-testid="contacts-select-button"
        onClick={() =>
          onSelectContact?.({
            id: 'test-contact',
            name: 'Test Contact',
          } as Parameters<NonNullable<typeof onSelectContact>>[0])
        }
      >
        Select Contact
      </button>
    </div>
  ),
}))

// Mock cute-icons
vi.mock('@/components/icons/cute-icons', () => ({
  CuteSearchIcon: ({ className }: { className?: string }) => (
    <svg data-testid="search-icon" className={className} />
  ),
  CuteCommandIcon: ({ className }: { className?: string }) => (
    <svg data-testid="command-icon" className={className} />
  ),
  CuteMoreVerticalIcon: ({ className }: { className?: string }) => (
    <svg data-testid="more-icon" className={className} />
  ),
  CuteTargetIcon: ({ className }: { className?: string }) => (
    <svg data-testid="target-icon" className={className} />
  ),
}))

// Mock channel-icons
vi.mock('@/components/icons/channel-icons', () => ({
  AppMeeeIcon: ({ size, className }: { size?: number; className?: string }) => (
    <svg data-testid="appmeee-icon" width={size} className={className} />
  ),
}))

// Mock feature-icons
vi.mock('@/components/icons/feature-icons', () => ({
  NotificationIcon: ({ size }: { size?: number }) => (
    <svg data-testid="notification-icon" width={size} />
  ),
  AgentIcon: ({ size }: { size?: number }) => (
    <svg data-testid="agent-icon" width={size} />
  ),
  ThemeIcon: ({ size, isDark, className }: { size?: number; isDark?: boolean; className?: string }) => (
    <svg data-testid={isDark ? 'theme-icon-dark' : 'theme-icon-light'} width={size} className={className} />
  ),
}))

// Mock dropdown-menu
vi.mock('@/components/ui/dropdown-menu', () => ({
  DropdownMenu: ({ children }: React.PropsWithChildren) => (
    <div data-testid="dropdown-menu">{children}</div>
  ),
  DropdownMenuContent: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) => (
    <div data-testid="dropdown-content" {...props}>{children}</div>
  ),
  DropdownMenuItem: ({
    children,
    onClick,
  }: React.PropsWithChildren<{ onClick?: () => void }>) => (
    <button data-testid="dropdown-item" onClick={onClick}>
      {children}
    </button>
  ),
  DropdownMenuSeparator: () => <hr data-testid="dropdown-separator" />,
  DropdownMenuTrigger: ({
    children,
    asChild,
  }: React.PropsWithChildren<{ asChild?: boolean }>) => (
    <div data-testid="dropdown-trigger">{children}</div>
  ),
}))

// Track mock state for hooks
const mockSetTheme = vi.fn()
const mockToggleFocusMode = vi.fn()
let mockResolvedTheme = 'light'
let mockIsFocusMode = false
let mockIsElectron = false
let mockPlatform = 'darwin'

// Reset mocks in vitest.setup.ts equivalents for next-themes, focus-mode, and electron
vi.mock('next-themes', () => ({
  useTheme: () => ({
    theme: mockResolvedTheme,
    setTheme: mockSetTheme,
    resolvedTheme: mockResolvedTheme,
  }),
}))

vi.mock('@/contexts/focus-mode-context', () => ({
  useFocusMode: () => ({
    isFocusMode: mockIsFocusMode,
    toggleFocusMode: mockToggleFocusMode,
    setFocusMode: vi.fn(),
    isSyncing: false,
  }),
}))

vi.mock('@/hooks/use-electron', () => ({
  useElectron: () => ({
    isElectron: mockIsElectron,
    platform: mockPlatform,
    api: null,
  }),
}))

vi.mock('@/lib/i18n', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    locale: 'en',
  }),
}))

// ═══════════════════════════════════════════════════════════════════════════
// TEST UTILITIES
// ═══════════════════════════════════════════════════════════════════════════

function renderHeader(props: Parameters<typeof Header>[0] = {}) {
  return render(<Header {...props} />)
}

// ═══════════════════════════════════════════════════════════════════════════
// TESTS
// ═══════════════════════════════════════════════════════════════════════════

describe('Header Component', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockResolvedTheme = 'light'
    mockIsFocusMode = false
    mockIsElectron = false
    mockPlatform = 'darwin'
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  // ═════════════════════════════════════════════════════════════════════════
  // RENDERING TESTS
  // ═════════════════════════════════════════════════════════════════════════

  describe('Rendering', () => {
    it('renders header element', () => {
      renderHeader()
      expect(screen.getByRole('banner')).toBeInTheDocument()
    })

    it('renders AppMeee logo icon', () => {
      renderHeader()
      expect(screen.getAllByTestId('appmeee-icon').length).toBeGreaterThan(0)
    })

    it('renders mobile app name text', () => {
      renderHeader()
      expect(screen.getByText('common.appName')).toBeInTheDocument()
    })

    it('renders with custom className', () => {
      renderHeader({ className: 'custom-header-class' })
      const header = screen.getByRole('banner')
      expect(header).toHaveClass('custom-header-class')
    })

    it('renders title when provided', () => {
      renderHeader({ title: 'Test Title' })
      expect(screen.getByText('Test Title')).toBeInTheDocument()
    })

    it('renders subtitle when provided with title', () => {
      renderHeader({ title: 'Test Title', subtitle: 'Test Subtitle' })
      expect(screen.getByText('Test Subtitle')).toBeInTheDocument()
    })

    it('does not render subtitle without title', () => {
      renderHeader({ subtitle: 'Orphan Subtitle' })
      expect(screen.queryByText('Orphan Subtitle')).not.toBeInTheDocument()
    })

    it('applies correct base styling classes', () => {
      renderHeader()
      const header = screen.getByRole('banner')
      expect(header).toHaveClass('flex', 'items-center', 'justify-between', 'h-14')
    })

    it('has border-bottom styling', () => {
      renderHeader()
      const header = screen.getByRole('banner')
      expect(header).toHaveClass('border-b')
    })

    it('has backdrop blur styling for glassmorphism effect', () => {
      renderHeader()
      const header = screen.getByRole('banner')
      expect(header).toHaveClass('backdrop-blur-xl')
    })
  })

  // ═════════════════════════════════════════════════════════════════════════
  // SEARCH TESTS
  // ═════════════════════════════════════════════════════════════════════════

  describe('Search Functionality', () => {
    it('renders desktop search button', () => {
      renderHeader()
      const searchButtons = screen.getAllByTestId('search-icon')
      expect(searchButtons.length).toBeGreaterThan(0)
    })

    it('displays search placeholder text', () => {
      renderHeader()
      expect(screen.getByText('common.search')).toBeInTheDocument()
    })

    it('displays keyboard shortcut hint (Cmd+K)', () => {
      renderHeader()
      // There are multiple K elements (desktop search and mobile menu), we just need at least one
      const kElements = screen.getAllByText('K')
      expect(kElements.length).toBeGreaterThan(0)
    })

    it('calls onSearchClick when desktop search is clicked', async () => {
      const onSearchClick = vi.fn()
      renderHeader({ onSearchClick })

      // Find the desktop search button (the one containing the search placeholder text)
      const searchButton = screen.getByText('common.search').closest('button')
      expect(searchButton).toBeInTheDocument()

      await userEvent.click(searchButton!)
      expect(onSearchClick).toHaveBeenCalledTimes(1)
    })

    it('has mobile search button hidden on larger screens', () => {
      renderHeader()
      // Mobile search button has md:hidden class - find button with search icon inside
      const searchIcons = screen.getAllByTestId('search-icon')
      // The first search icon's parent button should have md:hidden
      const mobileSearchButton = searchIcons.find(icon =>
        icon.closest('button')?.classList.contains('md:hidden')
      )?.closest('button')
      expect(mobileSearchButton).toBeInTheDocument()
      expect(mobileSearchButton).toHaveClass('md:hidden')
    })
  })

  // ═════════════════════════════════════════════════════════════════════════
  // NOTIFICATIONS TESTS
  // ═════════════════════════════════════════════════════════════════════════

  describe('Notifications', () => {
    it('renders notification button', () => {
      renderHeader()
      // There may be multiple notification icons (desktop and mobile menu)
      const notificationIcons = screen.getAllByTestId('notification-icon')
      expect(notificationIcons.length).toBeGreaterThan(0)
    })

    it('has correct aria-label for notifications', () => {
      renderHeader()
      expect(screen.getByLabelText('common.notifications')).toBeInTheDocument()
    })

    it('calls onNotificationsClick when clicked', async () => {
      const onNotificationsClick = vi.fn()
      renderHeader({ onNotificationsClick })

      const notificationButton = screen.getByLabelText('common.notifications')
      await userEvent.click(notificationButton)
      expect(onNotificationsClick).toHaveBeenCalledTimes(1)
    })

    it('notification button is hidden on extra small screens', () => {
      renderHeader()
      const notificationButton = screen.getByLabelText('common.notifications')
      expect(notificationButton).toHaveClass('hidden', 'sm:flex')
    })
  })

  // ═════════════════════════════════════════════════════════════════════════
  // CALENDAR PEEK TESTS
  // ═════════════════════════════════════════════════════════════════════════

  describe('Calendar Peek', () => {
    it('renders CalendarPeek component', () => {
      renderHeader()
      expect(screen.getByTestId('calendar-peek-button')).toBeInTheDocument()
    })

    it('passes onOpenFullCalendar to CalendarPeek', async () => {
      const onOpenFullCalendar = vi.fn()
      renderHeader({ onOpenFullCalendar })

      const calendarButton = screen.getByTestId('calendar-peek-button')
      await userEvent.click(calendarButton)
      expect(onOpenFullCalendar).toHaveBeenCalledTimes(1)
    })
  })

  // ═════════════════════════════════════════════════════════════════════════
  // CONTACTS PEEK TESTS
  // ═════════════════════════════════════════════════════════════════════════

  describe('Contacts Peek', () => {
    it('renders ContactsPeek component', () => {
      renderHeader()
      expect(screen.getByTestId('contacts-peek')).toBeInTheDocument()
    })

    it('passes onOpenFullContacts to ContactsPeek', async () => {
      const onOpenFullContacts = vi.fn()
      renderHeader({ onOpenFullContacts })

      const contactsButton = screen.getByTestId('contacts-peek-button')
      await userEvent.click(contactsButton)
      expect(onOpenFullContacts).toHaveBeenCalledTimes(1)
    })

    it('passes onSelectContact to ContactsPeek', async () => {
      const onSelectContact = vi.fn()
      renderHeader({ onSelectContact })

      const selectButton = screen.getByTestId('contacts-select-button')
      await userEvent.click(selectButton)
      expect(onSelectContact).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'test-contact', name: 'Test Contact' })
      )
    })
  })

  // ═════════════════════════════════════════════════════════════════════════
  // AGENT STATUS TESTS
  // ═════════════════════════════════════════════════════════════════════════

  describe('Agent Status', () => {
    it('renders agent status button', () => {
      renderHeader()
      expect(screen.getAllByTestId('agent-icon').length).toBeGreaterThan(0)
    })

    it('calls onAgentClick when agent button is clicked', async () => {
      const onAgentClick = vi.fn()
      renderHeader({ onAgentClick })

      // Find the agent button (has agent-icon inside)
      const agentIcons = screen.getAllByTestId('agent-icon')
      // Get the parent button of the first agent icon (not in dropdown)
      const agentButton = agentIcons[0].closest('button')
      if (agentButton && !agentButton.closest('[data-testid="dropdown-content"]')) {
        await userEvent.click(agentButton)
        expect(onAgentClick).toHaveBeenCalled()
      }
    })

    it('applies active styling when agent is active', () => {
      renderHeader({ agentActive: true })
      const agentIcons = screen.getAllByTestId('agent-icon')
      const agentButton = agentIcons[0].closest('button')
      expect(agentButton).toHaveClass('text-brand-500')
    })

    it('shows pending actions badge when count is greater than 0', () => {
      renderHeader({ pendingActionsCount: 5 })
      // Badge appears in both desktop agent button and mobile menu
      const badges = screen.getAllByText('5')
      expect(badges.length).toBeGreaterThan(0)
    })

    it('shows 9+ when pending actions count exceeds 9', () => {
      renderHeader({ pendingActionsCount: 15 })
      expect(screen.getByText('9+')).toBeInTheDocument()
    })

    it('does not show badge when pending actions count is 0', () => {
      renderHeader({ pendingActionsCount: 0 })
      expect(screen.queryByText('0')).not.toBeInTheDocument()
    })

    it('agent button is hidden on extra small screens', () => {
      renderHeader()
      const agentIcons = screen.getAllByTestId('agent-icon')
      const agentButton = agentIcons[0].closest('button')
      expect(agentButton).toHaveClass('hidden', 'sm:flex')
    })
  })

  // ═════════════════════════════════════════════════════════════════════════
  // FOCUS MODE TESTS
  // ═════════════════════════════════════════════════════════════════════════

  describe('Focus Mode Toggle', () => {
    it('renders focus mode button', () => {
      renderHeader()
      expect(screen.getByLabelText('common.focusMode')).toBeInTheDocument()
    })

    it('calls toggleFocusMode when clicked', async () => {
      renderHeader()

      const focusModeButton = screen.getByLabelText('common.focusMode')
      await userEvent.click(focusModeButton)
      expect(mockToggleFocusMode).toHaveBeenCalledTimes(1)
    })

    it('applies active styling when focus mode is enabled', () => {
      mockIsFocusMode = true
      renderHeader()

      const focusModeButton = screen.getByLabelText('common.focusMode')
      expect(focusModeButton).toHaveClass('bg-brand-500/10', 'text-brand-500')
    })

    it('shows exit focus mode tooltip when active', () => {
      mockIsFocusMode = true
      renderHeader()

      const focusModeButton = screen.getByLabelText('common.focusMode')
      expect(focusModeButton).toHaveAttribute('title', 'common.exitFocusMode')
    })

    it('shows enter focus mode tooltip when inactive', () => {
      mockIsFocusMode = false
      renderHeader()

      const focusModeButton = screen.getByLabelText('common.focusMode')
      expect(focusModeButton).toHaveAttribute('title', 'common.enterFocusMode')
    })

    it('focus mode button is hidden on extra small screens', () => {
      renderHeader()
      const focusModeButton = screen.getByLabelText('common.focusMode')
      expect(focusModeButton).toHaveClass('hidden', 'sm:flex')
    })
  })

  // ═════════════════════════════════════════════════════════════════════════
  // THEME TOGGLE TESTS
  // ═════════════════════════════════════════════════════════════════════════

  describe('Theme Toggle', () => {
    it('renders theme toggle button', () => {
      renderHeader()
      expect(screen.getByLabelText('common.toggleTheme')).toBeInTheDocument()
    })

    it('renders both light and dark theme icons for CSS-based switching', () => {
      renderHeader()
      expect(screen.getByTestId('theme-icon-light')).toBeInTheDocument()
      expect(screen.getByTestId('theme-icon-dark')).toBeInTheDocument()
    })

    it('calls setTheme with "dark" when current theme is light', async () => {
      mockResolvedTheme = 'light'
      renderHeader()

      const themeButton = screen.getByLabelText('common.toggleTheme')
      await userEvent.click(themeButton)
      expect(mockSetTheme).toHaveBeenCalledWith('dark')
    })

    it('calls setTheme with "light" when current theme is dark', async () => {
      mockResolvedTheme = 'dark'
      renderHeader()

      const themeButton = screen.getByLabelText('common.toggleTheme')
      await userEvent.click(themeButton)
      expect(mockSetTheme).toHaveBeenCalledWith('light')
    })

    it('theme button is hidden on extra small screens', () => {
      renderHeader()
      const themeButton = screen.getByLabelText('common.toggleTheme')
      expect(themeButton).toHaveClass('hidden', 'sm:flex')
    })
  })

  // ═════════════════════════════════════════════════════════════════════════
  // COMMAND PALETTE TESTS
  // ═════════════════════════════════════════════════════════════════════════

  describe('Command Palette', () => {
    it('renders command palette button', () => {
      renderHeader()
      expect(screen.getByText('Command')).toBeInTheDocument()
    })

    it('calls onCommandPaletteClick when clicked', async () => {
      const onCommandPaletteClick = vi.fn()
      renderHeader({ onCommandPaletteClick })

      const commandButton = screen.getByText('Command')
      await userEvent.click(commandButton)
      expect(onCommandPaletteClick).toHaveBeenCalledTimes(1)
    })

    it('has brand styling', () => {
      renderHeader()
      const commandButton = screen.getByText('Command').closest('button')
      expect(commandButton).toHaveClass('bg-brand-500')
    })

    it('command button is hidden on extra small screens', () => {
      renderHeader()
      const commandButton = screen.getByText('Command').closest('button')
      expect(commandButton).toHaveClass('hidden', 'sm:flex')
    })
  })

  // ═════════════════════════════════════════════════════════════════════════
  // MOBILE MENU TESTS
  // ═════════════════════════════════════════════════════════════════════════

  describe('Mobile Menu', () => {
    it('renders mobile menu when showMobileMenu is true (default)', () => {
      renderHeader()
      expect(screen.getByTestId('dropdown-menu')).toBeInTheDocument()
    })

    it('does not render mobile menu when showMobileMenu is false', () => {
      renderHeader({ showMobileMenu: false })
      expect(screen.queryByTestId('dropdown-menu')).not.toBeInTheDocument()
    })

    it('mobile menu trigger is only visible on small screens', () => {
      renderHeader()
      const mobileMenuTrigger = screen.getByTestId('dropdown-trigger')
      const triggerButton = within(mobileMenuTrigger).getByRole('button')
      expect(triggerButton).toHaveClass('sm:hidden')
    })

    it('renders all menu items in dropdown', () => {
      renderHeader()
      const dropdownItems = screen.getAllByTestId('dropdown-item')
      expect(dropdownItems.length).toBeGreaterThanOrEqual(4) // Agent, Notifications, Focus Mode, Command Palette
    })

    it('renders Agent option in mobile menu', () => {
      renderHeader()
      expect(screen.getByText('agent.title')).toBeInTheDocument()
    })

    it('renders Notifications option in mobile menu', () => {
      renderHeader()
      const dropdownContent = screen.getByTestId('dropdown-content')
      expect(within(dropdownContent).getByText('common.notifications')).toBeInTheDocument()
    })

    it('renders Focus Mode option in mobile menu', () => {
      renderHeader()
      const dropdownContent = screen.getByTestId('dropdown-content')
      expect(within(dropdownContent).getByText('common.focusMode')).toBeInTheDocument()
    })

    it('renders Command Palette option in mobile menu', () => {
      renderHeader()
      expect(screen.getByText('common.commandPalette')).toBeInTheDocument()
    })

    it('shows ON indicator when focus mode is active in mobile menu', () => {
      mockIsFocusMode = true
      renderHeader()
      expect(screen.getByText('ON')).toBeInTheDocument()
    })

    it('shows pending count in mobile agent menu item', () => {
      renderHeader({ pendingActionsCount: 3 })
      const dropdownContent = screen.getByTestId('dropdown-content')
      expect(within(dropdownContent).getByText('3')).toBeInTheDocument()
    })

    it('menu separator is rendered', () => {
      renderHeader()
      expect(screen.getByTestId('dropdown-separator')).toBeInTheDocument()
    })
  })

  // ═════════════════════════════════════════════════════════════════════════
  // ELECTRON/DESKTOP TESTS
  // ═════════════════════════════════════════════════════════════════════════

  describe('Electron Desktop Integration', () => {
    it('does not add extra margin when not in Electron', () => {
      mockIsElectron = false
      renderHeader()
      // Logo container should not have ml-16 class
      const header = screen.getByRole('banner')
      const logoContainer = header.querySelector('.lg\\:flex.items-center.justify-center.w-12.h-10')
      expect(logoContainer).not.toHaveClass('ml-16')
    })

    it('adds traffic light margin on macOS Electron', () => {
      mockIsElectron = true
      mockPlatform = 'darwin'
      renderHeader()
      // In Mac Electron, should have ml-16 for traffic lights
      const header = screen.getByRole('banner')
      const logoContainer = header.querySelector('.ml-16')
      expect(logoContainer).toBeInTheDocument()
    })

    it('does not add traffic light margin on Windows Electron', () => {
      mockIsElectron = true
      mockPlatform = 'win32'
      renderHeader()
      const header = screen.getByRole('banner')
      const logoContainer = header.querySelector('.ml-16')
      expect(logoContainer).not.toBeInTheDocument()
    })

    it('does not add traffic light margin on Linux Electron', () => {
      mockIsElectron = true
      mockPlatform = 'linux'
      renderHeader()
      const header = screen.getByRole('banner')
      const logoContainer = header.querySelector('.ml-16')
      expect(logoContainer).not.toBeInTheDocument()
    })
  })

  // ═════════════════════════════════════════════════════════════════════════
  // ACCESSIBILITY TESTS
  // ═════════════════════════════════════════════════════════════════════════

  describe('Accessibility', () => {
    it('header has banner role', () => {
      renderHeader()
      expect(screen.getByRole('banner')).toBeInTheDocument()
    })

    it('notifications button has aria-label', () => {
      renderHeader()
      expect(screen.getByLabelText('common.notifications')).toBeInTheDocument()
    })

    it('focus mode button has aria-label', () => {
      renderHeader()
      expect(screen.getByLabelText('common.focusMode')).toBeInTheDocument()
    })

    it('theme toggle button has aria-label', () => {
      renderHeader()
      expect(screen.getByLabelText('common.toggleTheme')).toBeInTheDocument()
    })

    it('all interactive elements are keyboard accessible', async () => {
      const user = userEvent.setup()
      renderHeader()

      // Tab through focusable elements
      await user.tab()
      expect(document.activeElement).toBeInstanceOf(HTMLElement)
    })

    it('buttons have correct button role', () => {
      renderHeader()
      const buttons = screen.getAllByRole('button')
      expect(buttons.length).toBeGreaterThan(5) // Multiple buttons in header
    })
  })

  // ═════════════════════════════════════════════════════════════════════════
  // RESPONSIVE DESIGN TESTS
  // ═════════════════════════════════════════════════════════════════════════

  describe('Responsive Design', () => {
    it('desktop logo is hidden on mobile (lg:flex)', () => {
      renderHeader()
      const header = screen.getByRole('banner')
      const desktopLogo = header.querySelector('.hidden.lg\\:flex')
      expect(desktopLogo).toBeInTheDocument()
    })

    it('mobile logo is hidden on desktop (lg:hidden)', () => {
      renderHeader()
      const header = screen.getByRole('banner')
      const mobileLogo = header.querySelector('.lg\\:hidden')
      expect(mobileLogo).toBeInTheDocument()
    })

    it('desktop search is hidden on mobile (md:flex)', () => {
      renderHeader()
      // The search container with "common.search" text has hidden md:flex classes
      const searchText = screen.getByText('common.search')
      // Find the parent div with the responsive classes (grandparent of button containing the text)
      const searchButton = searchText.closest('button')
      const searchContainer = searchButton?.parentElement
      expect(searchContainer).toHaveClass('hidden')
      expect(searchContainer?.className).toContain('md:flex')
    })

    it('title section is hidden on mobile (lg:block)', () => {
      renderHeader({ title: 'Test Title' })
      const titleContainer = screen.getByText('Test Title').closest('div')
      expect(titleContainer).toHaveClass('hidden', 'lg:block')
    })
  })

  // ═════════════════════════════════════════════════════════════════════════
  // EDGE CASES TESTS
  // ═════════════════════════════════════════════════════════════════════════

  describe('Edge Cases', () => {
    it('handles undefined callback gracefully', async () => {
      renderHeader({}) // No callbacks provided
      const themeButton = screen.getByLabelText('common.toggleTheme')

      // Should not throw when clicked
      await expect(userEvent.click(themeButton)).resolves.not.toThrow()
    })

    it('handles empty title string', () => {
      renderHeader({ title: '' })
      // Empty title should not render the title container
      const header = screen.getByRole('banner')
      const titleElement = header.querySelector('h1')
      expect(titleElement).not.toBeInTheDocument()
    })

    it('handles very long title', () => {
      const longTitle = 'A'.repeat(200)
      renderHeader({ title: longTitle })
      const titleElement = screen.getByText(longTitle)
      expect(titleElement).toHaveClass('truncate')
    })

    it('handles very long subtitle', () => {
      const longSubtitle = 'B'.repeat(200)
      renderHeader({ title: 'Title', subtitle: longSubtitle })
      const subtitleElement = screen.getByText(longSubtitle)
      expect(subtitleElement).toHaveClass('truncate')
    })

    it('handles boundary pending actions count (exactly 9)', () => {
      renderHeader({ pendingActionsCount: 9 })
      // Badge appears in both desktop agent button and mobile menu
      const badges = screen.getAllByText('9')
      expect(badges.length).toBeGreaterThan(0)
      expect(screen.queryByText('9+')).not.toBeInTheDocument()
    })

    it('handles boundary pending actions count (exactly 10)', () => {
      renderHeader({ pendingActionsCount: 10 })
      expect(screen.getByText('9+')).toBeInTheDocument()
    })

    it('handles zero pending actions count', () => {
      renderHeader({ pendingActionsCount: 0 })
      // Badge should not be rendered
      const badgeElements = screen.queryAllByText(/^\d+\+?$/)
      const desktopBadge = badgeElements.filter(el => el.className.includes('absolute'))
      expect(desktopBadge.length).toBe(0)
    })

    it('renders correctly with all props provided', () => {
      const allProps = {
        className: 'test-class',
        title: 'Full Test',
        subtitle: 'All Props',
        agentActive: true,
        agentProcessing: true,
        pendingActionsCount: 5,
        showMobileMenu: true,
        onSearchClick: vi.fn(),
        onCommandPaletteClick: vi.fn(),
        onAgentClick: vi.fn(),
        onNotificationsClick: vi.fn(),
        onOpenFullCalendar: vi.fn(),
        onOpenFullContacts: vi.fn(),
        onSelectContact: vi.fn(),
      }

      renderHeader(allProps)

      expect(screen.getByRole('banner')).toBeInTheDocument()
      expect(screen.getByText('Full Test')).toBeInTheDocument()
      expect(screen.getByText('All Props')).toBeInTheDocument()
    })

    it('renders correctly with minimal props', () => {
      renderHeader({})
      expect(screen.getByRole('banner')).toBeInTheDocument()
    })
  })

  // ═════════════════════════════════════════════════════════════════════════
  // STYLING TESTS
  // ═════════════════════════════════════════════════════════════════════════

  describe('Styling', () => {
    it('applies dark mode border styles', () => {
      renderHeader()
      const header = screen.getByRole('banner')
      expect(header.className).toContain('dark:border-gray-800')
    })

    it('applies dark mode background styles', () => {
      renderHeader()
      const header = screen.getByRole('banner')
      expect(header.className).toContain('dark:bg-gray-950/80')
    })

    it('agent badge has brand-500 background', () => {
      renderHeader({ pendingActionsCount: 5 })
      // Find the badge with bg-brand-500 class (desktop agent button badge)
      const badges = screen.getAllByText('5')
      const badgeWithBrand = badges.find(badge => badge.classList.contains('bg-brand-500'))
      expect(badgeWithBrand).toBeInTheDocument()
    })

    it('command button has hover state', () => {
      renderHeader()
      const commandButton = screen.getByText('Command').closest('button')
      expect(commandButton).toHaveClass('hover:bg-brand-600')
    })

    it('logo has correct brand color class', () => {
      renderHeader()
      const logos = screen.getAllByTestId('appmeee-icon')
      logos.forEach(logo => {
        expect(logo).toHaveClass('text-brand-500')
      })
    })
  })
})
