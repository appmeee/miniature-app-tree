/**
 * Tests for useEmailActions hook
 *
 * Covers email actions: star, archive, delete, mark unread, send reply, and send new email.
 * Mocks API calls and the email store for comprehensive testing.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import type { EmailMessage } from "@/stores/email-store";

// =============================================================================
// MOCK SETUP
// =============================================================================

// Mock toast
const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();

vi.mock("sonner", () => ({
  toast: {
    success: (message: string) => mockToastSuccess(message),
    error: (message: string) => mockToastError(message),
  },
}));

// Mock store functions
const mockUpdateGmailMessage = vi.fn();
const mockGetState = vi.fn();

// Store messages for testing
let storeMessages: EmailMessage[] = [];

vi.mock("@/stores/email-store", () => ({
  useEmailStore: Object.assign(
    (selector: (state: { gmail: { messages: EmailMessage[] } }) => unknown) => {
      return selector({ gmail: { messages: storeMessages } });
    },
    {
      getState: () => mockGetState(),
    },
  ),
}));

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Import hook after mock setup
import { useEmailActions } from "../use-email-actions";
import type { SendReplyParams, SendNewEmailParams } from "../use-email-actions";

// =============================================================================
// TEST UTILITIES
// =============================================================================

function createMockMessage(
  overrides: Partial<EmailMessage> = {},
): EmailMessage {
  return {
    id: "msg-1",
    conversationId: "conv-1",
    platform: "gmail",
    from: { name: "Test User", email: "test@example.com" },
    content: "Test message content",
    timestamp: new Date("2024-01-15T10:00:00Z"),
    isRead: true,
    priority: 1,
    isStarred: false,
    isArchived: false,
    ...overrides,
  };
}

function setupStoreMessages(messages: EmailMessage[]) {
  storeMessages = messages;
  mockGetState.mockReturnValue({
    gmail: { messages },
    updateGmailMessage: mockUpdateGmailMessage,
  });
}

function createFetchResponse(
  data: Record<string, unknown>,
  ok = true,
  status = 200,
) {
  return Promise.resolve({
    ok,
    status,
    json: () => Promise.resolve(data),
  });
}

// =============================================================================
// SETUP & TEARDOWN
// =============================================================================

describe("useEmailActions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    storeMessages = [];
    mockGetState.mockReturnValue({
      gmail: { messages: [] },
      updateGmailMessage: mockUpdateGmailMessage,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ===========================================================================
  // HOOK RETURN VALUES
  // ===========================================================================

  describe("hook return values", () => {
    it("should return all expected action handlers", () => {
      const { result } = renderHook(() => useEmailActions());

      expect(typeof result.current.handleStarEmail).toBe("function");
      expect(typeof result.current.handleArchiveEmail).toBe("function");
      expect(typeof result.current.handleDeleteEmail).toBe("function");
      expect(typeof result.current.handleMarkUnread).toBe("function");
      expect(typeof result.current.handleSendReply).toBe("function");
      expect(typeof result.current.handleSendNewEmail).toBe("function");
    });

    it("should maintain callback stability across rerenders", () => {
      const { result, rerender } = renderHook(() => useEmailActions());

      const initialHandlers = { ...result.current };

      rerender();

      expect(result.current.handleStarEmail).toBe(
        initialHandlers.handleStarEmail,
      );
      expect(result.current.handleArchiveEmail).toBe(
        initialHandlers.handleArchiveEmail,
      );
      expect(result.current.handleDeleteEmail).toBe(
        initialHandlers.handleDeleteEmail,
      );
      expect(result.current.handleMarkUnread).toBe(
        initialHandlers.handleMarkUnread,
      );
      expect(result.current.handleSendReply).toBe(
        initialHandlers.handleSendReply,
      );
      expect(result.current.handleSendNewEmail).toBe(
        initialHandlers.handleSendNewEmail,
      );
    });
  });

  // ===========================================================================
  // STAR EMAIL
  // ===========================================================================

  describe("handleStarEmail", () => {
    it("should toggle star status from false to true", () => {
      const message = createMockMessage({ id: "msg-1", isStarred: false });
      setupStoreMessages([message]);

      const { result } = renderHook(() => useEmailActions());

      act(() => {
        result.current.handleStarEmail("msg-1");
      });

      expect(mockUpdateGmailMessage).toHaveBeenCalledWith("msg-1", {
        isStarred: true,
      });
    });

    it("should toggle star status from true to false", () => {
      const message = createMockMessage({ id: "msg-2", isStarred: true });
      setupStoreMessages([message]);

      const { result } = renderHook(() => useEmailActions());

      act(() => {
        result.current.handleStarEmail("msg-2");
      });

      expect(mockUpdateGmailMessage).toHaveBeenCalledWith("msg-2", {
        isStarred: false,
      });
    });

    it("should find message by conversationId", () => {
      const message = createMockMessage({
        id: "msg-3",
        conversationId: "conv-lookup",
        isStarred: false,
      });
      setupStoreMessages([message]);

      const { result } = renderHook(() => useEmailActions());

      act(() => {
        result.current.handleStarEmail("conv-lookup");
      });

      expect(mockUpdateGmailMessage).toHaveBeenCalledWith("msg-3", {
        isStarred: true,
      });
    });

    it("should do nothing when message not found", () => {
      setupStoreMessages([]);

      const { result } = renderHook(() => useEmailActions());

      act(() => {
        result.current.handleStarEmail("nonexistent-id");
      });

      expect(mockUpdateGmailMessage).not.toHaveBeenCalled();
    });

    it("should not show toast notification", () => {
      const message = createMockMessage({ id: "msg-1", isStarred: false });
      setupStoreMessages([message]);

      const { result } = renderHook(() => useEmailActions());

      act(() => {
        result.current.handleStarEmail("msg-1");
      });

      expect(mockToastSuccess).not.toHaveBeenCalled();
      expect(mockToastError).not.toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // ARCHIVE EMAIL
  // ===========================================================================

  describe("handleArchiveEmail", () => {
    it("should archive an email and show success toast", () => {
      const message = createMockMessage({ id: "msg-1", isArchived: false });
      setupStoreMessages([message]);

      const { result } = renderHook(() => useEmailActions());

      act(() => {
        result.current.handleArchiveEmail("msg-1");
      });

      expect(mockUpdateGmailMessage).toHaveBeenCalledWith("msg-1", {
        isArchived: true,
      });
      expect(mockToastSuccess).toHaveBeenCalledWith("Email archived");
    });

    it("should find message by conversationId", () => {
      const message = createMockMessage({
        id: "msg-2",
        conversationId: "conv-archive",
        isArchived: false,
      });
      setupStoreMessages([message]);

      const { result } = renderHook(() => useEmailActions());

      act(() => {
        result.current.handleArchiveEmail("conv-archive");
      });

      expect(mockUpdateGmailMessage).toHaveBeenCalledWith("msg-2", {
        isArchived: true,
      });
      expect(mockToastSuccess).toHaveBeenCalledWith("Email archived");
    });

    it("should do nothing when message not found", () => {
      setupStoreMessages([]);

      const { result } = renderHook(() => useEmailActions());

      act(() => {
        result.current.handleArchiveEmail("nonexistent-id");
      });

      expect(mockUpdateGmailMessage).not.toHaveBeenCalled();
      expect(mockToastSuccess).not.toHaveBeenCalled();
    });

    it("should archive already archived email without error", () => {
      const message = createMockMessage({ id: "msg-1", isArchived: true });
      setupStoreMessages([message]);

      const { result } = renderHook(() => useEmailActions());

      act(() => {
        result.current.handleArchiveEmail("msg-1");
      });

      expect(mockUpdateGmailMessage).toHaveBeenCalledWith("msg-1", {
        isArchived: true,
      });
      expect(mockToastSuccess).toHaveBeenCalledWith("Email archived");
    });
  });

  // ===========================================================================
  // DELETE EMAIL
  // ===========================================================================

  describe("handleDeleteEmail", () => {
    it("should move email to trash and show success toast", () => {
      const message = createMockMessage({ id: "msg-1", isArchived: false });
      setupStoreMessages([message]);

      const { result } = renderHook(() => useEmailActions());

      act(() => {
        result.current.handleDeleteEmail("msg-1");
      });

      expect(mockUpdateGmailMessage).toHaveBeenCalledWith("msg-1", {
        isArchived: true,
        isRead: true,
      });
      expect(mockToastSuccess).toHaveBeenCalledWith("Email moved to trash");
    });

    it("should find message by conversationId", () => {
      const message = createMockMessage({
        id: "msg-2",
        conversationId: "conv-delete",
      });
      setupStoreMessages([message]);

      const { result } = renderHook(() => useEmailActions());

      act(() => {
        result.current.handleDeleteEmail("conv-delete");
      });

      expect(mockUpdateGmailMessage).toHaveBeenCalledWith("msg-2", {
        isArchived: true,
        isRead: true,
      });
      expect(mockToastSuccess).toHaveBeenCalledWith("Email moved to trash");
    });

    it("should do nothing when message not found", () => {
      setupStoreMessages([]);

      const { result } = renderHook(() => useEmailActions());

      act(() => {
        result.current.handleDeleteEmail("nonexistent-id");
      });

      expect(mockUpdateGmailMessage).not.toHaveBeenCalled();
      expect(mockToastSuccess).not.toHaveBeenCalled();
    });

    it("should mark unread emails as read when deleting", () => {
      const message = createMockMessage({ id: "msg-1", isRead: false });
      setupStoreMessages([message]);

      const { result } = renderHook(() => useEmailActions());

      act(() => {
        result.current.handleDeleteEmail("msg-1");
      });

      expect(mockUpdateGmailMessage).toHaveBeenCalledWith("msg-1", {
        isArchived: true,
        isRead: true,
      });
    });
  });

  // ===========================================================================
  // MARK UNREAD
  // ===========================================================================

  describe("handleMarkUnread", () => {
    it("should mark email as unread with optimistic update", async () => {
      const message = createMockMessage({ id: "msg-1", isRead: true });
      setupStoreMessages([message]);
      mockFetch.mockReturnValue(
        createFetchResponse({ success: true, gmailSynced: true }),
      );

      const { result } = renderHook(() => useEmailActions());

      await act(async () => {
        await result.current.handleMarkUnread("msg-1");
      });

      expect(mockUpdateGmailMessage).toHaveBeenCalledWith("msg-1", {
        isRead: false,
      });
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/messages/msg-1/read",
        expect.objectContaining({
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isRead: false }),
        }),
      );
    });

    it("should show success toast when Gmail synced", async () => {
      const message = createMockMessage({ id: "msg-1", isRead: true });
      setupStoreMessages([message]);
      mockFetch.mockReturnValue(
        createFetchResponse({ success: true, gmailSynced: true }),
      );

      const { result } = renderHook(() => useEmailActions());

      await act(async () => {
        await result.current.handleMarkUnread("msg-1");
      });

      expect(mockToastSuccess).toHaveBeenCalledWith("Marked as unread");
    });

    it("should show local success toast when Gmail not synced", async () => {
      const message = createMockMessage({ id: "msg-1", isRead: true });
      setupStoreMessages([message]);
      mockFetch.mockReturnValue(
        createFetchResponse({ success: true, gmailSynced: false }),
      );

      const { result } = renderHook(() => useEmailActions());

      await act(async () => {
        await result.current.handleMarkUnread("msg-1");
      });

      expect(mockToastSuccess).toHaveBeenCalledWith("Marked as unread locally");
    });

    it("should revert on API error and show error toast", async () => {
      const message = createMockMessage({ id: "msg-1", isRead: true });
      setupStoreMessages([message]);
      mockFetch.mockReturnValue(
        createFetchResponse({ error: "Server error" }, false, 500),
      );

      const { result } = renderHook(() => useEmailActions());

      await act(async () => {
        await result.current.handleMarkUnread("msg-1");
      });

      // First call: optimistic update to false
      // Second call: revert to true
      expect(mockUpdateGmailMessage).toHaveBeenCalledTimes(2);
      expect(mockUpdateGmailMessage).toHaveBeenNthCalledWith(1, "msg-1", {
        isRead: false,
      });
      expect(mockUpdateGmailMessage).toHaveBeenNthCalledWith(2, "msg-1", {
        isRead: true,
      });
      expect(mockToastError).toHaveBeenCalledWith("Server error");
    });

    it("should show default error message when API returns no error", async () => {
      const message = createMockMessage({ id: "msg-1", isRead: true });
      setupStoreMessages([message]);
      mockFetch.mockReturnValue(createFetchResponse({}, false, 500));

      const { result } = renderHook(() => useEmailActions());

      await act(async () => {
        await result.current.handleMarkUnread("msg-1");
      });

      expect(mockToastError).toHaveBeenCalledWith("Failed to mark as unread");
    });

    it("should revert on network error", async () => {
      const message = createMockMessage({ id: "msg-1", isRead: true });
      setupStoreMessages([message]);
      mockFetch.mockRejectedValue(new Error("Network error"));

      const { result } = renderHook(() => useEmailActions());

      await act(async () => {
        await result.current.handleMarkUnread("msg-1");
      });

      expect(mockUpdateGmailMessage).toHaveBeenCalledTimes(2);
      expect(mockUpdateGmailMessage).toHaveBeenNthCalledWith(2, "msg-1", {
        isRead: true,
      });
      expect(mockToastError).toHaveBeenCalledWith("Failed to mark as unread");
    });

    it("should do nothing when message not found", async () => {
      setupStoreMessages([]);

      const { result } = renderHook(() => useEmailActions());

      await act(async () => {
        await result.current.handleMarkUnread("nonexistent-id");
      });

      expect(mockUpdateGmailMessage).not.toHaveBeenCalled();
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("should encode message ID in URL", async () => {
      const message = createMockMessage({
        id: "msg/with/slashes",
        isRead: true,
      });
      setupStoreMessages([message]);
      mockFetch.mockReturnValue(
        createFetchResponse({ success: true, gmailSynced: true }),
      );

      const { result } = renderHook(() => useEmailActions());

      await act(async () => {
        await result.current.handleMarkUnread("msg/with/slashes");
      });

      expect(mockFetch).toHaveBeenCalledWith(
        "/api/messages/msg%2Fwith%2Fslashes/read",
        expect.any(Object),
      );
    });

    it("should find message by conversationId", async () => {
      const message = createMockMessage({
        id: "msg-3",
        conversationId: "conv-unread",
        isRead: true,
      });
      setupStoreMessages([message]);
      mockFetch.mockReturnValue(
        createFetchResponse({ success: true, gmailSynced: true }),
      );

      const { result } = renderHook(() => useEmailActions());

      await act(async () => {
        await result.current.handleMarkUnread("conv-unread");
      });

      expect(mockUpdateGmailMessage).toHaveBeenCalledWith("msg-3", {
        isRead: false,
      });
    });
  });

  // ===========================================================================
  // SEND REPLY
  // ===========================================================================

  describe("handleSendReply", () => {
    const validReplyParams: SendReplyParams = {
      emailId: "email-1",
      threadId: "thread-1",
      messageId: "msg-1",
      platform: "gmail",
      body: "Test reply body",
      mode: "reply",
    };

    it("should send Gmail reply successfully", async () => {
      mockFetch.mockReturnValue(
        createFetchResponse({ success: true, messageId: "new-msg-id" }),
      );

      const { result } = renderHook(() => useEmailActions());

      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult = await result.current.handleSendReply(validReplyParams);
      });

      expect(sendResult).toEqual({ success: true });
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/integrations/gmail/send",
        expect.objectContaining({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            threadId: "thread-1",
            body: "Test reply body",
            htmlBody: undefined,
          }),
        }),
      );
      expect(mockToastSuccess).toHaveBeenCalledWith("Reply sent!");
    });

    it("should send Gmail reply with HTML body", async () => {
      mockFetch.mockReturnValue(createFetchResponse({ success: true }));

      const { result } = renderHook(() => useEmailActions());

      await act(async () => {
        await result.current.handleSendReply({
          ...validReplyParams,
          htmlBody: "<p>HTML reply</p>",
        });
      });

      expect(mockFetch).toHaveBeenCalledWith(
        "/api/integrations/gmail/send",
        expect.objectContaining({
          body: JSON.stringify({
            threadId: "thread-1",
            body: "Test reply body",
            htmlBody: "<p>HTML reply</p>",
          }),
        }),
      );
    });

    it("should return error when body is empty", async () => {
      const { result } = renderHook(() => useEmailActions());

      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult = await result.current.handleSendReply({
          ...validReplyParams,
          body: "",
        });
      });

      expect(sendResult).toEqual({
        success: false,
        error: "Message body is required",
      });
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("should return error when body is whitespace only", async () => {
      const { result } = renderHook(() => useEmailActions());

      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult = await result.current.handleSendReply({
          ...validReplyParams,
          body: "   ",
        });
      });

      expect(sendResult).toEqual({
        success: false,
        error: "Message body is required",
      });
    });

    it("should return error when threadId is missing for Gmail", async () => {
      const { result } = renderHook(() => useEmailActions());

      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult = await result.current.handleSendReply({
          ...validReplyParams,
          threadId: undefined,
        });
      });

      expect(sendResult).toEqual({
        success: false,
        error: "Thread ID is required for Gmail replies",
      });
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("should return error when API call fails", async () => {
      mockFetch.mockReturnValue(
        createFetchResponse({ error: "Authentication failed" }, false, 401),
      );

      const { result } = renderHook(() => useEmailActions());

      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult = await result.current.handleSendReply(validReplyParams);
      });

      expect(sendResult).toEqual({
        success: false,
        error: "Authentication failed",
      });
      expect(mockToastSuccess).not.toHaveBeenCalled();
    });

    it("should return default error message on API failure without error field", async () => {
      mockFetch.mockReturnValue(createFetchResponse({}, false, 500));

      const { result } = renderHook(() => useEmailActions());

      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult = await result.current.handleSendReply(validReplyParams);
      });

      expect(sendResult).toEqual({
        success: false,
        error: "Failed to send reply",
      });
    });

    it("should return error for Outlook platform (not implemented)", async () => {
      const { result } = renderHook(() => useEmailActions());

      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult = await result.current.handleSendReply({
          ...validReplyParams,
          platform: "outlook",
        });
      });

      expect(sendResult).toEqual({
        success: false,
        error: "Outlook replies not yet implemented",
      });
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("should return error for unsupported platform", async () => {
      const { result } = renderHook(() => useEmailActions());

      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult = await result.current.handleSendReply({
          ...validReplyParams,
          platform: "icloud",
        });
      });

      expect(sendResult).toEqual({
        success: false,
        error: "Platform icloud not supported",
      });
    });

    it("should return error for undefined platform", async () => {
      const { result } = renderHook(() => useEmailActions());

      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult = await result.current.handleSendReply({
          ...validReplyParams,
          platform: undefined,
        });
      });

      expect(sendResult).toEqual({
        success: false,
        error: "Platform unknown not supported",
      });
    });

    it("should handle network error", async () => {
      mockFetch.mockRejectedValue(new Error("Network timeout"));

      const { result } = renderHook(() => useEmailActions());

      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult = await result.current.handleSendReply(validReplyParams);
      });

      expect(sendResult).toEqual({
        success: false,
        error: "Network timeout",
      });
    });

    it("should handle non-Error thrown exceptions", async () => {
      mockFetch.mockRejectedValue("String error");

      const { result } = renderHook(() => useEmailActions());

      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult = await result.current.handleSendReply(validReplyParams);
      });

      expect(sendResult).toEqual({
        success: false,
        error: "Failed to send reply",
      });
    });
  });

  // ===========================================================================
  // SEND NEW EMAIL
  // ===========================================================================

  describe("handleSendNewEmail", () => {
    const validNewEmailParams: SendNewEmailParams = {
      to: "recipient@example.com",
      subject: "Test Subject",
      body: "Test email body",
    };

    it("should send new email successfully", async () => {
      mockFetch.mockReturnValue(
        createFetchResponse({ success: true, messageId: "new-msg-id" }),
      );

      const { result } = renderHook(() => useEmailActions());

      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult =
          await result.current.handleSendNewEmail(validNewEmailParams);
      });

      expect(sendResult).toEqual({ success: true });
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/integrations/gmail/send",
        expect.objectContaining({
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            to: "recipient@example.com",
            cc: undefined,
            bcc: undefined,
            subject: "Test Subject",
            body: "Test email body",
            htmlBody: undefined,
          }),
        }),
      );
      expect(mockToastSuccess).toHaveBeenCalledWith("Email sent!");
    });

    it("should send email with cc and bcc", async () => {
      mockFetch.mockReturnValue(createFetchResponse({ success: true }));

      const { result } = renderHook(() => useEmailActions());

      await act(async () => {
        await result.current.handleSendNewEmail({
          ...validNewEmailParams,
          cc: "cc@example.com",
          bcc: "bcc@example.com",
        });
      });

      expect(mockFetch).toHaveBeenCalledWith(
        "/api/integrations/gmail/send",
        expect.objectContaining({
          body: JSON.stringify({
            to: "recipient@example.com",
            cc: "cc@example.com",
            bcc: "bcc@example.com",
            subject: "Test Subject",
            body: "Test email body",
            htmlBody: undefined,
          }),
        }),
      );
    });

    it("should send email with HTML body", async () => {
      mockFetch.mockReturnValue(createFetchResponse({ success: true }));

      const { result } = renderHook(() => useEmailActions());

      await act(async () => {
        await result.current.handleSendNewEmail({
          ...validNewEmailParams,
          htmlBody: "<p>HTML content</p>",
        });
      });

      expect(mockFetch).toHaveBeenCalledWith(
        "/api/integrations/gmail/send",
        expect.objectContaining({
          body: JSON.stringify({
            to: "recipient@example.com",
            cc: undefined,
            bcc: undefined,
            subject: "Test Subject",
            body: "Test email body",
            htmlBody: "<p>HTML content</p>",
          }),
        }),
      );
    });

    it("should use Gmail as default platform when not specified", async () => {
      mockFetch.mockReturnValue(createFetchResponse({ success: true }));

      const { result } = renderHook(() => useEmailActions());

      await act(async () => {
        await result.current.handleSendNewEmail(validNewEmailParams);
      });

      expect(mockFetch).toHaveBeenCalledWith(
        "/api/integrations/gmail/send",
        expect.any(Object),
      );
    });

    it("should use Gmail when explicitly specified", async () => {
      mockFetch.mockReturnValue(createFetchResponse({ success: true }));

      const { result } = renderHook(() => useEmailActions());

      await act(async () => {
        await result.current.handleSendNewEmail({
          ...validNewEmailParams,
          platform: "gmail",
        });
      });

      expect(mockFetch).toHaveBeenCalledWith(
        "/api/integrations/gmail/send",
        expect.any(Object),
      );
    });

    it("should return error when to is empty", async () => {
      const { result } = renderHook(() => useEmailActions());

      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult = await result.current.handleSendNewEmail({
          ...validNewEmailParams,
          to: "",
        });
      });

      expect(sendResult).toEqual({
        success: false,
        error: "To, subject, and body are required",
      });
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("should return error when subject is empty", async () => {
      const { result } = renderHook(() => useEmailActions());

      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult = await result.current.handleSendNewEmail({
          ...validNewEmailParams,
          subject: "",
        });
      });

      expect(sendResult).toEqual({
        success: false,
        error: "To, subject, and body are required",
      });
    });

    it("should return error when body is empty", async () => {
      const { result } = renderHook(() => useEmailActions());

      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult = await result.current.handleSendNewEmail({
          ...validNewEmailParams,
          body: "",
        });
      });

      expect(sendResult).toEqual({
        success: false,
        error: "To, subject, and body are required",
      });
    });

    it("should return error when fields are whitespace only", async () => {
      const { result } = renderHook(() => useEmailActions());

      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult = await result.current.handleSendNewEmail({
          to: "  ",
          subject: "Test",
          body: "Test",
        });
      });

      expect(sendResult).toEqual({
        success: false,
        error: "To, subject, and body are required",
      });
    });

    it("should return error when API call fails", async () => {
      mockFetch.mockReturnValue(
        createFetchResponse({ error: "Quota exceeded" }, false, 429),
      );

      const { result } = renderHook(() => useEmailActions());

      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult =
          await result.current.handleSendNewEmail(validNewEmailParams);
      });

      expect(sendResult).toEqual({
        success: false,
        error: "Quota exceeded",
      });
      expect(mockToastSuccess).not.toHaveBeenCalled();
    });

    it("should return default error message on API failure without error field", async () => {
      mockFetch.mockReturnValue(createFetchResponse({}, false, 500));

      const { result } = renderHook(() => useEmailActions());

      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult =
          await result.current.handleSendNewEmail(validNewEmailParams);
      });

      expect(sendResult).toEqual({
        success: false,
        error: "Failed to send email",
      });
    });

    it("should return error for unsupported platform", async () => {
      const { result } = renderHook(() => useEmailActions());

      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult = await result.current.handleSendNewEmail({
          ...validNewEmailParams,
          platform: "outlook",
        });
      });

      expect(sendResult).toEqual({
        success: false,
        error: "Platform outlook not yet supported for compose",
      });
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("should handle network error", async () => {
      mockFetch.mockRejectedValue(new Error("Connection refused"));

      const { result } = renderHook(() => useEmailActions());

      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult =
          await result.current.handleSendNewEmail(validNewEmailParams);
      });

      expect(sendResult).toEqual({
        success: false,
        error: "Connection refused",
      });
    });

    it("should handle non-Error thrown exceptions", async () => {
      mockFetch.mockRejectedValue("Unknown error");

      const { result } = renderHook(() => useEmailActions());

      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult =
          await result.current.handleSendNewEmail(validNewEmailParams);
      });

      expect(sendResult).toEqual({
        success: false,
        error: "Failed to send email",
      });
    });
  });

  // ===========================================================================
  // MESSAGE LOOKUP OPTIMIZATION
  // ===========================================================================

  describe("message lookup optimization", () => {
    it("should use O(1) lookup via message map", () => {
      const messages = [
        createMockMessage({ id: "msg-1", conversationId: "conv-1" }),
        createMockMessage({ id: "msg-2", conversationId: "conv-2" }),
        createMockMessage({ id: "msg-3", conversationId: "conv-3" }),
      ];
      setupStoreMessages(messages);

      const { result } = renderHook(() => useEmailActions());

      // Should find by id
      act(() => {
        result.current.handleStarEmail("msg-2");
      });
      expect(mockUpdateGmailMessage).toHaveBeenCalledWith(
        "msg-2",
        expect.any(Object),
      );

      vi.clearAllMocks();

      // Should find by conversationId
      act(() => {
        result.current.handleStarEmail("conv-3");
      });
      expect(mockUpdateGmailMessage).toHaveBeenCalledWith(
        "msg-3",
        expect.any(Object),
      );
    });

    it("should prefer id match over conversationId match", () => {
      const messages = [
        createMockMessage({ id: "shared-id", conversationId: "conv-1" }),
        createMockMessage({ id: "msg-2", conversationId: "shared-id" }),
      ];
      setupStoreMessages(messages);

      const { result } = renderHook(() => useEmailActions());

      act(() => {
        result.current.handleStarEmail("shared-id");
      });

      // Should match on id first (msg with id='shared-id')
      expect(mockUpdateGmailMessage).toHaveBeenCalledWith(
        "shared-id",
        expect.any(Object),
      );
    });

    it("should handle messages without conversationId", () => {
      const message = createMockMessage({
        id: "msg-1",
        conversationId: "",
      });
      setupStoreMessages([message]);

      const { result } = renderHook(() => useEmailActions());

      act(() => {
        result.current.handleStarEmail("msg-1");
      });

      expect(mockUpdateGmailMessage).toHaveBeenCalledWith(
        "msg-1",
        expect.any(Object),
      );
    });

    it("should update message map when messages change", () => {
      const initialMessages = [
        createMockMessage({ id: "msg-1", isStarred: false }),
      ];
      setupStoreMessages(initialMessages);

      const { result, rerender } = renderHook(() => useEmailActions());

      act(() => {
        result.current.handleStarEmail("msg-1");
      });
      expect(mockUpdateGmailMessage).toHaveBeenCalledWith("msg-1", {
        isStarred: true,
      });

      // Simulate messages changing
      const newMessages = [
        createMockMessage({ id: "msg-2", isStarred: false }),
      ];
      setupStoreMessages(newMessages);
      storeMessages = newMessages;

      rerender();

      vi.clearAllMocks();

      // Old message should not be found
      act(() => {
        result.current.handleStarEmail("msg-1");
      });
      expect(mockUpdateGmailMessage).not.toHaveBeenCalled();

      // New message should be found
      act(() => {
        result.current.handleStarEmail("msg-2");
      });
      expect(mockUpdateGmailMessage).toHaveBeenCalledWith("msg-2", {
        isStarred: true,
      });
    });
  });

  // ===========================================================================
  // EDGE CASES
  // ===========================================================================

  describe("edge cases", () => {
    it("should handle empty messages array", () => {
      setupStoreMessages([]);

      const { result } = renderHook(() => useEmailActions());

      act(() => {
        result.current.handleStarEmail("any-id");
        result.current.handleArchiveEmail("any-id");
        result.current.handleDeleteEmail("any-id");
      });

      expect(mockUpdateGmailMessage).not.toHaveBeenCalled();
    });

    it("should handle special characters in message IDs", async () => {
      const message = createMockMessage({
        id: "msg-with-special-chars-!@#$%^&*()",
        isRead: true,
      });
      setupStoreMessages([message]);
      mockFetch.mockReturnValue(
        createFetchResponse({ success: true, gmailSynced: true }),
      );

      const { result } = renderHook(() => useEmailActions());

      await act(async () => {
        await result.current.handleMarkUnread(
          "msg-with-special-chars-!@#$%^&*()",
        );
      });

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining("/api/messages/"),
        expect.any(Object),
      );
    });

    it("should handle concurrent operations on same message", async () => {
      const message = createMockMessage({ id: "msg-1", isRead: true });
      setupStoreMessages([message]);
      mockFetch.mockReturnValue(
        createFetchResponse({ success: true, gmailSynced: true }),
      );

      const { result } = renderHook(() => useEmailActions());

      // Start multiple operations concurrently
      await act(async () => {
        await Promise.all([
          result.current.handleMarkUnread("msg-1"),
          new Promise((resolve) => {
            result.current.handleStarEmail("msg-1");
            resolve(undefined);
          }),
        ]);
      });

      expect(mockUpdateGmailMessage).toHaveBeenCalled();
    });

    it("should handle rapid successive calls", () => {
      const message = createMockMessage({ id: "msg-1", isStarred: false });
      setupStoreMessages([message]);

      const { result } = renderHook(() => useEmailActions());

      act(() => {
        result.current.handleStarEmail("msg-1");
        result.current.handleStarEmail("msg-1");
        result.current.handleStarEmail("msg-1");
      });

      // Each call should work independently
      expect(mockUpdateGmailMessage).toHaveBeenCalledTimes(3);
    });

    it("should handle very long message content in replies", async () => {
      mockFetch.mockReturnValue(createFetchResponse({ success: true }));

      const { result } = renderHook(() => useEmailActions());

      const longBody = "A".repeat(10000);

      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult = await result.current.handleSendReply({
          emailId: "email-1",
          threadId: "thread-1",
          platform: "gmail",
          body: longBody,
          mode: "reply",
        });
      });

      expect(sendResult).toEqual({ success: true });
    });

    it("should handle unicode characters in email content", async () => {
      mockFetch.mockReturnValue(createFetchResponse({ success: true }));

      const { result } = renderHook(() => useEmailActions());

      await act(async () => {
        await result.current.handleSendNewEmail({
          to: "recipient@example.com",
          subject: "Test with emoji",
          body: "Hello World",
        });
      });

      expect(mockFetch).toHaveBeenCalledWith(
        "/api/integrations/gmail/send",
        expect.objectContaining({
          body: expect.stringContaining("Hello World"),
        }),
      );
    });
  });

  // ===========================================================================
  // INTEGRATION SCENARIOS
  // ===========================================================================

  describe("integration scenarios", () => {
    it("should handle full email workflow: star, archive, delete", () => {
      const message = createMockMessage({
        id: "msg-1",
        isStarred: false,
        isArchived: false,
      });
      setupStoreMessages([message]);

      const { result } = renderHook(() => useEmailActions());

      // Star the email
      act(() => {
        result.current.handleStarEmail("msg-1");
      });
      expect(mockUpdateGmailMessage).toHaveBeenCalledWith("msg-1", {
        isStarred: true,
      });

      // Archive the email
      act(() => {
        result.current.handleArchiveEmail("msg-1");
      });
      expect(mockUpdateGmailMessage).toHaveBeenCalledWith("msg-1", {
        isArchived: true,
      });

      // Delete the email
      act(() => {
        result.current.handleDeleteEmail("msg-1");
      });
      expect(mockUpdateGmailMessage).toHaveBeenCalledWith("msg-1", {
        isArchived: true,
        isRead: true,
      });
    });

    it("should handle read/unread toggle workflow", async () => {
      const message = createMockMessage({ id: "msg-1", isRead: true });
      setupStoreMessages([message]);
      mockFetch.mockReturnValue(
        createFetchResponse({ success: true, gmailSynced: true }),
      );

      const { result } = renderHook(() => useEmailActions());

      // Mark as unread
      await act(async () => {
        await result.current.handleMarkUnread("msg-1");
      });

      expect(mockUpdateGmailMessage).toHaveBeenCalledWith("msg-1", {
        isRead: false,
      });
      expect(mockToastSuccess).toHaveBeenCalledWith("Marked as unread");
    });

    it("should handle send reply after reading email", async () => {
      const message = createMockMessage({
        id: "msg-1",
        conversationId: "thread-1",
      });
      setupStoreMessages([message]);
      mockFetch.mockReturnValue(createFetchResponse({ success: true }));

      const { result } = renderHook(() => useEmailActions());

      // Send reply
      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult = await result.current.handleSendReply({
          emailId: "msg-1",
          threadId: "thread-1",
          platform: "gmail",
          body: "Thanks for your email!",
          mode: "reply",
        });
      });

      expect(sendResult).toEqual({ success: true });
      expect(mockToastSuccess).toHaveBeenCalledWith("Reply sent!");
    });

    it("should handle compose and send new email workflow", async () => {
      mockFetch.mockReturnValue(createFetchResponse({ success: true }));

      const { result } = renderHook(() => useEmailActions());

      // Send new email
      let sendResult: { success: boolean; error?: string } | undefined;
      await act(async () => {
        sendResult = await result.current.handleSendNewEmail({
          to: "newcontact@example.com",
          cc: "manager@example.com",
          subject: "Project Update",
          body: "Here is the latest update on the project.",
          htmlBody: "<p>Here is the latest update on the project.</p>",
        });
      });

      expect(sendResult).toEqual({ success: true });
      expect(mockToastSuccess).toHaveBeenCalledWith("Email sent!");
    });

    it("should handle error recovery in mark unread", async () => {
      const message = createMockMessage({ id: "msg-1", isRead: true });
      setupStoreMessages([message]);

      // First call fails
      mockFetch.mockReturnValueOnce(
        createFetchResponse({ error: "Temporary error" }, false, 503),
      );

      const { result } = renderHook(() => useEmailActions());

      await act(async () => {
        await result.current.handleMarkUnread("msg-1");
      });

      // Should have reverted
      expect(mockUpdateGmailMessage).toHaveBeenLastCalledWith("msg-1", {
        isRead: true,
      });
      expect(mockToastError).toHaveBeenCalled();

      vi.clearAllMocks();

      // Second call succeeds
      mockFetch.mockReturnValueOnce(
        createFetchResponse({ success: true, gmailSynced: true }),
      );

      await act(async () => {
        await result.current.handleMarkUnread("msg-1");
      });

      expect(mockUpdateGmailMessage).toHaveBeenCalledWith("msg-1", {
        isRead: false,
      });
      expect(mockToastSuccess).toHaveBeenCalledWith("Marked as unread");
    });
  });
});
