import { create } from "zustand";

export interface EmailMessage {
  id: string;
  conversationId: string;
  platform: "gmail" | "outlook";
  from: {
    name: string;
    email?: string;
    avatar?: string;
  };
  to?: string[];
  cc?: string[];
  subject?: string;
  content: string;
  htmlContent?: string;
  timestamp: Date | string;
  isRead: boolean;
  isStarred?: boolean;
  isArchived?: boolean;
  priority: number;
  metadata?: Record<string, unknown>;
}

interface ProviderState {
  messages: EmailMessage[];
  isLoading: boolean;
}

interface EmailStoreState {
  gmail: ProviderState;
  outlook: ProviderState;

  setGmailMessages: (messages: EmailMessage[]) => void;
  setGmailLoading: (loading: boolean) => void;
  updateGmailMessage: (id: string, updates: Partial<EmailMessage>) => void;

  setOutlookMessages: (messages: EmailMessage[]) => void;
  setOutlookLoading: (loading: boolean) => void;
  updateOutlookMessage: (id: string, updates: Partial<EmailMessage>) => void;
}

export const useEmailStore = create<EmailStoreState>((set) => ({
  gmail: { messages: [], isLoading: true },
  outlook: { messages: [], isLoading: true },

  setGmailMessages: (messages) =>
    set((state) => ({ gmail: { ...state.gmail, messages, isLoading: false } })),
  setGmailLoading: (isLoading) =>
    set((state) => ({ gmail: { ...state.gmail, isLoading } })),
  updateGmailMessage: (id, updates) =>
    set((state) => ({
      gmail: {
        ...state.gmail,
        messages: state.gmail.messages.map((m) =>
          m.id === id || m.conversationId === id ? { ...m, ...updates } : m,
        ),
      },
    })),

  setOutlookMessages: (messages) =>
    set((state) => ({
      outlook: { ...state.outlook, messages, isLoading: false },
    })),
  setOutlookLoading: (isLoading) =>
    set((state) => ({ outlook: { ...state.outlook, isLoading } })),
  updateOutlookMessage: (id, updates) =>
    set((state) => ({
      outlook: {
        ...state.outlook,
        messages: state.outlook.messages.map((m) =>
          m.id === id || m.conversationId === id ? { ...m, ...updates } : m,
        ),
      },
    })),
}));
