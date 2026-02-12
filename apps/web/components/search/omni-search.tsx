"use client";

import React, { useEffect, useState, useMemo, useRef, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { cn, htmlToText } from "@/lib/utils";
import {
  CuteSearchIcon,
  CuteSparklesIcon,
  CuteBotIcon,
  CuteLoaderIcon,
  CuteCalendarIcon,
  CuteCalendarPlusIcon,
  CuteUsersIcon,
  CuteUserSearchIcon,
  CuteHashIcon,
  CuteChevronRightIcon,
  CuteSettingsIcon,
  CuteBarChartIcon,
  CuteUserIcon,
  CuteMailIcon,
  CuteInboxIcon,
  CuteFileTextIcon,
  CuteEyeIcon,
  CuteActivityIcon,
  CuteTrashIcon,
} from "@/components/icons/cute-icons";
import {
  CuteReplyIcon,
  CuteReplyAllIcon,
  CuteForwardIcon,
  CuteArchiveIcon,
  CuteMailOpenIcon,
  CuteTagIcon,
} from "@/components/icons/cute-icons-content";
import { CuteStarIcon } from "@/components/icons/cute-icons-status";
import type { IconComponent } from "@/components/icons/types";
import {
  GmailIcon,
  SlackIcon,
  DiscordIcon,
  IMessageIcon,
  WhatsAppIcon,
} from "@/components/icons/channel-icons";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
// Matrix disabled until bridge issues are resolved
// import { useMatrixCore } from '@/components/providers/matrix/core-provider'
import { useModifierSymbol } from "@/hooks/use-keyboard-navigation";
import { useInboxStore } from "@/stores/inbox-store";
import { useEmailStore } from "@/stores/email-store";
import { formatDistanceToNow } from "date-fns";
import { useDebounce } from "@/hooks/use-debounce";
import { useTranslation } from "@/lib/i18n/context";

// ============================================
// Types
// ============================================

interface SelectedEmail {
  id: string;
  conversationId?: string;
  subject?: string;
}

interface OmniSearchProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectConversation?: (conversationId: string) => void;
  onSelectChannel?: (channel: string) => void; // Switch to a specific channel
  onNavigateToConversation?: (channel: string, conversationId: string) => void;
  onAICommand?: (command: string, args: string) => Promise<string | null>;
  onOpenCalendar?: (view: "day" | "week") => void;
  onCreateEvent?: () => void;
  onOpenContacts?: () => void;
  onOpenSettings?: (tab?: string) => void;
  onNavigate?: (path: string) => void;
  onOpenHelp?: () => void;
  locale?: string;
  // Email-specific props (only shown when email is selected)
  selectedEmail?: SelectedEmail;
  onReply?: () => void;
  onReplyAll?: () => void;
  onForward?: () => void;
  onArchive?: () => void;
  onStar?: () => void;
  onDelete?: () => void;
  onMarkUnread?: () => void;
  onOpenLabel?: (labelId: string) => void;
  onAddLabel?: () => void;
}

interface CommandItem {
  id: string;
  title: string;
  description?: string;
  icon: IconComponent;
  action: () => void | Promise<void>;
  category: "ai" | "navigation" | "calendar" | "contacts" | "channels";
  keywords: string[];
  shortcut?: string;
}

interface SearchResult {
  id: string;
  type: "message" | "email" | "contact" | "conversation" | "calendar";
  title: string;
  subtitle?: string;
  content?: string;
  icon?: IconComponent;
  platform?: string;
  timestamp?: Date;
  avatar?: string;
  conversationId?: string;
  action?: () => void;
}

// ============================================
// AI Commands (translation keys)
// ============================================

const AI_COMMAND_KEYS = [
  {
    command: "prioritize",
    descriptionKey: "commands.ai.prioritize",
    icon: CuteSparklesIcon,
  },
  {
    command: "summarize",
    descriptionKey: "commands.ai.summarize",
    icon: CuteBotIcon,
  },
  {
    command: "actions",
    descriptionKey: "commands.ai.actions",
    icon: CuteInboxIcon,
  },
  { command: "reply", descriptionKey: "commands.ai.reply", icon: CuteMailIcon },
  {
    command: "star",
    descriptionKey: "commands.ai.star",
    icon: CuteSparklesIcon,
  },
  {
    command: "dashboard",
    descriptionKey: "commands.ai.dashboard",
    icon: CuteBarChartIcon,
  },
  {
    command: "snippets",
    descriptionKey: "commands.ai.snippets",
    icon: CuteFileTextIcon,
  },
  { command: "opens", descriptionKey: "commands.ai.opens", icon: CuteEyeIcon },
  {
    command: "activity",
    descriptionKey: "commands.ai.activity",
    icon: CuteActivityIcon,
  },
];

