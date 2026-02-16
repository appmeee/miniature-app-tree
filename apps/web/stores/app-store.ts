import { create } from "zustand";
import { useShallow } from "zustand/react/shallow";

// ============================================
// Security Note: NO PERSISTENCE
// ============================================
// State is intentionally kept in-memory only.
// - No localStorage/sessionStorage (XSS attack surface)
// - No URL params (server log/referrer leakage)
// - State cleared on page close (no residual data)
//
// Exception: sidebarCollapsed is persisted to localStorage
// via use-sidebar-preference.ts (non-sensitive UI preference).
// ============================================

// ============================================
// Types
// ============================================

export type ActiveView = "inbox" | "conversation" | "email" | "calendar";
export type MobileTab = "inbox" | "channels" | "agent" | "settings";
export type AmbientMode = "none" | "flow" | "zen" | "focus";

export type ActiveModal =
  | "command"
  | "search"
  | "settings"
  | "calendar"
  | "contacts"
  | "integrations"
  | "addChannel"
  | null;

export interface DiscordFilter {
  type: "all" | "dms" | "guild" | "channel";
  guildId?: string;
  guildName?: string;
  channelId?: string;
  channelName?: string;
  matrixRoomId?: string;
}

export interface SlackFilter {
  type: "all" | "dms" | "workspace" | "channel";
  workspaceId?: string;
  workspaceName?: string;
  channelId?: string;
  channelName?: string;
  matrixRoomId?: string;
}

export interface PendingAgentAction {
  id: string;
  type: "reply" | "archive" | "label" | "forward" | "schedule";
  title: string;
  description?: string;
  conversationId?: string;
  createdAt: Date;
}

// ============================================
// State Interface
// ============================================

interface AppState {
  // Navigation
  activeView: ActiveView;
  selectedChannel: string;
  selectedConversation: string | null;
  discordFilter: DiscordFilter | null;
  slackFilter: SlackFilter | null;
  mobileTab: MobileTab;

  // UI Panels
  priorityPanelOpen: boolean;
  contactsPanelOpen: boolean;

  // Modals (single active modal pattern)
  activeModal: ActiveModal;
  modalData: Record<string, unknown>;

  // Agent State
  agentActive: boolean;
  agentProcessing: boolean;
  pendingActions: PendingAgentAction[];

  // View Preferences
  ambientMode: AmbientMode;

  // Sidebar
  sidebarCollapsed: boolean;

  // Channel Connection Status (cached)
  channelConnected: Record<string, boolean>;
  channelCounts: Record<string, number>;
}

// ============================================
// Actions Interface
// ============================================

interface AppActions {
  // Navigation
  setActiveView: (view: ActiveView) => void;
  selectChannel: (
    channelId: string,
    filter?: DiscordFilter | SlackFilter,
  ) => void;
  selectConversation: (id: string | null) => void;
  navigateToConversation: (channelId: string, conversationId: string) => void;
  setMobileTab: (tab: MobileTab) => void;

  // UI Panels
  togglePriorityPanel: () => void;
  toggleContactsPanel: () => void;
  closePanels: () => void;

  // Modals
  openModal: (modal: ActiveModal, data?: Record<string, unknown>) => void;
  closeModal: () => void;

  // Agent
  setAgentActive: (active: boolean) => void;
  setAgentProcessing: (processing: boolean) => void;
  addPendingAction: (
    action: Omit<PendingAgentAction, "id" | "createdAt">,
  ) => void;
  removePendingAction: (id: string) => void;
  clearPendingActions: () => void;

  // View Preferences
  setAmbientMode: (mode: AmbientMode) => void;

  // Sidebar
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;

  // Channel Status
  setChannelConnected: (channelId: string, connected: boolean) => void;
  setChannelCount: (channelId: string, count: number) => void;
  setChannelCounts: (counts: Record<string, number>) => void;

  // Bulk actions
  reset: () => void;
}

// ============================================
// Initial State
// ============================================

const initialState: AppState = {
  activeView: "inbox",
  selectedChannel: "all",
  selectedConversation: null,
  discordFilter: null,
  slackFilter: null,
  mobileTab: "inbox",
  priorityPanelOpen: false,
  contactsPanelOpen: false,
  activeModal: null,
  modalData: {},
  agentActive: false,
  agentProcessing: false,
  pendingActions: [],
  ambientMode: "none",
  sidebarCollapsed: false,
  channelConnected: {},
  channelCounts: {},
};

// ============================================
// Store
// ============================================

