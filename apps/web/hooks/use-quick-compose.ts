"use client";

import { useState, useEffect, useCallback } from "react";
import { useElectron } from "./use-electron";

export interface RecentContact {
  id: string;
  name: string;
  email?: string;
  avatarUrl?: string;
  platform?: string;
  lastMessageAt?: string;
}

export type Platform =
  | "gmail"
  | "slack"
  | "discord"
  | "imessage"
  | "whatsapp"
  | "matrix";

export interface QuickComposeState {
  isOpen: boolean;
  recipient: string;
  platform: Platform | null;
  message: string;
  subject?: string;
  recentContacts: RecentContact[];
  isLoading: boolean;
  isSending: boolean;
  error: string | null;
}

const RECENT_CONTACTS_STORAGE_KEY = "appmeee:quick-compose:recent-contacts";
const MAX_RECENT_CONTACTS = 10;

/**
 * Hook to manage Quick Compose state and Electron integration
 */
export function useQuickCompose() {
  const { api, isElectron } = useElectron();
  const [state, setState] = useState<QuickComposeState>({
    isOpen: false,
    recipient: "",
    platform: null,
    message: "",
    subject: "",
    recentContacts: [],
    isLoading: false,
    isSending: false,
    error: null,
  });

  // Load recent contacts from localStorage on mount
  useEffect(() => {
    if (typeof window === "undefined") return;

    try {
      const stored = localStorage.getItem(RECENT_CONTACTS_STORAGE_KEY);
      if (stored) {
        const contacts = JSON.parse(stored) as RecentContact[];
        setState((prev) => ({ ...prev, recentContacts: contacts }));
      }
    } catch (error) {
      console.error("[useQuickCompose] Failed to load recent contacts:", error);
    }
  }, []);

  // Listen for quick compose open events from Electron
  useEffect(() => {
    if (!isElectron || !api?.quickCompose?.onOpen) return;

    const cleanup = api.quickCompose.onOpen(() => {
      console.log("[useQuickCompose] Quick compose open event received");
      setState((prev) => ({
        ...prev,
        isOpen: true,
        error: null,
        message: "",
        recipient: "",
        subject: "",
      }));
    });

    return cleanup;
  }, [api, isElectron]);

  // Open quick compose
  const open = useCallback(() => {
    setState((prev) => ({
      ...prev,
      isOpen: true,
      error: null,
      message: "",
      recipient: "",
      subject: "",
    }));
  }, []);

  // Close quick compose
  const close = useCallback(() => {
    setState((prev) => ({
      ...prev,
      isOpen: false,
      error: null,
    }));
  }, []);

  // Toggle quick compose
  const toggle = useCallback(() => {
    setState((prev) => ({
      ...prev,
      isOpen: !prev.isOpen,
      error: null,
    }));
  }, []);

  // Set recipient
  const setRecipient = useCallback((recipient: string) => {
    setState((prev) => ({ ...prev, recipient }));
  }, []);

  // Set platform
  const setPlatform = useCallback((platform: Platform | null) => {
    setState((prev) => ({ ...prev, platform }));
  }, []);

  // Set message
  const setMessage = useCallback((message: string) => {
    setState((prev) => ({ ...prev, message }));
  }, []);

  // Set subject (for email)
  const setSubject = useCallback((subject: string) => {
    setState((prev) => ({ ...prev, subject }));
  }, []);

  // Add contact to recent list
  const addToRecent = useCallback((contact: RecentContact) => {
    setState((prev) => {
      // Remove if already exists, then add to front
      const filtered = prev.recentContacts.filter((c) => c.id !== contact.id);
      const updated = [
        { ...contact, lastMessageAt: new Date().toISOString() },
        ...filtered,
      ].slice(0, MAX_RECENT_CONTACTS);

      // Persist to localStorage
      try {
        localStorage.setItem(
          RECENT_CONTACTS_STORAGE_KEY,
          JSON.stringify(updated),
        );
      } catch (error) {
        console.error(
          "[useQuickCompose] Failed to save recent contacts:",
          error,
        );
      }

      return { ...prev, recentContacts: updated };
    });
  }, []);

  // Fetch contacts from API
  const fetchContacts = useCallback(
    async (search?: string): Promise<RecentContact[]> => {
      try {
        const params = new URLSearchParams();
        if (search) params.set("search", search);
        params.set("sortBy", "recent");
        params.set("limit", "10");

        const response = await fetch(`/api/contacts?${params}`);
        if (!response.ok) {
          throw new Error("Failed to fetch contacts");
        }

        const data = await response.json();
        return data.contacts.map(
          (c: {
            id: string;
            name: string;
            email?: string;
            avatarUrl?: string;
          }) => ({
            id: c.id,
            name: c.name,
            email: c.email,
            avatarUrl: c.avatarUrl,
          }),
        );
      } catch (error) {
        console.error("[useQuickCompose] Failed to fetch contacts:", error);
        return [];
      }
    },
    [],
  );

  // Send message
  const send = useCallback(async (): Promise<boolean> => {
    const { recipient, platform, message, subject } = state;

    if (!recipient.trim() || !message.trim() || !platform) {
      setState((prev) => ({
        ...prev,
        error: "Please fill in all required fields",
      }));
      return false;
    }

    setState((prev) => ({ ...prev, isSending: true, error: null }));

    try {
      const response = await fetch("/api/messages/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          to: [recipient],
          body: message,
          subject: platform === "gmail" ? subject : undefined,
          targetPlatform: platform,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to send message");
      }

      // Add recipient to recent contacts
      addToRecent({
        id: recipient,
        name: recipient,
        email: recipient.includes("@") ? recipient : undefined,
        platform,
      });

      // Close after successful send
      setState((prev) => ({
        ...prev,
        isOpen: false,
        isSending: false,
        message: "",
        recipient: "",
        subject: "",
      }));

      return true;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Failed to send message";
      setState((prev) => ({
        ...prev,
        error: message,
        isSending: false,
      }));
      return false;
    }
  }, [state, addToRecent]);

  // Clear error
  const clearError = useCallback(() => {
    setState((prev) => ({ ...prev, error: null }));
  }, []);

  return {
    ...state,
    open,
    close,
    toggle,
    setRecipient,
    setPlatform,
    setMessage,
    setSubject,
    addToRecent,
    fetchContacts,
    send,
    clearError,
    isElectron,
  };
}

export type UseQuickComposeReturn = ReturnType<typeof useQuickCompose>;
