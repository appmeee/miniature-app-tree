import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { useMultiWindow, useCanPopOut } from "../use-multi-window";

const mockOpenConversation = vi.fn();
const mockListOpen = vi.fn();
const electronState = { isElectron: true, hasWindowsApi: true };

vi.mock("../use-electron", () => ({
  useElectron: () => ({
    isElectron: electronState.isElectron,
    api: electronState.hasWindowsApi
      ? {
          windows: {
            openConversation: mockOpenConversation,
            closeConversation: vi.fn(),
            focusConversation: vi.fn(),
            listOpen: mockListOpen,
            isOpen: vi.fn(),
            closeAllConversations: vi.fn(),
          },
        }
      : null,
  }),
}));

describe("useMultiWindow", () => {
  beforeEach(() => {
    electronState.isElectron = true;
    electronState.hasWindowsApi = true;
    mockOpenConversation.mockReset();
    mockOpenConversation.mockResolvedValue({
      success: true,
      conversationId: "conv-1",
    });
    mockListOpen.mockReset();
    mockListOpen.mockResolvedValue([]);
  });

  it("is available in the desktop app for every account", async () => {
    const { result } = renderHook(() => useMultiWindow());

    expect(result.current.isAvailable).toBe(true);
    expect(result.current).not.toHaveProperty("hasBusinessTier");
    await waitFor(() => expect(mockListOpen).toHaveBeenCalled());
  });

  it("opens a conversation in a new window", async () => {
    const { result } = renderHook(() => useMultiWindow());

    let outcome: { success: boolean; error?: string } | undefined;
    await act(async () => {
      outcome = await result.current.openConversationWindow(
        "conv-1",
        "Chat with Sam",
      );
    });

    expect(outcome).toEqual({ success: true, conversationId: "conv-1" });
    expect(mockOpenConversation).toHaveBeenCalledWith(
      "conv-1",
      "Chat with Sam",
    );
  });

  it("stays unavailable outside the desktop app", () => {
    electronState.isElectron = false;
    electronState.hasWindowsApi = false;
    const { result } = renderHook(() => useMultiWindow());

    expect(result.current.isAvailable).toBe(false);
  });
});

describe("useCanPopOut", () => {
  beforeEach(() => {
    electronState.isElectron = true;
    electronState.hasWindowsApi = true;
  });

  it("allows pop-out in the desktop app with no plan reason", () => {
    const { result } = renderHook(() => useCanPopOut());

    expect(result.current.canPopOut).toBe(true);
    expect(result.current.reason).toBeUndefined();
  });

  it("explains when the desktop app is missing", () => {
    electronState.isElectron = false;
    electronState.hasWindowsApi = false;
    const { result } = renderHook(() => useCanPopOut());

    expect(result.current.canPopOut).toBe(false);
    expect(result.current.reason).toBe("Only available in desktop app");
  });
});
