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

function answerFetch(subscription: () => Promise<Response>) {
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
      return subscription();
    }
    return jsonResponse({}, 404);
  });
}

async function expectFourthServerCanSync() {
  const user = userEvent.setup();
  render(<DiscordLogin manageOnly onSuccess={vi.fn()} onError={vi.fn()} />);

  const fourth = await screen.findByRole("button", {
    name: "Enable sync for Server Four",
  });
  expect(fourth).toBeEnabled();
  expect(screen.getByText("3 synced")).toBeInTheDocument();
  expect(screen.queryByText("Server limit reached")).not.toBeInTheDocument();

  await user.click(fourth);

  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Disable sync for Server Four" }),
    ).toBeInTheDocument(),
  );
  expect(screen.getByText("4 synced")).toBeInTheDocument();
}

describe("DiscordLogin server selection", () => {
  beforeEach(() => {
    mockSendBridgeCommand.mockReset();
    mockSendBridgeCommand.mockImplementation(async (_bridge, command) =>
      command === "ping" ? "Logged in as sam" : guildStatus,
    );
    mockFetch.mockReset();
    vi.stubGlobal("fetch", mockFetch);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("syncs a fourth server when the plan request fails", async () => {
    answerFetch(async () => jsonResponse({ error: "unavailable" }, 500));

    await expectFourthServerCanSync();
  });

  it("syncs a fourth server before the plan request answers", async () => {
    answerFetch(() => new Promise<Response>(() => undefined));

    await expectFourthServerCanSync();
  });
});
