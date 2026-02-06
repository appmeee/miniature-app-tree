import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
  type Mock,
} from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PersistentVoiceIndicator } from "../persistent-voice-indicator";
import type { VoiceParticipant } from "@/hooks/use-voice-connection";

// Mock framer-motion
vi.mock("framer-motion", () => ({
  motion: {
    div: ({
      children,
      className,
      ...props
    }: React.HTMLAttributes<HTMLDivElement> & { className?: string }) => (
      <div data-testid="motion-div" className={className} {...props}>
        {children}
      </div>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => (
    <>{children}</>
  ),
}));

// Mock cute icons
vi.mock("@/components/icons", () => ({
  CuteMicIcon: ({ className }: { className?: string }) => (
    <svg
      data-testid="mic-icon"
      className={className}
      aria-label="Microphone on"
    />
  ),
  CuteMicOffIcon: ({ className }: { className?: string }) => (
    <svg
      data-testid="mic-off-icon"
      className={className}
      aria-label="Microphone off"
    />
  ),
  CuteHeadphonesIcon: ({ className }: { className?: string }) => (
    <svg
      data-testid="headphones-icon"
      className={className}
      aria-label="Headphones on"
    />
  ),
  CuteHeadphonesOffIcon: ({ className }: { className?: string }) => (
    <svg
      data-testid="headphones-off-icon"
      className={className}
      aria-label="Headphones off"
    />
  ),
  CuteCallEndIcon: ({ className }: { className?: string }) => (
    <svg
      data-testid="call-end-icon"
      className={className}
      aria-label="End call"
    />
  ),
}));

// Mock the voice connection hook
const mockToggleMute = vi.fn();
const mockToggleDeafen = vi.fn();
const mockLeave = vi.fn();

interface MockVoiceState {
  isConnected: boolean;
  isConnecting: boolean;
  localMuted: boolean;
  localDeafened: boolean;
  toggleMute: Mock;
  toggleDeafen: Mock;
  leave: Mock;
}

let mockVoiceState: MockVoiceState = {
  isConnected: false,
  isConnecting: false,
  localMuted: false,
  localDeafened: false,
  toggleMute: mockToggleMute,
  toggleDeafen: mockToggleDeafen,
  leave: mockLeave,
};

vi.mock("@/hooks/use-voice-connection", () => ({
  useVoiceConnection: () => mockVoiceState,
}));

// Mock remote participants
let mockRemoteParticipants: VoiceParticipant[] = [];

vi.mock("@/stores/voice-connection-store", () => ({
  useRemoteParticipants: () => mockRemoteParticipants,
}));

// Mock tooltip components
vi.mock("@/components/ui/tooltip", () => ({
  Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipTrigger: ({
    children,
    asChild,
  }: {
    children: React.ReactNode;
    asChild?: boolean;
  }) => <div data-testid="tooltip-trigger">{children}</div>,
  TooltipContent: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="tooltip-content" role="tooltip">
      {children}
    </div>
  ),
}));

// Helper to create mock participants
function createMockParticipant(
  overrides: Partial<VoiceParticipant> = {},
): VoiceParticipant {
  return {
    id: "participant-1",
    name: "Test User",
    isLocal: false,
    isMuted: false,
    isSpeaking: false,
    ...overrides,
  };
}

// Helper to set mock voice state
function setMockVoiceState(overrides: Partial<MockVoiceState>) {
  mockVoiceState = {
    ...mockVoiceState,
    ...overrides,
  };
}

// Helper to reset all mocks to default state
function resetMocks() {
  mockVoiceState = {
    isConnected: false,
    isConnecting: false,
    localMuted: false,
    localDeafened: false,
    toggleMute: mockToggleMute,
    toggleDeafen: mockToggleDeafen,
    leave: mockLeave,
  };
  mockRemoteParticipants = [];
}

describe("PersistentVoiceIndicator", () => {
  beforeEach(() => {
    resetMocks();
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  // ==========================================
  // Visibility Logic Tests
  // ==========================================
  describe("visibility logic", () => {
    it("renders nothing when not connected and not connecting", () => {
      setMockVoiceState({ isConnected: false, isConnecting: false });
      const { container } = render(<PersistentVoiceIndicator />);
      expect(container.firstChild).toBeNull();
    });

    it("renders when connected", () => {
      setMockVoiceState({ isConnected: true, isConnecting: false });
      render(<PersistentVoiceIndicator />);
      expect(screen.getByTestId("motion-div")).toBeInTheDocument();
    });

    it("renders when connecting", () => {
      setMockVoiceState({ isConnected: false, isConnecting: true });
      render(<PersistentVoiceIndicator />);
      expect(screen.getByTestId("motion-div")).toBeInTheDocument();
    });

    it("renders when both connected and connecting", () => {
      setMockVoiceState({ isConnected: true, isConnecting: true });
      render(<PersistentVoiceIndicator />);
      expect(screen.getByTestId("motion-div")).toBeInTheDocument();
    });

    it("disappears when connection is lost", () => {
      setMockVoiceState({ isConnected: true });
      const { rerender, container } = render(<PersistentVoiceIndicator />);

      expect(screen.getByTestId("motion-div")).toBeInTheDocument();

      setMockVoiceState({ isConnected: false, isConnecting: false });
      rerender(<PersistentVoiceIndicator />);

      expect(container.firstChild).toBeNull();
    });

    it("appears when connection starts", () => {
      setMockVoiceState({ isConnected: false, isConnecting: false });
      const { rerender, container } = render(<PersistentVoiceIndicator />);

      expect(container.firstChild).toBeNull();

      setMockVoiceState({ isConnecting: true });
      rerender(<PersistentVoiceIndicator />);

      expect(screen.getByTestId("motion-div")).toBeInTheDocument();
    });

    it("transitions from connecting to connected state", () => {
      setMockVoiceState({ isConnected: false, isConnecting: true });
      const { rerender } = render(<PersistentVoiceIndicator />);

      expect(screen.getByText("...")).toBeInTheDocument();

      setMockVoiceState({ isConnected: true, isConnecting: false });
      rerender(<PersistentVoiceIndicator />);

      expect(screen.getByText("Voice")).toBeInTheDocument();
    });
  });

  // ==========================================
  // Connection State Indicator Tests
  // ==========================================
  describe("connection state indicator", () => {
    it("shows amber pulsing indicator when connecting", () => {
      setMockVoiceState({ isConnecting: true });
      render(<PersistentVoiceIndicator />);

      const indicator = document.querySelector(".bg-amber-500");
      expect(indicator).toBeInTheDocument();
      expect(indicator).toHaveClass("animate-pulse");
    });

    it("shows green indicator when connected", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const indicator = document.querySelector(".bg-emerald-500");
      expect(indicator).toBeInTheDocument();
      expect(indicator).not.toHaveClass("animate-pulse");
    });

    it('displays "..." text when connecting', () => {
      setMockVoiceState({ isConnecting: true });
      render(<PersistentVoiceIndicator />);
      expect(screen.getByText("...")).toBeInTheDocument();
    });

    it('displays "Voice" text when connected', () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);
      expect(screen.getByText("Voice")).toBeInTheDocument();
    });

    it("status indicator dot has correct size", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const dot = document.querySelector(".w-1\\.5.h-1\\.5");
      expect(dot).toBeInTheDocument();
    });

    it("status indicator dot is rounded", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const dot = document.querySelector(".rounded-full");
      expect(dot).toBeInTheDocument();
    });
  });

  // ==========================================
  // Participant Count Tests
  // ==========================================
  describe("participant count display", () => {
    it("does not show participant count when not connected", () => {
      setMockVoiceState({ isConnecting: true });
      mockRemoteParticipants = [createMockParticipant()];
      render(<PersistentVoiceIndicator />);

      expect(screen.queryByText(/\+1/)).not.toBeInTheDocument();
    });

    it("does not show participant count when no remote participants", () => {
      setMockVoiceState({ isConnected: true });
      mockRemoteParticipants = [];
      render(<PersistentVoiceIndicator />);

      expect(screen.queryByText(/\+/)).not.toBeInTheDocument();
    });

    it("shows participant count with one remote participant", () => {
      setMockVoiceState({ isConnected: true });
      mockRemoteParticipants = [
        createMockParticipant({ id: "1", name: "User 1" }),
      ];
      render(<PersistentVoiceIndicator />);

      expect(screen.getByText("+1")).toBeInTheDocument();
    });

    it("shows participant count with multiple remote participants", () => {
      setMockVoiceState({ isConnected: true });
      mockRemoteParticipants = [
        createMockParticipant({ id: "1", name: "User 1" }),
        createMockParticipant({ id: "2", name: "User 2" }),
        createMockParticipant({ id: "3", name: "User 3" }),
      ];
      render(<PersistentVoiceIndicator />);

      expect(screen.getByText("+3")).toBeInTheDocument();
    });

    it("excludes discord-voice bots from participant count", () => {
      setMockVoiceState({ isConnected: true });
      mockRemoteParticipants = [
        createMockParticipant({ id: "1", name: "discord-voice-bridge" }),
        createMockParticipant({ id: "2", name: "User 1" }),
      ];
      render(<PersistentVoiceIndicator />);

      expect(screen.getByText("+1")).toBeInTheDocument();
    });

    it("does not show count when all participants are bots", () => {
      setMockVoiceState({ isConnected: true });
      mockRemoteParticipants = [
        createMockParticipant({ id: "1", name: "discord-voice-bot-1" }),
        createMockParticipant({ id: "2", name: "discord-voice-bot-2" }),
      ];
      render(<PersistentVoiceIndicator />);

      expect(screen.queryByText(/\+/)).not.toBeInTheDocument();
    });

    it("updates participant count when participants change", () => {
      setMockVoiceState({ isConnected: true });
      mockRemoteParticipants = [
        createMockParticipant({ id: "1", name: "User 1" }),
      ];
      const { rerender } = render(<PersistentVoiceIndicator />);

      expect(screen.getByText("+1")).toBeInTheDocument();

      mockRemoteParticipants = [
        createMockParticipant({ id: "1", name: "User 1" }),
        createMockParticipant({ id: "2", name: "User 2" }),
      ];
      rerender(<PersistentVoiceIndicator />);

      expect(screen.getByText("+2")).toBeInTheDocument();
    });

    it("participant count has tabular-nums class for consistent width", () => {
      setMockVoiceState({ isConnected: true });
      mockRemoteParticipants = [createMockParticipant()];
      render(<PersistentVoiceIndicator />);

      const countElement = screen.getByText("+1");
      expect(countElement).toHaveClass("tabular-nums");
    });
  });

  // ==========================================
  // Control Buttons - Mute
  // ==========================================
  describe("mute button", () => {
    it("renders mute button when connected", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);
      expect(screen.getByTestId("mic-icon")).toBeInTheDocument();
    });

    it("does not render mute button when only connecting", () => {
      setMockVoiceState({ isConnecting: true });
      render(<PersistentVoiceIndicator />);
      expect(screen.queryByTestId("mic-icon")).not.toBeInTheDocument();
    });

    it("shows mic icon when not muted", () => {
      setMockVoiceState({ isConnected: true, localMuted: false });
      render(<PersistentVoiceIndicator />);
      expect(screen.getByTestId("mic-icon")).toBeInTheDocument();
      expect(screen.queryByTestId("mic-off-icon")).not.toBeInTheDocument();
    });

    it("shows mic-off icon when muted", () => {
      setMockVoiceState({ isConnected: true, localMuted: true });
      render(<PersistentVoiceIndicator />);
      expect(screen.getByTestId("mic-off-icon")).toBeInTheDocument();
      expect(screen.queryByTestId("mic-icon")).not.toBeInTheDocument();
    });

    it("calls toggleMute when mute button is clicked", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const buttons = screen.getAllByRole("button");
      const muteButton = buttons[0];
      fireEvent.click(muteButton);

      expect(mockToggleMute).toHaveBeenCalledTimes(1);
    });

    it("mute button has red styling when muted", () => {
      setMockVoiceState({ isConnected: true, localMuted: true });
      render(<PersistentVoiceIndicator />);

      const buttons = screen.getAllByRole("button");
      const muteButton = buttons[0];
      expect(muteButton).toHaveClass("text-red-500/80");
    });

    it("mute button has default styling when not muted", () => {
      setMockVoiceState({ isConnected: true, localMuted: false });
      render(<PersistentVoiceIndicator />);

      const buttons = screen.getAllByRole("button");
      const muteButton = buttons[0];
      expect(muteButton).toHaveClass("text-foreground/50");
    });

    it('shows "Mute" tooltip when not muted', () => {
      setMockVoiceState({ isConnected: true, localMuted: false });
      render(<PersistentVoiceIndicator />);

      const tooltipContents = screen.getAllByTestId("tooltip-content");
      expect(tooltipContents[0]).toHaveTextContent("Mute");
    });

    it('shows "Unmute" tooltip when muted', () => {
      setMockVoiceState({ isConnected: true, localMuted: true });
      render(<PersistentVoiceIndicator />);

      const tooltipContents = screen.getAllByTestId("tooltip-content");
      expect(tooltipContents[0]).toHaveTextContent("Unmute");
    });

    it("mute button has correct size classes", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const buttons = screen.getAllByRole("button");
      const muteButton = buttons[0];
      expect(muteButton).toHaveClass("h-5");
      expect(muteButton).toHaveClass("w-5");
    });
  });

  // ==========================================
  // Control Buttons - Deafen
  // ==========================================
  describe("deafen button", () => {
    it("renders deafen button when connected", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);
      expect(screen.getByTestId("headphones-icon")).toBeInTheDocument();
    });

    it("does not render deafen button when only connecting", () => {
      setMockVoiceState({ isConnecting: true });
      render(<PersistentVoiceIndicator />);
      expect(screen.queryByTestId("headphones-icon")).not.toBeInTheDocument();
    });

    it("shows headphones icon when not deafened", () => {
      setMockVoiceState({ isConnected: true, localDeafened: false });
      render(<PersistentVoiceIndicator />);
      expect(screen.getByTestId("headphones-icon")).toBeInTheDocument();
      expect(
        screen.queryByTestId("headphones-off-icon"),
      ).not.toBeInTheDocument();
    });

    it("shows headphones-off icon when deafened", () => {
      setMockVoiceState({ isConnected: true, localDeafened: true });
      render(<PersistentVoiceIndicator />);
      expect(screen.getByTestId("headphones-off-icon")).toBeInTheDocument();
      expect(screen.queryByTestId("headphones-icon")).not.toBeInTheDocument();
    });

    it("calls toggleDeafen when deafen button is clicked", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const buttons = screen.getAllByRole("button");
      const deafenButton = buttons[1];
      fireEvent.click(deafenButton);

      expect(mockToggleDeafen).toHaveBeenCalledTimes(1);
    });

    it("deafen button has red styling when deafened", () => {
      setMockVoiceState({ isConnected: true, localDeafened: true });
      render(<PersistentVoiceIndicator />);

      const buttons = screen.getAllByRole("button");
      const deafenButton = buttons[1];
      expect(deafenButton).toHaveClass("text-red-500/80");
    });

    it("deafen button has default styling when not deafened", () => {
      setMockVoiceState({ isConnected: true, localDeafened: false });
      render(<PersistentVoiceIndicator />);

      const buttons = screen.getAllByRole("button");
      const deafenButton = buttons[1];
      expect(deafenButton).toHaveClass("text-foreground/50");
    });

    it('shows "Deafen" tooltip when not deafened', () => {
      setMockVoiceState({ isConnected: true, localDeafened: false });
      render(<PersistentVoiceIndicator />);

      const tooltipContents = screen.getAllByTestId("tooltip-content");
      expect(tooltipContents[1]).toHaveTextContent("Deafen");
    });

    it('shows "Undeafen" tooltip when deafened', () => {
      setMockVoiceState({ isConnected: true, localDeafened: true });
      render(<PersistentVoiceIndicator />);

      const tooltipContents = screen.getAllByTestId("tooltip-content");
      expect(tooltipContents[1]).toHaveTextContent("Undeafen");
    });
  });

  // ==========================================
  // Control Buttons - Leave
  // ==========================================
  describe("leave button", () => {
    it("renders leave button when connected", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);
      expect(screen.getByTestId("call-end-icon")).toBeInTheDocument();
    });

    it("does not render leave button when only connecting", () => {
      setMockVoiceState({ isConnecting: true });
      render(<PersistentVoiceIndicator />);
      expect(screen.queryByTestId("call-end-icon")).not.toBeInTheDocument();
    });

    it("calls leave when leave button is clicked", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const buttons = screen.getAllByRole("button");
      const leaveButton = buttons[2];
      fireEvent.click(leaveButton);

      expect(mockLeave).toHaveBeenCalledTimes(1);
    });

    it("leave button has red styling by default", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const buttons = screen.getAllByRole("button");
      const leaveButton = buttons[2];
      expect(leaveButton).toHaveClass("text-red-500/70");
    });

    it('shows "Leave" tooltip', () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const tooltipContents = screen.getAllByTestId("tooltip-content");
      expect(tooltipContents[2]).toHaveTextContent("Leave");
    });
  });

  // ==========================================
  // Combined State Tests
  // ==========================================
  describe("combined audio states", () => {
    it("shows both muted and deafened state simultaneously", () => {
      setMockVoiceState({
        isConnected: true,
        localMuted: true,
        localDeafened: true,
      });
      render(<PersistentVoiceIndicator />);

      expect(screen.getByTestId("mic-off-icon")).toBeInTheDocument();
      expect(screen.getByTestId("headphones-off-icon")).toBeInTheDocument();
    });

    it("toggles mute state correctly", () => {
      setMockVoiceState({ isConnected: true, localMuted: false });
      const { rerender } = render(<PersistentVoiceIndicator />);

      expect(screen.getByTestId("mic-icon")).toBeInTheDocument();

      setMockVoiceState({ isConnected: true, localMuted: true });
      rerender(<PersistentVoiceIndicator />);

      expect(screen.getByTestId("mic-off-icon")).toBeInTheDocument();
    });

    it("toggles deafen state correctly", () => {
      setMockVoiceState({ isConnected: true, localDeafened: false });
      const { rerender } = render(<PersistentVoiceIndicator />);

      expect(screen.getByTestId("headphones-icon")).toBeInTheDocument();

      setMockVoiceState({ isConnected: true, localDeafened: true });
      rerender(<PersistentVoiceIndicator />);

      expect(screen.getByTestId("headphones-off-icon")).toBeInTheDocument();
    });
  });

  // ==========================================
  // Positioning Tests
  // ==========================================
  describe("positioning", () => {
    it("has fixed positioning", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const container = screen.getByTestId("motion-div");
      expect(container).toHaveClass("fixed");
    });

    it("is positioned at bottom of screen", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const container = screen.getByTestId("motion-div");
      expect(container).toHaveClass("bottom-2");
    });

    it("is horizontally centered", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const container = screen.getByTestId("motion-div");
      expect(container).toHaveClass("left-1/2");
      expect(container).toHaveClass("-translate-x-1/2");
    });

    it("has high z-index for visibility", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const container = screen.getByTestId("motion-div");
      expect(container).toHaveClass("z-50");
    });
  });

  // ==========================================
  // Styling Tests
  // ==========================================
  describe("styling", () => {
    it("applies rounded-full class to container", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const container = screen.getByTestId("motion-div");
      expect(container).toHaveClass("rounded-full");
    });

    it("has backdrop blur effect", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const container = screen.getByTestId("motion-div");
      expect(container).toHaveClass("backdrop-blur-md");
    });

    it("has border styling", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const container = screen.getByTestId("motion-div");
      expect(container).toHaveClass("border");
    });

    it("has shadow styling", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const container = screen.getByTestId("motion-div");
      expect(container).toHaveClass("shadow-sm");
    });

    it("applies custom className when provided", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator className="custom-class" />);

      const container = screen.getByTestId("motion-div");
      expect(container).toHaveClass("custom-class");
    });

    it("has flex container with centered items", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const container = screen.getByTestId("motion-div");
      expect(container).toHaveClass("flex");
      expect(container).toHaveClass("items-center");
    });

    it("has gap between items", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const container = screen.getByTestId("motion-div");
      expect(container).toHaveClass("gap-1.5");
    });

    it("has appropriate padding", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const container = screen.getByTestId("motion-div");
      expect(container).toHaveClass("px-2");
      expect(container).toHaveClass("py-1");
    });
  });

  // ==========================================
  // Separator Tests
  // ==========================================
  describe("separator", () => {
    it("renders separator div", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const separator = document.querySelector(".w-px.h-3");
      expect(separator).toBeInTheDocument();
    });

    it("separator has foreground opacity styling", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const separator = document.querySelector(".bg-foreground\\/10");
      expect(separator).toBeInTheDocument();
    });
  });

  // ==========================================
  // Accessibility Tests
  // ==========================================
  describe("accessibility", () => {
    it("all control buttons are accessible via role", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const buttons = screen.getAllByRole("button");
      expect(buttons.length).toBe(3);
    });

    it("icons have appropriate aria labels", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      expect(screen.getByLabelText("Microphone on")).toBeInTheDocument();
      expect(screen.getByLabelText("Headphones on")).toBeInTheDocument();
      expect(screen.getByLabelText("End call")).toBeInTheDocument();
    });

    it("muted state icons have appropriate aria labels", () => {
      setMockVoiceState({
        isConnected: true,
        localMuted: true,
        localDeafened: true,
      });
      render(<PersistentVoiceIndicator />);

      expect(screen.getByLabelText("Microphone off")).toBeInTheDocument();
      expect(screen.getByLabelText("Headphones off")).toBeInTheDocument();
    });

    it("buttons can be focused", async () => {
      const user = userEvent.setup();
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      await user.tab();
      expect(document.activeElement?.tagName).toBe("BUTTON");
    });

    it("mute button can be activated with keyboard (Enter)", async () => {
      const user = userEvent.setup();
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const buttons = screen.getAllByRole("button");
      buttons[0].focus();
      await user.keyboard("{Enter}");

      expect(mockToggleMute).toHaveBeenCalledTimes(1);
    });

    it("deafen button can be activated with keyboard (Space)", async () => {
      const user = userEvent.setup();
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const buttons = screen.getAllByRole("button");
      buttons[1].focus();
      await user.keyboard(" ");

      expect(mockToggleDeafen).toHaveBeenCalledTimes(1);
    });

    it("leave button can be activated with keyboard", async () => {
      const user = userEvent.setup();
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const buttons = screen.getAllByRole("button");
      buttons[2].focus();
      await user.keyboard("{Enter}");

      expect(mockLeave).toHaveBeenCalledTimes(1);
    });

    it("tooltips are present for all buttons", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const tooltipContents = screen.getAllByTestId("tooltip-content");
      expect(tooltipContents.length).toBe(3);
    });

    it("tooltip content is accessible via role", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const tooltips = screen.getAllByRole("tooltip");
      expect(tooltips.length).toBe(3);
    });
  });

  // ==========================================
  // Keyboard Navigation Tests
  // ==========================================
  describe("keyboard navigation", () => {
    it("allows tabbing through all controls", async () => {
      const user = userEvent.setup();
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const buttons = screen.getAllByRole("button");

      await user.tab();
      expect(buttons[0]).toHaveFocus();

      await user.tab();
      expect(buttons[1]).toHaveFocus();

      await user.tab();
      expect(buttons[2]).toHaveFocus();
    });

    it("allows shift-tabbing through controls in reverse", async () => {
      const user = userEvent.setup();
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const buttons = screen.getAllByRole("button");
      buttons[2].focus();

      await user.tab({ shift: true });
      expect(buttons[1]).toHaveFocus();

      await user.tab({ shift: true });
      expect(buttons[0]).toHaveFocus();
    });
  });

  // ==========================================
  // Edge Cases
  // ==========================================
  describe("edge cases", () => {
    it("handles rapid toggle clicks", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const buttons = screen.getAllByRole("button");
      const muteButton = buttons[0];

      fireEvent.click(muteButton);
      fireEvent.click(muteButton);
      fireEvent.click(muteButton);

      expect(mockToggleMute).toHaveBeenCalledTimes(3);
    });

    it("handles clicking all buttons in sequence", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const buttons = screen.getAllByRole("button");

      fireEvent.click(buttons[0]);
      fireEvent.click(buttons[1]);
      fireEvent.click(buttons[2]);

      expect(mockToggleMute).toHaveBeenCalledTimes(1);
      expect(mockToggleDeafen).toHaveBeenCalledTimes(1);
      expect(mockLeave).toHaveBeenCalledTimes(1);
    });

    it("handles many participants without breaking", () => {
      setMockVoiceState({ isConnected: true });
      mockRemoteParticipants = Array.from({ length: 50 }, (_, i) =>
        createMockParticipant({ id: `${i}`, name: `User ${i}` }),
      );
      render(<PersistentVoiceIndicator />);

      expect(screen.getByText("+50")).toBeInTheDocument();
    });

    it("handles participant with empty name", () => {
      setMockVoiceState({ isConnected: true });
      mockRemoteParticipants = [createMockParticipant({ name: "" })];
      render(<PersistentVoiceIndicator />);

      expect(screen.getByText("+1")).toBeInTheDocument();
    });

    it("handles participant with special characters in name", () => {
      setMockVoiceState({ isConnected: true });
      mockRemoteParticipants = [
        createMockParticipant({ name: 'User <script>alert("xss")</script>' }),
      ];
      render(<PersistentVoiceIndicator />);

      expect(screen.getByText("+1")).toBeInTheDocument();
    });

    it("does not break when voice hook returns undefined functions", () => {
      setMockVoiceState({
        isConnected: true,
        toggleMute: undefined as unknown as Mock,
        toggleDeafen: undefined as unknown as Mock,
        leave: undefined as unknown as Mock,
      });

      expect(() => {
        render(<PersistentVoiceIndicator />);
      }).not.toThrow();
    });
  });

  // ==========================================
  // Animation Wrapper Tests
  // ==========================================
  describe("animation wrapper", () => {
    it("wraps content in AnimatePresence", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      expect(screen.getByTestId("motion-div")).toBeInTheDocument();
    });

    it("motion.div receives className prop", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator className="test-class" />);

      const motionDiv = screen.getByTestId("motion-div");
      expect(motionDiv).toHaveClass("test-class");
    });

    it("motion wrapper contains all content", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const motionDiv = screen.getByTestId("motion-div");
      expect(motionDiv).toContainElement(screen.getByText("Voice"));
    });
  });

  // ==========================================
  // Controls Container Tests
  // ==========================================
  describe("controls container", () => {
    it("controls are rendered in a container", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const buttons = screen.getAllByRole("button");
      // Buttons exist within the motion-div container
      const motionDiv = screen.getByTestId("motion-div");
      buttons.forEach((button) => {
        expect(motionDiv).toContainElement(button);
      });
    });

    it("renders exactly 3 buttons when connected", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const buttons = screen.getAllByRole("button");
      expect(buttons.length).toBe(3);
    });

    it("renders 0 buttons when not connected", () => {
      setMockVoiceState({ isConnecting: true });
      render(<PersistentVoiceIndicator />);

      const buttons = screen.queryAllByRole("button");
      expect(buttons.length).toBe(0);
    });
  });

  // ==========================================
  // Status Text Styling Tests
  // ==========================================
  describe("status text styling", () => {
    it("status text has small font size", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const statusText = screen.getByText("Voice");
      expect(statusText).toHaveClass("text-[9px]");
    });

    it("status text has medium font weight", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const statusText = screen.getByText("Voice");
      expect(statusText).toHaveClass("font-medium");
    });

    it("status text has foreground opacity styling", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const statusText = screen.getByText("Voice");
      expect(statusText).toHaveClass("text-foreground/70");
    });

    it("participant count has small font size", () => {
      setMockVoiceState({ isConnected: true });
      mockRemoteParticipants = [createMockParticipant()];
      render(<PersistentVoiceIndicator />);

      const countText = screen.getByText("+1");
      expect(countText).toHaveClass("text-[9px]");
    });

    it("participant count has muted foreground color", () => {
      setMockVoiceState({ isConnected: true });
      mockRemoteParticipants = [createMockParticipant()];
      render(<PersistentVoiceIndicator />);

      const countText = screen.getByText("+1");
      expect(countText).toHaveClass("text-foreground/50");
    });
  });

  // ==========================================
  // Button Icon Styling Tests
  // ==========================================
  describe("button icon styling", () => {
    it("mic icon has correct size classes", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const micIcon = screen.getByTestId("mic-icon");
      expect(micIcon).toHaveClass("h-3");
      expect(micIcon).toHaveClass("w-3");
    });

    it("headphones icon has correct size classes", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const headphonesIcon = screen.getByTestId("headphones-icon");
      expect(headphonesIcon).toHaveClass("h-3");
      expect(headphonesIcon).toHaveClass("w-3");
    });

    it("call-end icon has correct size classes", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const callEndIcon = screen.getByTestId("call-end-icon");
      expect(callEndIcon).toHaveClass("h-3");
      expect(callEndIcon).toHaveClass("w-3");
    });
  });

  // ==========================================
  // Button Variant Tests
  // ==========================================
  describe("button variants", () => {
    it("all buttons use ghost variant", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const buttons = screen.getAllByRole("button");
      buttons.forEach((button) => {
        expect(button).toHaveClass("rounded-full");
      });
    });

    it("all buttons use icon size", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const buttons = screen.getAllByRole("button");
      buttons.forEach((button) => {
        expect(button).toHaveClass("h-5");
        expect(button).toHaveClass("w-5");
      });
    });
  });

  // ==========================================
  // Props Tests
  // ==========================================
  describe("props", () => {
    it("accepts className prop", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator className="my-custom-class" />);

      const container = screen.getByTestId("motion-div");
      expect(container).toHaveClass("my-custom-class");
    });

    it("merges custom className with default classes", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator className="my-custom-class" />);

      const container = screen.getByTestId("motion-div");
      expect(container).toHaveClass("fixed");
      expect(container).toHaveClass("bottom-2");
      expect(container).toHaveClass("my-custom-class");
    });

    it("renders without className prop", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator />);

      const container = screen.getByTestId("motion-div");
      expect(container).toBeInTheDocument();
    });

    it("handles undefined className", () => {
      setMockVoiceState({ isConnected: true });
      render(<PersistentVoiceIndicator className={undefined} />);

      const container = screen.getByTestId("motion-div");
      expect(container).toBeInTheDocument();
    });
  });
});
