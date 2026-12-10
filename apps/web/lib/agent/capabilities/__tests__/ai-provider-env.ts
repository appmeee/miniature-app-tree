import { vi } from "vitest";
import type { AgentContext } from "../../core/types";

const AI_ENV_NAMES = [
  "AI_PROVIDER",
  "GOOGLE_GENERATIVE_AI_API_KEY",
  "GOOGLE_AI_API_KEY",
  "OPENAI_API_KEY",
  "OLLAMA_BASE_URL",
] as const;

export function stubNoAIProvider(): void {
  for (const name of AI_ENV_NAMES) {
    vi.stubEnv(name, undefined);
  }
}

export function stubOpenAIProvider(): void {
  stubNoAIProvider();
  vi.stubEnv("AI_PROVIDER", "openai");
  vi.stubEnv("OPENAI_API_KEY", "test-openai-key");
}

export function stubFetch() {
  const fetchMock = vi.fn<typeof fetch>(() =>
    Promise.reject(new Error("Network access is disabled in tests")),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

export function requestedUrls(fetchMock: ReturnType<typeof stubFetch>) {
  return fetchMock.mock.calls.map(([input]) =>
    input instanceof Request ? input.url : String(input),
  );
}

export function providerNotConfiguredError(): Error {
  return new Error("OpenAI not configured");
}

export function buildAgentContext(
  overrides: Partial<AgentContext> = {},
): AgentContext {
  const now = new Date("2026-01-15T10:00:00Z");
  return {
    settings: {
      id: "settings-1",
      userId: "user-1",
      controlMode: "MANUAL",
      minConfidenceThreshold: 0.85,
      autoApprovalThreshold: 0.95,
      maxActionsPerHour: 20,
      maxActionsPerDay: 100,
      isPaused: false,
      pausedAt: null,
      pauseReason: null,
      operatingStartHour: null,
      operatingEndHour: null,
      operatingTimezone: null,
      operatingDays: [],
      matrixDeviceId: null,
      createdAt: now,
      updatedAt: now,
      featureSettings: [],
      platformSettings: [],
      contactRules: [],
    },
    controlMode: "MANUAL",
    conversation: {
      id: "conv-1",
      platform: "GMAIL",
      recentMessages: [],
    },
    user: { id: "user-1", name: "Alex" },
    time: {
      current: now,
      isWithinOperatingHours: true,
      userLocalTime: now,
    },
    signals: {},
    ...overrides,
  };
}
