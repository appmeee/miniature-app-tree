import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DiscordLogin } from "../discord-login";

const guildStatus = [
  "* Server One (`1001`) - bridged",
  "* Server Two (`1002`) - bridged",
  "* Server Three (`1003`) - bridged",
  "* Server Four (`1004`) - never bridged",
].join("\n");

const mockSendBridgeCommand =
  vi.fn<(bridge: string, command: string) => Promise<string>>();

vi.mock(
  "@/components/providers/matrix/providers/matrix-bridges-provider",
  () => ({
    useMatrixBridges: () => ({
      sendBridgeCommand: mockSendBridgeCommand,
      setBridgeConnected: vi.fn(),
    }),
  }),
);

vi.mock("@/components/providers/matrix/core-provider", () => ({
  useMatrixCore: () => ({ isConnected: true, client: null }),
}));

vi.mock("@/components/conversation/encrypted-media", () => ({
  EncryptedMedia: () => null,
}));

const mockFetch = vi.fn<typeof fetch>();

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function requestedUrls(): string[] {
  return mockFetch.mock.calls.map(([url]) => String(url));
}

describe("DiscordLogin server selection", () => {
  beforeEach(() => {
    mockSendBridgeCommand.mockReset();
    mockSendBridgeCommand.mockImplementation(async (_bridge, command) =>
      command === "ping" ? "Logged in as sam" : guildStatus,
    );
    mockFetch.mockReset();
    mockFetch.mockImplementation(async (input, init) => {
      const url = String(input);
      if (
        url === "/api/integrations/discord/guilds" &&
        init?.method === "PATCH"
      ) {
        return jsonResponse({ success: true });
      }
      if (url === "/api/integrations/discord/guilds") {
        return jsonResponse({ guilds: [] });
      }
      if (url === "/api/billing/subscription") {
        return jsonResponse({
          discordGuildsAllowed: 3,
          plan: { name: "Free" },
        });
      }
      return jsonResponse({}, 404);
    });
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("turns on a fourth server with no limit or upgrade prompt", async () => {
    const user = userEvent.setup();
    render(<DiscordLogin manageOnly onSuccess={vi.fn()} onError={vi.fn()} />);

    const fourth = await screen.findByRole("button", {
      name: "Enable sync for Server Four",
    });
    expect(fourth).toBeEnabled();
    expect(screen.getByText("3 synced")).toBeInTheDocument();
    expect(screen.queryByText("Server limit reached")).not.toBeInTheDocument();
    expect(screen.queryByText("upgrade your plan")).not.toBeInTheDocument();
    expect(screen.queryByText("Limit")).not.toBeInTheDocument();

    await user.click(fourth);

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Disable sync for Server Four" }),
      ).toBeInTheDocument(),
    );
    expect(screen.getByText("4 synced")).toBeInTheDocument();
  });

  it("does not ask the server for a plan", async () => {
    render(<DiscordLogin manageOnly onSuccess={vi.fn()} onError={vi.fn()} />);

    await screen.findByRole("button", { name: "Enable sync for Server Four" });

    expect(requestedUrls()).not.toContain("/api/billing/subscription");
  });
});
