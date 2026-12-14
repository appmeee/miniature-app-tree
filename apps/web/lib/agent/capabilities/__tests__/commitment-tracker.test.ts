import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { complete } from "@/lib/ai/provider";
import {
  providerNotConfiguredError,
  requestedUrls,
  stubFetch,
  stubNoAIProvider,
  stubOpenAIProvider,
} from "./ai-provider-env";

const { completeMock } = vi.hoisted(() => ({
  completeMock: vi.fn<typeof complete>(),
}));

vi.mock("@/lib/ai/provider", () => ({ complete: completeMock }));

import { extractCommitments } from "../commitment-tracker";

const messages = [
  { sender: "Sarah", content: "I will send the report by Monday" },
  { sender: "Alex", content: "Great, let's review it at the Tuesday meeting" },
];

describe("extractCommitments AI routing", () => {
  let fetchMock: ReturnType<typeof stubFetch>;

  beforeEach(() => {
    completeMock.mockReset();
    fetchMock = stubFetch();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("sends the same conversation text through the provider layer when a provider is configured", async () => {
    stubOpenAIProvider();
    completeMock.mockResolvedValue(
      JSON.stringify({
        meetings: ["Review at the Tuesday meeting"],
        promises: ["Sarah: will send the report by Monday"],
        actionItems: ["Review the report"],
        deadlines: ["Report due Monday"],
      }),
    );

    const result = await extractCommitments({ userId: "user-1" }, messages);

    expect(completeMock).toHaveBeenCalledTimes(1);
    expect(completeMock).toHaveBeenCalledWith(
      { userId: "user-1" },
      expect.stringContaining(
        "CONVERSATION:\nSarah: I will send the report by Monday\nAlex: Great, let's review it at the Tuesday meeting\n",
      ),
      { temperature: 0.1, maxTokens: 512, jsonMode: true },
    );
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result).toEqual({
      meetings: ["Review at the Tuesday meeting"],
      promises: ["Sarah: will send the report by Monday"],
      actionItems: ["Review the report"],
      deadlines: ["Report due Monday"],
    });
  });

  it("returns empty commitments and sends nothing when no provider is configured", async () => {
    stubNoAIProvider();
    completeMock.mockRejectedValue(providerNotConfiguredError());

    const result = await extractCommitments({ userId: "user-1" }, messages);

    expect(requestedUrls(fetchMock)).toEqual([]);
    expect(completeMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      meetings: [],
      promises: [],
      actionItems: [],
      deadlines: [],
    });
  });
});
