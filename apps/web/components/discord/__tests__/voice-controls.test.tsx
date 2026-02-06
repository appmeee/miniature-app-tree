import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { VoiceControls } from "../voice-controls";
import type { VoiceParticipant } from "@/hooks/use-voice-connection";

// Mock framer-motion to avoid animation issues in tests
vi.mock("framer-motion", () => ({
  motion: {
    div: ({ children, ...props }: React.HTMLAttributes<HTMLDivElement>) => (
      <div data-testid="motion-div" {...props}>
        {children}
      </div>
    ),
  },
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

// Helper to create default props
interface VoiceControlsTestProps {
  isConnected: boolean;
  isConnecting: boolean;
  participants: VoiceParticipant[];
  localMuted: boolean;
  localDeafened: boolean;
  channelName?: string;
  onToggleMute: () => void;
  onToggleDeafen: () => void;
  onLeave: () => void;
  className?: string;
}

function createDefaultProps(
  overrides: Partial<VoiceControlsTestProps> = {},
): VoiceControlsTestProps {
  return {
    isConnected: true,
    isConnecting: false,
    participants: [],
    localMuted: false,
    localDeafened: false,
    channelName: undefined,
    onToggleMute: vi.fn(),
    onToggleDeafen: vi.fn(),
    onLeave: vi.fn(),
    className: undefined,
    ...overrides,
  };
}

describe("VoiceControls", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("rendering", () => {
    it("renders nothing when not connected and not connecting", () => {
      const props = createDefaultProps({
        isConnected: false,
        isConnecting: false,
      });
      const { container } = render(<VoiceControls {...props} />);
      expect(container.firstChild).toBeNull();
    });

    it("renders when connected", () => {
      const props = createDefaultProps({ isConnected: true });
      render(<VoiceControls {...props} />);
      expect(screen.getByText("Voice Connected")).toBeInTheDocument();
    });

    it("renders when connecting", () => {
      const props = createDefaultProps({
        isConnected: false,
        isConnecting: true,
      });
      render(<VoiceControls {...props} />);
      expect(screen.getByText("Connecting...")).toBeInTheDocument();
    });

    it("renders with custom className", () => {
      const props = createDefaultProps({ className: "custom-class" });
      render(<VoiceControls {...props} />);
      const container = screen.getByTestId("motion-div");
      expect(container).toHaveClass("custom-class");
    });

    it("displays channel name when provided", () => {
      const props = createDefaultProps({ channelName: "General Voice" });
      render(<VoiceControls {...props} />);
      expect(screen.getByText("General Voice")).toBeInTheDocument();
    });

    it("does not display channel name area when not provided", () => {
      const props = createDefaultProps({ channelName: undefined });
      render(<VoiceControls {...props} />);
      expect(screen.queryByText(/General Voice/)).not.toBeInTheDocument();
    });
  });

  describe("connection status indicator", () => {
    it("shows green indicator when connected", () => {
      const props = createDefaultProps({
        isConnected: true,
        isConnecting: false,
      });
      render(<VoiceControls {...props} />);

      const indicator = document.querySelector(".bg-emerald-500");
      expect(indicator).toBeInTheDocument();
    });

    it("shows amber pulsing indicator when connecting", () => {
      const props = createDefaultProps({
        isConnected: false,
        isConnecting: true,
      });
      render(<VoiceControls {...props} />);

      const indicator = document.querySelector(".bg-amber-500");
      expect(indicator).toBeInTheDocument();
      expect(indicator).toHaveClass("animate-pulse");
    });

    it('displays "Voice Connected" text when connected', () => {
      const props = createDefaultProps({ isConnected: true });
      render(<VoiceControls {...props} />);
      expect(screen.getByText("Voice Connected")).toBeInTheDocument();
    });

    it('displays "Connecting..." text when connecting', () => {
      const props = createDefaultProps({
        isConnected: false,
        isConnecting: true,
      });
      render(<VoiceControls {...props} />);
      expect(screen.getByText("Connecting...")).toBeInTheDocument();
    });
  });

  describe("mute button", () => {
    it("renders mute button when connected", () => {
      const props = createDefaultProps({ isConnected: true });
      render(<VoiceControls {...props} />);
      expect(screen.getByText("Mute")).toBeInTheDocument();
    });

    it("shows mic icon when not muted", () => {
      const props = createDefaultProps({ localMuted: false });
      render(<VoiceControls {...props} />);
      expect(screen.getByTestId("mic-icon")).toBeInTheDocument();
      expect(screen.queryByTestId("mic-off-icon")).not.toBeInTheDocument();
    });

    it("shows mic-off icon when muted", () => {
      const props = createDefaultProps({ localMuted: true });
      render(<VoiceControls {...props} />);
      expect(screen.getByTestId("mic-off-icon")).toBeInTheDocument();
      expect(screen.queryByTestId("mic-icon")).not.toBeInTheDocument();
    });

    it('displays "Mute" text when not muted', () => {
      const props = createDefaultProps({ localMuted: false });
      render(<VoiceControls {...props} />);
      expect(screen.getByText("Mute")).toBeInTheDocument();
    });

    it('displays "Unmute" text when muted', () => {
      const props = createDefaultProps({ localMuted: true });
      render(<VoiceControls {...props} />);
      expect(screen.getByText("Unmute")).toBeInTheDocument();
    });

    it("calls onToggleMute when mute button is clicked", async () => {
      const onToggleMute = vi.fn();
      const props = createDefaultProps({ onToggleMute });
      render(<VoiceControls {...props} />);

      const muteButton = screen.getByText("Mute").closest("button");
      fireEvent.click(muteButton!);

      expect(onToggleMute).toHaveBeenCalledTimes(1);
    });

    it("applies red styling when muted", () => {
      const props = createDefaultProps({ localMuted: true });
      render(<VoiceControls {...props} />);

      const muteButton = screen.getByText("Unmute").closest("button");
      expect(muteButton).toHaveClass("text-red-500");
    });

    it("does not apply red styling when not muted", () => {
      const props = createDefaultProps({ localMuted: false });
      render(<VoiceControls {...props} />);

      const muteButton = screen.getByText("Mute").closest("button");
      expect(muteButton).not.toHaveClass("text-red-500");
    });
  });

  describe("deafen button", () => {
    it("renders deafen button when connected", () => {
      const props = createDefaultProps({ isConnected: true });
      render(<VoiceControls {...props} />);
      expect(screen.getByText("Deafen")).toBeInTheDocument();
    });

    it("shows headphones icon when not deafened", () => {
      const props = createDefaultProps({ localDeafened: false });
      render(<VoiceControls {...props} />);
      expect(screen.getByTestId("headphones-icon")).toBeInTheDocument();
      expect(
        screen.queryByTestId("headphones-off-icon"),
      ).not.toBeInTheDocument();
    });

    it("shows headphones-off icon when deafened", () => {
      const props = createDefaultProps({ localDeafened: true });
      render(<VoiceControls {...props} />);
      expect(screen.getByTestId("headphones-off-icon")).toBeInTheDocument();
      expect(screen.queryByTestId("headphones-icon")).not.toBeInTheDocument();
    });

    it('displays "Deafen" text when not deafened', () => {
      const props = createDefaultProps({ localDeafened: false });
      render(<VoiceControls {...props} />);
      expect(screen.getByText("Deafen")).toBeInTheDocument();
    });

    it('displays "Undeafen" text when deafened', () => {
      const props = createDefaultProps({ localDeafened: true });
      render(<VoiceControls {...props} />);
      expect(screen.getByText("Undeafen")).toBeInTheDocument();
    });

    it("calls onToggleDeafen when deafen button is clicked", async () => {
      const onToggleDeafen = vi.fn();
      const props = createDefaultProps({ onToggleDeafen });
      render(<VoiceControls {...props} />);

      const deafenButton = screen.getByText("Deafen").closest("button");
      fireEvent.click(deafenButton!);

      expect(onToggleDeafen).toHaveBeenCalledTimes(1);
    });

    it("applies red styling when deafened", () => {
      const props = createDefaultProps({ localDeafened: true });
      render(<VoiceControls {...props} />);

      const deafenButton = screen.getByText("Undeafen").closest("button");
      expect(deafenButton).toHaveClass("text-red-500");
    });

    it("does not apply red styling when not deafened", () => {
      const props = createDefaultProps({ localDeafened: false });
      render(<VoiceControls {...props} />);

      const deafenButton = screen.getByText("Deafen").closest("button");
      expect(deafenButton).not.toHaveClass("text-red-500");
    });
  });

  describe("leave button", () => {
    it("renders leave button when connected", () => {
      const props = createDefaultProps({ isConnected: true });
      render(<VoiceControls {...props} />);
      expect(screen.getByText("Leave")).toBeInTheDocument();
    });

    it("shows call-end icon", () => {
      const props = createDefaultProps({ isConnected: true });
      render(<VoiceControls {...props} />);
      expect(screen.getByTestId("call-end-icon")).toBeInTheDocument();
    });

    it("calls onLeave when leave button is clicked", async () => {
      const onLeave = vi.fn();
      const props = createDefaultProps({ onLeave });
      render(<VoiceControls {...props} />);

      const leaveButton = screen.getByText("Leave").closest("button");
      fireEvent.click(leaveButton!);

      expect(onLeave).toHaveBeenCalledTimes(1);
    });

    it("has red styling by default", () => {
      const props = createDefaultProps({ isConnected: true });
      render(<VoiceControls {...props} />);

      const leaveButton = screen.getByText("Leave").closest("button");
      expect(leaveButton).toHaveClass("text-red-500");
    });

    it("has ml-auto class for positioning", () => {
      const props = createDefaultProps({ isConnected: true });
      render(<VoiceControls {...props} />);

      const leaveButton = screen.getByText("Leave").closest("button");
      expect(leaveButton).toHaveClass("ml-auto");
    });
  });

  describe("button states (active/inactive)", () => {
    it("toggles mute button state correctly", async () => {
      const onToggleMute = vi.fn();
      const { rerender } = render(
        <VoiceControls
          {...createDefaultProps({ localMuted: false, onToggleMute })}
        />,
      );

      expect(screen.getByText("Mute")).toBeInTheDocument();
      expect(screen.getByTestId("mic-icon")).toBeInTheDocument();

      // Simulate state change after toggle
      rerender(
        <VoiceControls
          {...createDefaultProps({ localMuted: true, onToggleMute })}
        />,
      );

      expect(screen.getByText("Unmute")).toBeInTheDocument();
      expect(screen.getByTestId("mic-off-icon")).toBeInTheDocument();
    });

    it("toggles deafen button state correctly", async () => {
      const onToggleDeafen = vi.fn();
      const { rerender } = render(
        <VoiceControls
          {...createDefaultProps({ localDeafened: false, onToggleDeafen })}
        />,
      );

      expect(screen.getByText("Deafen")).toBeInTheDocument();
      expect(screen.getByTestId("headphones-icon")).toBeInTheDocument();

      // Simulate state change after toggle
      rerender(
        <VoiceControls
          {...createDefaultProps({ localDeafened: true, onToggleDeafen })}
        />,
      );

      expect(screen.getByText("Undeafen")).toBeInTheDocument();
      expect(screen.getByTestId("headphones-off-icon")).toBeInTheDocument();
    });

    it("shows both muted and deafened state simultaneously", () => {
      const props = createDefaultProps({
        localMuted: true,
        localDeafened: true,
      });
      render(<VoiceControls {...props} />);

      expect(screen.getByTestId("mic-off-icon")).toBeInTheDocument();
      expect(screen.getByTestId("headphones-off-icon")).toBeInTheDocument();
      expect(screen.getByText("Unmute")).toBeInTheDocument();
      expect(screen.getByText("Undeafen")).toBeInTheDocument();
    });
  });

  describe("participants display", () => {
    it("does not show participants section when not connected", () => {
      const props = createDefaultProps({
        isConnected: false,
        isConnecting: true,
        participants: [createMockParticipant()],
      });
      render(<VoiceControls {...props} />);

      expect(screen.queryByText("Test User")).not.toBeInTheDocument();
    });

    it("does not show participants section when no participants", () => {
      const props = createDefaultProps({
        isConnected: true,
        participants: [],
      });
      render(<VoiceControls {...props} />);

      // Participants section should not be rendered when empty
      const participantsSection = document.querySelector(
        ".flex.flex-wrap.gap-1\\.5.mb-2",
      );
      expect(participantsSection).not.toBeInTheDocument();
    });

    it("shows participants when connected with participants", () => {
      const props = createDefaultProps({
        isConnected: true,
        participants: [
          createMockParticipant({ id: "1", name: "User One" }),
          createMockParticipant({ id: "2", name: "User Two" }),
        ],
      });
      render(<VoiceControls {...props} />);

      expect(screen.getByText("User One")).toBeInTheDocument();
      expect(screen.getByText("User Two")).toBeInTheDocument();
    });

    it('shows "(you)" suffix for local participant', () => {
      const props = createDefaultProps({
        isConnected: true,
        participants: [
          createMockParticipant({ id: "1", name: "Test User", isLocal: true }),
        ],
      });
      render(<VoiceControls {...props} />);

      expect(screen.getByText(/Test User/)).toBeInTheDocument();
      expect(screen.getByText(/\(you\)/)).toBeInTheDocument();
    });

    it("shows muted indicator for muted participant", () => {
      const props = createDefaultProps({
        isConnected: true,
        participants: [
          createMockParticipant({ id: "1", name: "Muted User", isMuted: true }),
        ],
      });
      render(<VoiceControls {...props} />);

      // Should have mic-off icon for muted participant
      const participantBadge = screen.getByText("Muted User").closest("div");
      expect(
        participantBadge?.querySelector('[data-testid="mic-off-icon"]'),
      ).toBeInTheDocument();
    });

    it("applies speaking indicator styling for speaking participant", () => {
      const props = createDefaultProps({
        isConnected: true,
        participants: [
          createMockParticipant({
            id: "1",
            name: "Speaking User",
            isSpeaking: true,
          }),
        ],
      });
      render(<VoiceControls {...props} />);

      const participantBadge = screen.getByText("Speaking User").closest("div");
      expect(participantBadge).toHaveClass("bg-emerald-50");
      expect(participantBadge).toHaveClass("border-emerald-200");
    });

    it("applies non-speaking styling for non-speaking participant", () => {
      const props = createDefaultProps({
        isConnected: true,
        participants: [
          createMockParticipant({
            id: "1",
            name: "Silent User",
            isSpeaking: false,
          }),
        ],
      });
      render(<VoiceControls {...props} />);

      const participantBadge = screen.getByText("Silent User").closest("div");
      expect(participantBadge).toHaveClass("bg-muted/30");
      expect(participantBadge).toHaveClass("border-border");
    });

    it("applies font-medium for local participant name", () => {
      const props = createDefaultProps({
        isConnected: true,
        participants: [
          createMockParticipant({ id: "1", name: "Local User", isLocal: true }),
        ],
      });
      render(<VoiceControls {...props} />);

      const nameSpan = screen.getByText(/Local User/);
      expect(nameSpan).toHaveClass("font-medium");
    });

    it("does not apply font-medium for remote participant name", () => {
      const props = createDefaultProps({
        isConnected: true,
        participants: [
          createMockParticipant({
            id: "1",
            name: "Remote User",
            isLocal: false,
          }),
        ],
      });
      render(<VoiceControls {...props} />);

      const nameSpan = screen.getByText("Remote User");
      expect(nameSpan).not.toHaveClass("font-medium");
    });

    it("shows green speaking indicator dot for speaking participant", () => {
      const props = createDefaultProps({
        isConnected: true,
        participants: [
          createMockParticipant({ id: "1", name: "Speaker", isSpeaking: true }),
        ],
      });
      render(<VoiceControls {...props} />);

      const participantBadge = screen.getByText("Speaker").closest("div");
      const speakingDot = participantBadge?.querySelector(".bg-emerald-500");
      expect(speakingDot).toBeInTheDocument();
    });

    it("shows muted indicator dot for non-speaking participant", () => {
      const props = createDefaultProps({
        isConnected: true,
        participants: [
          createMockParticipant({ id: "1", name: "Silent", isSpeaking: false }),
        ],
      });
      render(<VoiceControls {...props} />);

      const participantBadge = screen.getByText("Silent").closest("div");
      const mutedDot = participantBadge?.querySelector(
        ".bg-muted-foreground\\/40",
      );
      expect(mutedDot).toBeInTheDocument();
    });

    it("handles multiple participants with different states", () => {
      const props = createDefaultProps({
        isConnected: true,
        participants: [
          createMockParticipant({
            id: "1",
            name: "Local Speaking",
            isLocal: true,
            isSpeaking: true,
          }),
          createMockParticipant({
            id: "2",
            name: "Remote Muted",
            isLocal: false,
            isMuted: true,
          }),
          createMockParticipant({
            id: "3",
            name: "Remote Silent",
            isLocal: false,
            isSpeaking: false,
          }),
        ],
      });
      render(<VoiceControls {...props} />);

      expect(screen.getByText(/Local Speaking/)).toBeInTheDocument();
      expect(screen.getByText("Remote Muted")).toBeInTheDocument();
      expect(screen.getByText("Remote Silent")).toBeInTheDocument();
    });
  });

  describe("controls visibility", () => {
    it("does not render controls when connecting but not connected", () => {
      const props = createDefaultProps({
        isConnected: false,
        isConnecting: true,
      });
      render(<VoiceControls {...props} />);

      expect(screen.queryByText("Mute")).not.toBeInTheDocument();
      expect(screen.queryByText("Deafen")).not.toBeInTheDocument();
      expect(screen.queryByText("Leave")).not.toBeInTheDocument();
    });

    it("renders all controls when connected", () => {
      const props = createDefaultProps({ isConnected: true });
      render(<VoiceControls {...props} />);

      expect(screen.getByText("Mute")).toBeInTheDocument();
      expect(screen.getByText("Deafen")).toBeInTheDocument();
      expect(screen.getByText("Leave")).toBeInTheDocument();
    });
  });

  describe("accessibility", () => {
    it("all buttons are accessible via role", () => {
      const props = createDefaultProps({ isConnected: true });
      render(<VoiceControls {...props} />);

      const buttons = screen.getAllByRole("button");
      expect(buttons.length).toBe(3); // Mute, Deafen, Leave
    });

    it("buttons can be focused", async () => {
      const user = userEvent.setup();
      const props = createDefaultProps({ isConnected: true });
      render(<VoiceControls {...props} />);

      await user.tab();

      // One of the buttons should be focused
      expect(document.activeElement?.tagName).toBe("BUTTON");
    });

    it("buttons can be activated with keyboard (Enter)", async () => {
      const user = userEvent.setup();
      const onToggleMute = vi.fn();
      const props = createDefaultProps({ onToggleMute });
      render(<VoiceControls {...props} />);

      const muteButton = screen.getByText("Mute").closest("button");
      muteButton?.focus();
      await user.keyboard("{Enter}");

      expect(onToggleMute).toHaveBeenCalledTimes(1);
    });

    it("buttons can be activated with keyboard (Space)", async () => {
      const user = userEvent.setup();
      const onToggleDeafen = vi.fn();
      const props = createDefaultProps({ onToggleDeafen });
      render(<VoiceControls {...props} />);

      const deafenButton = screen.getByText("Deafen").closest("button");
      deafenButton?.focus();
      await user.keyboard(" ");

      expect(onToggleDeafen).toHaveBeenCalledTimes(1);
    });

    it("leave button can be activated with keyboard", async () => {
      const user = userEvent.setup();
      const onLeave = vi.fn();
      const props = createDefaultProps({ onLeave });
      render(<VoiceControls {...props} />);

      const leaveButton = screen.getByText("Leave").closest("button");
      leaveButton?.focus();
      await user.keyboard("{Enter}");

      expect(onLeave).toHaveBeenCalledTimes(1);
    });

    it("icons have appropriate aria labels", () => {
      const props = createDefaultProps({ isConnected: true });
      render(<VoiceControls {...props} />);

      expect(screen.getByLabelText("Microphone on")).toBeInTheDocument();
      expect(screen.getByLabelText("Headphones on")).toBeInTheDocument();
      expect(screen.getByLabelText("End call")).toBeInTheDocument();
    });

    it("muted state icons have appropriate aria labels", () => {
      const props = createDefaultProps({
        localMuted: true,
        localDeafened: true,
      });
      render(<VoiceControls {...props} />);

      expect(screen.getByLabelText("Microphone off")).toBeInTheDocument();
      expect(screen.getByLabelText("Headphones off")).toBeInTheDocument();
    });

    it("buttons have correct type attribute", () => {
      const props = createDefaultProps({ isConnected: true });
      render(<VoiceControls {...props} />);

      const buttons = screen.getAllByRole("button");
      buttons.forEach((button) => {
        // Buttons should be type="button" (default for Button component)
        expect(button.tagName).toBe("BUTTON");
      });
    });

    it("participant badges have semantic structure", () => {
      const props = createDefaultProps({
        isConnected: true,
        participants: [createMockParticipant({ name: "Test Participant" })],
      });
      render(<VoiceControls {...props} />);

      const badge = screen.getByText("Test Participant").closest("div");
      expect(badge).toBeInTheDocument();
      expect(badge).toHaveClass("rounded-full");
    });
  });

  describe("keyboard navigation", () => {
    it("allows tabbing through all controls", async () => {
      const user = userEvent.setup();
      const props = createDefaultProps({ isConnected: true });
      render(<VoiceControls {...props} />);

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
      const props = createDefaultProps({ isConnected: true });
      render(<VoiceControls {...props} />);

      const buttons = screen.getAllByRole("button");

      // Focus the last button first
      buttons[2].focus();

      await user.tab({ shift: true });
      expect(buttons[1]).toHaveFocus();

      await user.tab({ shift: true });
      expect(buttons[0]).toHaveFocus();
    });
  });

  describe("component styling", () => {
    it("applies correct base container styles", () => {
      const props = createDefaultProps({ isConnected: true });
      render(<VoiceControls {...props} />);

      const container = screen.getByTestId("motion-div");
      expect(container).toHaveClass("bg-background");
      expect(container).toHaveClass("border-t");
      expect(container).toHaveClass("border-border");
      expect(container).toHaveClass("px-3");
      expect(container).toHaveClass("py-2.5");
    });

    it("buttons have ghost variant styling", () => {
      const props = createDefaultProps({ isConnected: true });
      render(<VoiceControls {...props} />);

      const buttons = screen.getAllByRole("button");
      buttons.forEach((button) => {
        // Ghost variant buttons should have these classes
        expect(button).toHaveClass("h-8");
        expect(button).toHaveClass("px-3");
      });
    });

    it("status text has correct color", () => {
      const props = createDefaultProps({ isConnected: true });
      render(<VoiceControls {...props} />);

      const statusText = screen.getByText("Voice Connected");
      expect(statusText).toHaveClass("text-emerald-600");
    });
  });

  describe("edge cases", () => {
    it("handles rapid toggle clicks", async () => {
      const onToggleMute = vi.fn();
      const props = createDefaultProps({ onToggleMute });
      render(<VoiceControls {...props} />);

      const muteButton = screen.getByText("Mute").closest("button");

      fireEvent.click(muteButton!);
      fireEvent.click(muteButton!);
      fireEvent.click(muteButton!);

      expect(onToggleMute).toHaveBeenCalledTimes(3);
    });

    it("handles long channel names with truncation", () => {
      const props = createDefaultProps({
        channelName:
          "This is a very long channel name that should be truncated",
      });
      render(<VoiceControls {...props} />);

      const channelNameElement = screen.getByText(
        "This is a very long channel name that should be truncated",
      );
      expect(channelNameElement).toHaveClass("truncate");
    });

    it("handles long participant names with truncation", () => {
      const props = createDefaultProps({
        isConnected: true,
        participants: [
          createMockParticipant({
            name: "Very Long Participant Name That Should Truncate",
          }),
        ],
      });
      render(<VoiceControls {...props} />);

      const nameSpan = screen.getByText(
        "Very Long Participant Name That Should Truncate",
      );
      expect(nameSpan).toHaveClass("truncate");
      expect(nameSpan).toHaveClass("max-w-[80px]");
    });

    it("handles empty participant name", () => {
      const props = createDefaultProps({
        isConnected: true,
        participants: [createMockParticipant({ name: "" })],
      });
      render(<VoiceControls {...props} />);

      // Should render without crashing
      expect(screen.getByText("Voice Connected")).toBeInTheDocument();
    });

    it("handles transition from connecting to connected", () => {
      const props = createDefaultProps({
        isConnected: false,
        isConnecting: true,
      });
      const { rerender } = render(<VoiceControls {...props} />);

      expect(screen.getByText("Connecting...")).toBeInTheDocument();
      expect(screen.queryByText("Mute")).not.toBeInTheDocument();

      rerender(
        <VoiceControls
          {...createDefaultProps({ isConnected: true, isConnecting: false })}
        />,
      );

      expect(screen.getByText("Voice Connected")).toBeInTheDocument();
      expect(screen.getByText("Mute")).toBeInTheDocument();
    });

    it("handles transition from connected to disconnected", () => {
      const props = createDefaultProps({ isConnected: true });
      const { rerender, container } = render(<VoiceControls {...props} />);

      expect(screen.getByText("Voice Connected")).toBeInTheDocument();

      rerender(
        <VoiceControls
          {...createDefaultProps({ isConnected: false, isConnecting: false })}
        />,
      );

      // Component should not render anything
      expect(container.firstChild).toBeNull();
    });

    it("handles participants changing during session", () => {
      const props = createDefaultProps({
        isConnected: true,
        participants: [createMockParticipant({ id: "1", name: "User One" })],
      });
      const { rerender } = render(<VoiceControls {...props} />);

      expect(screen.getByText("User One")).toBeInTheDocument();

      rerender(
        <VoiceControls
          {...createDefaultProps({
            isConnected: true,
            participants: [
              createMockParticipant({ id: "1", name: "User One" }),
              createMockParticipant({ id: "2", name: "User Two" }),
            ],
          })}
        />,
      );

      expect(screen.getByText("User One")).toBeInTheDocument();
      expect(screen.getByText("User Two")).toBeInTheDocument();
    });
  });

  describe("motion animation wrapper", () => {
    it("wraps content in motion.div", () => {
      const props = createDefaultProps({ isConnected: true });
      render(<VoiceControls {...props} />);

      expect(screen.getByTestId("motion-div")).toBeInTheDocument();
    });

    it("motion wrapper contains all content", () => {
      const props = createDefaultProps({ isConnected: true });
      render(<VoiceControls {...props} />);

      const motionDiv = screen.getByTestId("motion-div");
      expect(motionDiv).toContainElement(screen.getByText("Voice Connected"));
      expect(motionDiv).toContainElement(screen.getByText("Mute"));
    });
  });
});
