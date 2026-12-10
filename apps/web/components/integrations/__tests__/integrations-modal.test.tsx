import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { IntegrationsModal } from "../integrations-modal";

vi.mock("@/components/providers/matrix/core-provider", () => ({
  useMatrixCore: () => ({ isConnected: true, client: null }),
}));

vi.mock(
  "@/components/providers/matrix/providers/matrix-bridges-provider",
  () => ({
    useMatrixBridges: () => ({
      bridgeStatuses: {},
      sendBridgeCommand: vi.fn(),
      refreshBridgeStatus: vi.fn(),
      setBridgeConnected: vi.fn(),
    }),
  }),
);

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), loading: vi.fn() },
}));

vi.mock("@/components/integrations/discord-login", () => ({
  DiscordLogin: () => null,
}));
vi.mock("@/components/integrations/slack-login", () => ({
  SlackLogin: () => null,
}));
vi.mock("@/components/integrations/whatsapp-login", () => ({
  WhatsAppLogin: () => null,
}));
vi.mock("@/components/integrations/imessage-login", () => ({
  IMessageLogin: () => null,
}));
vi.mock("@/components/integrations/linkedin-login", () => ({
  LinkedInLogin: () => null,
}));
vi.mock("@/components/integrations/signal-login", () => ({
  SignalLogin: () => null,
}));
vi.mock("@/components/integrations/google-messages-login", () => ({
  GoogleMessagesLogin: () => null,
}));
vi.mock("@/components/integrations/google-voice-login", () => ({
  GoogleVoiceLogin: () => null,
}));
vi.mock("@/components/integrations/telegram-login", () => ({
  TelegramLogin: () => null,
}));
vi.mock("@/components/integrations/messenger-login", () => ({
  MessengerLogin: () => null,
}));
vi.mock("@/components/integrations/instagram-login", () => ({
  InstagramLogin: () => null,
}));

const mockFetch = vi.fn<typeof fetch>();

const cloudBridgedPlatforms = [
  "googlemessages",
  "googlevoice",
  "linkedin",
  "telegram",
  "messenger",
  "instagram",
];

describe("IntegrationsModal", () => {
  beforeEach(() => {
    mockFetch.mockReset();
    mockFetch.mockResolvedValue(new Response("{}", { status: 404 }));
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it.each(cloudBridgedPlatforms)(
    "describes %s without naming a plan",
    (platformId) => {
      render(
        <IntegrationsModal
          open
          onOpenChange={vi.fn()}
          initialPlatform={platformId}
        />,
      );

      expect(
        screen.getByText(
          "This integration runs on the cloud via Matrix bridge.",
        ),
      ).toBeInTheDocument();
      expect(screen.queryByText(/Requires Pro plan/)).not.toBeInTheDocument();
    },
  );
});
