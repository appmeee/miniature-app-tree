import {
  describe,
  it,
  expect,
  vi,
  beforeAll,
  beforeEach,
  afterEach,
} from "vitest";
import type { ReactElement, ReactNode } from "react";
import { render as renderInDom, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Mock } from "vitest";
import { I18nProvider } from "@/lib/i18n";
import en from "@/lib/i18n/dictionaries/en.json";
import { AIConnectionSection } from "../ai-connection-section";

const FAKE_KEY = "fake-anthropic-key-for-settings-tests-1a2b";
const OTHER_FAKE_KEY = "fake-openai-key-for-settings-tests-9z8y";

const savedAnthropic = {
  state: "usable",
  provider: "anthropic",
  model: "claude-opus-5-5",
  keyLastFour: "1a2b",
  savedAt: "2026-12-10T12:01:00.000Z",
};

const DATABASE_UPDATE_NEEDED =
  "This server's database needs its update step before you can connect your own AI: whoever runs this server should run pnpm db:push in apps/web.";

const PROVIDER_FALLBACK_NOTE =
  "If this model declines a request, Anthropic may answer it with another Claude model.";

const WithI18n = ({ children }: { children: ReactNode }) => (
  <I18nProvider locale="en" dictionary={en}>
    {children}
  </I18nProvider>
);

const render = (ui: ReactElement) => renderInDom(ui, { wrapper: WithI18n });

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

interface SentRequest {
  url: string;
  method: string;
  body: unknown;
}

let fetchMock: Mock<typeof fetch>;
const sent: SentRequest[] = [];

function respondWith(
  handler: (request: SentRequest) => Response | Promise<Response>,
) {
  fetchMock.mockImplementation(async (input, init) => {
    const request: SentRequest = {
      url: String(input),
      method: init?.method ?? "GET",
      body: init?.body ? JSON.parse(String(init.body)) : undefined,
    };
    sent.push(request);
    return handler(request);
  });
}

function requestsTo(method: string, url: string): SentRequest[] {
  return sent.filter(
    (request) => request.method === method && request.url === url,
  );
}

class ResizeObserverStub implements ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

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

