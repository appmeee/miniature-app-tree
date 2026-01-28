
import { create } from 'zustand';

// Label type for rich label display
export type MessageLabel = {
    id: string;
    name: string;
    color: string;
    icon?: string | null;
};

export type UnifiedMessage = {
    id: string;
    conversationId: string;
    platform: 'discord' | 'slack' | 'gmail' | 'imessage' | 'whatsapp' | 'signal' | 'linkedin' | 'googlemessages' | 'googlevoice' | 'matrix';
    from: {
        name: string;
        email?: string;
        avatar?: string;
    };
    to?: string[];       // Recipients (To: field) - for email-style platforms
    cc?: string[];       // CC recipients - for email-style platforms
    subject?: string;
    content: string;
    htmlContent?: string; // HTML content for rich email rendering
    timestamp: Date | string;
    isRead: boolean;
    category: 'important' | 'updates' | 'social' | 'promotions' | 'forums';
    priority: 1 | 2 | 3 | 4 | 5;
    tags?: string[];
    labels?: MessageLabel[]; // Rich labels with colors (optional, for enhanced display)
    isStarred?: boolean;
    isArchived?: boolean;
    attachments?: number;
    metadata?: {
        matrixRoomId?: string;
        bridgeType?: string;
        [key: string]: any;
    };
};

export type ViewMode = 'list' | 'timeline' | 'priority' | 'category';

export interface ActionItem {
    task: string;
    assignee?: string;
    deadline?: string;
    source: string; // Message ID or context
    platform?: string;
}

export interface DashboardConfig {
    type: 'kanban' | 'metrics';
    title: string;
    description: string;
    data: any;
}

interface InboxState {
    messages: UnifiedMessage[];
    messageIndex: Map<string, number>; // id -> array index for O(1) lookups
    viewMode: ViewMode;
    isLoading: boolean;
    isPrioritizing: boolean; // Agentic state
    isActionMode: boolean;
    actionItems: ActionItem[];
    isDashboardOpen: boolean;
    dashboardConfig: DashboardConfig | null;

    // Actions
    setMessages: (messages: UnifiedMessage[]) => void;
    addMessage: (message: UnifiedMessage) => void;
    setViewMode: (mode: ViewMode) => void;
    setLoading: (loading: boolean) => void;
    updateMessage: (id: string, updates: Partial<UnifiedMessage>) => void;

    // Agentic Actions
    enterSmartMode: () => void; // Triggered by /prioritize
    setActionMode: (isOpen: boolean) => void;
    setActionItems: (items: ActionItem[]) => void;
    setDashboardOpen: (isOpen: boolean) => void;
    setDashboardConfig: (config: DashboardConfig | null) => void;
    resetView: () => void;
}

export const useInboxStore = create<InboxState>((set) => ({
    messages: [],
    messageIndex: new Map<string, number>(),
    viewMode: 'list',
    isLoading: false,
    isPrioritizing: false,
    isActionMode: false,
    actionItems: [],
    isDashboardOpen: false,
    dashboardConfig: null,

    setMessages: (messages) => set({
        messages,
        messageIndex: new Map(messages.map((m, i) => [m.id, i]))
    }),

    addMessage: (message) => set((state) => {
        const newMessages = [...state.messages, message];
        const newIndex = new Map(state.messageIndex);
        newIndex.set(message.id, newMessages.length - 1);
        return { messages: newMessages, messageIndex: newIndex };
    }),

    setViewMode: (viewMode) => set({ viewMode }),
    setLoading: (isLoading) => set({ isLoading }),

    updateMessage: (id, updates) => set((state) => {
        const index = state.messageIndex.get(id);
        if (index === undefined) return state;

        const newMessages = [...state.messages];
        newMessages[index] = { ...newMessages[index], ...updates };
        return { messages: newMessages };
    }),

    enterSmartMode: () => set({
        viewMode: 'priority',
        isPrioritizing: true
    }),

    setActionMode: (isOpen) => set({ isActionMode: isOpen }),
    setActionItems: (items) => set({ actionItems: items }),
    setDashboardOpen: (isOpen) => set({ isDashboardOpen: isOpen }),
    setDashboardConfig: (config) => set({ dashboardConfig: config }),

    resetView: () => set({
        viewMode: 'list',
        isPrioritizing: false,
        isActionMode: false,
        isDashboardOpen: false,
        dashboardConfig: null
    })
}));
