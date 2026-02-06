"use client";

import { useState, useEffect, useCallback } from "react";
import { HOOK_ERROR_CODES } from "./error-codes";

export interface EmailSignature {
  id: string;
  name: string;
  content: string;
  isDefault: boolean;
  channelId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSignatureInput {
  name: string;
  content: string;
  isDefault?: boolean;
  channelId?: string | null;
}

export interface UpdateSignatureInput {
  name?: string;
  content?: string;
  isDefault?: boolean;
  channelId?: string | null;
}

export function useSignatures() {
  const [signatures, setSignatures] = useState<EmailSignature[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Fetch all signatures
  const fetchSignatures = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/settings/signatures");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || HOOK_ERROR_CODES.SIGNATURES.FETCH_FAILED);
      }

      setSignatures(data.signatures);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : HOOK_ERROR_CODES.SIGNATURES.FETCH_FAILED,
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Create a new signature
  const createSignature = useCallback(
    async (input: CreateSignatureInput) => {
      setIsSaving(true);
      setError(null);

      try {
        const response = await fetch("/api/settings/signatures", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || HOOK_ERROR_CODES.SIGNATURES.CREATE_FAILED,
          );
        }

        // Refetch to get updated list (handles default toggling)
        await fetchSignatures();
        return data.signature;
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : HOOK_ERROR_CODES.SIGNATURES.CREATE_FAILED;
        setError(message);
        throw err;
      } finally {
        setIsSaving(false);
      }
    },
    [fetchSignatures],
  );

  // Update an existing signature
  const updateSignature = useCallback(
    async (id: string, input: UpdateSignatureInput) => {
      setIsSaving(true);
      setError(null);

      try {
        const response = await fetch(`/api/settings/signatures/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || HOOK_ERROR_CODES.SIGNATURES.UPDATE_FAILED,
          );
        }

        // Refetch to get updated list (handles default toggling)
        await fetchSignatures();
        return data.signature;
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : HOOK_ERROR_CODES.SIGNATURES.UPDATE_FAILED;
        setError(message);
        throw err;
      } finally {
        setIsSaving(false);
      }
    },
    [fetchSignatures],
  );

  // Delete a signature
  const deleteSignature = useCallback(async (id: string) => {
    setIsSaving(true);
    setError(null);

    try {
      const response = await fetch(`/api/settings/signatures/${id}`, {
        method: "DELETE",
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error || HOOK_ERROR_CODES.SIGNATURES.DELETE_FAILED,
        );
      }

      // Remove from local state
      setSignatures((prev) => prev.filter((s) => s.id !== id));
      return true;
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : HOOK_ERROR_CODES.SIGNATURES.DELETE_FAILED;
      setError(message);
      throw err;
    } finally {
      setIsSaving(false);
    }
  }, []);

  // Load signatures on mount
  useEffect(() => {
    fetchSignatures();
  }, [fetchSignatures]);

  return {
    signatures,
    isLoading,
    error,
    isSaving,
    createSignature,
    updateSignature,
    deleteSignature,
    refetch: fetchSignatures,
  };
}
