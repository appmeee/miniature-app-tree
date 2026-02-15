import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
  beforeAll,
} from "vitest";
import {
  render,
  screen,
  waitFor,
  cleanup,
  fireEvent,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// Mock toast notifications
const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();
vi.mock("sonner", () => ({
  toast: {
    success: (message: string) => mockToastSuccess(message),
    error: (message: string) => mockToastError(message),
  },
}));

// Mock useAgentSettings hook
const mockInitializeSettings = vi.fn();
const mockUpdateSettings = vi.fn();
const mockUpdateFeature = vi.fn();
const mockSetControlMode = vi.fn();
const mockPauseAgent = vi.fn();
const mockResumeAgent = vi.fn();

interface MockAgentSettings {
  id: string;
  userId: string;
  controlMode: "MANUAL" | "SEMI_AUTO" | "FULL_AUTO";
  isPaused: boolean;
  pausedAt: Date | null;
  pauseReason: string | null;
  minConfidenceThreshold: number;
  autoApprovalThreshold: number;
  maxActionsPerHour: number;
  maxActionsPerDay: number;
  featureSettings: Array<{
    action: string;
    enabled: boolean;
  }>;
}

let mockSettings: MockAgentSettings | null = null;
let mockIsLoading = false;
let mockError: string | null = null;

vi.mock("@/hooks/use-agent-settings", () => ({
  useAgentSettings: () => ({
    settings: mockSettings,
    isLoading: mockIsLoading,
    error: mockError,
    setControlMode: mockSetControlMode,
    pauseAgent: mockPauseAgent,
    resumeAgent: mockResumeAgent,
    updateSettings: mockUpdateSettings,
    updateFeature: mockUpdateFeature,
    initializeSettings: mockInitializeSettings,
  }),
}));

// Mock cute icons
vi.mock("@/components/icons/cute-icons", () => ({
  CuteBotIcon: ({ className }: { className?: string }) => (
    <span data-testid="bot-icon" className={className}>
      Bot
    </span>
  ),
  CuteHandIcon: ({ className }: { className?: string }) => (
    <span data-testid="hand-icon" className={className}>
      Hand
    </span>
  ),
  CuteSlidersIcon: ({ className }: { className?: string }) => (
    <span data-testid="sliders-icon" className={className}>
      Sliders
    </span>
  ),
  CutePauseIcon: ({ className }: { className?: string }) => (
    <span data-testid="pause-icon" className={className}>
      Pause
    </span>
  ),
  CutePlayIcon: ({ className }: { className?: string }) => (
    <span data-testid="play-icon" className={className}>
      Play
    </span>
  ),
  CuteSparklesIcon: ({ className }: { className?: string }) => (
    <span data-testid="sparkles-icon" className={className}>
      Sparkles
    </span>
  ),
  CuteInfoIcon: ({ className }: { className?: string }) => (
    <span data-testid="info-icon" className={className}>
      Info
    </span>
  ),
  CuteZapIcon: ({ className }: { className?: string }) => (
    <span data-testid="zap-icon" className={className}>
      Zap
    </span>
  ),
  CuteMessageIcon: ({ className }: { className?: string }) => (
    <span data-testid="message-icon" className={className}>
      Message
    </span>
  ),
  CuteAlertIcon: ({ className }: { className?: string }) => (
    <span data-testid="alert-icon" className={className}>
      Alert
    </span>
  ),
  CuteEditIcon: ({ className }: { className?: string }) => (
    <span data-testid="edit-icon" className={className}>
      Edit
    </span>
  ),
  CuteClockIcon: ({ className }: { className?: string }) => (
    <span data-testid="clock-icon" className={className}>
      Clock
    </span>
  ),
  CuteTagIcon: ({ className }: { className?: string }) => (
    <span data-testid="tag-icon" className={className}>
      Tag
    </span>
  ),
  CuteLinkIcon: ({ className }: { className?: string }) => (
    <span data-testid="link-icon" className={className}>
      Link
    </span>
  ),
  CuteGlobeIcon: ({ className }: { className?: string }) => (
    <span data-testid="globe-icon" className={className}>
      Globe
    </span>
  ),
  CuteRefreshIcon: ({ className }: { className?: string }) => (
    <span data-testid="refresh-icon" className={className}>
      Refresh
    </span>
  ),
  CuteShieldIcon: ({ className }: { className?: string }) => (
    <span data-testid="shield-icon" className={className}>
      Shield
    </span>
  ),
}));

vi.mock("@/hooks/use-openclaw", () => ({
  useOpenClaw: vi.fn().mockReturnValue({
    status: null,
    isLoading: false,
    error: null,
    connect: vi.fn(),
    disconnect: vi.fn(),
    verify: vi.fn(),
    testConnection: vi.fn(),
    refreshStatus: vi.fn(),
  }),
}));

// Mock ResizeObserver for Radix UI components
class ResizeObserverMock implements ResizeObserver {
  callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}

global.ResizeObserver = ResizeObserverMock as unknown as typeof ResizeObserver;

// Additional mocks for Radix UI pointer capture APIs
beforeAll(() => {
  if (!Element.prototype.hasPointerCapture) {
    Element.prototype.hasPointerCapture = vi.fn().mockReturnValue(false);
  }
  if (!Element.prototype.setPointerCapture) {
    Element.prototype.setPointerCapture = vi.fn();
  }
  if (!Element.prototype.releasePointerCapture) {
    Element.prototype.releasePointerCapture = vi.fn();
  }
  if (!Element.prototype.scrollIntoView) {
    Element.prototype.scrollIntoView = vi.fn();
  }
});

// Import component after mocks
import { AgentTab } from "../agent-tab";
import { Tabs } from "@/components/ui/tabs";
import { TooltipProvider } from "@/components/ui/tooltip";

// Helper to render AgentTab within Tabs context and TooltipProvider
function renderAgentTab() {
  return render(
    <TooltipProvider>
      <Tabs defaultValue="agent">
        <AgentTab />
      </Tabs>
    </TooltipProvider>,
  );
}

// Default mock settings
function createDefaultSettings(): MockAgentSettings {
  return {
    id: "settings-1",
    userId: "user-1",
    controlMode: "MANUAL",
    isPaused: false,
    pausedAt: null,
    pauseReason: null,
    minConfidenceThreshold: 0.85,
    autoApprovalThreshold: 0.95,
    maxActionsPerHour: 20,
    maxActionsPerDay: 100,
    featureSettings: [
      { action: "AUTO_REPLY", enabled: false },
      { action: "AUTO_PRIORITIZE", enabled: false },
      { action: "AUTO_SUMMARIZE", enabled: false },
      { action: "AUTO_CALENDAR", enabled: false },
      { action: "AUTO_LABEL", enabled: false },
      { action: "AUTO_DRAFT", enabled: false },
    ],
  };
}

describe("AgentTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSettings = createDefaultSettings();
    mockIsLoading = false;
    mockError = null;
  });

  afterEach(() => {
    vi.clearAllMocks();
    cleanup();
  });

  describe("loading state", () => {
    it("shows loading spinner when loading", async () => {
      mockIsLoading = true;
      mockSettings = null;

      renderAgentTab();

      await waitFor(() => {
        // The loading spinner should be present
        const spinner = document.querySelector(".animate-spin");
        expect(spinner).toBeInTheDocument();
      });
    });

    it("does not show content while loading", async () => {
      mockIsLoading = true;
      mockSettings = null;

      renderAgentTab();

      await waitFor(() => {
        expect(screen.queryByText("Control Mode")).not.toBeInTheDocument();
      });
    });
  });

  describe("not initialized state", () => {
    it("shows initialization prompt when settings are null", async () => {
      mockSettings = null;
      mockIsLoading = false;

      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("Set Up Your AI Agent")).toBeInTheDocument();
        expect(
          screen.getByText(/Enable intelligent automation for your messages/),
        ).toBeInTheDocument();
      });
    });

    it("shows Initialize Agent button when not initialized", async () => {
      mockSettings = null;
      mockIsLoading = false;

      renderAgentTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Initialize Agent/i }),
        ).toBeInTheDocument();
      });
    });

    it("calls initializeSettings when Initialize Agent is clicked", async () => {
      const user = userEvent.setup();
      mockSettings = null;
      mockIsLoading = false;
      mockInitializeSettings.mockResolvedValue(undefined);

      renderAgentTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Initialize Agent/i }),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: /Initialize Agent/i }),
      );

      expect(mockInitializeSettings).toHaveBeenCalled();
    });

    it("shows success toast after initialization", async () => {
      const user = userEvent.setup();
      mockSettings = null;
      mockIsLoading = false;
      mockInitializeSettings.mockResolvedValue(undefined);

      renderAgentTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Initialize Agent/i }),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: /Initialize Agent/i }),
      );

      await waitFor(() => {
        expect(mockToastSuccess).toHaveBeenCalledWith(
          "Agent initialized successfully!",
        );
      });
    });

    it("shows error toast when initialization fails", async () => {
      const user = userEvent.setup();
      mockSettings = null;
      mockIsLoading = false;
      mockInitializeSettings.mockRejectedValue(new Error("Init failed"));

      renderAgentTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Initialize Agent/i }),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: /Initialize Agent/i }),
      );

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith(
          "Failed to initialize agent",
        );
      });
    });

    it("shows Initializing state while initializing", async () => {
      const user = userEvent.setup();
      mockSettings = null;
      mockIsLoading = false;
      mockInitializeSettings.mockImplementation(
        () => new Promise((resolve) => setTimeout(resolve, 1000)),
      );

      renderAgentTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Initialize Agent/i }),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: /Initialize Agent/i }),
      );

      await waitFor(() => {
        expect(screen.getByText("Initializing...")).toBeInTheDocument();
      });
    });

    it("disables Initialize button while initializing", async () => {
      const user = userEvent.setup();
      mockSettings = null;
      mockIsLoading = false;
      mockInitializeSettings.mockImplementation(
        () => new Promise((resolve) => setTimeout(resolve, 1000)),
      );

      renderAgentTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Initialize Agent/i }),
        ).toBeInTheDocument();
      });

      await user.click(
        screen.getByRole("button", { name: /Initialize Agent/i }),
      );

      await waitFor(() => {
        const button = screen.getByRole("button", { name: /Initializing/i });
        expect(button).toBeDisabled();
      });
    });
  });

  describe("component rendering", () => {
    it("renders status banner when settings exist", async () => {
      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("Manual Mode")).toBeInTheDocument();
      });
    });

    it("renders Control Mode section", async () => {
      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("Control Mode")).toBeInTheDocument();
      });
    });

    it("renders all control mode options", async () => {
      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("Manual")).toBeInTheDocument();
        expect(screen.getByText("Semi-Auto")).toBeInTheDocument();
        expect(screen.getByText("Full Auto")).toBeInTheDocument();
      });
    });

    it("renders mode descriptions", async () => {
      renderAgentTab();

      await waitFor(() => {
        // Mode descriptions appear multiple times (in banner and in mode cards)
        expect(
          screen.getAllByText("AI assists only when you use /ai commands")
            .length,
        ).toBeGreaterThanOrEqual(1);
        expect(
          screen.getAllByText("You control which features run automatically")
            .length,
        ).toBeGreaterThanOrEqual(1);
        expect(
          screen.getAllByText("24/7 autonomous operation with safety rails")
            .length,
        ).toBeGreaterThanOrEqual(1);
      });
    });

    it("renders Safety Thresholds section", async () => {
      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("Safety Thresholds")).toBeInTheDocument();
        expect(screen.getByText("Minimum Confidence")).toBeInTheDocument();
        expect(screen.getByText("Auto-Approval Threshold")).toBeInTheDocument();
      });
    });

    it("renders Rate Limits section", async () => {
      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("Rate Limits")).toBeInTheDocument();
        expect(screen.getByText("Max Actions Per Hour")).toBeInTheDocument();
        expect(screen.getByText("Max Actions Per Day")).toBeInTheDocument();
      });
    });

    it("renders mode feature lists", async () => {
      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("Smart replies on demand")).toBeInTheDocument();
        expect(
          screen.getByText("Auto-prioritize messages"),
        ).toBeInTheDocument();
        expect(screen.getByText("Full automation")).toBeInTheDocument();
      });
    });
  });

  describe("error handling", () => {
    it("displays error message when error exists", async () => {
      mockError = "Failed to load settings";

      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("Failed to load settings")).toBeInTheDocument();
      });
    });

    it("renders error in destructive style", async () => {
      mockError = "Something went wrong";

      const { container } = renderAgentTab();

      await waitFor(() => {
        const errorDiv = container.querySelector(".bg-destructive\\/10");
        expect(errorDiv).toBeInTheDocument();
      });
    });
  });

  describe("agent enable/disable toggle (pause/resume)", () => {
    it("shows Pause button when agent is active", async () => {
      mockSettings = createDefaultSettings();
      mockSettings.isPaused = false;

      renderAgentTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Pause/i }),
        ).toBeInTheDocument();
      });
    });

    it("shows Resume button when agent is paused", async () => {
      mockSettings = createDefaultSettings();
      mockSettings.isPaused = true;

      renderAgentTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Resume/i }),
        ).toBeInTheDocument();
      });
    });

    it("shows Agent Paused status when paused", async () => {
      mockSettings = createDefaultSettings();
      mockSettings.isPaused = true;

      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("Agent Paused")).toBeInTheDocument();
        expect(
          screen.getByText("No automatic actions are being taken"),
        ).toBeInTheDocument();
      });
    });

    it("calls pauseAgent when Pause button is clicked", async () => {
      const user = userEvent.setup();
      mockSettings = createDefaultSettings();
      mockSettings.isPaused = false;
      mockPauseAgent.mockResolvedValue(undefined);

      renderAgentTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Pause/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Pause/i }));

      expect(mockPauseAgent).toHaveBeenCalled();
    });

    it("calls resumeAgent when Resume button is clicked", async () => {
      const user = userEvent.setup();
      mockSettings = createDefaultSettings();
      mockSettings.isPaused = true;
      mockResumeAgent.mockResolvedValue(undefined);

      renderAgentTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Resume/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Resume/i }));

      expect(mockResumeAgent).toHaveBeenCalled();
    });

    it("shows success toast when pausing agent", async () => {
      const user = userEvent.setup();
      mockSettings = createDefaultSettings();
      mockSettings.isPaused = false;
      mockPauseAgent.mockResolvedValue(undefined);

      renderAgentTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Pause/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Pause/i }));

      await waitFor(() => {
        expect(mockToastSuccess).toHaveBeenCalledWith("Agent paused");
      });
    });

    it("shows success toast when resuming agent", async () => {
      const user = userEvent.setup();
      mockSettings = createDefaultSettings();
      mockSettings.isPaused = true;
      mockResumeAgent.mockResolvedValue(undefined);

      renderAgentTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Resume/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Resume/i }));

      await waitFor(() => {
        expect(mockToastSuccess).toHaveBeenCalledWith("Agent resumed");
      });
    });

    it("shows error toast when toggle pause fails", async () => {
      const user = userEvent.setup();
      mockSettings = createDefaultSettings();
      mockSettings.isPaused = false;
      mockPauseAgent.mockRejectedValue(new Error("Failed to pause"));

      renderAgentTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Pause/i }),
        ).toBeInTheDocument();
      });

      await user.click(screen.getByRole("button", { name: /Pause/i }));

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith(
          "Failed to toggle pause state",
        );
      });
    });
  });

  describe("control mode selection", () => {
    it("highlights the current mode", async () => {
      mockSettings = createDefaultSettings();
      mockSettings.controlMode = "MANUAL";

      renderAgentTab();

      await waitFor(() => {
        // The Manual mode button should have the active styling
        const manualButton = screen.getByText("Manual").closest("button");
        expect(manualButton).toHaveClass("border-primary");
      });
    });

    it("calls setControlMode when clicking a mode", async () => {
      const user = userEvent.setup();
      mockSettings = createDefaultSettings();
      mockSettings.controlMode = "MANUAL";
      mockSetControlMode.mockResolvedValue(undefined);

      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("Semi-Auto")).toBeInTheDocument();
      });

      const semiAutoButton = screen.getByText("Semi-Auto").closest("button");
      await user.click(semiAutoButton!);

      expect(mockSetControlMode).toHaveBeenCalledWith("SEMI_AUTO");
    });

    it("shows success toast when mode changes", async () => {
      const user = userEvent.setup();
      mockSettings = createDefaultSettings();
      mockSetControlMode.mockResolvedValue(undefined);

      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("Full Auto")).toBeInTheDocument();
      });

      const fullAutoButton = screen.getByText("Full Auto").closest("button");
      await user.click(fullAutoButton!);

      await waitFor(() => {
        expect(mockToastSuccess).toHaveBeenCalledWith(
          "Switched to Full Auto mode",
        );
      });
    });

    it("shows error toast when mode change fails", async () => {
      const user = userEvent.setup();
      mockSettings = createDefaultSettings();
      mockSetControlMode.mockRejectedValue(new Error("Failed"));

      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("Semi-Auto")).toBeInTheDocument();
      });

      const semiAutoButton = screen.getByText("Semi-Auto").closest("button");
      await user.click(semiAutoButton!);

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith("Failed to change mode");
      });
    });

    it("disables mode buttons when agent is paused", async () => {
      mockSettings = createDefaultSettings();
      mockSettings.isPaused = true;

      renderAgentTab();

      await waitFor(() => {
        const manualButton = screen.getByText("Manual").closest("button");
        const semiAutoButton = screen.getByText("Semi-Auto").closest("button");
        const fullAutoButton = screen.getByText("Full Auto").closest("button");

        expect(manualButton).toBeDisabled();
        expect(semiAutoButton).toBeDisabled();
        expect(fullAutoButton).toBeDisabled();
      });
    });
  });

  describe("safety thresholds", () => {
    it("displays current minimum confidence threshold", async () => {
      mockSettings = createDefaultSettings();
      mockSettings.minConfidenceThreshold = 0.85;

      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("85%")).toBeInTheDocument();
      });
    });

    it("displays current auto-approval threshold", async () => {
      mockSettings = createDefaultSettings();
      mockSettings.autoApprovalThreshold = 0.95;

      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("95%")).toBeInTheDocument();
      });
    });

    it("renders confidence threshold slider", async () => {
      renderAgentTab();

      await waitFor(() => {
        const sliders = document.querySelectorAll('input[type="range"]');
        expect(sliders.length).toBeGreaterThanOrEqual(2);
      });
    });

    it("calls updateSettings when confidence threshold changes", async () => {
      mockSettings = createDefaultSettings();
      mockUpdateSettings.mockResolvedValue(undefined);

      renderAgentTab();

      await waitFor(() => {
        const sliders = document.querySelectorAll('input[type="range"]');
        expect(sliders.length).toBeGreaterThanOrEqual(1);
      });

      const sliders = document.querySelectorAll('input[type="range"]');
      const confidenceSlider = sliders[0] as HTMLInputElement;

      fireEvent.change(confidenceSlider, { target: { value: "75" } });
      fireEvent.mouseUp(confidenceSlider);

      await waitFor(() => {
        expect(mockUpdateSettings).toHaveBeenCalledWith({
          minConfidenceThreshold: 0.75,
        });
      });
    });

    it("calls updateSettings when auto-approval threshold changes", async () => {
      mockSettings = createDefaultSettings();
      mockUpdateSettings.mockResolvedValue(undefined);

      renderAgentTab();

      await waitFor(() => {
        const sliders = document.querySelectorAll('input[type="range"]');
        expect(sliders.length).toBeGreaterThanOrEqual(2);
      });

      const sliders = document.querySelectorAll('input[type="range"]');
      const approvalSlider = sliders[1] as HTMLInputElement;

      fireEvent.change(approvalSlider, { target: { value: "85" } });
      fireEvent.mouseUp(approvalSlider);

      await waitFor(() => {
        expect(mockUpdateSettings).toHaveBeenCalledWith({
          autoApprovalThreshold: 0.85,
        });
      });
    });

    it("shows error toast when threshold update fails", async () => {
      mockSettings = createDefaultSettings();
      mockUpdateSettings.mockRejectedValue(new Error("Failed"));

      renderAgentTab();

      await waitFor(() => {
        const sliders = document.querySelectorAll('input[type="range"]');
        expect(sliders.length).toBeGreaterThanOrEqual(1);
      });

      const sliders = document.querySelectorAll('input[type="range"]');
      const confidenceSlider = sliders[0] as HTMLInputElement;

      fireEvent.change(confidenceSlider, { target: { value: "75" } });
      fireEvent.mouseUp(confidenceSlider);

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith(
          "Failed to update threshold",
        );
      });
    });

    it("renders threshold descriptions", async () => {
      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("50% (More actions)")).toBeInTheDocument();
        expect(screen.getByText("95% (Safer)")).toBeInTheDocument();
        expect(screen.getByText("70% (More auto)")).toBeInTheDocument();
        expect(screen.getByText("99% (More review)")).toBeInTheDocument();
      });
    });
  });

  describe("rate limits", () => {
    it("displays current max actions per hour", async () => {
      mockSettings = createDefaultSettings();
      mockSettings.maxActionsPerHour = 20;

      renderAgentTab();

      await waitFor(() => {
        const hourInput = screen.getByDisplayValue("20");
        expect(hourInput).toBeInTheDocument();
      });
    });

    it("displays current max actions per day", async () => {
      mockSettings = createDefaultSettings();
      mockSettings.maxActionsPerDay = 100;

      renderAgentTab();

      await waitFor(() => {
        const dayInput = screen.getByDisplayValue("100");
        expect(dayInput).toBeInTheDocument();
      });
    });

    it("calls updateSettings when max actions per hour changes", async () => {
      mockSettings = createDefaultSettings();
      mockUpdateSettings.mockResolvedValue(undefined);

      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByDisplayValue("20")).toBeInTheDocument();
      });

      const hourInput = screen.getByDisplayValue("20");
      fireEvent.change(hourInput, { target: { value: "30" } });

      await waitFor(() => {
        expect(mockUpdateSettings).toHaveBeenCalledWith({
          maxActionsPerHour: 30,
        });
      });
    });

    it("calls updateSettings when max actions per day changes", async () => {
      mockSettings = createDefaultSettings();
      mockUpdateSettings.mockResolvedValue(undefined);

      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByDisplayValue("100")).toBeInTheDocument();
      });

      const dayInput = screen.getByDisplayValue("100");
      fireEvent.change(dayInput, { target: { value: "200" } });

      await waitFor(() => {
        expect(mockUpdateSettings).toHaveBeenCalledWith({
          maxActionsPerDay: 200,
        });
      });
    });
  });

  describe("feature toggles (Semi-Auto mode)", () => {
    beforeEach(() => {
      mockSettings = createDefaultSettings();
      mockSettings.controlMode = "SEMI_AUTO";
    });

    it("shows Enabled Features section only in Semi-Auto mode", async () => {
      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("Enabled Features")).toBeInTheDocument();
      });
    });

    it("does not show Enabled Features section in Manual mode", async () => {
      mockSettings!.controlMode = "MANUAL";

      renderAgentTab();

      await waitFor(() => {
        expect(screen.queryByText("Enabled Features")).not.toBeInTheDocument();
      });
    });

    it("does not show Enabled Features section in Full Auto mode", async () => {
      mockSettings!.controlMode = "FULL_AUTO";

      renderAgentTab();

      await waitFor(() => {
        expect(screen.queryByText("Enabled Features")).not.toBeInTheDocument();
      });
    });

    it("renders all feature toggles", async () => {
      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("Auto Reply")).toBeInTheDocument();
        expect(screen.getByText("Auto Prioritize")).toBeInTheDocument();
        expect(screen.getByText("Auto Summarize")).toBeInTheDocument();
        expect(screen.getByText("Calendar Integration")).toBeInTheDocument();
        expect(screen.getByText("Auto Label")).toBeInTheDocument();
        expect(screen.getByText("Auto Draft")).toBeInTheDocument();
      });
    });

    it("shows switch for implemented features", async () => {
      renderAgentTab();

      await waitFor(() => {
        // There should be switches for AUTO_REPLY, AUTO_PRIORITIZE, AUTO_SUMMARIZE
        const switches = screen.getAllByRole("switch");
        expect(switches.length).toBeGreaterThanOrEqual(3);
      });
    });

    it('shows "Coming soon" badge for unimplemented features', async () => {
      renderAgentTab();

      await waitFor(() => {
        const comingSoonBadges = screen.getAllByText("Coming soon");
        expect(comingSoonBadges.length).toBeGreaterThan(0);
      });
    });

    it("calls updateFeature when toggling a feature", async () => {
      const user = userEvent.setup();
      mockSettings!.featureSettings = [
        { action: "AUTO_REPLY", enabled: false },
        { action: "AUTO_PRIORITIZE", enabled: false },
        { action: "AUTO_SUMMARIZE", enabled: false },
      ];
      mockUpdateFeature.mockResolvedValue(undefined);

      renderAgentTab();

      await waitFor(() => {
        const switches = screen.getAllByRole("switch");
        expect(switches.length).toBeGreaterThanOrEqual(1);
      });

      const switches = screen.getAllByRole("switch");
      await user.click(switches[0]);

      await waitFor(() => {
        expect(mockUpdateFeature).toHaveBeenCalled();
      });
    });

    it("shows success toast when enabling a feature", async () => {
      const user = userEvent.setup();
      mockSettings!.featureSettings = [
        { action: "AUTO_REPLY", enabled: false },
        { action: "AUTO_PRIORITIZE", enabled: false },
        { action: "AUTO_SUMMARIZE", enabled: false },
      ];
      mockUpdateFeature.mockResolvedValue(undefined);

      renderAgentTab();

      await waitFor(() => {
        const switches = screen.getAllByRole("switch");
        expect(switches.length).toBeGreaterThanOrEqual(1);
      });

      const switches = screen.getAllByRole("switch");
      await user.click(switches[0]);

      await waitFor(() => {
        expect(mockToastSuccess).toHaveBeenCalled();
      });
    });

    it("shows error toast when feature toggle fails", async () => {
      const user = userEvent.setup();
      mockSettings!.featureSettings = [
        { action: "AUTO_REPLY", enabled: false },
        { action: "AUTO_PRIORITIZE", enabled: false },
        { action: "AUTO_SUMMARIZE", enabled: false },
      ];
      mockUpdateFeature.mockRejectedValue(new Error("Failed"));

      renderAgentTab();

      await waitFor(() => {
        const switches = screen.getAllByRole("switch");
        expect(switches.length).toBeGreaterThanOrEqual(1);
      });

      const switches = screen.getAllByRole("switch");
      await user.click(switches[0]);

      await waitFor(() => {
        expect(mockToastError).toHaveBeenCalledWith("Failed to update feature");
      });
    });

    it("reflects enabled state for features", async () => {
      mockSettings!.featureSettings = [
        { action: "AUTO_REPLY", enabled: true },
        { action: "AUTO_PRIORITIZE", enabled: false },
        { action: "AUTO_SUMMARIZE", enabled: false },
      ];

      renderAgentTab();

      await waitFor(() => {
        const switches = screen.getAllByRole("switch");
        expect(switches[0]).toHaveAttribute("data-state", "checked");
        expect(switches[1]).toHaveAttribute("data-state", "unchecked");
      });
    });
  });

  describe("status banner variations", () => {
    it("shows correct styling for Manual mode", async () => {
      mockSettings = createDefaultSettings();
      mockSettings.controlMode = "MANUAL";

      const { container } = renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("Manual Mode")).toBeInTheDocument();
        // Should have muted background
        const banner = container.querySelector(".bg-muted\\/50");
        expect(banner).toBeInTheDocument();
      });
    });

    it("shows correct styling for Full Auto mode", async () => {
      mockSettings = createDefaultSettings();
      mockSettings.controlMode = "FULL_AUTO";

      const { container } = renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("Full Auto Mode")).toBeInTheDocument();
        // Should have green background
        const banner = container.querySelector(".bg-green-500\\/10");
        expect(banner).toBeInTheDocument();
      });
    });

    it("shows correct styling when paused", async () => {
      mockSettings = createDefaultSettings();
      mockSettings.isPaused = true;

      const { container } = renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("Agent Paused")).toBeInTheDocument();
        // Should have yellow background
        const banner = container.querySelector(".bg-yellow-500\\/10");
        expect(banner).toBeInTheDocument();
      });
    });
  });

  describe("accessibility", () => {
    it("has accessible buttons", async () => {
      renderAgentTab();

      await waitFor(() => {
        const pauseButton = screen.getByRole("button", { name: /Pause/i });
        expect(pauseButton).toBeInTheDocument();
      });
    });

    it("has accessible switches", async () => {
      mockSettings = createDefaultSettings();
      mockSettings.controlMode = "SEMI_AUTO";

      renderAgentTab();

      await waitFor(() => {
        const switches = screen.getAllByRole("switch");
        expect(switches.length).toBeGreaterThan(0);
      });
    });

    it("has accessible range inputs", async () => {
      renderAgentTab();

      await waitFor(() => {
        const sliders = document.querySelectorAll('input[type="range"]');
        expect(sliders.length).toBeGreaterThanOrEqual(2);
      });
    });

    it("has accessible number inputs", async () => {
      renderAgentTab();

      await waitFor(() => {
        const numberInputs = document.querySelectorAll('input[type="number"]');
        expect(numberInputs.length).toBeGreaterThanOrEqual(2);
      });
    });

    it("mode buttons are keyboard accessible", async () => {
      const user = userEvent.setup();
      mockSettings = createDefaultSettings();
      mockSetControlMode.mockResolvedValue(undefined);

      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("Semi-Auto")).toBeInTheDocument();
      });

      const semiAutoButton = screen.getByText("Semi-Auto").closest("button");
      semiAutoButton?.focus();
      await user.keyboard("{Enter}");

      expect(mockSetControlMode).toHaveBeenCalledWith("SEMI_AUTO");
    });

    it("pause button is keyboard accessible", async () => {
      const user = userEvent.setup();
      mockSettings = createDefaultSettings();
      mockPauseAgent.mockResolvedValue(undefined);

      renderAgentTab();

      await waitFor(() => {
        expect(
          screen.getByRole("button", { name: /Pause/i }),
        ).toBeInTheDocument();
      });

      const pauseButton = screen.getByRole("button", { name: /Pause/i });
      pauseButton.focus();
      await user.keyboard("{Enter}");

      expect(mockPauseAgent).toHaveBeenCalled();
    });
  });

  describe("tooltips", () => {
    it("renders info icons for thresholds", async () => {
      renderAgentTab();

      await waitFor(() => {
        const infoIcons = screen.getAllByTestId("info-icon");
        expect(infoIcons.length).toBeGreaterThanOrEqual(2);
      });
    });
  });

  describe("icons", () => {
    it("renders bot icon in initialization view", async () => {
      mockSettings = null;
      mockIsLoading = false;

      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByTestId("bot-icon")).toBeInTheDocument();
      });
    });

    it("renders sparkles icon on initialize button", async () => {
      mockSettings = null;
      mockIsLoading = false;

      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByTestId("sparkles-icon")).toBeInTheDocument();
      });
    });

    it("renders pause icon on pause button", async () => {
      mockSettings = createDefaultSettings();
      mockSettings.isPaused = false;

      renderAgentTab();

      await waitFor(() => {
        expect(screen.getAllByTestId("pause-icon").length).toBeGreaterThan(0);
      });
    });

    it("renders play icon on resume button", async () => {
      mockSettings = createDefaultSettings();
      mockSettings.isPaused = true;

      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByTestId("play-icon")).toBeInTheDocument();
      });
    });
  });

  describe("component structure", () => {
    it("renders within TabsContent with correct value", async () => {
      const { container } = renderAgentTab();

      await waitFor(() => {
        const tabsContent = container.querySelector(
          '[data-state][role="tabpanel"]',
        );
        expect(tabsContent).toBeInTheDocument();
      });
    });
  });

  describe("edge cases", () => {
    it("handles empty featureSettings array", async () => {
      mockSettings = createDefaultSettings();
      mockSettings.controlMode = "SEMI_AUTO";
      mockSettings.featureSettings = [];

      // Should not throw
      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("Enabled Features")).toBeInTheDocument();
      });
    });

    it("handles missing featureSettings", async () => {
      mockSettings = createDefaultSettings();
      mockSettings.controlMode = "SEMI_AUTO";
      // @ts-expect-error - Testing edge case
      delete mockSettings.featureSettings;

      // Should not throw
      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("Enabled Features")).toBeInTheDocument();
      });
    });

    it("handles threshold values at boundaries", async () => {
      mockSettings = createDefaultSettings();
      mockSettings.minConfidenceThreshold = 0.5;
      mockSettings.autoApprovalThreshold = 0.99;

      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("50%")).toBeInTheDocument();
        expect(screen.getByText("99%")).toBeInTheDocument();
      });
    });

    it("handles rapid mode switching", async () => {
      const user = userEvent.setup();
      mockSettings = createDefaultSettings();
      mockSetControlMode.mockResolvedValue(undefined);

      renderAgentTab();

      await waitFor(() => {
        expect(screen.getByText("Semi-Auto")).toBeInTheDocument();
      });

      const semiAutoButton = screen.getByText("Semi-Auto").closest("button");
      const fullAutoButton = screen.getByText("Full Auto").closest("button");

      // Rapid clicks
      await user.click(semiAutoButton!);
      await user.click(fullAutoButton!);
      await user.click(semiAutoButton!);

      expect(mockSetControlMode).toHaveBeenCalledTimes(3);
    });
  });

  describe("state management", () => {
    it("syncs local slider state with settings", async () => {
      mockSettings = createDefaultSettings();
      mockSettings.minConfidenceThreshold = 0.75;

      renderAgentTab();

      await waitFor(() => {
        const sliders = document.querySelectorAll('input[type="range"]');
        const confidenceSlider = sliders[0] as HTMLInputElement;
        expect(confidenceSlider.value).toBe("75");
      });
    });

    it("syncs local auto-approval state with settings", async () => {
      mockSettings = createDefaultSettings();
      mockSettings.autoApprovalThreshold = 0.85;

      renderAgentTab();

      await waitFor(() => {
        const sliders = document.querySelectorAll('input[type="range"]');
        const approvalSlider = sliders[1] as HTMLInputElement;
        expect(approvalSlider.value).toBe("85");
      });
    });
  });
});
