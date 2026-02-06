"use client";

import { useState, useEffect, useCallback } from "react";
import { HOOK_ERROR_CODES } from "./error-codes";

/**
 * Template/Snippet type from the API
 */
export interface Template {
  id: string;
  userId: string;
  teamId: string | null;
  name: string;
  content: string;
  shortcut: string | null;
  category: string | null;
  isTeam: boolean;
  usageCount: number;
  variables: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateTemplateInput {
  name: string;
  content: string;
  shortcut?: string | null;
  category?: string | null;
  isTeam?: boolean;
  teamId?: string | null;
}

export interface UpdateTemplateInput {
  name?: string;
  content?: string;
  shortcut?: string | null;
  category?: string | null;
}

export interface TemplatesState {
  templates: Template[];
  categories: string[];
  limit: number;
  count: number;
  canCreate: boolean;
}

interface UseTemplatesOptions {
  /** Filter by category */
  category?: string | null;
  /** Search term */
  search?: string;
  /** Include team templates (default: true) */
  includeTeam?: boolean;
  /** Auto-fetch on mount (default: true) */
  autoFetch?: boolean;
}

interface UseTemplatesResult {
  /** All templates */
  templates: Template[];
  /** Unique categories */
  categories: string[];
  /** Template limit for current tier (-1 = unlimited) */
  limit: number;
  /** Current user's template count */
  count: number;
  /** Whether user can create more templates */
  canCreate: boolean;
  /** Loading state */
  isLoading: boolean;
  /** Error message if fetch/operation failed */
  error: string | null;
  /** Whether a mutation is in progress */
  isSaving: boolean;
  /** Create a new template */
  createTemplate: (input: CreateTemplateInput) => Promise<Template>;
  /** Update an existing template */
  updateTemplate: (id: string, input: UpdateTemplateInput) => Promise<Template>;
  /** Delete a template */
  deleteTemplate: (id: string) => Promise<boolean>;
  /** Track template usage */
  trackUsage: (id: string) => Promise<void>;
  /** Get template by shortcut */
  getByShortcut: (shortcut: string) => Promise<Template | null>;
  /** Refetch templates */
  refetch: () => Promise<void>;
}

/**
 * Hook for managing message templates (snippets).
 *
 * @example
 * const {
 *   templates,
 *   canCreate,
 *   createTemplate,
 *   trackUsage
 * } = useTemplates();
 *
 * // Create a template
 * await createTemplate({
 *   name: 'Follow Up',
 *   content: 'Hi {{name}}, following up on...',
 *   shortcut: 'followup',
 *   category: 'Sales',
 * });
 *
 * // Track usage when template is used
 * await trackUsage(template.id);
 */
export function useTemplates(
  options: UseTemplatesOptions = {},
): UseTemplatesResult {
  const { category, search, includeTeam = true, autoFetch = true } = options;

  const [state, setState] = useState<TemplatesState>({
    templates: [],
    categories: [],
    limit: -1,
    count: 0,
    canCreate: true,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Fetch all templates
  const fetchTemplates = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (category) params.set("category", category);
      if (search) params.set("search", search);
      if (!includeTeam) params.set("includeTeam", "false");

      const url = `/api/snippets${params.toString() ? `?${params}` : ""}`;
      const response = await fetch(url);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || HOOK_ERROR_CODES.TEMPLATES.FETCH_FAILED);
      }

      setState({
        templates: data.snippets || [],
        categories: data.categories || [],
        limit: data.limit ?? -1,
        count: data.count ?? 0,
        canCreate: data.canCreate ?? true,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : HOOK_ERROR_CODES.TEMPLATES.FETCH_FAILED,
      );
    } finally {
      setIsLoading(false);
    }
  }, [category, search, includeTeam]);

  // Create a new template
  const createTemplate = useCallback(
    async (input: CreateTemplateInput): Promise<Template> => {
      setIsSaving(true);
      setError(null);

      try {
        const response = await fetch("/api/snippets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        const data = await response.json();

        if (!response.ok) {
          if (data.code === "LIMIT_REACHED") {
            throw new Error(HOOK_ERROR_CODES.TEMPLATES.LIMIT_REACHED);
          }
          if (response.status === 409) {
            throw new Error(HOOK_ERROR_CODES.TEMPLATES.SHORTCUT_EXISTS);
          }
          throw new Error(
            data.error || HOOK_ERROR_CODES.TEMPLATES.CREATE_FAILED,
          );
        }

        // Refetch to get updated list and counts
        await fetchTemplates();
        return data.snippet;
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : HOOK_ERROR_CODES.TEMPLATES.CREATE_FAILED;
        setError(message);
        throw err;
      } finally {
        setIsSaving(false);
      }
    },
    [fetchTemplates],
  );

  // Update an existing template
  const updateTemplate = useCallback(
    async (id: string, input: UpdateTemplateInput): Promise<Template> => {
      setIsSaving(true);
      setError(null);

      try {
        const response = await fetch(`/api/snippets/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        const data = await response.json();

        if (!response.ok) {
          if (response.status === 409) {
            throw new Error(HOOK_ERROR_CODES.TEMPLATES.SHORTCUT_EXISTS);
          }
          throw new Error(
            data.error || HOOK_ERROR_CODES.TEMPLATES.UPDATE_FAILED,
          );
        }

        // Refetch to get updated list
        await fetchTemplates();
        return data.snippet;
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : HOOK_ERROR_CODES.TEMPLATES.UPDATE_FAILED;
        setError(message);
        throw err;
      } finally {
        setIsSaving(false);
      }
    },
    [fetchTemplates],
  );

  // Delete a template
  const deleteTemplate = useCallback(async (id: string): Promise<boolean> => {
    setIsSaving(true);
    setError(null);

    try {
      const response = await fetch(`/api/snippets/${id}`, {
        method: "DELETE",
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || HOOK_ERROR_CODES.TEMPLATES.DELETE_FAILED);
      }

      // Remove from local state immediately
      setState((prev) => ({
        ...prev,
        templates: prev.templates.filter((t) => t.id !== id),
        count: Math.max(0, prev.count - 1),
        canCreate: prev.limit === -1 || prev.count - 1 < prev.limit,
      }));

      return true;
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : HOOK_ERROR_CODES.TEMPLATES.DELETE_FAILED;
      setError(message);
      throw err;
    } finally {
      setIsSaving(false);
    }
  }, []);

  // Track template usage
  const trackUsage = useCallback(async (id: string): Promise<void> => {
    try {
      const response = await fetch(`/api/snippets/${id}`, {
        method: "POST",
      });

      if (!response.ok) {
        console.error("[useTemplates] Failed to track usage");
      }

      // Update local state with new usage count
      const data = await response.json();
      if (data.usageCount !== undefined) {
        setState((prev) => ({
          ...prev,
          templates: prev.templates.map((t) =>
            t.id === id ? { ...t, usageCount: data.usageCount } : t,
          ),
        }));
      }
    } catch (err) {
      // Don't throw - usage tracking is non-critical
      console.error("[useTemplates] Usage tracking error:", err);
    }
  }, []);

  // Get template by shortcut
  const getByShortcut = useCallback(
    async (shortcut: string): Promise<Template | null> => {
      try {
        const response = await fetch(
          `/api/snippets/by-shortcut?s=${encodeURIComponent(shortcut)}`,
        );

        if (response.status === 404) {
          return null;
        }

        if (!response.ok) {
          return null;
        }

        const data = await response.json();
        return data.snippet || null;
      } catch {
        return null;
      }
    },
    [],
  );

  // Load templates on mount
  useEffect(() => {
    if (autoFetch) {
      fetchTemplates();
    }
  }, [autoFetch, fetchTemplates]);

  return {
    templates: state.templates,
    categories: state.categories,
    limit: state.limit,
    count: state.count,
    canCreate: state.canCreate,
    isLoading,
    error,
    isSaving,
    createTemplate,
    updateTemplate,
    deleteTemplate,
    trackUsage,
    getByShortcut,
    refetch: fetchTemplates,
  };
}