// Email Actions - shown when an email is selected
const EMAIL_ACTIONS = [
  { key: "r", command: "reply", label: "Reply", icon: CuteReplyIcon },
  {
    key: "a",
    command: "reply-all",
    label: "Reply All",
    icon: CuteReplyAllIcon,
  },
  { key: "f", command: "forward", label: "Forward", icon: CuteForwardIcon },
  { key: "e", command: "archive", label: "Archive", icon: CuteArchiveIcon },
  { key: "s", command: "star", label: "Star", icon: CuteStarIcon },
  { key: "d", command: "delete", label: "Delete", icon: CuteTrashIcon },
  {
    key: "m",
    command: "mark-unread",
    label: "Mark unread",
    icon: CuteMailOpenIcon,
  },
  { key: "l", command: "label", label: "Add label", icon: CuteTagIcon },
] as const;

// ============================================
// Component
// ============================================

export function OmniSearch({
  open,
  onOpenChange,
  onSelectConversation,
  onSelectChannel,
  onNavigateToConversation,
  onAICommand,
  onOpenCalendar,
  onCreateEvent,
  onOpenContacts,
  onOpenSettings,
  onNavigate,
  onOpenHelp,
  locale = "en",
  // Email-specific props
  selectedEmail,
  onReply,
  onReplyAll,
  onForward,
  onArchive,
  onStar,
  onDelete,
  onMarkUnread,
  onAddLabel,
}: OmniSearchProps) {
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 200);
  const [selectedIndex, setSelectedIndex] = useState(-1); // -1 = nothing selected until user navigates
  const [isProcessing, setIsProcessing] = useState(false);
  const [mode, setMode] = useState<"search" | "commands" | "ai" | "email">(
    "search",
  );
  const inputRef = React.useRef<HTMLInputElement>(null);
  const selectedRef = React.useRef<HTMLButtonElement>(null);

  const { cmd, alt } = useModifierSymbol();
  const { t } = useTranslation();
  // Matrix disabled until bridge issues are resolved
  // const { rooms, isConnected: matrixConnected } = useMatrixCore()
  const inboxMessages = useInboxStore((state) => state.messages);
  const gmailMessages = useEmailStore((s) => s.gmail.messages);

  // Gmail API search results (supplements local search with full DB results)
  const [gmailApiResults, setGmailApiResults] = useState<SearchResult[]>([]);
  const [gmailSearching, setGmailSearching] = useState(false);
  const gmailAbortRef = useRef<AbortController | null>(null);

  const fetchGmailResults = useCallback(
    async (query: string) => {
      gmailAbortRef.current?.abort();
      if (!query.trim()) {
        setGmailApiResults([]);
        setGmailSearching(false);
        return;
      }

      const controller = new AbortController();
      gmailAbortRef.current = controller;
      setGmailSearching(true);

      try {
        const res = await fetch(
          `/api/integrations/gmail/search?q=${encodeURIComponent(query)}&limit=10`,
          { signal: controller.signal },
        );
        if (!res.ok) throw new Error("Search failed");
        const data = await res.json();
        if (controller.signal.aborted) return;

        const results: SearchResult[] = (data.results || []).map(
          (r: {
            id: string;
            conversationId: string;
            from: string;
            subject: string;
            snippet: string;
            timestamp: string;
          }) => ({
            id: `gmail-api-${r.id}`,
            type: "email" as const,
            title: r.subject || "No Subject",
            subtitle: r.from || "Unknown",
            content: r.snippet || undefined,
            icon: GmailIcon,
            platform: "gmail",
            timestamp: new Date(r.timestamp),
            conversationId: r.conversationId,
          }),
        );
        setGmailApiResults(results);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setGmailApiResults([]);
      } finally {
        if (!controller.signal.aborted) setGmailSearching(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (mode === "search" && debouncedSearch.trim()) {
      fetchGmailResults(debouncedSearch);
    } else {
      setGmailApiResults([]);
      setGmailSearching(false);
    }
  }, [mode, debouncedSearch, fetchGmailResults]);

  // ============================================
  // Detect mode from input
  // ============================================
  useEffect(() => {
    const newMode = search.startsWith("/")
      ? "ai"
      : search.startsWith(">")
        ? "commands"
        : search.startsWith("@") && selectedEmail
          ? "email"
          : "search";

    // Always reset selection when mode changes or search changes
    setMode(newMode);
    setSelectedIndex(-1);

    // Return focus to input when search changes
    inputRef.current?.focus();
  }, [search, selectedEmail]);

  // ============================================
  // Navigation Commands
  // ============================================
  const navigationCommands = useMemo((): CommandItem[] => {
    const cmds: CommandItem[] = [];

    if (onNavigate) {
      cmds.push({
        id: "nav-status",
        title: t("commands.navigation.systemStatus"),
        description: t("commands.navigation.systemStatusDesc"),
        icon: CuteBarChartIcon,
        action: () => onNavigate(`/${locale}/status`),
        category: "navigation",
        keywords: ["status", "health", "services", "bridges"],
      });
    }

    if (onOpenSettings) {
      cmds.push({
        id: "nav-settings",
        title: t("commands.navigation.settings"),
        description: t("commands.navigation.settingsDesc"),
        icon: CuteSettingsIcon,
        action: () => onOpenSettings("preferences"),
        category: "navigation",
        keywords: ["settings", "preferences", "account", "configuration"],
      });
      cmds.push({
        id: "nav-profile",
        title: t("commands.navigation.profile"),
        description: t("commands.navigation.profileDesc"),
        icon: CuteUserIcon,
        action: () => onOpenSettings("profile"),
        category: "navigation",
        keywords: ["profile", "user", "account"],
      });
    }

    if (onOpenCalendar) {
      cmds.push({
        id: "cal-day",
        title: t("commands.navigation.todaysSchedule"),
        description: t("commands.navigation.todaysScheduleDesc"),
        icon: CuteCalendarIcon,
        action: () => onOpenCalendar("day"),
        category: "calendar",
        keywords: ["calendar", "today", "schedule", "day"],
        shortcut: `${alt}0`,
      });
      cmds.push({
        id: "cal-week",
        title: t("commands.navigation.weekView"),
        description: t("commands.navigation.weekViewDesc"),
        icon: CuteCalendarIcon,
        action: () => onOpenCalendar("week"),
        category: "calendar",
        keywords: ["calendar", "week", "schedule"],
        shortcut: `${alt}2`,
      });
    }

    if (onCreateEvent) {
      cmds.push({
        id: "cal-create",
        title: t("commands.navigation.newEvent"),
        description: t("commands.navigation.newEventDesc"),
        icon: CuteCalendarPlusIcon,
        action: () => onCreateEvent(),
        category: "calendar",
        keywords: ["event", "create", "meeting", "schedule", "new"],
        shortcut: `${alt}B`,
      });
    }

    if (onOpenContacts) {
      cmds.push({
        id: "contacts-view",
        title: t("commands.navigation.viewContacts"),
        description: t("commands.navigation.viewContactsDesc"),
        icon: CuteUsersIcon,
        action: () => onOpenContacts(),
        category: "contacts",
        keywords: ["contacts", "people", "directory"],
      });
      cmds.push({
        id: "contacts-search",
        title: t("commands.navigation.findContact"),
        description: t("commands.navigation.findContactDesc"),
        icon: CuteUserSearchIcon,
        action: () => onOpenContacts(),
        category: "contacts",
        keywords: ["find", "search", "person", "lookup"],
      });
    }

    if (onOpenHelp) {
      cmds.push({
        id: "nav-help",
        title: "Getting Started Guide",
        description: "Learn how to connect your messaging platforms",
        icon: CuteSparklesIcon,
        action: () => onOpenHelp(),
        category: "navigation",
        keywords: ["help", "guide", "onboarding", "getting started", "how to", "connect", "setup"],
      });
    }

    return cmds;
  }, [
    onNavigate,
    onOpenSettings,
    onOpenCalendar,
    onCreateEvent,
    onOpenContacts,
    onOpenHelp,
    locale,
    alt,
    t,
  ]);

  // ============================================
  // AI Command Items
  // ============================================
  const aiCommandItems = useMemo((): CommandItem[] => {
    return AI_COMMAND_KEYS.map((cmd) => ({
      id: `ai-${cmd.command}`,
      title: `/${cmd.command}`,
      description: t(cmd.descriptionKey),
      icon: cmd.icon,
      action: async () => {
        if (onAICommand) {
          setIsProcessing(true);
          try {
            await onAICommand(cmd.command, "");
            onOpenChange(false);
          } finally {
            setIsProcessing(false);
          }
        }
      },
      category: "ai" as const,
      keywords: [cmd.command],
    }));
  }, [onAICommand, onOpenChange, t]);

  // ============================================
  // Email Action Handlers
  // ============================================
  const emailActionHandlers = useMemo(
    () => ({
      reply: onReply,
      "reply-all": onReplyAll,
      forward: onForward,
      archive: onArchive,
      star: onStar,
      delete: onDelete,
      "mark-unread": onMarkUnread,
      label: onAddLabel,
    }),
    [
      onReply,
      onReplyAll,
      onForward,
      onArchive,
      onStar,
      onDelete,
      onMarkUnread,
      onAddLabel,
    ],
  );

  // Execute email action and close palette
  const executeEmailAction = React.useCallback(
    (command: string) => {
      const handler =
        emailActionHandlers[command as keyof typeof emailActionHandlers];
      if (handler) {
        handler();
        onOpenChange(false);
      }
    },
    [emailActionHandlers, onOpenChange],
  );

  // ============================================
  // Email Action Command Items
  // ============================================
  const emailActionItems = useMemo((): CommandItem[] => {
    if (!selectedEmail) return [];

    return EMAIL_ACTIONS.filter(
      (action) =>
        emailActionHandlers[action.command as keyof typeof emailActionHandlers],
    ).map((action) => ({
      id: `email-${action.command}`,
      title: action.label,
      description: `${action.label} this email`,
      icon: action.icon,
      action: () => executeEmailAction(action.command),
      category: "channels" as const, // Using 'channels' as a generic category
      keywords: [action.command, action.label.toLowerCase(), action.key],
      shortcut: action.key,
    }));
  }, [selectedEmail, emailActionHandlers, executeEmailAction]);

  // ============================================
  // Search Results
  // ============================================
  const searchResults = useMemo((): SearchResult[] => {
    if (mode !== "search" || !debouncedSearch.trim()) return [];

    const query = debouncedSearch.toLowerCase();
    const results: SearchResult[] = [];

    // Search emails from email store (Gmail data lives here, not inbox store)
    const emailResults = gmailMessages
      .filter(
        (m) =>
          m.subject?.toLowerCase().includes(query) ||
          m.content?.toLowerCase().includes(query) ||
          m.from?.name?.toLowerCase().includes(query) ||
          m.from?.email?.toLowerCase().includes(query),
      )
      .slice(0, 5)
      .map((m) => ({
        id: `email-${m.id}`,
        type: "email" as const,
        title: m.subject || "No Subject",
        subtitle: m.from?.name || m.from?.email || "Unknown",
        content: m.content ? htmlToText(m.content, 100) : undefined,
        icon: GmailIcon,
        platform: "gmail",
        timestamp: new Date(m.timestamp),
        conversationId: m.conversationId || m.id,
      }));

    results.push(...emailResults);

    // Search other messages (Discord, Slack, etc.) - excluding Matrix until bridge issues resolved
    const messageResults = inboxMessages
      .filter(
        (m) =>
          m.platform.toLowerCase() !== "gmail" &&
          m.platform.toLowerCase() !== "matrix",
      )
      .filter(
        (m) =>
          m.content?.toLowerCase().includes(query) ||
          m.from?.name?.toLowerCase().includes(query),
      )
      .slice(0, 5)
      .map((m) => ({
        id: `msg-${m.id}`,
        type: "message" as const,
        title: m.from?.name || "Unknown",
        subtitle: m.platform,
        content: m.content ? htmlToText(m.content, 100) : undefined,
        icon: getChannelIcon(m.platform),
        platform: m.platform.toLowerCase(),
        timestamp: new Date(m.timestamp),
        conversationId: m.id,
      }));

    results.push(...messageResults);

    // Merge Gmail API results (deep search), deduplicating by conversationId
    if (gmailApiResults.length > 0) {
      const existingConvIds = new Set(
        results
          .filter((r) => r.platform === "gmail")
          .map((r) => r.conversationId),
      );
      const newApiResults = gmailApiResults.filter(
        (r) => !existingConvIds.has(r.conversationId),
      );
      results.push(...newApiResults);
    }

    // Sort by timestamp (most recent first)
    return results.sort((a, b) => {
      if (a.timestamp && b.timestamp) {
        return b.timestamp.getTime() - a.timestamp.getTime();
      }
      return 0;
    });
  }, [mode, debouncedSearch, inboxMessages, gmailMessages, gmailApiResults]);

  // ============================================
  // Filtered Commands
  // ============================================
  const filteredCommands = useMemo((): CommandItem[] => {
    if (mode === "ai") {
      const query = search.slice(1).toLowerCase(); // Remove leading /
      if (!query) return aiCommandItems;
      return aiCommandItems.filter(
        (cmd) =>
          cmd.title.toLowerCase().includes(query) ||
          cmd.keywords.some((k) => k.includes(query)),
      );
    }

    if (mode === "commands") {
      const query = search.slice(1).toLowerCase(); // Remove leading >
      if (!query) return navigationCommands;
      return navigationCommands.filter(
        (cmd) =>
          cmd.title.toLowerCase().includes(query) ||
          cmd.description?.toLowerCase().includes(query) ||
          cmd.keywords.some((k) => k.includes(query)),
      );
    }

    if (mode === "email") {
      const query = search.slice(1).toLowerCase(); // Remove leading @
      if (!query) return emailActionItems;
      return emailActionItems.filter(
        (cmd) =>
          cmd.title.toLowerCase().includes(query) ||
          cmd.keywords.some((k) => k.includes(query)),
      );
    }

    return [];
  }, [mode, search, aiCommandItems, navigationCommands, emailActionItems]);

  // ============================================
  // All Items (for keyboard navigation)
  // ============================================
  const allItems = useMemo((): (SearchResult | CommandItem)[] => {
    if (mode === "search") {
      // If there's a search query, use search results
      if (debouncedSearch.trim()) {
        return searchResults as (SearchResult | CommandItem)[];
      }
      // Empty state: Quick Actions use normal tab/click, no arrow key navigation
      return [];
    }
    return filteredCommands as (SearchResult | CommandItem)[];
  }, [mode, debouncedSearch, searchResults, filteredCommands]);

  // ============================================
  // Keyboard Navigation
  // ============================================
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!open) return;

      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          // If nothing selected yet, start at 0; otherwise move down
          setSelectedIndex((prev) =>
            prev < 0 ? 0 : Math.min(prev + 1, allItems.length - 1),
          );
          break;
        case "ArrowUp":
          e.preventDefault();
          // If nothing selected yet, start at last item; otherwise move up
          setSelectedIndex((prev) =>
            prev < 0 ? allItems.length - 1 : Math.max(prev - 1, 0),
          );
          break;
        case "Enter":
          // If allItems is empty (Quick Actions mode), let native button behavior handle Enter
          if (allItems.length === 0) {
            return; // Don't prevent default - let focused button handle Enter naturally
          }
          e.preventDefault();
          // Use selectedIndex if set, otherwise default to first item
          const targetIndex = selectedIndex >= 0 ? selectedIndex : 0;
          if (allItems[targetIndex]) {
            const item = allItems[targetIndex];
            if ("action" in item && item.action) {
              item.action();
            } else if ("conversationId" in item && item.conversationId) {
              if ("platform" in item && item.platform && onNavigateToConversation) {
                onNavigateToConversation(item.platform, item.conversationId);
              } else {
                if ("platform" in item && item.platform && onSelectChannel) {
                  onSelectChannel(item.platform);
                }
                onSelectConversation?.(item.conversationId);
              }
              onOpenChange(false);
            }
          }
          break;
        case "Escape":
          e.preventDefault();
          onOpenChange(false);
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    open,
    allItems,
    selectedIndex,
    onSelectConversation,
    onSelectChannel,
    onNavigateToConversation,
    onOpenChange,
  ]);

  // ============================================
  // Auto-scroll selected item into view
  // ============================================
  useEffect(() => {
    if (selectedRef.current) {
      selectedRef.current.scrollIntoView({
        block: "nearest",
        behavior: "smooth",
      });
    }
  }, [selectedIndex]);

  // ============================================
  // Reset on open
  // ============================================
  useEffect(() => {
    if (open) {
      setSearch("");
      setSelectedIndex(-1); // No selection until user navigates
      setMode("search");
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  // ============================================
  // Render
  // ============================================
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="w-[95vw] max-w-2xl p-0 overflow-hidden mx-auto bg-background/70 backdrop-blur-2xl border-white/20 dark:border-white/10 shadow-2xl shadow-black/30"
        aria-label="Search and commands"
        hideCloseButton
      >
        <DialogTitle className="sr-only">{t("search.title")}</DialogTitle>
        <DialogDescription className="sr-only">
          {t("accessibility.searchAndCommands")}
        </DialogDescription>

        {/* Search Input */}
        <div className="flex items-center px-4 py-3 border-b border-white/10 dark:border-white/5">
          {mode === "ai" ? (
            <CuteBotIcon className="mr-3 h-5 w-5 text-primary flex-shrink-0" />
          ) : mode === "commands" ? (
            <CuteChevronRightIcon className="mr-3 h-5 w-5 text-amber-500 flex-shrink-0" />
          ) : mode === "email" ? (
            <CuteMailIcon className="mr-3 h-5 w-5 text-red-500 flex-shrink-0" />
          ) : (
            <CuteSearchIcon className="mr-3 h-5 w-5 text-muted-foreground flex-shrink-0" />
          )}
          <input
            ref={inputRef}
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onFocus={() => setSelectedIndex(-1)}
            placeholder={
              selectedEmail
                ? "Search... (/ for AI, > for commands, @ for email)"
                : "Search everything... (/ for AI, > for commands)"
            }
            className="flex-1 bg-transparent outline-none text-sm placeholder:text-muted-foreground/70"
          />
          {isProcessing && (
            <CuteLoaderIcon className="h-4 w-4 animate-spin text-primary ml-2" />
          )}
          <div className="hidden md:flex items-center gap-2 text-xs text-muted-foreground ml-4">
            <kbd className="px-1.5 py-0.5 bg-white/10 dark:bg-white/5 rounded text-[10px] font-mono border border-white/10">
              {cmd}K
            </kbd>
          </div>
        </div>

        {/* Mode Indicator */}
        {mode !== "search" && (
          <div className="px-4 py-2 bg-white/5 dark:bg-white/5 border-b border-white/10 dark:border-white/5 text-xs text-muted-foreground">
            {mode === "ai" ? (
              <span className="flex items-center gap-2">
                <CuteBotIcon className="h-3.5 w-3.5 text-primary" />
                <span>{t("search.modes.aiCommands")}</span>
                <span className="text-muted-foreground/60">
                  — {t("search.modes.aiCommandsHint")}
                </span>
              </span>
            ) : mode === "email" ? (
              <span className="flex items-center gap-2">
                <CuteMailIcon className="h-3.5 w-3.5 text-red-500" />
                <span>Email Actions</span>
                {selectedEmail?.subject && (
                  <span className="text-muted-foreground/60 truncate max-w-[200px]">
                    — {selectedEmail.subject}
                  </span>
                )}
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <CuteChevronRightIcon className="h-3.5 w-3.5 text-amber-500" />
                <span>{t("search.modes.navigationCommands")}</span>
                <span className="text-muted-foreground/60">
                  — {t("search.modes.navigationHint")}
                </span>
              </span>
            )}
          </div>
        )}

        {/* Results */}
        <ScrollArea className="max-h-[400px]">
          <div className="p-2">
            {/* Empty State */}
            {!search && mode === "search" && (
              <div className="p-4 space-y-4">
                {/* Email Actions - only shown when email is selected */}
                {selectedEmail && (
                  <div>
                    <div className="text-xs font-medium text-muted-foreground mb-2 px-2 flex items-center gap-2">
                      <CuteMailIcon className="h-3.5 w-3.5" />
                      <span>Email Actions</span>
                      {selectedEmail.subject && (
                        <span className="text-muted-foreground/60 truncate max-w-[200px]">
                          — {selectedEmail.subject}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2 px-2">
                      {EMAIL_ACTIONS.map((action) => {
                        const ActionIcon = action.icon;
                        const handler =
                          emailActionHandlers[
                            action.command as keyof typeof emailActionHandlers
                          ];
                        if (!handler) return null;
                        return (
                          <button
                            key={action.command}
                            type="button"
                            onClick={() => executeEmailAction(action.command)}
                            className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium bg-white/10 dark:bg-white/5 border border-white/15 dark:border-white/10 rounded-lg hover:border-red-500/60 hover:text-red-500 transition-all focus:outline-none focus:border-red-500/60 focus:text-red-500"
                          >
                            <ActionIcon className="h-3.5 w-3.5" />
                            {action.label}
                            <kbd className="ml-1 px-1 py-0.5 rounded bg-muted/80 text-muted-foreground font-mono text-[10px]">
                              {action.key}
                            </kbd>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Quick Actions */}
                <div>
                  <div className="text-xs font-medium text-muted-foreground mb-2 px-2">
                    {t("search.quickActions")}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {navigationCommands.slice(0, 4).map((cmd) => {
                      const CmdIcon = cmd.icon;
                      return (
                        <button
                          key={cmd.id}
                          type="button"
                          onClick={() => cmd.action()}
                          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-all hover:bg-muted/80 focus:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 active:scale-[0.98]"
                        >
                          <CmdIcon className="h-4 w-4 text-muted-foreground" />
                          <span className="text-sm">{cmd.title}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* AI Shortcuts */}
                <div>
                  <div className="text-xs font-medium text-muted-foreground mb-2 px-2">
                    {t("search.modes.aiCommands")}
                  </div>
                  <div className="flex flex-wrap gap-2 px-2">
                    {AI_COMMAND_KEYS.slice(0, 4).map((cmd) => (
                      <button
                        key={cmd.command}
                        type="button"
                        onClick={() => setSearch(`/${cmd.command}`)}
                        className="flex items-center gap-2 px-3 py-1.5 text-xs font-medium bg-white/10 dark:bg-white/5 border border-white/15 dark:border-white/10 rounded-lg hover:border-brand-400/60 hover:text-brand-400 transition-all focus:outline-none focus:border-brand-400/60 focus:text-brand-400"
                      >
                        <CuteBotIcon className="h-3.5 w-3.5" />/{cmd.command}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Tips */}
                <div className="px-2 pt-2 text-xs text-muted-foreground space-y-1">
                  <p>{t("search.tips.aiCommands")}</p>
                  <p>{t("search.tips.navigation")}</p>
                  <p>{t("search.tips.general")}</p>
                </div>
              </div>
            )}

            {/* Search Results */}
            {mode === "search" && searchResults.length > 0 && (
              <div className="space-y-1">
                {searchResults.map((result, index) => (
                  <SearchResultItem
                    key={result.id}
                    result={result}
                    isSelected={index === selectedIndex}
                    innerRef={index === selectedIndex ? selectedRef : undefined}
                    onClick={() => {
                      if (result.conversationId) {
                        if (result.platform && onNavigateToConversation) {
                          onNavigateToConversation(result.platform, result.conversationId);
                        } else {
                          if (result.platform && onSelectChannel) {
                            onSelectChannel(result.platform);
                          }
                          onSelectConversation?.(result.conversationId);
                        }
                        onOpenChange(false);
                      }
                    }}
                    query={debouncedSearch}
                  />
                ))}
              </div>
            )}

            {/* Gmail searching indicator */}
            {mode === "search" && gmailSearching && searchResults.length > 0 && (
              <div className="flex items-center gap-2 px-3 py-2 text-xs text-muted-foreground">
                <CuteLoaderIcon className="h-3 w-3 animate-spin" />
                Searching Gmail...
              </div>
            )}

            {/* Gmail searching (no local results yet) */}
            {mode === "search" && search && searchResults.length === 0 && gmailSearching && (
              <div className="py-12 text-center text-sm text-muted-foreground">
                <CuteLoaderIcon className="h-5 w-5 animate-spin mx-auto mb-2" />
                <p>Searching Gmail...</p>
              </div>
            )}

            {/* No Search Results */}
            {mode === "search" && search && searchResults.length === 0 && !gmailSearching && (
              <div className="py-12 text-center text-sm text-muted-foreground">
                <p>{t("search.noResultsFor", { query: search })}</p>
                <p className="mt-2 text-xs">
                  {t("search.tryAI", { command: "/prioritize" })}
                </p>
              </div>
            )}

            {/* Commands */}
            {(mode === "ai" || mode === "commands" || mode === "email") && (
              <div className="space-y-1">
                {filteredCommands.map((cmd, index) => (
                  <CommandResultItem
                    key={cmd.id}
                    command={cmd}
                    isSelected={index === selectedIndex}
                    innerRef={index === selectedIndex ? selectedRef : undefined}
                    onClick={() => cmd.action()}
                  />
                ))}
              </div>
            )}

            {/* No Commands */}
            {(mode === "ai" || mode === "commands" || mode === "email") &&
              filteredCommands.length === 0 && (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  {t("search.noMatchingCommands")}
                </div>
              )}
          </div>
        </ScrollArea>

        {/* Footer */}
        <div className="px-4 py-2 border-t border-white/10 dark:border-white/5 bg-white/5 dark:bg-white/3">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-4">
              <span className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 bg-white/10 dark:bg-white/5 border border-white/10 rounded text-[10px]">
                  ↑↓
                </kbd>
                {t("search.keyboard.navigate")}
              </span>
              <span className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 bg-white/10 dark:bg-white/5 border border-white/10 rounded text-[10px]">
                  ↵
                </kbd>
                {t("search.keyboard.select")}
              </span>
              <span className="flex items-center gap-1">
                <kbd className="px-1.5 py-0.5 bg-white/10 dark:bg-white/5 border border-white/10 rounded text-[10px]">
                  Esc
                </kbd>
                {t("search.keyboard.close")}
              </span>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ============================================
// Sub-components
// ============================================

function getChannelIcon(platform: string): IconComponent {
  switch (platform.toLowerCase()) {
    case "gmail":
      return GmailIcon as IconComponent;
    case "slack":
      return SlackIcon as IconComponent;
    case "discord":
      return DiscordIcon as IconComponent;
    case "imessage":
      return IMessageIcon as IconComponent;
    case "whatsapp":
      return WhatsAppIcon as IconComponent;
    default:
      return CuteHashIcon;
  }
}

interface SearchResultItemProps {
  result: SearchResult;
  isSelected: boolean;
  onClick: () => void;
  query: string;
  innerRef?: React.RefObject<HTMLButtonElement | null>;
}

function SearchResultItem({
  result,
  isSelected,
  onClick,
  query,
  innerRef,
}: SearchResultItemProps) {
  const Icon: IconComponent = result.icon || CuteHashIcon;

  const highlightMatch = (text: string) => {
    if (!query || !text) return text;
    try {
      const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const parts = text.split(new RegExp(`(${escaped})`, "gi"));
      return (
        <>
          {parts.map((part, i) =>
            part.toLowerCase() === query.toLowerCase() ? (
              <mark
                key={i}
                className="bg-yellow-200 dark:bg-yellow-900/50 text-inherit rounded-sm px-0.5"
              >
                {part}
              </mark>
            ) : (
              part
            ),
          )}
        </>
      );
    } catch {
      return text;
    }
  };

  return (
    <button
      ref={innerRef}
      type="button"
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-all",
        isSelected ? "bg-accent text-accent-foreground" : "hover:bg-accent/50",
      )}
    >
      {result.avatar ? (
        <Avatar size="sm">
          <AvatarImage src={result.avatar} alt={result.title || ""} />
          <AvatarFallback size="sm">
            <Icon className="h-4 w-4" />
          </AvatarFallback>
        </Avatar>
      ) : (
        <div
          className={cn(
            "h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0",
            result.type === "email"
              ? "bg-red-500/10 text-red-500"
              : result.type === "message"
                ? "bg-blue-500/10 text-blue-500"
                : "bg-muted",
          )}
        >
          <Icon className="h-4 w-4" />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium truncate">
            {highlightMatch(result.title)}
          </span>
          {result.platform && (
            <Badge
              variant="secondary"
              className="text-[10px] h-4 px-1.5 capitalize"
            >
              {result.platform}
            </Badge>
          )}
        </div>
        {result.subtitle && (
          <p className="text-xs text-muted-foreground truncate">
            {result.subtitle}
          </p>
        )}
        {result.content && (
          <p className="text-xs text-muted-foreground truncate mt-0.5">
            {highlightMatch(result.content)}
          </p>
        )}
      </div>
      {result.timestamp && (
        <span className="text-xs text-muted-foreground flex-shrink-0">
          {formatDistanceToNow(result.timestamp, { addSuffix: true })}
        </span>
      )}
      {isSelected && (
        <CuteSparklesIcon className="h-4 w-4 text-primary flex-shrink-0" />
      )}
    </button>
  );
}

interface CommandResultItemProps {
  command: CommandItem;
  isSelected: boolean;
  onClick: () => void;
  innerRef?: React.RefObject<HTMLButtonElement | null>;
}

function CommandResultItem({
  command,
  isSelected,
  onClick,
  innerRef,
}: CommandResultItemProps) {
  const Icon = command.icon;

  return (
    <button
      ref={innerRef}
      type="button"
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-3 px-3 py-3 rounded-lg text-left transition-all",
        isSelected ? "bg-accent text-accent-foreground" : "hover:bg-accent/50",
        command.category === "ai" && "border-l-2 border-primary/60 ml-1",
      )}
    >
      <div
        className={cn(
          "h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0",
          command.category === "ai"
            ? "bg-primary/10 text-primary"
            : command.category === "calendar"
              ? "bg-blue-500/10 text-blue-500"
              : command.category === "contacts"
                ? "bg-green-500/10 text-green-500"
                : "bg-muted",
        )}
      >
        <Icon className="h-4 w-4" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium">{command.title}</div>
        {command.description && (
          <p
            className={cn(
              "text-xs",
              isSelected
                ? "text-accent-foreground/70"
                : "text-muted-foreground",
            )}
          >
            {command.description}
          </p>
        )}
      </div>
      {command.shortcut && (
        <kbd className="px-2 py-1 bg-muted rounded text-[10px] font-mono text-muted-foreground flex-shrink-0">
          {command.shortcut}
        </kbd>
      )}
      {isSelected && (
        <CuteChevronRightIcon className="h-4 w-4 text-muted-foreground flex-shrink-0" />
      )}
    </button>
  );
}
