"use client";

import { useState, useCallback, useEffect } from "react";
import type {
  AgentSettingsWithRelations,
  AgentStatus,
  UpdateAgentSettingsRequest,
  UpdateFeatureSettingsRequest,
} from "@/types/agent";
import { ControlMode } from "@prisma/client";
import { HOOK_ERROR_CODES } from "./error-codes";

interface UseAgentSettingsReturn {
  settings: AgentSettingsWithRelations | null;
  status: AgentStatus | null;
  isLoading: boolean;
  error: string | null;

  // Actions
  initializeSettings: () => Promise<void>;
  updateSettings: (data: UpdateAgentSettingsRequest) => Promise<void>;
  updateFeature: (data: UpdateFeatureSettingsRequest) => Promise<void>;
  setControlMode: (mode: ControlMode) => Promise<void>;
  pauseAgent: (reason?: string) => Promise<void>;
  resumeAgent: () => Promise<void>;
  refreshSettings: () => Promise<void>;
}

export function useAgentSettings(): UseAgentSettingsReturn {
  const [settings, setSettings] = useState<AgentSettingsWithRelations | null>(
    null,
  );
  const [status, setStatus] = useState<AgentStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSettings = useCallback(async () => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await fetch("/api/agent");
      if (!response.ok) {
        throw new Error(HOOK_ERROR_CODES.AGENT.FETCH_SETTINGS_FAILED);
      }

      const data = await response.json();
      setSettings(data.settings);
      setStatus(data.status);
    } catch (err) {
      setError(err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const updateSettings = useCallback(
    async (data: UpdateAgentSettingsRequest) => {
      try {
        setError(null);
        const response = await fetch("/api/agent", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(
            errorData.error || HOOK_ERROR_CODES.AGENT.UPDATE_SETTINGS_FAILED,
          );
        }

        const result = await response.json();
        setSettings(result.settings);
      } catch (err) {
        setError(err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN);
        throw err;
      }
    },
    [],
  );

  const updateFeature = useCallback(
    async (data: UpdateFeatureSettingsRequest) => {
      try {
        setError(null);
        const response = await fetch("/api/agent/features", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(
            errorData.error || HOOK_ERROR_CODES.AGENT.UPDATE_FEATURE_FAILED,
          );
        }

        // Refresh full settings to get updated feature settings
        await fetchSettings();
      } catch (err) {
        setError(err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN);
        throw err;
      }
    },
    [fetchSettings],
  );

  const setControlMode = useCallback(
    async (mode: ControlMode) => {
      await updateSettings({ controlMode: mode });
      // Refresh to get updated status
      await fetchSettings();
    },
    [updateSettings, fetchSettings],
  );

  const pauseAgent = useCallback(
    async (reason?: string) => {
      try {
        setError(null);
        const response = await fetch("/api/agent/pause", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason }),
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(
            errorData.error || HOOK_ERROR_CODES.AGENT.PAUSE_FAILED,
          );
        }

        await fetchSettings();
      } catch (err) {
        setError(err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN);
        throw err;
      }
    },
    [fetchSettings],
  );

  const resumeAgent = useCallback(async () => {
    try {
      setError(null);
      const response = await fetch("/api/agent/pause", {
        method: "DELETE",
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(
          errorData.error || HOOK_ERROR_CODES.AGENT.RESUME_FAILED,
        );
      }

      await fetchSettings();
    } catch (err) {
      setError(err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN);
      throw err;
    }
  }, [fetchSettings]);

  const initializeSettings = useCallback(async () => {
    try {
      setError(null);
      setIsLoading(true);

      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(
          errorData.error || HOOK_ERROR_CODES.AGENT.INITIALIZE_FAILED,
        );
      }

      const result = await response.json();
      setSettings(result.settings);
      setStatus(result.status);
    } catch (err) {
      setError(err instanceof Error ? err.message : HOOK_ERROR_CODES.UNKNOWN);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  return {
    settings,
    status,
    isLoading,
    error,
    initializeSettings,
    updateSettings,
    updateFeature,
    setControlMode,
    pauseAgent,
    resumeAgent,
    refreshSettings: fetchSettings,
  };
}