export const useAppStore = create<AppState & AppActions>()((set) => ({
  ...initialState,

  // Navigation
  setActiveView: (view) => set({ activeView: view }),

  selectChannel: (channelId, filter) =>
    set({
      selectedChannel: channelId,
      // Set appropriate filter based on channel type
      discordFilter:
        channelId === "discord" ? (filter as DiscordFilter) || null : null,
      slackFilter:
        channelId === "slack" ? (filter as SlackFilter) || null : null,
      selectedConversation: null, // Clear conversation when switching channels
      activeView: "inbox",
    }),

  selectConversation: (id) =>
    set({
      selectedConversation: id,
      activeView: id ? "conversation" : "inbox",
    }),

  navigateToConversation: (channelId, conversationId) =>
    set({
      selectedChannel: channelId,
      selectedConversation: conversationId,
      discordFilter:
        channelId === "discord" ? null : null,
      slackFilter:
        channelId === "slack" ? null : null,
      activeView: "conversation",
    }),

  setMobileTab: (tab) => {
    // Map mobile tabs to appropriate state
    switch (tab) {
      case "inbox":
        set({ mobileTab: tab, activeView: "inbox" });
        break;
      case "channels":
        set({ mobileTab: tab, activeModal: "integrations" });
        break;
      case "agent":
        // Toggle agent panel or show pending actions
        set({ mobileTab: tab });
        break;
      case "settings":
        set({ mobileTab: tab, activeModal: "settings" });
        break;
    }
  },

  // UI Panels
  togglePriorityPanel: () =>
    set((state) => ({
      priorityPanelOpen: !state.priorityPanelOpen,
      contactsPanelOpen: false, // Close other panel
    })),

  toggleContactsPanel: () =>
    set((state) => ({
      contactsPanelOpen: !state.contactsPanelOpen,
      priorityPanelOpen: false, // Close other panel
    })),

  closePanels: () =>
    set({
      priorityPanelOpen: false,
      contactsPanelOpen: false,
    }),

  // Modals
  openModal: (modal, data = {}) =>
    set({
      activeModal: modal,
      modalData: data,
    }),

  closeModal: () =>
    set({
      activeModal: null,
      modalData: {},
    }),

  // Agent
  setAgentActive: (active) => set({ agentActive: active }),

  setAgentProcessing: (processing) => set({ agentProcessing: processing }),

  addPendingAction: (action) =>
    set((state) => ({
      pendingActions: [
        ...state.pendingActions,
        {
          ...action,
          id: crypto.randomUUID(),
          createdAt: new Date(),
        },
      ],
      agentActive: true,
    })),

  removePendingAction: (id) =>
    set((state) => {
      const updated = state.pendingActions.filter((a) => a.id !== id);
      return {
        pendingActions: updated,
        agentActive: updated.length > 0,
      };
    }),

  clearPendingActions: () =>
    set({
      pendingActions: [],
      agentActive: false,
    }),

  // View Preferences
  setAmbientMode: (mode) => set({ ambientMode: mode }),

  // Sidebar
  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setSidebarCollapsed: (collapsed) => set({ sidebarCollapsed: collapsed }),

  // Channel Status
  setChannelConnected: (channelId, connected) =>
    set((state) => ({
      channelConnected: { ...state.channelConnected, [channelId]: connected },
    })),

  setChannelCount: (channelId, count) =>
    set((state) => ({
      channelCounts: { ...state.channelCounts, [channelId]: count },
    })),

  setChannelCounts: (counts) => set({ channelCounts: counts }),

  // Reset - IMPORTANT: Call on logout to clear all state
  reset: () => set(initialState),
}));

// ============================================
// Selectors (for optimized re-renders)
// ============================================
// IMPORTANT: Use useShallow for object selectors to prevent
// infinite re-render loops from new object references

// Primitive selectors (no useShallow needed)
export const useSelectedChannel = () => useAppStore((s) => s.selectedChannel);
export const useSelectedConversation = () =>
  useAppStore((s) => s.selectedConversation);
export const useActiveView = () => useAppStore((s) => s.activeView);
export const useActiveModal = () => useAppStore((s) => s.activeModal);
export const usePriorityPanelOpen = () =>
  useAppStore((s) => s.priorityPanelOpen);
export const useContactsPanelOpen = () =>
  useAppStore((s) => s.contactsPanelOpen);
export const useSidebarCollapsed = () =>
  useAppStore((s) => s.sidebarCollapsed);

// Object selectors (useShallow prevents re-renders from new references)
export const useAgentState = () =>
  useAppStore(
    useShallow((s) => ({
      active: s.agentActive,
      processing: s.agentProcessing,
      pendingActions: s.pendingActions,
    })),
  );

export const useChannelStatus = () =>
  useAppStore(
    useShallow((s) => ({
      connected: s.channelConnected,
      counts: s.channelCounts,
    })),
  );

// Navigation state selector for page component
export const useNavigationState = () =>
  useAppStore(
    useShallow((s) => ({
      selectedChannel: s.selectedChannel,
      selectedConversation: s.selectedConversation,
      discordFilter: s.discordFilter,
      slackFilter: s.slackFilter,
      channelCounts: s.channelCounts,
    })),
  );

// UI state selector for page component
export const useUIState = () =>
  useAppStore(
    useShallow((s) => ({
      priorityPanelOpen: s.priorityPanelOpen,
      contactsPanelOpen: s.contactsPanelOpen,
      activeModal: s.activeModal,
      mobileTab: s.mobileTab,
    })),
  );

// Actions selector (stable references, no useShallow needed)
export const useAppActions = () =>
  useAppStore(
    useShallow((s) => ({
      selectChannel: s.selectChannel,
      selectConversation: s.selectConversation,
      navigateToConversation: s.navigateToConversation,
      togglePriorityPanel: s.togglePriorityPanel,
      toggleContactsPanel: s.toggleContactsPanel,
      openModal: s.openModal,
      closeModal: s.closeModal,
      setChannelCounts: s.setChannelCounts,
      toggleSidebar: s.toggleSidebar,
      setSidebarCollapsed: s.setSidebarCollapsed,
      setMobileTab: s.setMobileTab,
      reset: s.reset,
    })),
  );