describe("AIConnectionSection", () => {
  beforeEach(() => {
    sent.length = 0;
    fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("ResizeObserver", ResizeObserverStub);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("says nothing is connected yet", async () => {
    respondWith(() => jsonResponse({ connection: null }));

    render(<AIConnectionSection />);

    expect(
      await screen.findByText(
        "Not connected. Until you connect your own, AppMeee uses this server's AI settings.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Connect your AI" }),
    ).toBeVisible();
    expect(screen.queryByText("Connected")).not.toBeInTheDocument();
  });

  it("shows a saved connection by provider and last four characters only", async () => {
    respondWith(() => jsonResponse({ connection: savedAnthropic }));

    render(<AIConnectionSection />);

    expect(
      await screen.findByText("Connected to Anthropic · key ending 1a2b"),
    ).toBeInTheDocument();
    expect(screen.getByText("Connected")).toBeInTheDocument();
    expect(screen.getByText(/^Claude Opus 5\.5 · saved /)).toBeInTheDocument();
    const keyField = screen.getByLabelText("API key");
    expect(keyField).toHaveAttribute("type", "password");
    expect(keyField).toHaveValue("");
    expect(keyField).toHaveAttribute(
      "placeholder",
      "Paste a new key to replace the one ending 1a2b",
    );
  });

  it("asks the browser not to fill a saved password into the key field", async () => {
    respondWith(() => jsonResponse({ connection: null }));

    render(<AIConnectionSection />);
    await screen.findByText(/Not connected/);

    expect(screen.getByLabelText("API key")).toHaveAttribute(
      "autocomplete",
      "new-password",
    );
  });

  it("connects with the default model, then forgets the typed key", async () => {
    const user = userEvent.setup();
    respondWith((request) =>
      request.method === "PUT"
        ? jsonResponse({ connection: savedAnthropic })
        : jsonResponse({ connection: null }),
    );
    render(<AIConnectionSection />);
    await screen.findByText(/Not connected/);

    await user.type(screen.getByLabelText("API key"), FAKE_KEY);
    await user.click(screen.getByRole("button", { name: "Connect" }));

    expect(
      await screen.findByText("Connected to Anthropic · key ending 1a2b"),
    ).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Your AI is connected.",
    );
    expect(requestsTo("PUT", "/api/settings/ai")).toEqual([
      {
        url: "/api/settings/ai",
        method: "PUT",
        body: {
          provider: "anthropic",
          model: "claude-opus-5-5",
          apiKey: FAKE_KEY,
        },
      },
    ]);
    expect(screen.getByLabelText("API key")).toHaveValue("");
    expect(document.body.innerHTML).not.toContain(FAKE_KEY);
  });

  it("lets the person choose a smaller Claude model", async () => {
    const user = userEvent.setup();
    respondWith((request) =>
      request.method === "PUT"
        ? jsonResponse({
            connection: { ...savedAnthropic, model: "claude-haiku-5-5" },
          })
        : jsonResponse({ connection: null }),
    );
    render(<AIConnectionSection />);
    await screen.findByText(/Not connected/);

    await user.click(screen.getByRole("combobox", { name: "Model" }));
    await user.click(
      await screen.findByRole("option", { name: "Claude Haiku 5.5" }),
    );
    await user.type(screen.getByLabelText("API key"), FAKE_KEY);
    await user.click(screen.getByRole("button", { name: "Connect" }));

    await screen.findByText(/key ending 1a2b/);
    expect(requestsTo("PUT", "/api/settings/ai")[0]?.body).toMatchObject({
      model: "claude-haiku-5-5",
    });
  });

  it("says Anthropic may answer with another Claude model when Opus or Sonnet declines", async () => {
    const user = userEvent.setup();
    respondWith(() => jsonResponse({ connection: null }));
    render(<AIConnectionSection />);
    await screen.findByText(/Not connected/);

    expect(screen.getByText(PROVIDER_FALLBACK_NOTE)).toBeVisible();

    await user.click(screen.getByRole("combobox", { name: "Model" }));
    await user.click(
      await screen.findByRole("option", { name: "Claude Sonnet 5.5" }),
    );

    expect(screen.getByText(PROVIDER_FALLBACK_NOTE)).toBeVisible();
  });

  it("leaves the fallback note out for Haiku and for the other providers", async () => {
    const user = userEvent.setup();
    respondWith(() => jsonResponse({ connection: null }));
    render(<AIConnectionSection />);
    await screen.findByText(/Not connected/);

    await user.click(screen.getByRole("combobox", { name: "Model" }));
    await user.click(
      await screen.findByRole("option", { name: "Claude Haiku 5.5" }),
    );
    expect(screen.queryByText(PROVIDER_FALLBACK_NOTE)).not.toBeInTheDocument();

    for (const provider of ["OpenAI", "Google Gemini"]) {
      await user.click(screen.getByRole("combobox", { name: "Provider" }));
      await user.click(await screen.findByRole("option", { name: provider }));
      expect(
        screen.queryByText(PROVIDER_FALLBACK_NOTE),
      ).not.toBeInTheDocument();
    }
  });

  it("replaces a saved connection with another provider", async () => {
    const user = userEvent.setup();
    respondWith((request) =>
      request.method === "PUT"
        ? jsonResponse({
            connection: {
              state: "usable",
              provider: "openai",
              model: "gpt-4o-mini",
              keyLastFour: "9z8y",
              savedAt: "2026-12-10T12:02:00.000Z",
            },
          })
        : jsonResponse({ connection: savedAnthropic }),
    );
    render(<AIConnectionSection />);
    await screen.findByText(/key ending 1a2b/);

    await user.click(screen.getByRole("combobox", { name: "Provider" }));
    await user.click(await screen.findByRole("option", { name: "OpenAI" }));
    expect(
      screen.queryByRole("combobox", { name: "Model" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("GPT-4o mini")).toBeInTheDocument();
    await user.type(screen.getByLabelText("API key"), OTHER_FAKE_KEY);
    await user.click(screen.getByRole("button", { name: "Save new key" }));

    expect(
      await screen.findByText("Connected to OpenAI · key ending 9z8y"),
    ).toBeInTheDocument();
    expect(requestsTo("PUT", "/api/settings/ai")[0]?.body).toEqual({
      provider: "openai",
      model: "gpt-4o-mini",
      apiKey: OTHER_FAKE_KEY,
    });
    expect(document.body.innerHTML).not.toContain(OTHER_FAKE_KEY);
  });

  it("says a stored connection can no longer be used, and offers both removing it and saving a new key", async () => {
    const user = userEvent.setup();
    respondWith((request) =>
      request.method === "DELETE"
        ? jsonResponse({ removed: true })
        : jsonResponse({
            connection: {
              state: "unusable",
              savedAt: "2026-12-10T12:01:00.000Z",
            },
          }),
    );
    render(<AIConnectionSection />);

    expect(
      await screen.findByText(
        "This connection can no longer be used. Remove it or save it again.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText("Connected")).not.toBeInTheDocument();
    expect(screen.getByLabelText("API key")).toHaveAttribute(
      "placeholder",
      "Paste your API key",
    );
    await user.type(screen.getByLabelText("API key"), FAKE_KEY);
    expect(screen.getByRole("button", { name: "Save new key" })).toBeEnabled();

    await user.click(screen.getByRole("button", { name: "Remove" }));

    expect(await screen.findByText(/Not connected/)).toBeInTheDocument();
    expect(requestsTo("DELETE", "/api/settings/ai")).toHaveLength(1);
  });

  it("removes the connection", async () => {
    const user = userEvent.setup();
    respondWith((request) =>
      request.method === "DELETE"
        ? jsonResponse({ removed: true })
        : jsonResponse({ connection: savedAnthropic }),
    );
    render(<AIConnectionSection />);
    await screen.findByText(/key ending 1a2b/);

    await user.click(screen.getByRole("button", { name: "Remove" }));

    expect(await screen.findByText(/Not connected/)).toBeInTheDocument();
    expect(requestsTo("DELETE", "/api/settings/ai")).toHaveLength(1);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Your AI connection was removed.",
    );
  });

  it("tests a key without saving it and says it works", async () => {
    const user = userEvent.setup();
    respondWith((request) =>
      request.url === "/api/settings/ai/test"
        ? jsonResponse({
            ok: true,
            provider: "anthropic",
            model: "claude-opus-5-5",
          })
        : jsonResponse({ connection: null }),
    );
    render(<AIConnectionSection />);
    await screen.findByText(/Not connected/);
    const testButton = screen.getByRole("button", { name: "Test connection" });
    expect(testButton).toBeDisabled();

    await user.type(screen.getByLabelText("API key"), FAKE_KEY);
    await user.click(testButton);

    expect(await screen.findByRole("status")).toHaveTextContent(
      "It works. Anthropic answered with this key.",
    );
    expect(requestsTo("POST", "/api/settings/ai/test")[0]?.body).toEqual({
      provider: "anthropic",
      model: "claude-opus-5-5",
      apiKey: FAKE_KEY,
    });
    expect(requestsTo("PUT", "/api/settings/ai")).toHaveLength(0);
  });

  it("explains a failed test in plain words and saves nothing", async () => {
    const user = userEvent.setup();
    respondWith((request) =>
      request.url === "/api/settings/ai/test"
        ? jsonResponse(
            { error: "The key was not accepted.", reason: "invalid_key" },
            422,
          )
        : jsonResponse({ connection: null }),
    );
    render(<AIConnectionSection />);
    await screen.findByText(/Not connected/);

    await user.type(screen.getByLabelText("API key"), FAKE_KEY);
    await user.click(screen.getByRole("button", { name: "Test connection" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The key was not accepted. Check that you copied the whole key and that it is still active.",
    );
    expect(requestsTo("PUT", "/api/settings/ai")).toHaveLength(0);
    expect(screen.getByText(/Not connected/)).toBeInTheDocument();
  });

  it("says how long to wait after too many key tries", async () => {
    const user = userEvent.setup();
    respondWith((request) =>
      request.url === "/api/settings/ai/test"
        ? jsonResponse({ error: "Too many requests." }, 429)
        : jsonResponse({ connection: null }),
    );
    render(<AIConnectionSection />);
    await screen.findByText(/Not connected/);

    await user.type(screen.getByLabelText("API key"), FAKE_KEY);
    await user.click(screen.getByRole("button", { name: "Test connection" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Too many tries in a short time. Wait ten minutes and try again.",
    );
  });

  it("keeps the saved connection and says why when a new key fails", async () => {
    const user = userEvent.setup();
    respondWith((request) =>
      request.method === "PUT"
        ? jsonResponse({ error: "No access.", reason: "no_model_access" }, 422)
        : jsonResponse({ connection: savedAnthropic }),
    );
    render(<AIConnectionSection />);
    await screen.findByText(/key ending 1a2b/);

    await user.type(screen.getByLabelText("API key"), OTHER_FAKE_KEY);
    await user.click(screen.getByRole("button", { name: "Save new key" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This key does not have access to the chosen model.",
    );
    expect(
      screen.getByText("Connected to Anthropic · key ending 1a2b"),
    ).toBeInTheDocument();
  });

  it("can be used from the keyboard alone", async () => {
    const user = userEvent.setup();
    respondWith((request) =>
      request.method === "PUT"
        ? jsonResponse({ connection: savedAnthropic })
        : jsonResponse({ connection: null }),
    );
    render(<AIConnectionSection />);
    await screen.findByText(/Not connected/);

    screen.getByLabelText("API key").focus();
    await user.keyboard(`${FAKE_KEY}{Enter}`);

    await waitFor(() =>
      expect(requestsTo("PUT", "/api/settings/ai")).toHaveLength(1),
    );
    expect(
      await screen.findByText("Connected to Anthropic · key ending 1a2b"),
    ).toBeInTheDocument();
  });

  it("says when the connection could not be loaded", async () => {
    respondWith(() => jsonResponse({ error: "Server error" }, 500));

    render(<AIConnectionSection />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your AI connection could not be loaded. Try again later.",
    );
  });

  it("asks for the database update step instead of showing a form that cannot save", async () => {
    respondWith(() =>
      jsonResponse({ connection: null, databaseUpdateNeeded: true }),
    );

    render(<AIConnectionSection />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      DATABASE_UPDATE_NEEDED,
    );
    expect(
      screen.getByRole("heading", { name: "Connect your AI" }),
    ).toBeVisible();
    expect(screen.queryByLabelText("API key")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Connect" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Test connection" }),
    ).not.toBeInTheDocument();
  });

  it("asks for the database update step when saving finds the table missing", async () => {
    const user = userEvent.setup();
    respondWith((request) =>
      request.method === "PUT"
        ? jsonResponse(
            {
              error: DATABASE_UPDATE_NEEDED,
              reason: "database_update_needed",
            },
            503,
          )
        : jsonResponse({ connection: null }),
    );
    render(<AIConnectionSection />);
    await screen.findByText(/Not connected/);

    await user.type(screen.getByLabelText("API key"), FAKE_KEY);
    await user.click(screen.getByRole("button", { name: "Connect" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      DATABASE_UPDATE_NEEDED,
    );
  });
});
