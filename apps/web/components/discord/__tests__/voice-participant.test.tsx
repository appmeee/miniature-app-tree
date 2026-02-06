import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { VoiceParticipant } from "../voice-participant";
import type { VoiceParticipant as VoiceParticipantType } from "@/lib/integrations/discord/voice";

// Mock the discord voice store
const mockIsSpeaking = vi.fn((_userId?: string) => false);
vi.mock("@/stores/discord-voice-store", () => ({
  useIsSpeaking: (...args: unknown[]) => mockIsSpeaking(args[0] as string),
}));

// Mock Radix UI Avatar to avoid image loading issues in tests
vi.mock("@radix-ui/react-avatar", () => ({
  Root: ({
    children,
    className,
    ...props
  }: React.HTMLAttributes<HTMLSpanElement>) => (
    <span className={className} {...props} data-testid="avatar-root">
      {children}
    </span>
  ),
  Image: ({
    src,
    alt,
    className,
    ...props
  }: React.ImgHTMLAttributes<HTMLImageElement>) => (
    <img
      src={src}
      alt={alt}
      className={className}
      data-testid="avatar-image"
      {...props}
    />
  ),
  Fallback: ({
    children,
    className,
    ...props
  }: React.HTMLAttributes<HTMLSpanElement>) => (
    <span className={className} data-testid="avatar-fallback" {...props}>
      {children}
    </span>
  ),
}));

// Mock Radix UI Tooltip
vi.mock("@radix-ui/react-tooltip", () => ({
  Provider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Root: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Trigger: ({
    children,
    asChild,
  }: {
    children: React.ReactNode;
    asChild?: boolean;
  }) => <span data-testid="tooltip-trigger">{children}</span>,
  Content: ({
    children,
    className,
    ...props
  }: React.HTMLAttributes<HTMLDivElement>) => (
    <div
      className={className}
      data-testid="tooltip-content"
      role="tooltip"
      {...props}
    >
      {children}
    </div>
  ),
}));

