/**
 * Tests for useTemplates hook
 *
 * Covers template loading, CRUD operations, caching, error handling,
 * usage tracking, and shortcut lookups.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { useTemplates, Template } from "../use-templates";
import { HOOK_ERROR_CODES } from "../error-codes";

// ═══════════════════════════════════════════════════════════════════════════
// TEST UTILITIES & MOCKS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Mock template factory
 */
function createMockTemplate(overrides: Partial<Template> = {}): Template {
  return {
    id: "template-1",
    userId: "user-1",
    teamId: null,
    name: "Test Template",
    content: "Hello {{name}}, welcome to {{company}}!",
    shortcut: "hello",
    category: "General",
    isTeam: false,
    usageCount: 0,
    variables: ["name", "company"],
    createdAt: "2024-01-01T00:00:00.000Z",
    updatedAt: "2024-01-01T00:00:00.000Z",
    ...overrides,
  };
}

/**
 * Mock API response for templates list
 */
function createMockListResponse(
  templates: Template[] = [],
  overrides: Record<string, unknown> = {},
) {
  const categories = [
    ...new Set(templates.map((t) => t.category).filter(Boolean)),
  ];
  return {
    snippets: templates,
    categories,
    limit: 100,
    count: templates.length,
    canCreate: true,
    ...overrides,
  };
}

// ═══════════════════════════════════════════════════════════════════════════
// SETUP & TEARDOWN
// ═══════════════════════════════════════════════════════════════════════════

