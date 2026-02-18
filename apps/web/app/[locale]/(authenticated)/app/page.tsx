"use client";

import React from "react";
import { motion, AnimatePresence, LayoutGroup } from "framer-motion";
import { AppShell } from "@/components/layout/app-shell";
import {
  type DiscordFilter,
  type SlackFilter,
} from "@/components/sidebar/inbox-sidebar";
import { useMatrixBridges } from "@/components/providers/matrix/providers/matrix-bridges-provider";
import { EmailReaderConcept } from "@/components/email";
import { CalendarSidebar, CreateEventModal } from "@/components/calendar";
import { ContactsPanel } from "@/components/contacts";
import { CalendarModal } from "@/components/header/calendar-modal";
import { ContactsModal } from "@/components/header/contacts-modal";
import { OmniSearch } from "@/components/search/omni-search";
import { SettingsModal } from "@/components/settings/settings-modal";
import { IntegrationsModal } from "@/components/integrations/integrations-modal";
import { OnboardingGuide } from "@/components/onboarding/onboarding-guide";
import { SnippetsPanel } from "@/components/snippets/snippets-panel";
import { RecentOpens } from "@/components/inbox/recent-opens";
import { AgentActivityFeed } from "@/components/agent/activity/agent-activity-feed";
import { useKeyboardNavigation } from "@/hooks/use-keyboard-navigation";
import { useAI } from "@/hooks/use-ai";
import { useInboxStore } from "@/stores/inbox-store";
import { ActionOverlay } from "@/components/inbox/action-overlay";
import { GenerativeDashboard } from "@/components/dashboard/generative-dashboard";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useTheme } from "next-themes";
import {
  useAmbientMode,
  ambientModeStyles,
} from "@/contexts/ambient-mode-context";
import { usePendingActions } from "@/hooks/use-pending-actions";
import { PriorityRadar } from "@/components/app/priority-radar";
import {
  useNavigationState,
  useUIState,
  useAppActions,
  useSidebarCollapsed,
} from "@/stores/app-store";
import { FaceTimeProvider } from "@/components/facetime";
import { useSidebarPreference } from "@/hooks/use-sidebar-preference";
import { useBackgroundSync } from "@/hooks/use-background-sync";
import { PersistentVoiceIndicator } from "@/components/discord";
import { useOAuthSync } from "@/hooks/use-oauth-sync";
import {
  useGmailThreads,
  type CachedThreadMessage,
  type CachedLabel,
} from "@/hooks/use-gmail-threads";
import { useEmailActions } from "@/hooks/use-email-actions";
import { useGmailData } from "@/hooks/use-gmail-data";
import { useEmailStore } from "@/stores/email-store";
import { useAICommands } from "@/hooks/use-ai-commands";
import {
  DiscordFilterPanel,
  SlackFilterPanel,
  InboxPanel,
  ConversationPanel,
} from "@/components/app-panels";

// Font imports for distinctive typography
import { JetBrains_Mono, Archivo } from "next/font/google";

const mono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
});