// Helper to create a mock participant
function createMockParticipant(
  overrides: Partial<VoiceParticipantType> = {},
): VoiceParticipantType {
  return {
    userId: "user-123",
    username: "TestUser",
    discriminator: "0001",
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

describe("VoiceParticipant", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsSpeaking.mockReturnValue(false);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ============================================
  // Participant Display Tests
  // ============================================
  describe("participant display", () => {
    it("renders the participant username", () => {
      const participant = createMockParticipant({ username: "JohnDoe" });
      render(<VoiceParticipant participant={participant} />);

      expect(screen.getByText("JohnDoe")).toBeInTheDocument();
    });

    it("renders the participant nickname when available", () => {
      const participant = createMockParticipant({
        username: "JohnDoe",
        nickname: "Johnny",
      });
      render(<VoiceParticipant participant={participant} />);

      expect(screen.getByText("Johnny")).toBeInTheDocument();
      expect(screen.queryByText("JohnDoe")).not.toBeInTheDocument();
    });

    it("prefers nickname over username when both are present", () => {
      const participant = createMockParticipant({
        username: "OriginalName",
        nickname: "NicknameDisplay",
      });
      render(<VoiceParticipant participant={participant} />);

      expect(screen.getByText("NicknameDisplay")).toBeInTheDocument();
    });

    it("falls back to username when nickname is null", () => {
      const participant = createMockParticipant({
        username: "FallbackName",
        nickname: null,
      });
      render(<VoiceParticipant participant={participant} />);

      expect(screen.getByText("FallbackName")).toBeInTheDocument();
    });

    it("falls back to username when nickname is empty string", () => {
      const participant = createMockParticipant({
        username: "DefaultUser",
        nickname: "",
      });
      render(<VoiceParticipant participant={participant} />);

      // Empty string is falsy, so should show username
      expect(screen.getByText("DefaultUser")).toBeInTheDocument();
    });

    it("renders correctly with long usernames", () => {
      const longName = "VeryLongUsernameWithManyCharacters";
      const participant = createMockParticipant({ username: longName });
      render(<VoiceParticipant participant={participant} />);

      expect(screen.getByText(longName)).toBeInTheDocument();
    });

    it("renders correctly with special characters in username", () => {
      const participant = createMockParticipant({ username: "User_123-Test" });
      render(<VoiceParticipant participant={participant} />);

      expect(screen.getByText("User_123-Test")).toBeInTheDocument();
    });

    it("renders correctly with unicode characters in nickname", () => {
      const participant = createMockParticipant({
        username: "Base",
        nickname: "Test 123",
      });
      render(<VoiceParticipant participant={participant} />);

      expect(screen.getByText("Test 123")).toBeInTheDocument();
    });

    it("hides name in compact mode", () => {
      const participant = createMockParticipant({ username: "HiddenName" });
      render(<VoiceParticipant participant={participant} compact />);

      expect(screen.queryByText("HiddenName")).not.toBeInTheDocument();
    });

    it("shows name in non-compact mode (default)", () => {
      const participant = createMockParticipant({ username: "VisibleName" });
      render(<VoiceParticipant participant={participant} />);

      expect(screen.getByText("VisibleName")).toBeInTheDocument();
    });
  });

  // ============================================
  // Speaking Indicator Tests
  // ============================================
  describe("speaking indicator", () => {
    it("does not show speaking indicator when user is not speaking", () => {
      mockIsSpeaking.mockReturnValue(false);
      const participant = createMockParticipant();
      render(<VoiceParticipant participant={participant} />);

      const avatarRoot = screen.getByTestId("avatar-root");
      expect(avatarRoot).not.toHaveClass("ring-emerald-500");
    });

    it("shows speaking indicator when user is speaking", () => {
      mockIsSpeaking.mockReturnValue(true);
      const participant = createMockParticipant();
      render(<VoiceParticipant participant={participant} />);

      const avatarRoot = screen.getByTestId("avatar-root");
      expect(avatarRoot).toHaveClass("ring-2");
      expect(avatarRoot).toHaveClass("ring-emerald-500");
    });

    it("applies speaking background color when speaking", () => {
      mockIsSpeaking.mockReturnValue(true);
      const participant = createMockParticipant();
      const { container } = render(
        <VoiceParticipant participant={participant} />,
      );

      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper).toHaveClass("bg-emerald-500/10");
    });

    it("does not apply speaking background when not speaking", () => {
      mockIsSpeaking.mockReturnValue(false);
      const participant = createMockParticipant();
      const { container } = render(
        <VoiceParticipant participant={participant} />,
      );

      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper).not.toHaveClass("bg-emerald-500/10");
    });

    it("calls useIsSpeaking with correct userId", () => {
      const participant = createMockParticipant({ userId: "specific-user-id" });
      render(<VoiceParticipant participant={participant} />);

      expect(mockIsSpeaking).toHaveBeenCalledWith("specific-user-id");
    });

    it("speaking indicator works independently of voice state", () => {
      mockIsSpeaking.mockReturnValue(true);
      const participant = createMockParticipant({
        voiceState: {
          selfMute: true,
          selfDeaf: false,
          streaming: false,
          video: false,
        },
      });
      const { container } = render(
        <VoiceParticipant participant={participant} />,
      );

      // Should still show speaking indicator even if muted
      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper).toHaveClass("bg-emerald-500/10");
    });
  });

  // ============================================
  // Muted State Tests
  // ============================================
  describe("muted state", () => {
    it("shows mute icon when self-muted", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: true,
          selfDeaf: false,
          streaming: false,
          video: false,
        },
      });
      render(<VoiceParticipant participant={participant} />);

      // Find the mute icon SVG
      const muteIcon = screen.getByRole("tooltip", { name: /muted/i });
      expect(muteIcon).toBeInTheDocument();
    });

    it("does not show mute icon when not muted", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: false,
          selfDeaf: false,
          streaming: false,
          video: false,
        },
      });
      render(<VoiceParticipant participant={participant} />);

      expect(
        screen.queryByRole("tooltip", { name: /muted/i }),
      ).not.toBeInTheDocument();
    });

    it("shows muted text style when muted", () => {
      const participant = createMockParticipant({
        username: "MutedUser",
        voiceState: {
          selfMute: true,
          selfDeaf: false,
          streaming: false,
          video: false,
        },
      });
      render(<VoiceParticipant participant={participant} />);

      const nameElement = screen.getByText("MutedUser");
      expect(nameElement).toHaveClass("text-muted-foreground");
    });

    it("does not show mute icon when deafened (deaf takes priority)", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: true,
          selfDeaf: true,
          streaming: false,
          video: false,
        },
      });
      render(<VoiceParticipant participant={participant} />);

      // Should show deaf icon, not mute icon
      expect(
        screen.getByRole("tooltip", { name: /deafened/i }),
      ).toBeInTheDocument();
      expect(
        screen.queryByRole("tooltip", { name: /^muted$/i }),
      ).not.toBeInTheDocument();
    });

    it("hides mute icon in compact mode", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: true,
          selfDeaf: false,
          streaming: false,
          video: false,
        },
      });
      render(<VoiceParticipant participant={participant} compact />);

      expect(
        screen.queryByRole("tooltip", { name: /muted/i }),
      ).not.toBeInTheDocument();
    });
  });

  // ============================================
  // Deafened State Tests
  // ============================================
  describe("deafened state", () => {
    it("shows deaf icon when self-deafened", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: false,
          selfDeaf: true,
          streaming: false,
          video: false,
        },
      });
      render(<VoiceParticipant participant={participant} />);

      expect(
        screen.getByRole("tooltip", { name: /deafened/i }),
      ).toBeInTheDocument();
    });

    it("does not show deaf icon when not deafened", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: false,
          selfDeaf: false,
          streaming: false,
          video: false,
        },
      });
      render(<VoiceParticipant participant={participant} />);

      expect(
        screen.queryByRole("tooltip", { name: /deafened/i }),
      ).not.toBeInTheDocument();
    });

    it("shows strikethrough text when deafened", () => {
      const participant = createMockParticipant({
        username: "DeafUser",
        voiceState: {
          selfMute: false,
          selfDeaf: true,
          streaming: false,
          video: false,
        },
      });
      render(<VoiceParticipant participant={participant} />);

      const nameElement = screen.getByText("DeafUser");
      expect(nameElement).toHaveClass("line-through");
      expect(nameElement).toHaveClass("text-muted-foreground");
    });

    it("deafened style takes priority over muted style", () => {
      const participant = createMockParticipant({
        username: "BothMutedAndDeaf",
        voiceState: {
          selfMute: true,
          selfDeaf: true,
          streaming: false,
          video: false,
        },
      });
      render(<VoiceParticipant participant={participant} />);

      const nameElement = screen.getByText("BothMutedAndDeaf");
      // Deaf style (strikethrough) should be applied
      expect(nameElement).toHaveClass("line-through");
    });

    it("hides deaf icon in compact mode", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: false,
          selfDeaf: true,
          streaming: false,
          video: false,
        },
      });
      render(<VoiceParticipant participant={participant} compact />);

      expect(
        screen.queryByRole("tooltip", { name: /deafened/i }),
      ).not.toBeInTheDocument();
    });
  });

  // ============================================
  // Avatar Rendering Tests
  // ============================================
  describe("avatar rendering", () => {
    it("renders avatar with image when avatar URL is provided", () => {
      const participant = createMockParticipant({
        avatar: "https://cdn.example.com/avatar.png",
        username: "AvatarUser",
      });
      render(<VoiceParticipant participant={participant} />);

      const avatarImage = screen.getByTestId("avatar-image");
      expect(avatarImage).toHaveAttribute(
        "src",
        "https://cdn.example.com/avatar.png",
      );
    });

    it("renders avatar fallback when no avatar URL", () => {
      const participant = createMockParticipant({
        avatar: null,
        username: "NoAvatar",
      });
      render(<VoiceParticipant participant={participant} />);

      const fallback = screen.getByTestId("avatar-fallback");
      expect(fallback).toBeInTheDocument();
      expect(fallback).toHaveTextContent("NO");
    });

    it("generates correct initials from username", () => {
      const participant = createMockParticipant({
        avatar: null,
        username: "JohnDoe",
      });
      render(<VoiceParticipant participant={participant} />);

      const fallback = screen.getByTestId("avatar-fallback");
      expect(fallback).toHaveTextContent("JO");
    });

    it("generates correct initials from nickname", () => {
      const participant = createMockParticipant({
        avatar: null,
        username: "JohnDoe",
        nickname: "NickyName",
      });
      render(<VoiceParticipant participant={participant} />);

      const fallback = screen.getByTestId("avatar-fallback");
      expect(fallback).toHaveTextContent("NI");
    });

    it("uses uppercase initials", () => {
      const participant = createMockParticipant({
        avatar: null,
        username: "lowercase",
      });
      render(<VoiceParticipant participant={participant} />);

      const fallback = screen.getByTestId("avatar-fallback");
      expect(fallback).toHaveTextContent("LO");
    });

    it("handles single character username for initials", () => {
      const participant = createMockParticipant({
        avatar: null,
        username: "X",
      });
      render(<VoiceParticipant participant={participant} />);

      const fallback = screen.getByTestId("avatar-fallback");
      expect(fallback).toHaveTextContent("X");
    });

    it("renders avatar with correct alt text", () => {
      const participant = createMockParticipant({
        avatar: "https://example.com/img.png",
        username: "AltTestUser",
      });
      render(<VoiceParticipant participant={participant} />);

      const avatarImage = screen.getByTestId("avatar-image");
      expect(avatarImage).toHaveAttribute("alt", "AltTestUser");
    });

    it("renders avatar with nickname as alt text when nickname exists", () => {
      const participant = createMockParticipant({
        avatar: "https://example.com/img.png",
        username: "BaseUser",
        nickname: "NickAlt",
      });
      render(<VoiceParticipant participant={participant} />);

      const avatarImage = screen.getByTestId("avatar-image");
      expect(avatarImage).toHaveAttribute("alt", "NickAlt");
    });

    it("avatar has correct size class", () => {
      const participant = createMockParticipant();
      render(<VoiceParticipant participant={participant} />);

      const avatarRoot = screen.getByTestId("avatar-root");
      expect(avatarRoot).toHaveClass("h-6");
      expect(avatarRoot).toHaveClass("w-6");
    });

    it("avatar ring appears when speaking", () => {
      mockIsSpeaking.mockReturnValue(true);
      const participant = createMockParticipant();
      render(<VoiceParticipant participant={participant} />);

      const avatarRoot = screen.getByTestId("avatar-root");
      expect(avatarRoot).toHaveClass("ring-2");
      expect(avatarRoot).toHaveClass("ring-emerald-500");
    });
  });

  // ============================================
  // Streaming Indicator Tests
  // ============================================
  describe("streaming indicator", () => {
    it("shows streaming icon when streaming", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: false,
          selfDeaf: false,
          streaming: true,
          video: false,
        },
      });
      render(<VoiceParticipant participant={participant} />);

      expect(
        screen.getByRole("tooltip", { name: /streaming/i }),
      ).toBeInTheDocument();
    });

    it("shows streaming badge on avatar when streaming", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: false,
          selfDeaf: false,
          streaming: true,
          video: false,
        },
      });
      const { container } = render(
        <VoiceParticipant participant={participant} />,
      );

      // Should have a purple dot indicator
      const streamingBadge = container.querySelector(".bg-purple-500");
      expect(streamingBadge).toBeInTheDocument();
    });

    it("does not show streaming icon when not streaming", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: false,
          selfDeaf: false,
          streaming: false,
          video: false,
        },
      });
      render(<VoiceParticipant participant={participant} />);

      expect(
        screen.queryByRole("tooltip", { name: /streaming/i }),
      ).not.toBeInTheDocument();
    });

    it("hides streaming icon in compact mode", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: false,
          selfDeaf: false,
          streaming: true,
          video: false,
        },
      });
      render(<VoiceParticipant participant={participant} compact />);

      expect(
        screen.queryByRole("tooltip", { name: /streaming/i }),
      ).not.toBeInTheDocument();
    });

    it("still shows streaming badge on avatar in compact mode", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: false,
          selfDeaf: false,
          streaming: true,
          video: false,
        },
      });
      const { container } = render(
        <VoiceParticipant participant={participant} compact />,
      );

      // Badge should still appear on avatar
      const streamingBadge = container.querySelector(".bg-purple-500");
      expect(streamingBadge).toBeInTheDocument();
    });
  });

  // ============================================
  // Video Indicator Tests
  // ============================================
  describe("video indicator", () => {
    it("shows video icon when camera is on", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: false,
          selfDeaf: false,
          streaming: false,
          video: true,
        },
      });
      render(<VoiceParticipant participant={participant} />);

      expect(
        screen.getByRole("tooltip", { name: /camera on/i }),
      ).toBeInTheDocument();
    });

    it("does not show video icon when camera is off", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: false,
          selfDeaf: false,
          streaming: false,
          video: false,
        },
      });
      render(<VoiceParticipant participant={participant} />);

      expect(
        screen.queryByRole("tooltip", { name: /camera on/i }),
      ).not.toBeInTheDocument();
    });

    it("hides video icon in compact mode", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: false,
          selfDeaf: false,
          streaming: false,
          video: true,
        },
      });
      render(<VoiceParticipant participant={participant} compact />);

      expect(
        screen.queryByRole("tooltip", { name: /camera on/i }),
      ).not.toBeInTheDocument();
    });
  });

  // ============================================
  // Multiple Status Indicators Tests
  // ============================================
  describe("multiple status indicators", () => {
    it("shows both video and streaming icons together", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: false,
          selfDeaf: false,
          streaming: true,
          video: true,
        },
      });
      render(<VoiceParticipant participant={participant} />);

      expect(
        screen.getByRole("tooltip", { name: /camera on/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("tooltip", { name: /streaming/i }),
      ).toBeInTheDocument();
    });

    it("shows video, streaming, and mute icons together", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: true,
          selfDeaf: false,
          streaming: true,
          video: true,
        },
      });
      render(<VoiceParticipant participant={participant} />);

      expect(
        screen.getByRole("tooltip", { name: /camera on/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("tooltip", { name: /streaming/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("tooltip", { name: /muted/i }),
      ).toBeInTheDocument();
    });

    it("shows video, streaming, and deaf icons when all enabled", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: true,
          selfDeaf: true,
          streaming: true,
          video: true,
        },
      });
      render(<VoiceParticipant participant={participant} />);

      expect(
        screen.getByRole("tooltip", { name: /camera on/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("tooltip", { name: /streaming/i }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("tooltip", { name: /deafened/i }),
      ).toBeInTheDocument();
      // Mute icon should NOT appear when deafened
      expect(
        screen.queryByRole("tooltip", { name: /^muted$/i }),
      ).not.toBeInTheDocument();
    });
  });

  // ============================================
  // Custom className Tests
  // ============================================
  describe("custom className", () => {
    it("applies custom className to root element", () => {
      const participant = createMockParticipant();
      const { container } = render(
        <VoiceParticipant participant={participant} className="custom-class" />,
      );

      expect(container.firstChild).toHaveClass("custom-class");
    });

    it("preserves default classes when custom className is added", () => {
      const participant = createMockParticipant();
      const { container } = render(
        <VoiceParticipant participant={participant} className="my-class" />,
      );

      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper).toHaveClass("flex");
      expect(wrapper).toHaveClass("items-center");
      expect(wrapper).toHaveClass("gap-2");
      expect(wrapper).toHaveClass("my-class");
    });

    it("applies multiple custom classes", () => {
      const participant = createMockParticipant();
      const { container } = render(
        <VoiceParticipant
          participant={participant}
          className="class-one class-two"
        />,
      );

      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper).toHaveClass("class-one");
      expect(wrapper).toHaveClass("class-two");
    });
  });

  // ============================================
  // Hover States Tests
  // ============================================
  describe("hover states", () => {
    it("has hover background class", () => {
      const participant = createMockParticipant();
      const { container } = render(
        <VoiceParticipant participant={participant} />,
      );

      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper).toHaveClass("hover:bg-muted/50");
    });

    it("has transition class for smooth hover effect", () => {
      const participant = createMockParticipant();
      const { container } = render(
        <VoiceParticipant participant={participant} />,
      );

      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper).toHaveClass("transition-colors");
    });
  });

  // ============================================
  // Accessibility Tests
  // ============================================
  describe("accessibility", () => {
    it("mute icon has accessible tooltip", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: true,
          selfDeaf: false,
          streaming: false,
          video: false,
        },
      });
      render(<VoiceParticipant participant={participant} />);

      const tooltip = screen.getByRole("tooltip", { name: /muted/i });
      expect(tooltip).toBeInTheDocument();
    });

    it("deaf icon has accessible tooltip", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: false,
          selfDeaf: true,
          streaming: false,
          video: false,
        },
      });
      render(<VoiceParticipant participant={participant} />);

      const tooltip = screen.getByRole("tooltip", { name: /deafened/i });
      expect(tooltip).toBeInTheDocument();
    });

    it("video icon has accessible tooltip", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: false,
          selfDeaf: false,
          streaming: false,
          video: true,
        },
      });
      render(<VoiceParticipant participant={participant} />);

      const tooltip = screen.getByRole("tooltip", { name: /camera on/i });
      expect(tooltip).toBeInTheDocument();
    });

    it("streaming icon has accessible tooltip", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: false,
          selfDeaf: false,
          streaming: true,
          video: false,
        },
      });
      render(<VoiceParticipant participant={participant} />);

      const tooltip = screen.getByRole("tooltip", { name: /streaming/i });
      expect(tooltip).toBeInTheDocument();
    });

    it("avatar image has alt text for screen readers", () => {
      const participant = createMockParticipant({
        avatar: "https://example.com/avatar.png",
        username: "AccessibleUser",
      });
      render(<VoiceParticipant participant={participant} />);

      const img = screen.getByTestId("avatar-image");
      expect(img).toHaveAttribute("alt", "AccessibleUser");
    });

    it("name is visible and readable", () => {
      const participant = createMockParticipant({ username: "ReadableName" });
      render(<VoiceParticipant participant={participant} />);

      expect(screen.getByText("ReadableName")).toBeVisible();
    });

    it("status icons are within a flex container", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: true,
          selfDeaf: false,
          streaming: true,
          video: true,
        },
      });
      const { container } = render(
        <VoiceParticipant participant={participant} />,
      );

      // The status icons container should have flex class
      const iconContainer = container.querySelector(
        ".flex.shrink-0.items-center.gap-0\\.5",
      );
      expect(iconContainer).toBeInTheDocument();
    });

    it("supports high contrast mode with distinct visual states", () => {
      mockIsSpeaking.mockReturnValue(true);
      const participant = createMockParticipant({
        voiceState: {
          selfMute: false,
          selfDeaf: true,
          streaming: false,
          video: false,
        },
      });
      render(<VoiceParticipant participant={participant} />);

      // Speaking state should have emerald background
      // Deaf state should have strikethrough text
      const nameElement = screen.getByText(participant.username);
      expect(nameElement).toHaveClass("line-through");
    });

    it("text truncates properly for long names", () => {
      const participant = createMockParticipant({
        username: "AVeryLongUsername",
      });
      render(<VoiceParticipant participant={participant} />);

      const nameElement = screen.getByText("AVeryLongUsername");
      expect(nameElement).toHaveClass("truncate");
    });
  });

  // ============================================
  // Layout Tests
  // ============================================
  describe("layout", () => {
    it("has correct flex layout", () => {
      const participant = createMockParticipant();
      const { container } = render(
        <VoiceParticipant participant={participant} />,
      );

      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper).toHaveClass("flex");
      expect(wrapper).toHaveClass("items-center");
      expect(wrapper).toHaveClass("gap-2");
    });

    it("has correct padding", () => {
      const participant = createMockParticipant();
      const { container } = render(
        <VoiceParticipant participant={participant} />,
      );

      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper).toHaveClass("px-2");
      expect(wrapper).toHaveClass("py-1.5");
    });

    it("has rounded corners", () => {
      const participant = createMockParticipant();
      const { container } = render(
        <VoiceParticipant participant={participant} />,
      );

      const wrapper = container.firstChild as HTMLElement;
      expect(wrapper).toHaveClass("rounded-md");
    });

    it("name container has flex-1 for proper spacing", () => {
      const participant = createMockParticipant();
      const { container } = render(
        <VoiceParticipant participant={participant} />,
      );

      // Name is inside a container with flex-1
      const nameContainer = container.querySelector(".flex-1");
      expect(nameContainer).toBeInTheDocument();
    });

    it("name container has overflow hidden", () => {
      const participant = createMockParticipant();
      const { container } = render(
        <VoiceParticipant participant={participant} />,
      );

      const nameContainer = container.querySelector(".overflow-hidden");
      expect(nameContainer).toBeInTheDocument();
    });
  });

  // ============================================
  // Edge Cases Tests
  // ============================================
  describe("edge cases", () => {
    it("handles participant with all default values", () => {
      const participant = createMockParticipant();
      const { container } = render(
        <VoiceParticipant participant={participant} />,
      );

      expect(container.firstChild).toBeInTheDocument();
    });

    it("handles rapid speaking state changes", () => {
      const participant = createMockParticipant();

      // Start not speaking
      mockIsSpeaking.mockReturnValue(false);
      const { rerender, container } = render(
        <VoiceParticipant participant={participant} />,
      );

      let wrapper = container.firstChild as HTMLElement;
      expect(wrapper).not.toHaveClass("bg-emerald-500/10");

      // Change to speaking
      mockIsSpeaking.mockReturnValue(true);
      rerender(<VoiceParticipant participant={participant} />);

      wrapper = container.firstChild as HTMLElement;
      expect(wrapper).toHaveClass("bg-emerald-500/10");

      // Change back to not speaking
      mockIsSpeaking.mockReturnValue(false);
      rerender(<VoiceParticipant participant={participant} />);

      wrapper = container.firstChild as HTMLElement;
      expect(wrapper).not.toHaveClass("bg-emerald-500/10");
    });

    it("handles participant update with new username", () => {
      const participant = createMockParticipant({ username: "OriginalName" });
      const { rerender } = render(
        <VoiceParticipant participant={participant} />,
      );

      expect(screen.getByText("OriginalName")).toBeInTheDocument();

      const updatedParticipant = createMockParticipant({
        username: "UpdatedName",
      });
      rerender(<VoiceParticipant participant={updatedParticipant} />);

      expect(screen.getByText("UpdatedName")).toBeInTheDocument();
      expect(screen.queryByText("OriginalName")).not.toBeInTheDocument();
    });

    it("handles participant update with voice state changes", () => {
      const participant = createMockParticipant({
        voiceState: {
          selfMute: false,
          selfDeaf: false,
          streaming: false,
          video: false,
        },
      });
      const { rerender } = render(
        <VoiceParticipant participant={participant} />,
      );

      expect(
        screen.queryByRole("tooltip", { name: /muted/i }),
      ).not.toBeInTheDocument();

      const mutedParticipant = createMockParticipant({
        voiceState: {
          selfMute: true,
          selfDeaf: false,
          streaming: false,
          video: false,
        },
      });
      rerender(<VoiceParticipant participant={mutedParticipant} />);

      expect(
        screen.getByRole("tooltip", { name: /muted/i }),
      ).toBeInTheDocument();
    });

    it("handles switching between compact and non-compact mode", () => {
      const participant = createMockParticipant({ username: "TestUser" });
      const { rerender } = render(
        <VoiceParticipant participant={participant} />,
      );

      expect(screen.getByText("TestUser")).toBeInTheDocument();

      rerender(<VoiceParticipant participant={participant} compact />);

      expect(screen.queryByText("TestUser")).not.toBeInTheDocument();

      rerender(<VoiceParticipant participant={participant} compact={false} />);

      expect(screen.getByText("TestUser")).toBeInTheDocument();
    });

    it("handles undefined avatar gracefully", () => {
      const participant = createMockParticipant({
        avatar: null,
        username: "NoAvatarUser",
      });
      render(<VoiceParticipant participant={participant} />);

      const fallback = screen.getByTestId("avatar-fallback");
      expect(fallback).toBeInTheDocument();
    });
  });
});