describe("useTemplates", () => {
  const originalFetch = global.fetch;
  const originalConsoleError = console.error;

  beforeEach(() => {
    vi.clearAllMocks();
    // Default mock that returns empty list
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () => Promise.resolve(createMockListResponse()),
    });
    // Suppress console.error for expected errors
    console.error = vi.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
    console.error = originalConsoleError;
    vi.restoreAllMocks();
  });

  // ═════════════════════════════════════════════════════════════════════════
  // INITIAL STATE & LOADING
  // ═════════════════════════════════════════════════════════════════════════

  describe("initial state and loading", () => {
    it("should start with loading state", () => {
      const { result } = renderHook(() => useTemplates());

      expect(result.current.isLoading).toBe(true);
      expect(result.current.templates).toEqual([]);
      expect(result.current.error).toBeNull();
    });

    it("should have correct initial state values", () => {
      const { result } = renderHook(() => useTemplates());

      expect(result.current.categories).toEqual([]);
      expect(result.current.limit).toBe(-1);
      expect(result.current.count).toBe(0);
      expect(result.current.canCreate).toBe(true);
      expect(result.current.isSaving).toBe(false);
    });

    it("should fetch templates on mount by default", async () => {
      const templates = [createMockTemplate()];
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve(createMockListResponse(templates)),
      });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(global.fetch).toHaveBeenCalledWith("/api/snippets");
      expect(result.current.templates).toHaveLength(1);
      expect(result.current.templates[0].name).toBe("Test Template");
    });

    it("should not fetch on mount when autoFetch is false", async () => {
      const { result } = renderHook(() => useTemplates({ autoFetch: false }));

      // Wait a bit to ensure no fetch happens
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(global.fetch).not.toHaveBeenCalled();
      expect(result.current.isLoading).toBe(true);
    });

    it("should populate all state from API response", async () => {
      const templates = [
        createMockTemplate({ id: "1", category: "Sales" }),
        createMockTemplate({ id: "2", category: "Support" }),
        createMockTemplate({ id: "3", category: "Sales" }),
      ];
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            snippets: templates,
            categories: ["Sales", "Support"],
            limit: 50,
            count: 3,
            canCreate: false,
          }),
      });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.templates).toHaveLength(3);
      expect(result.current.categories).toEqual(["Sales", "Support"]);
      expect(result.current.limit).toBe(50);
      expect(result.current.count).toBe(3);
      expect(result.current.canCreate).toBe(false);
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // FILTERING OPTIONS
  // ═════════════════════════════════════════════════════════════════════════

  describe("filtering options", () => {
    it("should pass category filter to API", async () => {
      const { result } = renderHook(() => useTemplates({ category: "Sales" }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(global.fetch).toHaveBeenCalledWith("/api/snippets?category=Sales");
    });

    it("should pass search filter to API", async () => {
      const { result } = renderHook(() => useTemplates({ search: "hello" }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(global.fetch).toHaveBeenCalledWith("/api/snippets?search=hello");
    });

    it("should pass includeTeam=false when specified", async () => {
      const { result } = renderHook(() => useTemplates({ includeTeam: false }));

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(global.fetch).toHaveBeenCalledWith(
        "/api/snippets?includeTeam=false",
      );
    });

    it("should combine multiple filters", async () => {
      const { result } = renderHook(() =>
        useTemplates({ category: "Sales", search: "follow" }),
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(global.fetch).toHaveBeenCalledWith(
        "/api/snippets?category=Sales&search=follow",
      );
    });

    it("should refetch when filter options change", async () => {
      const { result, rerender } = renderHook(
        ({ category }) => useTemplates({ category }),
        { initialProps: { category: undefined as string | undefined } },
      );

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(global.fetch).toHaveBeenCalledTimes(1);

      rerender({ category: "Sales" });

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledTimes(2);
      });

      expect(global.fetch).toHaveBeenLastCalledWith(
        "/api/snippets?category=Sales",
      );
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // ERROR HANDLING
  // ═════════════════════════════════════════════════════════════════════════

  describe("error handling", () => {
    it("should set error on fetch failure", async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: () => Promise.resolve({ error: "Internal server error" }),
      });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.error).toBe("Internal server error");
      expect(result.current.templates).toEqual([]);
    });

    it("should use default error code when no error message in response", async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: () => Promise.resolve({}),
      });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.error).toBe(
        HOOK_ERROR_CODES.TEMPLATES.FETCH_FAILED,
      );
    });

    it("should handle network errors", async () => {
      global.fetch = vi.fn().mockRejectedValue(new Error("Network error"));

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.error).toBe("Network error");
    });

    it("should clear error on successful refetch", async () => {
      const mockFetch = vi
        .fn()
        .mockResolvedValueOnce({
          ok: false,
          status: 500,
          json: () => Promise.resolve({ error: "Server error" }),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(createMockListResponse()),
        });
      global.fetch = mockFetch;

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.error).toBe("Server error");
      });

      await act(async () => {
        await result.current.refetch();
      });

      expect(result.current.error).toBeNull();
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // CREATE TEMPLATE
  // ═════════════════════════════════════════════════════════════════════════

  describe("createTemplate", () => {
    it("should create a template successfully", async () => {
      const newTemplate = createMockTemplate({
        id: "new-1",
        name: "New Template",
      });
      global.fetch = vi
        .fn()
        .mockImplementation((url: string, options?: RequestInit) => {
          if (options?.method === "POST") {
            return Promise.resolve({
              ok: true,
              status: 200,
              json: () => Promise.resolve({ snippet: newTemplate }),
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve(createMockListResponse([newTemplate])),
          });
        });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      let createdTemplate: Template | undefined;
      await act(async () => {
        createdTemplate = await result.current.createTemplate({
          name: "New Template",
          content: "Hello {{name}}",
          shortcut: "new",
        });
      });

      expect(createdTemplate).toBeDefined();
      expect(createdTemplate?.name).toBe("New Template");
      expect(result.current.isSaving).toBe(false);
    });

    it("should handle limit reached error", async () => {
      global.fetch = vi
        .fn()
        .mockImplementation((url: string, options?: RequestInit) => {
          if (options?.method === "POST") {
            return Promise.resolve({
              ok: false,
              status: 403,
              json: () =>
                Promise.resolve({
                  code: "LIMIT_REACHED",
                  error: "Template limit reached",
                }),
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve(createMockListResponse()),
          });
        });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      let thrownError: Error | undefined;
      try {
        await act(async () => {
          await result.current.createTemplate({
            name: "Test",
            content: "Content",
          });
        });
      } catch (err) {
        thrownError = err as Error;
      }

      // The hook throws with the error code when limit is reached
      expect(thrownError?.message).toBe(
        HOOK_ERROR_CODES.TEMPLATES.LIMIT_REACHED,
      );
      // isSaving should be reset after the operation
      expect(result.current.isSaving).toBe(false);
    });

    it("should handle shortcut conflict (409)", async () => {
      global.fetch = vi
        .fn()
        .mockImplementation((url: string, options?: RequestInit) => {
          if (options?.method === "POST") {
            return Promise.resolve({
              ok: false,
              status: 409,
              json: () => Promise.resolve({ error: "Shortcut already exists" }),
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve(createMockListResponse()),
          });
        });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await expect(
        act(async () => {
          await result.current.createTemplate({
            name: "Test",
            content: "Content",
            shortcut: "existing",
          });
        }),
      ).rejects.toThrow(HOOK_ERROR_CODES.TEMPLATES.SHORTCUT_EXISTS);
    });

    it("should refetch templates after successful create", async () => {
      const template = createMockTemplate();
      const mockFetch = vi
        .fn()
        .mockImplementation((url: string, options?: RequestInit) => {
          if (options?.method === "POST") {
            return Promise.resolve({
              ok: true,
              status: 200,
              json: () => Promise.resolve({ snippet: template }),
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve(createMockListResponse([template])),
          });
        });
      global.fetch = mockFetch;

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const initialFetchCount = mockFetch.mock.calls.length;

      await act(async () => {
        await result.current.createTemplate({
          name: "Test",
          content: "Content",
        });
      });

      // Should have made POST + additional GET request to refetch
      expect(mockFetch.mock.calls.length).toBeGreaterThan(
        initialFetchCount + 1,
      );
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // UPDATE TEMPLATE
  // ═════════════════════════════════════════════════════════════════════════

  describe("updateTemplate", () => {
    it("should update a template successfully", async () => {
      const template = createMockTemplate();
      const updatedTemplate = { ...template, name: "Updated Name" };
      global.fetch = vi
        .fn()
        .mockImplementation((url: string, options?: RequestInit) => {
          if (options?.method === "PATCH") {
            return Promise.resolve({
              ok: true,
              status: 200,
              json: () => Promise.resolve({ snippet: updatedTemplate }),
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () =>
              Promise.resolve(createMockListResponse([updatedTemplate])),
          });
        });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      let updated: Template | undefined;
      await act(async () => {
        updated = await result.current.updateTemplate("template-1", {
          name: "Updated Name",
        });
      });

      expect(updated?.name).toBe("Updated Name");
    });

    it("should handle update failure", async () => {
      global.fetch = vi
        .fn()
        .mockImplementation((url: string, options?: RequestInit) => {
          if (options?.method === "PATCH") {
            return Promise.resolve({
              ok: false,
              status: 500,
              json: () => Promise.resolve({ error: "Update failed" }),
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve(createMockListResponse()),
          });
        });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      let thrownError: Error | undefined;
      try {
        await act(async () => {
          await result.current.updateTemplate("template-1", {
            name: "New Name",
          });
        });
      } catch (err) {
        thrownError = err as Error;
      }

      // The hook throws with the error message from the API
      expect(thrownError?.message).toBe("Update failed");
      // isSaving should be reset after the operation
      expect(result.current.isSaving).toBe(false);
    });

    it("should handle shortcut conflict on update", async () => {
      global.fetch = vi
        .fn()
        .mockImplementation((url: string, options?: RequestInit) => {
          if (options?.method === "PATCH") {
            return Promise.resolve({
              ok: false,
              status: 409,
              json: () => Promise.resolve({ error: "Shortcut exists" }),
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve(createMockListResponse()),
          });
        });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await expect(
        act(async () => {
          await result.current.updateTemplate("template-1", {
            shortcut: "taken",
          });
        }),
      ).rejects.toThrow(HOOK_ERROR_CODES.TEMPLATES.SHORTCUT_EXISTS);
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // DELETE TEMPLATE
  // ═════════════════════════════════════════════════════════════════════════

  describe("deleteTemplate", () => {
    it("should delete a template and update local state", async () => {
      const templates = [
        createMockTemplate({ id: "1", name: "Template 1" }),
        createMockTemplate({ id: "2", name: "Template 2" }),
      ];
      global.fetch = vi
        .fn()
        .mockImplementation((url: string, options?: RequestInit) => {
          if (options?.method === "DELETE") {
            return Promise.resolve({
              ok: true,
              status: 200,
              json: () => Promise.resolve({ success: true }),
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () =>
              Promise.resolve(createMockListResponse(templates, { count: 2 })),
          });
        });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.templates).toHaveLength(2);
      });

      let success: boolean | undefined;
      await act(async () => {
        success = await result.current.deleteTemplate("1");
      });

      expect(success).toBe(true);
      expect(result.current.templates).toHaveLength(1);
      expect(result.current.templates[0].id).toBe("2");
      expect(result.current.count).toBe(1);
    });

    it("should update canCreate after delete", async () => {
      const templates = [createMockTemplate({ id: "1" })];
      global.fetch = vi
        .fn()
        .mockImplementation((url: string, options?: RequestInit) => {
          if (options?.method === "DELETE") {
            return Promise.resolve({
              ok: true,
              status: 200,
              json: () => Promise.resolve({ success: true }),
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () =>
              Promise.resolve(
                createMockListResponse(templates, {
                  limit: 1,
                  count: 1,
                  canCreate: false,
                }),
              ),
          });
        });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.canCreate).toBe(false);
      });

      await act(async () => {
        await result.current.deleteTemplate("1");
      });

      expect(result.current.canCreate).toBe(true);
    });

    it("should handle delete failure", async () => {
      global.fetch = vi
        .fn()
        .mockImplementation((url: string, options?: RequestInit) => {
          if (options?.method === "DELETE") {
            return Promise.resolve({
              ok: false,
              status: 500,
              json: () => Promise.resolve({ error: "Delete failed" }),
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () =>
              Promise.resolve(createMockListResponse([createMockTemplate()])),
          });
        });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      let thrownError: Error | undefined;
      try {
        await act(async () => {
          await result.current.deleteTemplate("template-1");
        });
      } catch (err) {
        thrownError = err as Error;
      }

      // The hook throws with the error message from the API
      expect(thrownError?.message).toBe("Delete failed");
      // isSaving should be reset after the operation
      expect(result.current.isSaving).toBe(false);
    });

    it("should not remove from local state on delete failure", async () => {
      const template = createMockTemplate();
      global.fetch = vi
        .fn()
        .mockImplementation((url: string, options?: RequestInit) => {
          if (options?.method === "DELETE") {
            return Promise.resolve({
              ok: false,
              status: 403,
              json: () => Promise.resolve({ error: "Forbidden" }),
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve(createMockListResponse([template])),
          });
        });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.templates).toHaveLength(1);
      });

      try {
        await act(async () => {
          await result.current.deleteTemplate("template-1");
        });
      } catch {
        // Expected
      }

      // Template should still be in the list
      expect(result.current.templates).toHaveLength(1);
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // TRACK USAGE
  // ═════════════════════════════════════════════════════════════════════════

  describe("trackUsage", () => {
    it("should track usage and update local state", async () => {
      const template = createMockTemplate({ usageCount: 5 });
      global.fetch = vi
        .fn()
        .mockImplementation((url: string, options?: RequestInit) => {
          if (
            options?.method === "POST" &&
            url.includes("/api/snippets/template-1")
          ) {
            return Promise.resolve({
              ok: true,
              status: 200,
              json: () => Promise.resolve({ usageCount: 6 }),
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve(createMockListResponse([template])),
          });
        });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.templates[0]?.usageCount).toBe(5);
      });

      await act(async () => {
        await result.current.trackUsage("template-1");
      });

      expect(result.current.templates[0].usageCount).toBe(6);
    });

    it("should not throw on tracking failure (non-critical)", async () => {
      const template = createMockTemplate({ usageCount: 5 });
      global.fetch = vi
        .fn()
        .mockImplementation((url: string, options?: RequestInit) => {
          if (
            options?.method === "POST" &&
            url.includes("/api/snippets/template-1")
          ) {
            return Promise.resolve({
              ok: false,
              status: 500,
              json: () => Promise.resolve({ error: "Tracking failed" }),
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve(createMockListResponse([template])),
          });
        });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      // Should not throw
      await act(async () => {
        await result.current.trackUsage("template-1");
      });

      // Usage count should remain unchanged
      expect(result.current.templates[0].usageCount).toBe(5);
      // Error should not be set for non-critical operation
      expect(result.current.error).toBeNull();
    });

    it("should log error on tracking failure", async () => {
      const template = createMockTemplate();
      global.fetch = vi
        .fn()
        .mockImplementation((url: string, options?: RequestInit) => {
          if (
            options?.method === "POST" &&
            url.includes("/api/snippets/template-1")
          ) {
            return Promise.resolve({
              ok: false,
              status: 500,
              json: () => Promise.resolve({}),
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve(createMockListResponse([template])),
          });
        });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.trackUsage("template-1");
      });

      expect(console.error).toHaveBeenCalled();
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // GET BY SHORTCUT
  // ═════════════════════════════════════════════════════════════════════════

  describe("getByShortcut", () => {
    it("should find template by shortcut", async () => {
      const template = createMockTemplate({ shortcut: "hello" });
      global.fetch = vi.fn().mockImplementation((url: string) => {
        if (url.includes("by-shortcut")) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve({ snippet: template }),
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve(createMockListResponse([template])),
        });
      });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const foundRef: { value: Template | null } = { value: null };
      await act(async () => {
        foundRef.value = await result.current.getByShortcut("hello");
      });

      expect(foundRef.value).not.toBeNull();
      expect(foundRef.value?.shortcut).toBe("hello");
    });

    it("should return null for non-existent shortcut", async () => {
      global.fetch = vi.fn().mockImplementation((url: string) => {
        if (url.includes("by-shortcut")) {
          return Promise.resolve({
            ok: false,
            status: 404,
            json: () => Promise.resolve({ error: "Not found" }),
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve(createMockListResponse()),
        });
      });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      let found: Template | null = null;
      await act(async () => {
        found = await result.current.getByShortcut("nonexistent");
      });

      expect(found).toBeNull();
    });

    it("should handle network errors gracefully", async () => {
      global.fetch = vi.fn().mockImplementation((url: string) => {
        if (url.includes("by-shortcut")) {
          return Promise.reject(new Error("Network error"));
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve(createMockListResponse()),
        });
      });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      let found: Template | null = null;
      await act(async () => {
        found = await result.current.getByShortcut("test");
      });

      expect(found).toBeNull();
    });

    it("should URL-encode shortcut parameter", async () => {
      const mockFetch = vi.fn().mockImplementation((url: string) => {
        if (url.includes("by-shortcut")) {
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve({ snippet: createMockTemplate() }),
          });
        }
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () => Promise.resolve(createMockListResponse()),
        });
      });
      global.fetch = mockFetch;

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      await act(async () => {
        await result.current.getByShortcut("test shortcut");
      });

      expect(mockFetch).toHaveBeenCalledWith(
        "/api/snippets/by-shortcut?s=test%20shortcut",
      );
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // REFETCH
  // ═════════════════════════════════════════════════════════════════════════

  describe("refetch", () => {
    it("should refetch templates manually", async () => {
      const template1 = createMockTemplate({ id: "1", name: "Initial" });
      const template2 = createMockTemplate({ id: "2", name: "Updated" });

      const mockFetch = vi
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(createMockListResponse([template1])),
        })
        .mockResolvedValueOnce({
          ok: true,
          status: 200,
          json: () => Promise.resolve(createMockListResponse([template2])),
        });
      global.fetch = mockFetch;

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.templates[0]?.name).toBe("Initial");
      });

      await act(async () => {
        await result.current.refetch();
      });

      expect(result.current.templates[0].name).toBe("Updated");
    });

    it("should set loading state during refetch", async () => {
      const { result } = renderHook(() => useTemplates({ autoFetch: false }));

      expect(result.current.isLoading).toBe(true);

      await act(async () => {
        await result.current.refetch();
      });

      expect(result.current.isLoading).toBe(false);
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // CACHING BEHAVIOR
  // ═════════════════════════════════════════════════════════════════════════

  describe("caching behavior", () => {
    it("should maintain local state after delete without refetch", async () => {
      const templates = [
        createMockTemplate({ id: "1" }),
        createMockTemplate({ id: "2" }),
      ];
      const mockFetch = vi
        .fn()
        .mockImplementation((url: string, options?: RequestInit) => {
          if (options?.method === "DELETE") {
            return Promise.resolve({
              ok: true,
              status: 200,
              json: () => Promise.resolve({ success: true }),
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve(createMockListResponse(templates)),
          });
        });
      global.fetch = mockFetch;

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.templates).toHaveLength(2);
      });

      const fetchCallsBefore = mockFetch.mock.calls.filter(
        (call) => call[0] === "/api/snippets",
      ).length;

      await act(async () => {
        await result.current.deleteTemplate("1");
      });

      // Delete should update local state immediately without additional fetch
      const fetchCallsAfter = mockFetch.mock.calls.filter(
        (call) => call[0] === "/api/snippets",
      ).length;

      expect(fetchCallsAfter).toBe(fetchCallsBefore);
      expect(result.current.templates).toHaveLength(1);
    });

    it("should update usage count locally without refetch", async () => {
      const template = createMockTemplate({ usageCount: 0 });
      const mockFetch = vi
        .fn()
        .mockImplementation((url: string, options?: RequestInit) => {
          if (options?.method === "POST") {
            return Promise.resolve({
              ok: true,
              status: 200,
              json: () => Promise.resolve({ usageCount: 1 }),
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve(createMockListResponse([template])),
          });
        });
      global.fetch = mockFetch;

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const fetchCallsBefore = mockFetch.mock.calls.filter(
        (call) => call[0] === "/api/snippets",
      ).length;

      await act(async () => {
        await result.current.trackUsage("template-1");
      });

      const fetchCallsAfter = mockFetch.mock.calls.filter(
        (call) => call[0] === "/api/snippets",
      ).length;

      // Should not have refetched
      expect(fetchCallsAfter).toBe(fetchCallsBefore);
      expect(result.current.templates[0].usageCount).toBe(1);
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // EDGE CASES
  // ═════════════════════════════════════════════════════════════════════════

  describe("edge cases", () => {
    it("should handle empty response gracefully", async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve({}),
      });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.templates).toEqual([]);
      expect(result.current.categories).toEqual([]);
      expect(result.current.limit).toBe(-1);
      expect(result.current.count).toBe(0);
      expect(result.current.canCreate).toBe(true);
    });

    it("should handle null category in templates", async () => {
      const template = createMockTemplate({ category: null });
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.resolve(createMockListResponse([template])),
      });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.templates[0].category).toBeNull();
    });

    it("should handle concurrent operations", async () => {
      const template = createMockTemplate();
      global.fetch = vi
        .fn()
        .mockImplementation((url: string, options?: RequestInit) => {
          if (options?.method === "POST" && !url.includes("template-1")) {
            return Promise.resolve({
              ok: true,
              status: 200,
              json: () =>
                Promise.resolve({ snippet: createMockTemplate({ id: "new" }) }),
            });
          }
          if (options?.method === "PATCH") {
            return Promise.resolve({
              ok: true,
              status: 200,
              json: () =>
                Promise.resolve({ snippet: { ...template, name: "Updated" } }),
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () => Promise.resolve(createMockListResponse([template])),
          });
        });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      // Start multiple operations concurrently
      await act(async () => {
        await Promise.all([
          result.current.createTemplate({ name: "New", content: "Content" }),
          result.current.updateTemplate("template-1", { name: "Updated" }),
        ]);
      });

      expect(result.current.isSaving).toBe(false);
    });

    it("should handle rapid refetches", async () => {
      let fetchCount = 0;
      global.fetch = vi.fn().mockImplementation(() => {
        fetchCount++;
        return Promise.resolve({
          ok: true,
          status: 200,
          json: () =>
            Promise.resolve(
              createMockListResponse([
                createMockTemplate({ name: `Fetch ${fetchCount}` }),
              ]),
            ),
        });
      });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      // Rapid refetches
      await act(async () => {
        await Promise.all([
          result.current.refetch(),
          result.current.refetch(),
          result.current.refetch(),
        ]);
      });

      // All fetches should complete without error
      expect(result.current.error).toBeNull();
    });

    it("should handle team templates correctly", async () => {
      const personalTemplate = createMockTemplate({
        id: "1",
        isTeam: false,
        teamId: null,
      });
      const teamTemplate = createMockTemplate({
        id: "2",
        isTeam: true,
        teamId: "team-1",
      });

      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve(
            createMockListResponse([personalTemplate, teamTemplate]),
          ),
      });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.templates).toHaveLength(2);
      });

      const personal = result.current.templates.find((t) => t.id === "1");
      const team = result.current.templates.find((t) => t.id === "2");

      expect(personal?.isTeam).toBe(false);
      expect(personal?.teamId).toBeNull();
      expect(team?.isTeam).toBe(true);
      expect(team?.teamId).toBe("team-1");
    });

    it("should preserve count minimum at 0 after delete", async () => {
      global.fetch = vi
        .fn()
        .mockImplementation((url: string, options?: RequestInit) => {
          if (options?.method === "DELETE") {
            return Promise.resolve({
              ok: true,
              status: 200,
              json: () => Promise.resolve({ success: true }),
            });
          }
          return Promise.resolve({
            ok: true,
            status: 200,
            json: () =>
              Promise.resolve(
                createMockListResponse([], { count: 0, limit: 10 }),
              ),
          });
        });

      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.count).toBe(0);
      });

      await act(async () => {
        await result.current.deleteTemplate("nonexistent");
      });

      // Count should not go negative
      expect(result.current.count).toBe(0);
    });
  });

  // ═════════════════════════════════════════════════════════════════════════
  // RETURN VALUE TYPES
  // ═════════════════════════════════════════════════════════════════════════

  describe("return value types", () => {
    it("should return all expected properties and functions", async () => {
      const { result } = renderHook(() => useTemplates());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      // Data properties
      expect(result.current).toHaveProperty("templates");
      expect(result.current).toHaveProperty("categories");
      expect(result.current).toHaveProperty("limit");
      expect(result.current).toHaveProperty("count");
      expect(result.current).toHaveProperty("canCreate");

      // State properties
      expect(result.current).toHaveProperty("isLoading");
      expect(result.current).toHaveProperty("error");
      expect(result.current).toHaveProperty("isSaving");

      // Functions
      expect(typeof result.current.createTemplate).toBe("function");
      expect(typeof result.current.updateTemplate).toBe("function");
      expect(typeof result.current.deleteTemplate).toBe("function");
      expect(typeof result.current.trackUsage).toBe("function");
      expect(typeof result.current.getByShortcut).toBe("function");
      expect(typeof result.current.refetch).toBe("function");
    });
  });
});
