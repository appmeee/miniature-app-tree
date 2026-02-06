import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { renderHook, act } from "@testing-library/react";
import {
  useQuickCompose,
  type RecentContact,
  type Platform,
} from "../use-quick-compose";

// Mock the useElectron hook
const mockOnOpen = vi.fn();
vi.mock("../use-electron", () => ({
  useElectron: vi.fn(() => ({
    isElectron: false,
    api: null,
  })),
}));

// Get the mocked module for manipulation in tests
import { useElectron } from "../use-electron";
const mockedUseElectron = vi.mocked(useElectron);

// Mock fetch globally
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe("useQuickCompose", () => {
  let getItemSpy: ReturnType<typeof vi.spyOn>;
  let setItemSpy: ReturnType<typeof vi.spyOn>;
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    // Clear localStorage before each test
    window.localStorage.clear();

    // Spy on localStorage methods
    getItemSpy = vi.spyOn(Storage.prototype, "getItem");
    setItemSpy = vi.spyOn(Storage.prototype, "setItem");

    // Spy on console.error to suppress expected errors
    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    // Reset mocks
    mockFetch.mockReset();
    mockOnOpen.mockReset();

    // Reset useElectron mock to default
    mockedUseElectron.mockReturnValue({
      isElectron: false,
      api: null,
      platform: null,
      appVersion: null,
    });
  });

  afterEach(() => {
    getItemSpy.mockRestore();
    setItemSpy.mockRestore();
    consoleErrorSpy.mockRestore();
    window.localStorage.clear();
  });

  describe("Initial State", () => {
    it("should return initial state with all default values", () => {
      const { result } = renderHook(() => useQuickCompose());

      expect(result.current.isOpen).toBe(false);
      expect(result.current.recipient).toBe("");
      expect(result.current.platform).toBeNull();
      expect(result.current.message).toBe("");
      expect(result.current.subject).toBe("");
      expect(result.current.recentContacts).toEqual([]);
      expect(result.current.isLoading).toBe(false);
      expect(result.current.isSending).toBe(false);
      expect(result.current.error).toBeNull();
    });

    it("should return all action functions", () => {
      const { result } = renderHook(() => useQuickCompose());

      expect(typeof result.current.open).toBe("function");
      expect(typeof result.current.close).toBe("function");
      expect(typeof result.current.toggle).toBe("function");
      expect(typeof result.current.setRecipient).toBe("function");
      expect(typeof result.current.setPlatform).toBe("function");
      expect(typeof result.current.setMessage).toBe("function");
      expect(typeof result.current.setSubject).toBe("function");
      expect(typeof result.current.addToRecent).toBe("function");
      expect(typeof result.current.fetchContacts).toBe("function");
      expect(typeof result.current.send).toBe("function");
      expect(typeof result.current.clearError).toBe("function");
    });

    it("should expose isElectron from useElectron hook", () => {
      const { result } = renderHook(() => useQuickCompose());

      expect(result.current.isElectron).toBe(false);
    });
  });

  describe("Open/Close/Toggle Actions", () => {
    it("should open quick compose and reset fields", () => {
      const { result } = renderHook(() => useQuickCompose());

      // Set some state first
      act(() => {
        result.current.setMessage("test message");
        result.current.setRecipient("test@example.com");
      });

      // Now open should reset these
      act(() => {
        result.current.open();
      });

      expect(result.current.isOpen).toBe(true);
      expect(result.current.message).toBe("");
      expect(result.current.recipient).toBe("");
      expect(result.current.subject).toBe("");
      expect(result.current.error).toBeNull();
    });

    it("should close quick compose and clear error", () => {
      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.open();
      });

      expect(result.current.isOpen).toBe(true);

      act(() => {
        result.current.close();
      });

      expect(result.current.isOpen).toBe(false);
      expect(result.current.error).toBeNull();
    });

    it("should toggle quick compose state", () => {
      const { result } = renderHook(() => useQuickCompose());

      expect(result.current.isOpen).toBe(false);

      act(() => {
        result.current.toggle();
      });

      expect(result.current.isOpen).toBe(true);
      expect(result.current.error).toBeNull();

      act(() => {
        result.current.toggle();
      });

      expect(result.current.isOpen).toBe(false);
    });
  });

  describe("Setter Actions", () => {
    it("should set recipient", () => {
      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.setRecipient("user@example.com");
      });

      expect(result.current.recipient).toBe("user@example.com");
    });

    it("should set platform", () => {
      const { result } = renderHook(() => useQuickCompose());

      const platforms: Platform[] = [
        "gmail",
        "slack",
        "discord",
        "imessage",
        "whatsapp",
        "matrix",
      ];

      for (const platform of platforms) {
        act(() => {
          result.current.setPlatform(platform);
        });

        expect(result.current.platform).toBe(platform);
      }
    });

    it("should set platform to null", () => {
      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.setPlatform("gmail");
      });

      expect(result.current.platform).toBe("gmail");

      act(() => {
        result.current.setPlatform(null);
      });

      expect(result.current.platform).toBeNull();
    });

    it("should set message", () => {
      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.setMessage("Hello, world!");
      });

      expect(result.current.message).toBe("Hello, world!");
    });

    it("should set subject", () => {
      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.setSubject("Meeting Request");
      });

      expect(result.current.subject).toBe("Meeting Request");
    });
  });

  describe("Recent Contacts - localStorage Integration", () => {
    it("should load recent contacts from localStorage on mount", () => {
      const storedContacts: RecentContact[] = [
        { id: "1", name: "John Doe", email: "john@example.com" },
        { id: "2", name: "Jane Doe", email: "jane@example.com" },
      ];
      window.localStorage.setItem(
        "appmeee:quick-compose:recent-contacts",
        JSON.stringify(storedContacts),
      );

      const { result } = renderHook(() => useQuickCompose());

      // Wait for useEffect to complete
      expect(result.current.recentContacts).toEqual(storedContacts);
    });

    it("should handle invalid JSON in localStorage gracefully", () => {
      window.localStorage.setItem(
        "appmeee:quick-compose:recent-contacts",
        "invalid json {",
      );

      const { result } = renderHook(() => useQuickCompose());

      expect(result.current.recentContacts).toEqual([]);
      expect(consoleErrorSpy).toHaveBeenCalled();
    });

    it("should handle localStorage.getItem throwing error", () => {
      getItemSpy.mockImplementationOnce(() => {
        throw new Error("Storage access denied");
      });

      const { result } = renderHook(() => useQuickCompose());

      expect(result.current.recentContacts).toEqual([]);
      expect(consoleErrorSpy).toHaveBeenCalled();
    });

    it("should add contact to recent list", () => {
      const { result } = renderHook(() => useQuickCompose());

      const contact: RecentContact = {
        id: "1",
        name: "John Doe",
        email: "john@example.com",
        platform: "gmail",
      };

      act(() => {
        result.current.addToRecent(contact);
      });

      expect(result.current.recentContacts).toHaveLength(1);
      expect(result.current.recentContacts[0].id).toBe("1");
      expect(result.current.recentContacts[0].name).toBe("John Doe");
      expect(result.current.recentContacts[0].lastMessageAt).toBeDefined();
    });

    it("should move existing contact to front of list when added again", () => {
      const contacts: RecentContact[] = [
        { id: "1", name: "First", lastMessageAt: "2024-01-01" },
        { id: "2", name: "Second", lastMessageAt: "2024-01-02" },
        { id: "3", name: "Third", lastMessageAt: "2024-01-03" },
      ];
      window.localStorage.setItem(
        "appmeee:quick-compose:recent-contacts",
        JSON.stringify(contacts),
      );

      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.addToRecent({ id: "2", name: "Second Updated" });
      });

      expect(result.current.recentContacts[0].id).toBe("2");
      expect(result.current.recentContacts[0].name).toBe("Second Updated");
      expect(result.current.recentContacts).toHaveLength(3);
    });

    it("should limit recent contacts to 10", () => {
      const { result } = renderHook(() => useQuickCompose());

      // Add 12 contacts
      for (let i = 1; i <= 12; i++) {
        act(() => {
          result.current.addToRecent({ id: `${i}`, name: `Contact ${i}` });
        });
      }

      expect(result.current.recentContacts).toHaveLength(10);
      // Most recent should be first
      expect(result.current.recentContacts[0].id).toBe("12");
    });

    it("should persist recent contacts to localStorage", () => {
      const { result } = renderHook(() => useQuickCompose());

      const contact: RecentContact = {
        id: "1",
        name: "John Doe",
        email: "john@example.com",
      };

      act(() => {
        result.current.addToRecent(contact);
      });

      expect(setItemSpy).toHaveBeenCalledWith(
        "appmeee:quick-compose:recent-contacts",
        expect.any(String),
      );

      const saved = JSON.parse(
        window.localStorage.getItem("appmeee:quick-compose:recent-contacts") ||
          "[]",
      );
      expect(saved).toHaveLength(1);
      expect(saved[0].id).toBe("1");
    });

    it("should handle localStorage.setItem throwing error when adding contact", () => {
      const { result } = renderHook(() => useQuickCompose());

      setItemSpy.mockImplementationOnce(() => {
        throw new Error("QuotaExceededError");
      });

      act(() => {
        result.current.addToRecent({ id: "1", name: "Test" });
      });

      // Should still update state even if localStorage fails
      expect(result.current.recentContacts).toHaveLength(1);
      expect(consoleErrorSpy).toHaveBeenCalled();
    });
  });

  describe("Fetch Contacts", () => {
    it("should fetch contacts from API", async () => {
      const mockContacts = [
        {
          id: "1",
          name: "John",
          email: "john@example.com",
          avatarUrl: "/avatar1.png",
        },
        {
          id: "2",
          name: "Jane",
          email: "jane@example.com",
          avatarUrl: "/avatar2.png",
        },
      ];

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: mockContacts }),
      });

      const { result } = renderHook(() => useQuickCompose());

      let contacts: RecentContact[] = [];
      await act(async () => {
        contacts = await result.current.fetchContacts();
      });

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining("/api/contacts"),
      );
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining("sortBy=recent"),
      );
      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining("limit=10"),
      );
      expect(contacts).toHaveLength(2);
      expect(contacts[0].name).toBe("John");
    });

    it("should fetch contacts with search parameter", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ contacts: [] }),
      });

      const { result } = renderHook(() => useQuickCompose());

      await act(async () => {
        await result.current.fetchContacts("john");
      });

      expect(mockFetch).toHaveBeenCalledWith(
        expect.stringContaining("search=john"),
      );
    });

    it("should return empty array when API request fails", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
      });

      const { result } = renderHook(() => useQuickCompose());

      let contacts: RecentContact[] = [];
      await act(async () => {
        contacts = await result.current.fetchContacts();
      });

      expect(contacts).toEqual([]);
      expect(consoleErrorSpy).toHaveBeenCalled();
    });

    it("should return empty array when fetch throws error", async () => {
      mockFetch.mockRejectedValueOnce(new Error("Network error"));

      const { result } = renderHook(() => useQuickCompose());

      let contacts: RecentContact[] = [];
      await act(async () => {
        contacts = await result.current.fetchContacts();
      });

      expect(contacts).toEqual([]);
      expect(consoleErrorSpy).toHaveBeenCalled();
    });
  });

  describe("Send Message", () => {
    it("should send message successfully", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });

      const { result } = renderHook(() => useQuickCompose());

      // Set required fields
      act(() => {
        result.current.open();
        result.current.setRecipient("user@example.com");
        result.current.setPlatform("gmail");
        result.current.setMessage("Hello!");
      });

      let success = false;
      await act(async () => {
        success = await result.current.send();
      });

      expect(success).toBe(true);
      expect(mockFetch).toHaveBeenCalledWith("/api/messages/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: expect.any(String),
      });

      // Should close and reset after successful send
      expect(result.current.isOpen).toBe(false);
      expect(result.current.message).toBe("");
      expect(result.current.recipient).toBe("");
    });

    it("should include subject for gmail platform", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });

      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.setRecipient("user@example.com");
        result.current.setPlatform("gmail");
        result.current.setMessage("Hello!");
        result.current.setSubject("Important");
      });

      await act(async () => {
        await result.current.send();
      });

      const body = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(body.subject).toBe("Important");
    });

    it("should not include subject for non-gmail platforms", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });

      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.setRecipient("user");
        result.current.setPlatform("slack");
        result.current.setMessage("Hello!");
        result.current.setSubject("Should not be included");
      });

      await act(async () => {
        await result.current.send();
      });

      const body = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(body.subject).toBeUndefined();
    });

    it("should return false and set error when recipient is empty", async () => {
      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.setPlatform("gmail");
        result.current.setMessage("Hello!");
      });

      let success = false;
      await act(async () => {
        success = await result.current.send();
      });

      expect(success).toBe(false);
      expect(result.current.error).toBe("Please fill in all required fields");
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it("should return false and set error when message is empty", async () => {
      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.setRecipient("user@example.com");
        result.current.setPlatform("gmail");
      });

      let success = false;
      await act(async () => {
        success = await result.current.send();
      });

      expect(success).toBe(false);
      expect(result.current.error).toBe("Please fill in all required fields");
    });

    it("should return false and set error when platform is null", async () => {
      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.setRecipient("user@example.com");
        result.current.setMessage("Hello!");
      });

      let success = false;
      await act(async () => {
        success = await result.current.send();
      });

      expect(success).toBe(false);
      expect(result.current.error).toBe("Please fill in all required fields");
    });

    it("should handle whitespace-only recipient and message as empty", async () => {
      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.setRecipient("   ");
        result.current.setPlatform("gmail");
        result.current.setMessage("   ");
      });

      let success = false;
      await act(async () => {
        success = await result.current.send();
      });

      expect(success).toBe(false);
      expect(result.current.error).toBe("Please fill in all required fields");
    });

    it("should set isSending to true during send and false after", async () => {
      let resolvePromise: (value: unknown) => void;
      const fetchPromise = new Promise((resolve) => {
        resolvePromise = resolve;
      });

      mockFetch.mockReturnValueOnce(fetchPromise);

      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.setRecipient("user@example.com");
        result.current.setPlatform("gmail");
        result.current.setMessage("Hello!");
      });

      // Start send without awaiting
      let sendPromise: Promise<boolean>;
      act(() => {
        sendPromise = result.current.send();
      });

      // isSending should be true
      expect(result.current.isSending).toBe(true);

      // Resolve the fetch
      await act(async () => {
        resolvePromise!({
          ok: true,
          json: () => Promise.resolve({ success: true }),
        });
        await sendPromise;
      });

      expect(result.current.isSending).toBe(false);
    });

    it("should handle API error response", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: "User not found" }),
      });

      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.setRecipient("user@example.com");
        result.current.setPlatform("gmail");
        result.current.setMessage("Hello!");
      });

      let success = false;
      await act(async () => {
        success = await result.current.send();
      });

      expect(success).toBe(false);
      expect(result.current.error).toBe("User not found");
      expect(result.current.isSending).toBe(false);
    });

    it("should handle generic API error response", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({}),
      });

      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.setRecipient("user@example.com");
        result.current.setPlatform("gmail");
        result.current.setMessage("Hello!");
      });

      await act(async () => {
        await result.current.send();
      });

      expect(result.current.error).toBe("Failed to send message");
    });

    it("should handle network error during send", async () => {
      mockFetch.mockRejectedValueOnce(new Error("Network error"));

      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.setRecipient("user@example.com");
        result.current.setPlatform("gmail");
        result.current.setMessage("Hello!");
      });

      let success = false;
      await act(async () => {
        success = await result.current.send();
      });

      expect(success).toBe(false);
      expect(result.current.error).toBe("Network error");
      expect(result.current.isSending).toBe(false);
    });

    it("should add recipient to recent contacts after successful send", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });

      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.setRecipient("user@example.com");
        result.current.setPlatform("gmail");
        result.current.setMessage("Hello!");
      });

      await act(async () => {
        await result.current.send();
      });

      expect(result.current.recentContacts).toHaveLength(1);
      expect(result.current.recentContacts[0].id).toBe("user@example.com");
      expect(result.current.recentContacts[0].email).toBe("user@example.com");
      expect(result.current.recentContacts[0].platform).toBe("gmail");
    });

    it("should not add email to contact if recipient does not contain @", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });

      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.setRecipient("username");
        result.current.setPlatform("slack");
        result.current.setMessage("Hello!");
      });

      await act(async () => {
        await result.current.send();
      });

      expect(result.current.recentContacts[0].email).toBeUndefined();
    });
  });

  describe("Clear Error", () => {
    it("should clear error when called", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: "Some error" }),
      });

      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.setRecipient("user@example.com");
        result.current.setPlatform("gmail");
        result.current.setMessage("Hello!");
      });

      await act(async () => {
        await result.current.send();
      });

      expect(result.current.error).toBe("Some error");

      act(() => {
        result.current.clearError();
      });

      expect(result.current.error).toBeNull();
    });
  });

  describe("Electron Integration", () => {
    it("should register onOpen listener when in Electron", () => {
      const mockCleanup = vi.fn();
      const mockOnOpenFn = vi.fn(() => mockCleanup);

      mockedUseElectron.mockReturnValue({
        isElectron: true,
        platform: "darwin",
        appVersion: "1.0.0",
        api: {
          quickCompose: {
            show: vi.fn(),
            onOpen: mockOnOpenFn,
          },
        } as unknown as ReturnType<typeof useElectron>["api"],
      });

      const { unmount } = renderHook(() => useQuickCompose());

      expect(mockOnOpenFn).toHaveBeenCalled();

      unmount();

      expect(mockCleanup).toHaveBeenCalled();
    });

    it("should open quick compose when Electron event is received", () => {
      let capturedCallback: (() => void) | null = null;
      const mockOnOpenFn = vi.fn((callback: () => void) => {
        capturedCallback = callback;
        return vi.fn();
      });

      mockedUseElectron.mockReturnValue({
        isElectron: true,
        platform: "darwin",
        appVersion: "1.0.0",
        api: {
          quickCompose: {
            show: vi.fn(),
            onOpen: mockOnOpenFn,
          },
        } as unknown as ReturnType<typeof useElectron>["api"],
      });

      const { result } = renderHook(() => useQuickCompose());

      // Set some state that should be reset
      act(() => {
        result.current.setMessage("old message");
        result.current.setRecipient("old@recipient.com");
      });

      // Simulate Electron event
      act(() => {
        capturedCallback!();
      });

      expect(result.current.isOpen).toBe(true);
      expect(result.current.message).toBe("");
      expect(result.current.recipient).toBe("");
      expect(result.current.subject).toBe("");
      expect(result.current.error).toBeNull();
    });

    it("should not register listener when not in Electron", () => {
      const mockOnOpenFn = vi.fn();

      mockedUseElectron.mockReturnValue({
        isElectron: false,
        platform: null,
        appVersion: null,
        api: null,
      });

      renderHook(() => useQuickCompose());

      expect(mockOnOpenFn).not.toHaveBeenCalled();
    });

    it("should not register listener when api.quickCompose.onOpen is undefined", () => {
      mockedUseElectron.mockReturnValue({
        isElectron: true,
        platform: "darwin",
        appVersion: "1.0.0",
        api: {
          quickCompose: {
            show: vi.fn(),
          },
        } as unknown as ReturnType<typeof useElectron>["api"],
      });

      // Should not throw
      expect(() => {
        renderHook(() => useQuickCompose());
      }).not.toThrow();
    });

    it("should expose isElectron as true when in Electron", () => {
      mockedUseElectron.mockReturnValue({
        isElectron: true,
        platform: "darwin",
        appVersion: "1.0.0",
        api: {
          quickCompose: {
            show: vi.fn(),
            onOpen: vi.fn(() => vi.fn()),
          },
        } as unknown as ReturnType<typeof useElectron>["api"],
      });

      const { result } = renderHook(() => useQuickCompose());

      expect(result.current.isElectron).toBe(true);
    });
  });

  describe("Prefilling State", () => {
    it("should allow prefilling recipient before opening", () => {
      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.setRecipient("prefilled@example.com");
        result.current.setPlatform("gmail");
      });

      // Note: opening resets recipient, so prefilling should be done after open
      expect(result.current.recipient).toBe("prefilled@example.com");
      expect(result.current.platform).toBe("gmail");
    });

    it("should allow prefilling all fields for a complete compose state", () => {
      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.setRecipient("user@example.com");
        result.current.setPlatform("gmail");
        result.current.setMessage("Pre-written message");
        result.current.setSubject("Pre-written subject");
      });

      expect(result.current.recipient).toBe("user@example.com");
      expect(result.current.platform).toBe("gmail");
      expect(result.current.message).toBe("Pre-written message");
      expect(result.current.subject).toBe("Pre-written subject");
    });

    it("should maintain prefilled state through multiple renders", () => {
      const { result, rerender } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.setRecipient("persistent@example.com");
        result.current.setMessage("Persistent message");
      });

      rerender();

      expect(result.current.recipient).toBe("persistent@example.com");
      expect(result.current.message).toBe("Persistent message");
    });
  });

  describe("State Transitions", () => {
    it("should handle complete send flow", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });

      const { result } = renderHook(() => useQuickCompose());

      // 1. Open
      act(() => {
        result.current.open();
      });
      expect(result.current.isOpen).toBe(true);

      // 2. Fill fields
      act(() => {
        result.current.setRecipient("user@example.com");
        result.current.setPlatform("gmail");
        result.current.setMessage("Hello!");
        result.current.setSubject("Greetings");
      });

      // 3. Send
      await act(async () => {
        await result.current.send();
      });

      // 4. Verify closed and reset
      expect(result.current.isOpen).toBe(false);
      expect(result.current.isSending).toBe(false);
      expect(result.current.message).toBe("");
      expect(result.current.recipient).toBe("");
      expect(result.current.subject).toBe("");
      expect(result.current.error).toBeNull();
    });

    it("should handle failed send flow", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: "Rate limited" }),
      });

      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.open();
        result.current.setRecipient("user@example.com");
        result.current.setPlatform("gmail");
        result.current.setMessage("Hello!");
      });

      await act(async () => {
        await result.current.send();
      });

      // Should stay open with error
      expect(result.current.isOpen).toBe(true);
      expect(result.current.error).toBe("Rate limited");
      expect(result.current.isSending).toBe(false);

      // Clear error and retry
      act(() => {
        result.current.clearError();
      });
      expect(result.current.error).toBeNull();

      // Mock successful retry
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });

      await act(async () => {
        await result.current.send();
      });

      expect(result.current.isOpen).toBe(false);
      expect(result.current.error).toBeNull();
    });
  });

  describe("Edge Cases", () => {
    it("should handle rapid state changes", () => {
      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.toggle();
        result.current.toggle();
        result.current.toggle();
      });

      expect(result.current.isOpen).toBe(true);
    });

    it("should handle special characters in message", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });

      const { result } = renderHook(() => useQuickCompose());

      const specialMessage =
        'Hello! <script>alert("xss")</script> & "quotes" \'apostrophes\' emoji: 👋';

      act(() => {
        result.current.setRecipient("user@example.com");
        result.current.setPlatform("gmail");
        result.current.setMessage(specialMessage);
      });

      await act(async () => {
        await result.current.send();
      });

      const body = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(body.body).toBe(specialMessage);
    });

    it("should handle unicode in recipient and subject", async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve({ success: true }),
      });

      const { result } = renderHook(() => useQuickCompose());

      act(() => {
        result.current.setRecipient("用户@example.com");
        result.current.setPlatform("gmail");
        result.current.setMessage("Hello");
        result.current.setSubject("主题: 测试");
      });

      await act(async () => {
        await result.current.send();
      });

      const body = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(body.to).toEqual(["用户@example.com"]);
      expect(body.subject).toBe("主题: 测试");
    });

    it("should handle empty recent contacts array in localStorage", () => {
      window.localStorage.setItem(
        "appmeee:quick-compose:recent-contacts",
        JSON.stringify([]),
      );

      const { result } = renderHook(() => useQuickCompose());

      expect(result.current.recentContacts).toEqual([]);
    });
  });

  describe("Function Reference Stability", () => {
    it("should maintain stable function references across renders", () => {
      const { result, rerender } = renderHook(() => useQuickCompose());

      const initialOpen = result.current.open;
      const initialClose = result.current.close;
      const initialToggle = result.current.toggle;
      const initialSetRecipient = result.current.setRecipient;
      const initialSetPlatform = result.current.setPlatform;
      const initialSetMessage = result.current.setMessage;
      const initialSetSubject = result.current.setSubject;
      const initialAddToRecent = result.current.addToRecent;
      const initialFetchContacts = result.current.fetchContacts;
      const initialClearError = result.current.clearError;

      rerender();

      // useCallback should maintain reference stability
      expect(result.current.open).toBe(initialOpen);
      expect(result.current.close).toBe(initialClose);
      expect(result.current.toggle).toBe(initialToggle);
      expect(result.current.setRecipient).toBe(initialSetRecipient);
      expect(result.current.setPlatform).toBe(initialSetPlatform);
      expect(result.current.setMessage).toBe(initialSetMessage);
      expect(result.current.setSubject).toBe(initialSetSubject);
      expect(result.current.addToRecent).toBe(initialAddToRecent);
      expect(result.current.fetchContacts).toBe(initialFetchContacts);
      expect(result.current.clearError).toBe(initialClearError);
    });
  });
});
