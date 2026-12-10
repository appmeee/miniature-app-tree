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

import { detectMeeting, type MeetingDetectionInput } from "../meeting-detector";

const input: MeetingDetectionInput = {
  messageId: "msg-1",
  messageContent: "Can we sync tomorrow at 3pm about the launch?",
  senderName: "Priya",
  senderEmail: "priya@example.com",
  platform: "SLACK",
  conversationId: "conv-1",
  conversationTitle: "Launch planning",
  conversationParticipants: ["priya@example.com", "sam@example.com"],
  userId: "user-1",
  userTimezone: "America/Chicago",
};

describe("detectMeeting AI routing", () => {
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

  it("sends the same message text through the provider layer when a provider is configured", async () => {
    stubOpenAIProvider();
    completeMock.mockResolvedValue(
      JSON.stringify({
        isMeetingRequest: true,
        confidence: 0.9,
        title: "Launch sync",
        proposedDateTime: {
          type: "relative",
          value: "tomorrow at 3pm",
          isoDate: "2026-01-16T21:00:00.000Z",
        },
        duration: { minutes: 30, display: "30 minutes" },
        location: null,
        isVirtual: true,
        meetingLink: null,
      }),
    );

    const result = await detectMeeting(input);

    expect(completeMock).toHaveBeenCalledTimes(1);
    expect(completeMock).toHaveBeenCalledWith(
      { userId: "user-1" },
      expect.stringContaining(
        'Message: "Can we sync tomorrow at 3pm about the launch?"\nSender: Priya\nPlatform: SLACK\nConversation: Launch planning\nOther participants: priya@example.com, sam@example.com\n',
      ),
      { temperature: 0.1, maxTokens: 512, jsonMode: true },
    );
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.isMeetingRequest).toBe(true);
    expect(result.title).toBe("Launch sync");
    expect(result.proposedDateTime?.parsed).toEqual(
      new Date("2026-01-16T21:00:00.000Z"),
    );
    expect(result.attendees).toEqual(["priya@example.com", "sam@example.com"]);
  });

  it("returns no meeting and sends nothing when no provider is configured", async () => {
    stubNoAIProvider();
    completeMock.mockRejectedValue(providerNotConfiguredError());

    const result = await detectMeeting(input);

    expect(requestedUrls(fetchMock)).toEqual([]);
    expect(completeMock).toHaveBeenCalledTimes(1);
    expect(result).toEqual({
      isMeetingRequest: false,
      confidence: 0,
      attendees: [],
      platform: "SLACK",
      messageId: "msg-1",
      conversationId: "conv-1",
      originalMessage: "Can we sync tomorrow at 3pm about the launch?",
      senderName: "Priya",
    });
  });
});