export default function Home() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const locale = (params?.locale as string) || "en";

  // ============================================
  // Background sync for Gmail & Contacts (every 60s)
  // ============================================
  useBackgroundSync({ interval: 60000, syncOnMount: true });

  // ============================================
  // Handle OAuth success - trigger sync after redirect
  // (Serverless functions kill background tasks after response)
  // ============================================
  useOAuthSync({ searchParams, router });

  // ============================================
  // App Store - Secure in-memory state (no localStorage)
  // Uses useShallow selectors to prevent re-render loops
  // ============================================
  const {
    selectedChannel,
    selectedConversation: storeSelectedConversation,
    discordFilter: storeDiscordFilter,
    slackFilter: storeSlackFilter,
    channelCounts,
  } = useNavigationState();

  const { priorityPanelOpen, contactsPanelOpen, activeModal, mobileTab } =
    useUIState();

  const {
    selectChannel,
    selectConversation,
    navigateToConversation,
    togglePriorityPanel,
    toggleContactsPanel,
    openModal,
    closeModal,
    setChannelCounts,
    toggleSidebar,
    setMobileTab,
  } = useAppActions();

  // Convert store null values to undefined for component compatibility
  const selectedConversation = storeSelectedConversation ?? undefined;
  const discordFilter = (storeDiscordFilter ?? undefined) as
    | DiscordFilter
    | undefined;
  const slackFilter = (storeSlackFilter ?? undefined) as
    | SlackFilter
    | undefined;
  const contactsOpen = contactsPanelOpen;

  // Derived modal states from activeModal
  const omniSearchOpen = activeModal === "command" || activeModal === "search";
  const settingsOpen = activeModal === "settings";
  const calendarOpen = activeModal === "calendar";
  const integrationsOpen = activeModal === "integrations";

  // Stable setter functions using React.useCallback
  const setOmniSearchOpen = React.useCallback(
    (open: boolean) => (open ? openModal("command") : closeModal()),
    [openModal, closeModal],
  );
  const setSettingsOpen = React.useCallback(
    (open: boolean) => (open ? openModal("settings") : closeModal()),
    [openModal, closeModal],
  );
  const setCalendarOpen = React.useCallback(
    (open: boolean) => (open ? openModal("calendar") : closeModal()),
    [openModal, closeModal],
  );
  const setContactsOpen = React.useCallback(
    (open: boolean) => {
      if (open !== contactsOpen) toggleContactsPanel();
    },
    [contactsOpen, toggleContactsPanel],
  );
  const setPriorityPanelOpen = React.useCallback(
    (open: boolean) => {
      if (open !== priorityPanelOpen) togglePriorityPanel();
    },
    [priorityPanelOpen, togglePriorityPanel],
  );

  // Legacy setter for component compatibility
  const setSelectedConversation = React.useCallback(
    (id: string | undefined) => selectConversation(id ?? null),
    [selectConversation],
  );

  // ============================================
  // Local UI State (not shared across components)
  // ============================================
  const [settingsTab, setSettingsTab] = React.useState<
    | "profile"
    | "channels"
    | "preferences"
    | "notifications"
    | "security"
    | "automation"
    | "agent"
  >("profile");
  const sidebarCollapsed = useSidebarCollapsed();
  useSidebarPreference();
  const [inboxCollapsed, setInboxCollapsed] = React.useState(false);
  const [conversationMaximized, setConversationMaximized] =
    React.useState(false);
  const [viewMode, setViewMode] = React.useState<
    "default" | "focus" | "command"
  >("default");
  const [soundEnabled] = React.useState(true);
  const [mounted, setMounted] = React.useState(false);
  const [calendarView, setCalendarView] = React.useState<"day" | "week">("day");
  const [createEventOpen, setCreateEventOpen] = React.useState(false);
  const [calendarRefreshKey, setCalendarRefreshKey] = React.useState(0);

  // Onboarding guide state (localStorage-backed)
  const [hasSeenOnboarding, setHasSeenOnboarding] = React.useState(() => {
    if (typeof window === "undefined") return true;
    return localStorage.getItem("appmeee_onboarding_seen") === "true";
  });
  const [onboardingOpen, setOnboardingOpen] = React.useState(false);

  // Modal states for peek card "View all" actions
  const [calendarModalOpen, setCalendarModalOpen] = React.useState(false);
  const [contactsModalOpen, setContactsModalOpen] = React.useState(false);
  const [snippetsPanelOpen, setSnippetsPanelOpen] = React.useState(false);
  const [recentOpensOpen, setRecentOpensOpen] = React.useState(false);
  const [agentActivityOpen, setAgentActivityOpen] = React.useState(false);

  // Escape key closes overlay panels
  React.useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (recentOpensOpen) setRecentOpensOpen(false);
        if (agentActivityOpen) setAgentActivityOpen(false);
      }
    };
    if (recentOpensOpen || agentActivityOpen) {
      window.addEventListener("keydown", handleEscape);
      return () => window.removeEventListener("keydown", handleEscape);
    }
  }, [recentOpensOpen, agentActivityOpen]);

  // Thread messages cache for email threading view
  // Maps conversationId -> array of all messages in thread
  const [threadMessagesCache, setThreadMessagesCache] = React.useState<
    Record<string, CachedThreadMessage[]>
  >({});

  // Labels cache for displaying conversation labels
  // Maps conversationId -> array of labels
  const [labelsCache, setLabelsCache] = React.useState<
    Record<string, CachedLabel[]>
  >({});

  // Mobile detection for responsive layout
  const [isMobile, setIsMobile] = React.useState(false);
  React.useEffect(() => {
    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  const { resolvedTheme } = useTheme();

  // Matrix bridge status for Discord and Slack connections
  const { bridgeStatuses } = useMatrixBridges();
  const discordStatus = bridgeStatuses["discord"];
  const isDiscordConnected = discordStatus?.connected ?? false;
  const slackStatus = bridgeStatuses["slack"];
  const isSlackConnected = slackStatus?.connected ?? false;
  const { mode: ambientMode } = useAmbientMode();
  const ambientStyles = ambientModeStyles[ambientMode];

  // Pending agent actions awaiting approval
  const {
    actions: pendingActions,
    batchApprove,
    batchReject,
  } = usePendingActions();

  // Get messaging stats from inbox store (messaging channels only)
  const inboxMessages = useInboxStore((state) => state.messages);

  // Gmail data pipeline (separate from messaging inbox)
  useGmailData();
  const gmailMessages = useEmailStore((s) => s.gmail.messages);

  // Transform Gmail messages into EmailThread format with thread caching
  const gmailEmailThreads = useGmailThreads({
    messages: gmailMessages,
    threadMessagesCache,
    labelsCache,
  });

  // Fetch full thread messages and labels when viewing a Gmail email
  React.useEffect(() => {
    if (selectedChannel !== "gmail" || !selectedConversation) return;
    const thread = gmailEmailThreads.find(
      (t) =>
        t.conversationId === selectedConversation ||
        t.id === selectedConversation,
    );
    if (!thread) return;
    const cacheKey = thread.threadId || thread.conversationId || thread.id;

    // Fetch thread messages live from Gmail API (not stored in DB)
    if (!threadMessagesCache[cacheKey]) {
      const threadId = thread.threadId || thread.conversationId || thread.id;
      fetch(
        `/api/integrations/gmail/threads/${encodeURIComponent(threadId)}/messages`,
      )
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.messages?.length > 0) {
            setThreadMessagesCache((prev) => ({
              ...prev,
              [cacheKey]: data.messages.map((m: any) => ({
                id: m.id,
                from: {
                  name: m.from.name,
                  email: m.from.email,
                  avatar: undefined,
                },
                to: m.to,
                cc: m.cc,
                htmlContent: m.htmlContent || undefined,
                content: m.content || undefined,
                timestamp: new Date(m.timestamp),
                isRead: m.isRead,
              })),
            }));
          }
        })
        .catch((err) => console.error("Error fetching thread:", err));
    }

    // Fetch labels if not cached (labels are stored in DB keyed by conversationId)
    if (!labelsCache[cacheKey] && thread.conversationId) {
      fetch(`/api/conversations/${thread.conversationId}/labels`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.labels) {
            setLabelsCache((prev) => ({
              ...prev,
              [cacheKey]: data.labels.map((l: any) => ({
                id: l.id,
                name: l.name,
                color: l.color,
                icon: l.icon || null,
              })),
            }));
          }
        })
        .catch((err) => console.error("Error fetching labels:", err));
    }
  }, [
    selectedChannel,
    selectedConversation,
    gmailEmailThreads,
    threadMessagesCache,
    labelsCache,
  ]);

  // Email action handlers (extracted to hook)
  const {
    handleStarEmail,
    handleArchiveEmail,
    handleDeleteEmail,
    handleMarkUnread,
    handleSendReply,
    handleSendNewEmail,
  } = useEmailActions();

  // Prevent hydration mismatch - only use theme after mount
  React.useEffect(() => setMounted(true), []);
  const isDark = mounted && resolvedTheme === "dark";

  // Handle ?conversation= and ?popout= query params (used by pop-out windows and deep links)
  const isPopout = searchParams?.get("popout") === "true";
  React.useEffect(() => {
    const conversationParam = searchParams?.get("conversation");
    if (conversationParam && !selectedConversation) {
      selectConversation(conversationParam);
    }
    if (isPopout) {
      setConversationMaximized(true);
      setInboxCollapsed(true);
    }
  }, [searchParams, selectedConversation, selectConversation, isPopout]);

  // Show onboarding guide on first visit (after brief delay for UI to render)
  React.useEffect(() => {
    if (!hasSeenOnboarding && mounted) {
      const timer = setTimeout(() => setOnboardingOpen(true), 1000);
      return () => clearTimeout(timer);
    }
  }, [hasSeenOnboarding, mounted]);

  // Handler for opening settings from OmniSearch
  const handleOpenSettings = React.useCallback((tab?: string) => {
    if (tab) {
      setSettingsTab(tab as typeof settingsTab);
    }
    setSettingsOpen(true);
  }, []);

  // Calendar handlers
  const handleOpenCalendar = React.useCallback(
    (view: "day" | "week") => {
      setCalendarView(view);
      setCalendarModalOpen(true);
      setOmniSearchOpen(false);
    },
    [setOmniSearchOpen],
  );

  const handleCreateEvent = React.useCallback(() => {
    setCreateEventOpen(true);
    setOmniSearchOpen(false);
  }, [setOmniSearchOpen]);

  // AI hook for Gemini-powered features
  const aiCallbacks = useAI();

  // AI commands handler (extracted to hook)
  const {
    handleAICommand,
    smartReplies,
    smartRepliesLoading,
    setSmartReplies,
    aiProcessing,
    aiProcessingLabel,
    agentInsight,
    dismissInsight,
    radarMode,
    setRadarMode,
    radarPriorities,
    radarActions,
    radarSummary,
  } = useAICommands({
    selectedChannel,
    selectedConversation,
    aiCallbacks,
    gmailEmailThreads,
    onSetPriorityPanelOpen: setPriorityPanelOpen,
    onSetSnippetsPanelOpen: setSnippetsPanelOpen,
    onSetRecentOpensOpen: setRecentOpensOpen,
    onSetAgentActivityOpen: setAgentActivityOpen,
  });

  // Play sound effect
  const playSound = (sound: "click" | "notification" | "success") => {
    if (!soundEnabled) return;
    console.log(`Playing sound: ${sound}`);
  };

  // Keyboard shortcuts
  useKeyboardNavigation([
    {
      key: "k",
      cmd: true,
      description: "Open command palette",
      action: () => setOmniSearchOpen(true),
    },
    {
      key: "f",
      cmd: true,
      description: "Open search",
      action: () => setOmniSearchOpen(true),
    },
    {
      key: "p",
      cmd: true,
      description: "Toggle priority panel",
      action: () => setPriorityPanelOpen(!priorityPanelOpen),
    },
    {
      key: "f",
      cmd: true,
      shift: true,
      description: "Toggle focus mode",
      action: () => setViewMode(viewMode === "focus" ? "default" : "focus"),
    },
    {
      key: "s",
      description: "Star/unstar conversation",
      action: () => {
        if (selectedConversation) {
          handleStarEmail(selectedConversation);
        }
      },
    },
  ]);

  return (
    <FaceTimeProvider>
      <TooltipProvider delayDuration={0}>
        <AppShell
          className={cn(
            mono.variable,
            archivo.variable,
            ambientStyles.container,
            ambientStyles.transition,
          )}
          selectedChannel={selectedChannel}
          channelCounts={channelCounts}
          sidebarCollapsed={isPopout || sidebarCollapsed}
          onToggleSidebar={toggleSidebar}
          agentActive={pendingActions.length > 0 || aiProcessing}
          agentProcessing={aiProcessing}
          agentProcessingLabel={aiProcessingLabel}
          agentInsight={agentInsight}
          pendingActions={pendingActions.map((a) => ({
            id: a.id,
            type: (a.action?.toLowerCase() || "reply") as
              | "reply"
              | "archive"
              | "label"
              | "forward"
              | "schedule",
            title: a.reasoning || `${a.action} action`,
            description: a.proposedContent || undefined,
          }))}
          mobileTab={mobileTab}
          onMobileTabChange={setMobileTab}
          onChannelSelect={(channelId) => selectChannel(channelId)}
          onSearchClick={() => setOmniSearchOpen(true)}
          onCommandPaletteClick={() => setOmniSearchOpen(true)}
          onSettingsClick={() => setSettingsOpen(true)}
          onAgentClick={() => setPriorityPanelOpen(!priorityPanelOpen)}
          onAgentReview={() => setPriorityPanelOpen(true)}
          onAgentApproveAll={async () => {
            // Approve all pending actions
            const ids = pendingActions.map((a) => a.id);
            await batchApprove(ids);
            toast.success(`Approved ${ids.length} actions`);
          }}
          onAgentDismiss={async () => {
            const ids = pendingActions.map((a) => a.id);
            await batchReject(ids, "Dismissed by user");
            toast.success(`Dismissed ${ids.length} actions`);
          }}
          onDismissInsight={dismissInsight}
          onOpenFullCalendar={() => setCalendarModalOpen(true)}
          onOpenFullContacts={() => setContactsModalOpen(true)}
          onOpenNotificationSettings={() => {
            setSettingsTab("notifications");
            setSettingsOpen(true);
          }}
          onSelectNotification={(notification) => {
            // Navigate to the conversation from the notification
            if (notification.conversationId) {
              setSelectedConversation(notification.conversationId);
            }
          }}
          onSelectContact={async (contact) => {
            // Handle contact selection - find and open their conversation
            const existingConvId = (contact.metadata as Record<string, unknown>)
              ?.selectedConversationId as string | undefined;
            if (existingConvId) {
              setSelectedConversation(existingConvId);
              return;
            }

            // Look up conversations for this contact
            try {
              const res = await fetch(
                `/api/contacts/conversations?contactId=${contact.id}`,
              );
              if (res.ok) {
                const data = await res.json();
                if (data.conversations?.length > 0) {
                  // Select the most recent conversation
                  setSelectedConversation(data.conversations[0].id);
                } else {
                  toast.info(
                    `No conversations found for ${contact.name || "this contact"}`,
                  );
                }
              }
            } catch (err) {
              console.error("Failed to find contact conversations:", err);
            }
          }}
        >
          {/* Priority Panel - Fixed overlay (outside LayoutGroup) */}
          <PriorityRadar
            isOpen={priorityPanelOpen}
            onClose={() => setPriorityPanelOpen(false)}
            isDark={isDark}
            mode={radarMode}
            onModeChange={setRadarMode}
            priorities={radarPriorities}
            actions={radarActions}
            summary={radarSummary}
            pendingActionsCount={pendingActions.length}
            onPriorityClick={(messageId) => {
              playSound("click");
              const msg = inboxMessages.find((m) => m.id === messageId);
              if (msg?.conversationId) {
                setSelectedConversation(msg.conversationId);
              }
            }}
            onAICommand={(command) => handleAICommand(command, "")}
          />

          <LayoutGroup>
            {/* Main Content Grid */}
            <motion.main
              layout="position"
              className="flex-1 h-full flex relative overflow-hidden"
            >
              {/* Gmail: Email inbox experience */}
              {selectedChannel === "gmail" ? (
                <EmailReaderConcept
                  className="flex-1"
                  emails={gmailEmailThreads}
                  selectedEmailId={selectedConversation}
                  onSelectEmail={selectConversation}
                  onStarEmail={handleStarEmail}
                  onArchiveEmail={handleArchiveEmail}
                  onDeleteEmail={handleDeleteEmail}
                  onMarkUnread={handleMarkUnread}
                  onSendReply={handleSendReply}
                  onSendNewEmail={handleSendNewEmail}
                  onAISmartReply={async () => handleAICommand("reply", "")}
                />
              ) : (
                <>
                  {/* Non-Gmail: Regular Inbox + Conversation View */}
                  {/* Mobile: Show inbox OR conversation, not both */}
                  {/* Desktop: Show both side by side */}

                  {/* Discord Server/Channel Filter Panel */}
                  {selectedChannel === "discord" && !isMobile && (
                    <DiscordFilterPanel
                      isDark={isDark}
                      isConnected={isDiscordConnected}
                      unreadCount={channelCounts["discord"] || 0}
                      selectedFilter={discordFilter}
                      onOpenIntegrations={() => openModal("integrations")}
                      onSelect={(filter) => selectChannel("discord", filter)}
                    />
                  )}

                  {/* Slack Workspace/Channel Filter Panel */}
                  {selectedChannel === "slack" && !isMobile && (
                    <SlackFilterPanel
                      isDark={isDark}
                      isConnected={isSlackConnected}
                      unreadCount={channelCounts["slack"] || 0}
                      selectedFilter={slackFilter}
                      onOpenIntegrations={() => openModal("integrations")}
                      onSelect={(filter) => selectChannel("slack", filter)}
                    />
                  )}

                  {/* Inbox Panel (with collapse/expand controls) */}
                  <InboxPanel
                    isDark={isDark}
                    isMobile={isMobile}
                    inboxCollapsed={inboxCollapsed}
                    conversationMaximized={conversationMaximized}
                    sidebarCollapsed={sidebarCollapsed}
                    viewMode={viewMode}
                    selectedConversation={selectedConversation}
                    selectedChannel={selectedChannel}
                    discordFilter={discordFilter}
                    onSetInboxCollapsed={setInboxCollapsed}
                    onSelectConversation={(id) => {
                      playSound("click");
                      setSelectedConversation(id);
                    }}
                    onChannelCountsChange={setChannelCounts}
                    onClearSmartReplies={() => setSmartReplies([])}
                    onSendEmailReply={async ({ threadId, body }) =>
                      handleSendReply({
                        emailId: threadId,
                        threadId,
                        platform: "gmail",
                        body,
                        mode: "reply",
                      })
                    }
                  />

                  {/* Conversation View — hidden in "All" expandable mode (unless pop-out) */}
                  {(selectedChannel !== "all" || isPopout) && (
                    <ConversationPanel
                      isMobile={isMobile}
                      conversationMaximized={conversationMaximized}
                      selectedConversation={selectedConversation}
                      smartReplies={smartReplies}
                      smartRepliesLoading={smartRepliesLoading}
                      onSetConversationMaximized={setConversationMaximized}
                      onSetSelectedConversation={setSelectedConversation}
                      onSmartReplyUsed={() => setSmartReplies([])}
                    />
                  )}
                </>
              )}
            </motion.main>

            {/* Contacts Panel */}
            <ContactsPanel
              isOpen={contactsOpen}
              onClose={() => setContactsOpen(false)}
              onSelectContact={async (contact) => {
                // Check if a specific conversation was already selected
                const existingConvId = (
                  contact.metadata as Record<string, unknown>
                )?.selectedConversationId as string | undefined;
                if (existingConvId) {
                  setSelectedConversation(existingConvId);
                  setContactsOpen(false);
                  return;
                }

                // Look up conversations for this contact
                try {
                  const res = await fetch(
                    `/api/contacts/conversations?contactId=${contact.id}`,
                  );
                  if (res.ok) {
                    const data = await res.json();
                    if (data.conversations?.length > 0) {
                      setSelectedConversation(data.conversations[0].id);
                      setContactsOpen(false);
                    } else {
                      toast.info(
                        `No conversations found for ${contact.name || "this contact"}`,
                      );
                    }
                  }
                } catch (err) {
                  console.error("Failed to find contact conversations:", err);
                }
              }}
            />

            {/* Calendar Sidebar */}
            <CalendarSidebar
              key={calendarRefreshKey}
              isOpen={calendarOpen}
              onClose={() => setCalendarOpen(false)}
              initialView={calendarView}
            />

            {/* AI Overlays */}
            <ActionOverlay />
            <GenerativeDashboard />

            {/* Unified Omni-Search (⌘K) */}
            <OmniSearch
              open={omniSearchOpen}
              onOpenChange={setOmniSearchOpen}
              onSelectConversation={(conversationId) => {
                setSelectedConversation(conversationId);
                setOmniSearchOpen(false);
              }}
              onSelectChannel={(channel) => selectChannel(channel)}
              onNavigateToConversation={(channel, conversationId) => {
                navigateToConversation(channel, conversationId);
                setOmniSearchOpen(false);
              }}
              onAICommand={handleAICommand}
              onOpenCalendar={handleOpenCalendar}
              onCreateEvent={handleCreateEvent}
              onOpenContacts={() => setContactsModalOpen(true)}
              onOpenSettings={handleOpenSettings}
              onOpenHelp={() => setOnboardingOpen(true)}
              onNavigate={(path) => router.push(path)}
              locale={locale}
              // Email-specific props (only when Gmail channel and email selected)
              selectedEmail={
                selectedChannel === "gmail" && selectedConversation
                  ? (() => {
                      const thread = gmailEmailThreads.find(
                        (t) =>
                          t.conversationId === selectedConversation ||
                          t.id === selectedConversation,
                      );
                      return thread
                        ? {
                            id: thread.id,
                            conversationId: thread.conversationId,
                            subject: thread.subject,
                          }
                        : undefined;
                    })()
                  : undefined
              }
              onReply={() => {
                toast.info("Press R in the email reader to reply");
              }}
              onReplyAll={() => {
                toast.info("Press A in the email reader to reply all");
              }}
              onForward={() => {
                toast.info("Press F in the email reader to forward");
              }}
              onArchive={() => {
                if (selectedConversation) {
                  handleArchiveEmail(selectedConversation);
                }
              }}
              onStar={() => {
                if (selectedConversation) {
                  handleStarEmail(selectedConversation);
                }
              }}
              onDelete={() => {
                if (selectedConversation) {
                  handleDeleteEmail(selectedConversation);
                }
              }}
              onMarkUnread={() => {
                if (selectedConversation) {
                  handleMarkUnread(selectedConversation);
                }
              }}
              onAddLabel={() => {
                toast.info("Press L in the email reader to add a label");
              }}
            />

            {/* Settings Modal */}
            <SettingsModal
              open={settingsOpen}
              onOpenChange={setSettingsOpen}
              initialTab={settingsTab}
            />

            {/* Integrations Modal */}
            <IntegrationsModal
              open={integrationsOpen}
              onOpenChange={(open) =>
                open ? openModal("integrations") : closeModal()
              }
              initialPlatform={
                selectedChannel === "slack"
                  ? "slack"
                  : selectedChannel === "discord"
                    ? "discord"
                    : undefined
              }
            />

            {/* Onboarding Guide */}
            <OnboardingGuide
              open={onboardingOpen}
              onOpenChange={setOnboardingOpen}
              onComplete={() => {
                setHasSeenOnboarding(true);
                localStorage.setItem("appmeee_onboarding_seen", "true");
              }}
            />

            {/* Create Event Modal */}
            <CreateEventModal
              isOpen={createEventOpen}
              onClose={() => setCreateEventOpen(false)}
              onEventCreated={() => {
                // Refresh calendar sidebar by incrementing key
                setCalendarRefreshKey((k) => k + 1);
              }}
            />

            {/* Calendar Modal - opened from peek card "View full calendar" */}
            <CalendarModal
              open={calendarModalOpen}
              onOpenChange={setCalendarModalOpen}
              initialView={calendarView}
              onCreateEvent={() => {
                setCalendarModalOpen(false);
                setCreateEventOpen(true);
              }}
            />

            {/* Contacts Modal - opened from peek card "View all contacts" */}
            <ContactsModal
              open={contactsModalOpen}
              onOpenChange={setContactsModalOpen}
              onSelectContact={async (contact) => {
                // Navigate to conversation with this contact
                const existingConvId = (
                  contact.metadata as Record<string, unknown>
                )?.selectedConversationId as string | undefined;
                if (existingConvId) {
                  setSelectedConversation(existingConvId);
                  setContactsModalOpen(false);
                  return;
                }

                // Look up conversations for this contact
                try {
                  const res = await fetch(
                    `/api/contacts/conversations?contactId=${contact.id}`,
                  );
                  if (res.ok) {
                    const data = await res.json();
                    if (data.conversations?.length > 0) {
                      setSelectedConversation(data.conversations[0].id);
                    } else {
                      toast.info(
                        `No conversations found for ${contact.name || "this contact"}`,
                      );
                    }
                  }
                } catch (err) {
                  console.error("Failed to find contact conversations:", err);
                }
                setContactsModalOpen(false);
              }}
            />

            {/* Snippets Panel - manage and insert text snippets */}
            <SnippetsPanel
              open={snippetsPanelOpen}
              onOpenChange={setSnippetsPanelOpen}
            />

            {/* Recent Opens Panel - track email opens */}
            <AnimatePresence>
              {recentOpensOpen && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
                  onClick={() => setRecentOpensOpen(false)}
                >
                  <motion.div
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.95, opacity: 0 }}
                    className="w-full max-w-md max-h-[80vh] bg-background rounded-xl shadow-2xl border overflow-hidden"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <RecentOpens
                      maxItems={15}
                      showHeader={true}
                      onViewConversation={(conversationId) => {
                        setSelectedConversation(conversationId);
                        setRecentOpensOpen(false);
                      }}
                    />
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Agent Activity Panel - view AI agent actions */}
            <AnimatePresence>
              {agentActivityOpen && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
                  onClick={() => setAgentActivityOpen(false)}
                >
                  <motion.div
                    initial={{ scale: 0.95, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0.95, opacity: 0 }}
                    className="w-full max-w-lg max-h-[80vh] bg-background rounded-xl shadow-2xl border overflow-hidden"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <AgentActivityFeed maxHeight="70vh" showFilters={true} />
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </LayoutGroup>

          {/* Persistent Voice Indicator - shows when in Discord voice call */}
          <PersistentVoiceIndicator />

          {/* Global Styles */}
          <style jsx global>{`
            :root {
              --font-archivo: ${archivo.style.fontFamily};
              --font-mono: ${mono.style.fontFamily};
            }

            /* Custom scrollbar */
            ::-webkit-scrollbar {
              width: 8px;
              height: 8px;
            }

            ::-webkit-scrollbar-track {
              background: transparent;
            }

            ::-webkit-scrollbar-thumb {
              background: rgb(55 65 81 / 0.5);
              border-radius: 4px;
            }

            ::-webkit-scrollbar-thumb:hover {
              background: rgb(55 65 81 / 0.8);
            }

            /* Focus styles */
            *:focus-visible {
              outline: 2px solid rgb(20 184 166 / 0.5);
              outline-offset: 2px;
              border-radius: 4px;
            }

            /* Animations */
            @keyframes float {
              0%,
              100% {
                transform: translateY(0);
              }
              50% {
                transform: translateY(-10px);
              }
            }

            .animate-float {
              animation: float 6s ease-in-out infinite;
            }
          `}</style>
        </AppShell>
      </TooltipProvider>
    </FaceTimeProvider>
  );
}
