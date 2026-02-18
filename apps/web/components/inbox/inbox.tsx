"use client";

import React, { useEffect, useMemo, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  isToday,
  isYesterday,
  isThisWeek,
  format,
  differenceInMinutes,
} from "date-fns";
import { usePerformance } from "@/hooks/use-performance";
import {
  isDecryptionError,
  sanitizeMessagePreview,
} from "@/lib/utils/message-sanitize";
import { isOverlayOpen } from "@/hooks/use-keyboard-shortcuts";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn, htmlToText } from "@/lib/utils";
import { designSystem as ds } from "@/lib/design-system";
import { toast } from "sonner";
import { useMatrixCore } from "@/components/providers/matrix/core-provider";
import { BRIDGE_BOTS } from "@/lib/matrix/client";
import { useMatrixBridges } from "@/components/providers/matrix/providers/matrix-bridges-provider";
import { useTranslation } from "@/lib/i18n";
import {
  CuteMessageIcon,
  CuteStarIcon,
  CuteArchiveIcon,
  CuteSparklesIcon,
  CuteBellIcon,
  CuteUsersIcon,
  CuteShoppingBagIcon,
  CuteHashIcon,
  CuteMailIcon,
  CuteMoreHorizontalIcon,
  CutePaperclipIcon,
  CuteFilterIcon,
  CuteChevronDownIcon,
  CuteAlertIcon,
  CuteInboxIcon,
  CuteCheckIcon,
  CuteFolderIcon,
  CuteSettingsIcon,
} from "@/components/icons/cute-icons";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  GmailIcon,
  SlackIcon,
  DiscordIcon,
  IMessageIcon,
  WhatsAppIcon,
  SignalIcon,
  TelegramIcon,
  LinkedInIcon,
  GoogleMessagesIcon,
  GoogleVoiceIcon,
  OutlookIcon,
  FacebookMessengerIcon,
  InstagramIcon,
} from "@/components/icons/channel-icons";
import { useInboxStore, type UnifiedMessage } from "@/stores/inbox-store";
import { useEmailStore, type EmailMessage } from "@/stores/email-store";
import {
  SplitInboxTabs,
  useSplitInbox,
} from "@/components/inbox/split-inbox-tabs";
import { SectionEditor } from "@/components/inbox/section-editor";
import { ExpandableMessageRow } from "@/components/inbox/expandable-message-row";
import { MissedItemsBriefing } from "@/components/inbox/missed-items-briefing";

// Translation function type for time formatting
type TimeTranslator = (
  key: string,
  params?: Record<string, string | number>,
) => string;

// Platform configuration with brand colors
const platformConfig = {
  discord: {
    icon: DiscordIcon,
    color: "#5865f2",
    label: "Discord",
  },
  slack: {
    icon: SlackIcon,
    color: "#4a154b",
    label: "Slack",
  },
  gmail: {
    icon: GmailIcon,
    color: "#ea4335",
    label: "Gmail",
  },
  imessage: {
    icon: IMessageIcon,
    color: "#34c759",
    label: "iMessage",
  },
  whatsapp: {
    icon: WhatsAppIcon,
    color: "#25d366",
    label: "WhatsApp",
  },
  signal: {
    icon: SignalIcon,
    color: "#3a76f0",
    label: "Signal",
  },
  telegram: {
    icon: TelegramIcon,
    color: "#26a5e4",
    label: "Telegram",
  },
  linkedin: {
    icon: LinkedInIcon,
    color: "#0077b5",
    label: "LinkedIn",
  },
  googlemessages: {
    icon: GoogleMessagesIcon,
    color: "#1a73e8",
    label: "Google Messages",
  },
  googlevoice: {
    icon: GoogleVoiceIcon,
    color: "#34a853",
    label: "Google Voice",
  },
  messenger: {
    icon: FacebookMessengerIcon,
    color: "#0084ff",
    label: "Messenger",
  },
  instagram: {
    icon: InstagramIcon,
    color: "#e4405f",
    label: "Instagram",
  },
  matrix: {
    icon: CuteMessageIcon,
    color: "#0dbd8b",
    label: "Matrix",
  },
  outlook: {
    icon: OutlookIcon,
    color: "#0078d4",
    label: "Outlook",
  },
};

// Smart category configuration
const categoryConfig = {
  important: {
    label: "Important",
    icon: CuteSparklesIcon,
    color: ds.colors.semantic.error.base,
  },
  updates: {
    label: "Updates",
    icon: CuteBellIcon,
    color: ds.colors.semantic.info.base,
  },
  social: {
    label: "Social",
    icon: CuteUsersIcon,
    color: ds.colors.semantic.success.base,
  },
  promotions: {
    label: "Promotions",
    icon: CuteShoppingBagIcon,
    color: ds.colors.semantic.warning.base,
  },
  forums: {
    label: "Forums",
    icon: CuteHashIcon,
    color: ds.colors.brand[500],
  },
};

// Alias for backwards compatibility - uses safe DOM-based HTML stripping from utils
const stripHtmlForPreview = htmlToText;

// Contextual time formatting with i18n support
function getContextualTime(date: Date | string, t: TimeTranslator): string {
  const d = new Date(date);
  const now = new Date();
  const minutes = differenceInMinutes(now, d);

  if (minutes < 1) return t("inbox.time.justNow");
  if (minutes < 5) return t("inbox.time.momentsAgo");
  if (minutes < 60) return t("inbox.time.minutesAgo", { count: minutes });

  if (isToday(d)) {
    const hours = Math.floor(minutes / 60);
    if (hours < 2) return t("inbox.time.hoursAgo", { count: hours });
    return format(d, "h:mm a");
  }

  if (isYesterday(d)) return t("inbox.time.yesterday");
  if (isThisWeek(d)) return format(d, "EEEE"); // Day name

  return format(d, "MMM d");
}

// Convert Matrix mxc:// URL to authenticated HTTP URL
function mxcToHttp(
  mxcUrl: string | undefined,
  accessToken?: string | null,
  homeserver: string = process.env.NEXT_PUBLIC_MATRIX_HOMESERVER_URL ||
    "https://matrix.appmeee.com",
): string | undefined {
  if (!mxcUrl || !mxcUrl.startsWith("mxc://")) return undefined;
  const parts = mxcUrl.replace("mxc://", "").split("/");
  if (parts.length < 2) return undefined;
  const [server, mediaId] = parts;
  const baseUrl = `${homeserver}/_matrix/client/v1/media/thumbnail/${server}/${mediaId}?width=80&height=80`;
  if (accessToken) {
    return `${baseUrl}&access_token=${encodeURIComponent(accessToken)}`;
  }
  return baseUrl;
}

// Check if a display name is valid (not empty, not just punctuation, not a bridge ID pattern)
function isValidDisplayName(name: string | undefined): boolean {
  if (!name) return false;
  const trimmed = name.trim();
  // Invalid if: empty, just punctuation/whitespace, or matches bridge ID pattern
  if (!trimmed || trimmed.length === 0) return false;
  // Just a period, dots, or other minimal punctuation
  if (/^[\s.,:;!?-]+$/.test(trimmed)) return false;
  // "Empty room" is a Matrix SDK fallback when no name is available
  if (trimmed.toLowerCase() === "empty room") return false;
  // Matches bridge user ID patterns like "@whatsapp_1234567890:server" or "whatsapp_1234567890"
  if (
    /^@?(discord|slack|whatsapp|signal|imessage|telegram|linkedin|gmessages|gvoice)_[\d:@]+/i.test(
      trimmed,
    )
  )
    return false;
  return true;
}

// Extract a fallback name from a Matrix user ID
// "@whatsapp_15551234567:appmeee.com" -> "+1 555 123 4567" (formatted phone)
// "@discord_123456789:appmeee.com" -> "User 123456789"
function extractFallbackNameFromUserId(userId: string): string {
  if (!userId) return "Unknown Contact";

  // Extract the local part before the server
  const localPart = userId.replace(/:.*$/, "").replace(/^@/, "");

  // Try to extract phone number from WhatsApp user ID
  const whatsappMatch = localPart.match(/^whatsapp_(\d+)$/i);
  if (whatsappMatch) {
    const phone = whatsappMatch[1];
    // Format as phone number if it looks like one (10+ digits)
    if (phone.length >= 10) {
      // Simple formatting: +X XXX XXX XXXX for US numbers
      if (phone.length === 11 && phone.startsWith("1")) {
        return `+1 ${phone.slice(1, 4)} ${phone.slice(4, 7)} ${phone.slice(7)}`;
      }
      // Generic international format
      return `+${phone.slice(0, phone.length - 10)} ${phone.slice(-10, -7)} ${phone.slice(-7, -4)} ${phone.slice(-4)}`;
    }
    return `+${phone}`;
  }

  // For other bridges, extract the ID portion
  const bridgeMatch = localPart.match(
    /^(discord|slack|signal|imessage|telegram)_(.+)$/i,
  );
  if (bridgeMatch) {
    const [, bridge, id] = bridgeMatch;
    // Try to decode any encoded characters (e.g., =40 for @)
    const decodedId = id
      .replace(/=40/g, "@")
      .replace(/=([0-9A-Fa-f]{2})/g, (_, hex) =>
        String.fromCharCode(parseInt(hex, 16)),
      );
    // If it looks like an email, return it
    if (decodedId.includes("@")) return decodedId;
    // Otherwise return a generic label
    return `${bridge.charAt(0).toUpperCase() + bridge.slice(1)} User`;
  }

  return "Unknown Contact";
}

// Replace Matrix puppet user IDs with display names in message content
// Converts "@discord_123456789:appmeee.com" to "@DisplayName" or "@User"
function replaceMentionsWithDisplayNames(
  text: string,
  room: {
    getMember?: (
      userId: string,
    ) => { name?: string; rawDisplayName?: string } | null;
  } | null,
): string {
  if (!text || !room) return text;

  // Match Matrix user IDs like @discord_123:server or @slack_456:server
  const mentionPattern =
    /@(discord|slack|whatsapp|signal|imessage|linkedin|gmessages|gvoice)_\d+:[a-z0-9.-]+/gi;

  return text.replace(mentionPattern, (match) => {
    const member = room.getMember?.(match);
    if (
      member?.name &&
      !member.name.match(
        /^@?(discord|slack|whatsapp|signal|linkedin|gmessages|gvoice)_\d+$/i,
      )
    ) {
      return `@${member.name}`;
    }
    if (
      member?.rawDisplayName &&
      !member.rawDisplayName.match(/^@?(discord|slack|whatsapp|signal)_\d+$/i)
    ) {
      return `@${member.rawDisplayName}`;
    }
    return "@User";
  });
}

// Discord filter for guild-specific filtering
interface DiscordFilter {
  type: "all" | "dms" | "guild" | "channel";
  guildId?: string;
  guildName?: string;
  channelId?: string;
  channelName?: string;
  matrixRoomId?: string;
}

interface InboxProps {
  onSelectConversation?: (id: string) => void;
  selectedId?: string;
  className?: string;
  selectedChannel?: string;
  discordFilter?: DiscordFilter;
  onChannelCountsChange?: (counts: Record<string, number>) => void;
  onSendEmailReply?: (params: { threadId: string; body: string }) => Promise<{ success: boolean; error?: string }>;
}

export const Inbox = React.memo(function Inbox({
  onSelectConversation,
  selectedId,
  className,
  selectedChannel = "all",
  discordFilter,
  onChannelCountsChange,
  onSendEmailReply,
}: InboxProps) {
  const { t } = useTranslation();
  const perf = usePerformance("Inbox");
  const {
    messages,
    isLoading: loading,
    setMessages,
    setLoading,
    updateMessage,
  } = useInboxStore();

  // Email store messages (for unified "All" view)
  const emailGmailMessages = useEmailStore((s) => s.gmail.messages);
  const emailOutlookMessages = useEmailStore((s) => s.outlook.messages);

  // Convert email messages to UnifiedMessage format for the "All" view
  const emailAsUnified = useMemo(() => {
    const convert = (msgs: EmailMessage[]): UnifiedMessage[] =>
      msgs.map((m) => ({
        id: m.id,
        conversationId: m.conversationId,
        platform: m.platform as UnifiedMessage["platform"],
        from: m.from,
        to: m.to,
        cc: m.cc,
        subject: m.subject,
        content: m.content,
        htmlContent: m.htmlContent,
        timestamp: m.timestamp,
        isRead: m.isRead,
        isStarred: m.isStarred,
        isArchived: m.isArchived,
        category: "important" as const,
        priority: (m.priority || 3) as UnifiedMessage["priority"],
        metadata: m.metadata as UnifiedMessage["metadata"],
      }));
    return [...convert(emailGmailMessages), ...convert(emailOutlookMessages)];
  }, [emailGmailMessages, emailOutlookMessages]);

  const [starredOnly, setStarredOnly] = React.useState(false);
  const [focusedIndex, setFocusedIndex] = React.useState(-1);
  const [activeFilter, setActiveFilter] = React.useState<
    "all" | "unread" | "priority" | "archived" | "bridges"
  >("all");
  const [hideEmpty, setHideEmpty] = React.useState(true); // Hide conversations with no messages by default

  // Expandable mode for "All" view — only one message expanded at a time
  const [expandedMessageId, setExpandedMessageId] = React.useState<
    string | null
  >(null);
  const isExpandableMode = selectedChannel === "all";

  // Split inbox tabs
  const {
    sections: inboxSections,
    activeSection,
    setActiveSection,
    fetchSections,
    reorderSections,
    toggleVisibility: toggleSectionVisibility,
    deleteSection,
  } = useSplitInbox();

  // Section editor state
  const [editingSection, setEditingSection] = React.useState<string | null>(null);
  const [showSectionEditor, setShowSectionEditor] = React.useState(false);

  // Track locally marked-as-read conversations (persisted to localStorage)
  const locallyReadIdsRef = React.useRef<Set<string>>(new Set());
  const readIdsInitialized = React.useRef(false);

  // Initialize read IDs from localStorage on mount
  React.useEffect(() => {
    if (readIdsInitialized.current) return;
    readIdsInitialized.current = true;
    try {
      const stored = localStorage.getItem("appmeee-read-message-ids");
      if (stored) {
        const parsed = JSON.parse(stored);
        // Only keep recent IDs (last 1000) to prevent localStorage bloat
        const recentIds = Array.isArray(parsed) ? parsed.slice(-1000) : [];
        locallyReadIdsRef.current = new Set(recentIds);
      }
    } catch {
      // Ignore errors
    }
  }, []);

  // Helper to persist read IDs to localStorage
  const persistReadIds = React.useCallback(() => {
    try {
      const ids = Array.from(locallyReadIdsRef.current).slice(-1000);
      localStorage.setItem("appmeee-read-message-ids", JSON.stringify(ids));
    } catch {
      // Ignore errors (quota exceeded, etc.)
    }
  }, []);

  // Get Matrix rooms and client for authenticated media access
  const {
    rooms,
    isConnected: matrixConnected,
    client: matrixClient,
    isLoading: matrixLoading,
    sendMessage,
  } = useMatrixCore();
  const accessToken = matrixClient?.getAccessToken?.();

  // Get bridge statuses to filter out rooms from disconnected bridges
  const { bridgeStatuses } = useMatrixBridges();

  useEffect(() => {
    fetchMessages();
    fetchSections();
  }, []);

  // Re-fetch when section tab changes
  useEffect(() => {
    if (activeSection) {
      fetchSectionConversations(activeSection);
    } else {
      fetchMessages();
    }
  }, [activeSection]);

  const fetchMessages = async () => {
    try {
      setLoading(true);

      // Auto-paginate through all DB conversations
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const conversations: any[] = [];
      let cursor: string | null = null;
      let pageCount = 0;

      const firstResponse = await perf.timeAsync(
        "fetch /api/conversations",
        "fetch",
        () => fetch("/api/conversations?limit=100"),
      );

      if (!firstResponse.ok) {
        throw new Error("Failed to fetch conversations");
      }

      const firstData = await firstResponse.json();
      conversations.push(...(firstData.conversations || []));
      cursor = firstData.pagination?.hasMore
        ? firstData.pagination.nextCursor
        : null;
      pageCount++;

      while (cursor) {
        const res = await fetch(
          `/api/conversations?limit=100&cursor=${encodeURIComponent(cursor)}`,
        );
        if (!res.ok) break;
        const data = await res.json();
        conversations.push(...(data.conversations || []));
        cursor = data.pagination?.hasMore
          ? data.pagination.nextCursor
          : null;
        pageCount++;
      }

      const endTransform = perf.startTiming(
        "transform conversations",
        "compute",
      );
      const unifiedMessages: UnifiedMessage[] = conversations.map(
        (conv: any) => {
          // Extract to/cc from metadata for email platforms
          const metadata = conv.metadata || {};
          const toField = metadata.to;
          const ccField = metadata.cc;

          // Parse comma-separated email strings into arrays
          const parseEmailList = (
            val: string | string[] | undefined,
          ): string[] | undefined => {
            if (!val) return undefined;
            if (Array.isArray(val)) return val;
            return val
              .split(",")
              .map((e: string) => e.trim())
              .filter(Boolean);
          };

          return {
            id: conv.id,
            conversationId: conv.id,
            platform: conv.channel?.toLowerCase() || "matrix",
            from: {
              name: conv.from || "Unknown",
              email: conv.email,
              avatar: conv.avatarUrl,
            },
            to: parseEmailList(toField), // Extract To recipients
            cc: parseEmailList(ccField), // Extract CC recipients
            subject: conv.subject,
            content: conv.preview || conv.subject || "No preview",
            htmlContent: conv.htmlContent || undefined,
            timestamp: new Date(conv.timestamp),
            isRead: !conv.unread,
            category: categorizeMessage(conv),
            priority: calculatePriority(conv),
            tags: extractTags(conv),
            isStarred: conv.isStarred ?? false,
            isArchived: conv.isArchived ?? false,
            aiCategory: conv.aiCategory || undefined,
            attachments: conv.attachments || 0,
            metadata: {
              ...conv.metadata,
              // Include externalId as threadId for Gmail (conversation's externalId = Gmail threadId)
              threadId: conv.externalId,
            },
          };
        },
      );
      endTransform();

      setMessages(unifiedMessages);
      perf.printReport();
    } catch (error) {
      console.error("Error fetching messages:", error);
      toast.error(t("errors.loadFailed"));
    } finally {
      setLoading(false);
    }
  };

  const fetchSectionConversations = async (sectionId: string) => {
    try {
      setLoading(true);
      const res = await fetch(
        `/api/inbox/sections/${sectionId}/conversations?limit=50`,
      );
      if (!res.ok) throw new Error("Failed to fetch section conversations");

      const data = await res.json();
      const conversations = data.conversations || [];

      const unifiedMessages: UnifiedMessage[] = conversations.map(
        (conv: any) => ({
          id: conv.id,
          conversationId: conv.id,
          platform: conv.channel?.type || "matrix",
          from: {
            name: conv.lastMessage?.from || conv.title || "Unknown",
          },
          subject: conv.title,
          content: conv.lastMessage?.content || "No preview",
          timestamp: new Date(conv.lastMessageAt || conv.lastMessage?.sentAt),
          isRead: conv.isRead,
          category: "updates" as const,
          priority: 3 as const,
          isStarred: conv.isStarred ?? false,
        }),
      );

      setMessages(unifiedMessages);
    } catch (error) {
      console.error("Error fetching section conversations:", error);
      toast.error(t("errors.loadFailed"));
    } finally {
      setLoading(false);
    }
  };

  // Build maps for category lookup (memoized for performance)
  const { categorySpaces, channelParents } = useMemo(() => {
    const categorySpaces = new Map<
      string,
      { name: string; guildName: string }
    >();
    const channelParents = new Map<string, string>();

    if (!rooms) return { categorySpaces, channelParents };

    // First pass: collect category spaces
    for (const room of rooms) {
      try {
        const createEvent = room.currentState?.getStateEvents?.(
          "m.room.create",
          "",
        );
        if (createEvent?.getContent?.()?.type !== "m.space") continue;

        const timeline = room.getLiveTimeline?.();
        const state = timeline?.getState?.("f");
        const bridgeEvents = [
          ...(state?.getStateEvents?.("m.bridge") || []),
          ...(state?.getStateEvents?.("uk.half-shot.bridge") || []),
        ];

        for (const event of bridgeEvents) {
          const content = event.getContent?.();
          if (
            content?.protocol?.id === "discordgo" &&
            content.network?.displayname
          ) {
            categorySpaces.set(room.roomId, {
              name:
                room.name || content.channel?.displayname || "Unknown Category",
              guildName: content.network.displayname,
            });
          }
        }
      } catch {
        // Skip
      }
    }

    // Second pass: collect channel parent relationships
    for (const room of rooms) {
      try {
        const parentEvents =
          room.currentState?.getStateEvents?.("m.space.parent") || [];
        for (const pe of parentEvents) {
          const parentId = pe.getStateKey?.();
          const content = pe.getContent?.();
          if (content?.via && parentId) {
            channelParents.set(room.roomId, parentId);
            break;
          }
        }
      } catch {
        // Skip
      }
    }

    return { categorySpaces, channelParents };
  }, [rooms]);

  // Helper to get bridge state from room (now includes category and channel info)
  const getBridgeState = (
    room: any,
  ): {
    bridgeType: string | null;
    guildId?: string;
    guildName?: string;
    categoryId?: string;
    categoryName?: string;
    channelName?: string; // For Slack channels
    workspaceName?: string; // For Slack workspace
  } => {
    try {
      const timeline = room.getLiveTimeline?.();
      const state = timeline?.getState?.("f");
      if (state) {
        const bridgeEvents = [
          ...(state.getStateEvents?.("m.bridge") || []),
          ...(state.getStateEvents?.("uk.half-shot.bridge") || []),
        ];
        for (const event of bridgeEvents) {
          const content = event.getContent?.();
          const protocolId = content?.protocol?.id?.toLowerCase() || "";

          // Extract guild/network info for Discord
          const networkId = content?.network?.id;
          const networkName =
            content?.network?.displayname || content?.network?.name;

          if (protocolId.includes("discord")) {
            // Look up category from parent space
            const parentRoomId = channelParents.get(room.roomId);
            const category = parentRoomId
              ? categorySpaces.get(parentRoomId)
              : undefined;
            const categoryId =
              category?.guildName === networkName ? parentRoomId : undefined;

            return {
              bridgeType: "Discord",
              guildId: networkId,
              guildName: networkName,
              categoryId,
              categoryName: category?.name,
            };
          }
          if (protocolId.includes("slack")) {
            // Extract Slack channel/workspace info
            const channelName =
              content?.channel?.displayname || content?.channel?.name;
            const workspaceName =
              content?.network?.displayname || content?.network?.name;
            return {
              bridgeType: "Slack",
              channelName: channelName, // e.g., "#social", "#general"
              workspaceName: workspaceName,
            };
          }
          if (protocolId.includes("whatsapp"))
            return { bridgeType: "WhatsApp" };
          if (protocolId.includes("signal")) return { bridgeType: "Signal" };
          if (protocolId.includes("telegram"))
            return { bridgeType: "Telegram" };
          if (protocolId.includes("imessage"))
            return { bridgeType: "iMessage" };
          if (protocolId.includes("linkedin"))
            return { bridgeType: "LinkedIn" };
          if (
            protocolId.includes("gmessages") ||
            protocolId.includes("googlemessages")
          )
            return { bridgeType: "Messages" };
          if (
            protocolId.includes("gvoice") ||
            protocolId.includes("googlevoice")
          )
            return { bridgeType: "Voice" };
          if (
            protocolId.includes("messenger") ||
            protocolId.includes("facebook")
          )
            return { bridgeType: "Messenger" };
          if (protocolId.includes("instagram"))
            return { bridgeType: "Instagram" };
        }
      }

      // Fallback: detect from room members
      const members = room.getJoinedMembers?.() || [];
      for (const member of members) {
        const userId = member.userId || "";
        if (userId.includes("@discordbot:") || userId.includes("@discord_"))
          return { bridgeType: "Discord" };
        if (userId.includes("@whatsappbot:") || userId.includes("@whatsapp_"))
          return { bridgeType: "WhatsApp" };
        if (userId.includes("@slackbot:") || userId.includes("@slack_"))
          return { bridgeType: "Slack" };
        if (userId.includes("@signalbot:") || userId.includes("@signal_"))
          return { bridgeType: "Signal" };
        if (userId.includes("@telegrambot:") || userId.includes("@telegram_"))
          return { bridgeType: "Telegram" };
        if (userId.includes("@imessagebot:") || userId.includes("@imessage_"))
          return { bridgeType: "iMessage" };
        if (userId.includes("@linkedinbot:") || userId.includes("@linkedin_"))
          return { bridgeType: "LinkedIn" };
        if (userId.includes("@gmessagesbot:") || userId.includes("@gmessages_"))
          return { bridgeType: "Messages" };
        if (userId.includes("@gvoicebot:") || userId.includes("@gvoice_"))
          return { bridgeType: "Voice" };
        if (userId.includes("@messengerbot:") || userId.includes("@messenger_") || userId.includes("@facebookbot:") || userId.includes("@facebook_"))
          return { bridgeType: "Messenger" };
        if (userId.includes("@instagrambot:") || userId.includes("@instagram_"))
          return { bridgeType: "Instagram" };
      }
    } catch {
      // Ignore errors
    }
    return { bridgeType: null };
  };

  // Create a lookup map for starred/archived state from database conversations
  // This allows Matrix SDK messages to inherit persisted user preferences
  const matrixRoomStateMap = useMemo(() => {
    const map = new Map<string, { isStarred: boolean; isArchived: boolean }>();
    for (const msg of messages) {
      const roomId = (msg.metadata as { matrixRoomId?: string })?.matrixRoomId;
      if (roomId) {
        map.set(roomId, {
          isStarred: msg.isStarred ?? false,
          isArchived: msg.isArchived ?? false,
        });
      }
    }
    return map;
  }, [messages]);

  // Convert Matrix rooms to messages
  const matrixMessages = useMemo(() => {
    if (!matrixConnected || !rooms) return [];

    return rooms
      .map((room: any) => {
        // Use proper Matrix SDK API to get timeline events
        const timeline = room.getLiveTimeline?.();
        const events = timeline?.getEvents?.() || [];

        // Filter for actual message events (not state events, reactions, etc.)
        // Look for m.room.message events from newest to oldest
        // Skip messages with decryption errors to find the last readable message
        let lastMessageEvent = null;
        for (let i = events.length - 1; i >= 0; i--) {
          const event = events[i];
          const eventType = event?.getType?.();
          const body = event?.getContent?.()?.body;

          // Skip if this event is a decryption failure
          if (event.isDecryptionFailure?.()) continue;

          // Skip if body contains decryption error text
          if (body && isDecryptionError(body)) continue;

          // Only consider message events that have a body
          if (eventType === "m.room.message" && body) {
            lastMessageEvent = event;
            break;
          }
          // Also handle decrypted messages (m.room.encrypted that was decrypted)
          if (eventType === "m.room.encrypted" && body) {
            lastMessageEvent = event;
            break;
          }
        }

        // Get message body and replace mentions with display names
        // Apply sanitization as a safety net for any errors that slip through
        let lastMessage =
          lastMessageEvent?.getContent?.()?.body || "No messages yet";
        if (lastMessage !== "No messages yet") {
          lastMessage = sanitizeMessagePreview(
            replaceMentionsWithDisplayNames(lastMessage, room),
          );
        }
        const timestamp =
          lastMessageEvent?.getDate?.() ||
          room.timeline?.[room.timeline?.length - 1]?.getDate?.() ||
          new Date();
        const roomAvatarMxc = room.getMxcAvatarUrl?.() || room.getAvatarUrl?.();
        const avatarUrl = mxcToHttp(roomAvatarMxc, accessToken);

        // Get bridge info including guild ID for Discord rooms
        const bridgeState = getBridgeState(room);
        const bridgeType = bridgeState.bridgeType;
        const tags: string[] = [];
        if (bridgeType) {
          tags.push(bridgeType);
        }

        let platform:
          | "discord"
          | "slack"
          | "imessage"
          | "whatsapp"
          | "signal"
          | "telegram"
          | "linkedin"
          | "googlemessages"
          | "googlevoice"
          | "messenger"
          | "instagram"
          | "matrix" = "matrix";
        if (bridgeType) {
          const bridgeLower = bridgeType.toLowerCase();
          if (bridgeLower === "discord") platform = "discord";
          else if (bridgeLower === "slack") platform = "slack";
          else if (bridgeLower === "whatsapp") platform = "whatsapp";
          else if (bridgeLower === "signal") platform = "signal";
          else if (bridgeLower === "telegram") platform = "telegram";
          else if (bridgeLower === "imessage") platform = "imessage";
          else if (bridgeLower === "linkedin") platform = "linkedin";
          else if (bridgeLower === "googlemessages")
            platform = "googlemessages";
          else if (bridgeLower === "googlevoice") platform = "googlevoice";
          else if (bridgeLower === "messenger") platform = "messenger";
          else if (bridgeLower === "instagram") platform = "instagram";
          // gmail/outlook handled by email store, not inbox
        }

        const messageId = `matrix:${room.roomId}`;
        // Check if locally marked as read
        const isLocallyRead = locallyReadIdsRef.current.has(messageId);

        // For bridged rooms, getUnreadNotificationCount() often returns 0 because
        // Matrix push rules don't apply to bridge messages.
        // Use a more robust approach: check if last message is from us or after our read marker
        let isMatrixRead = true;
        const notificationCount = room.getUnreadNotificationCount?.() || 0;

        if (notificationCount > 0) {
          // If notification count works, use it
          isMatrixRead = false;
        } else if (lastMessageEvent && bridgeType) {
          // For bridged rooms: check if last message is from someone else (not us)
          // Only mark as unread if the message is RECENT
          // IMPORTANT: getAge() returns time since event was RECEIVED in this session, not actual age
          // Use the actual message timestamp instead to determine real age
          const senderId = lastMessageEvent?.getSender?.() || "";
          const isOurMessage = senderId.startsWith("@appmeee_");

          // Calculate actual age from message timestamp vs current time
          const messageTimestamp = lastMessageEvent?.getDate?.();
          const actualAgeMs = messageTimestamp
            ? Date.now() - messageTimestamp.getTime()
            : Infinity;
          const ONE_HOUR_MS = 60 * 60 * 1000;

          // Only mark as potentially unread if:
          // 1. Last message is not from us
          // 2. Message was actually sent within the last hour (not just received)
          // Old conversations should default to "read" to avoid inflated counts
          if (!isOurMessage && actualAgeMs < ONE_HOUR_MS) {
            isMatrixRead = false;
          }
        }

        // Extract primary contact member and compute proper display name
        // Excludes bridge bots and our own user from the display
        let contactMemberId: string | undefined;
        let contactDisplayName: string | undefined;
        let otherContactCount = 0;
        let isBridgeBotOnly = false;
        let bridgeBotMember:
          | { userId: string; name?: string; rawDisplayName?: string }
          | undefined;
        try {
          const members = room.getJoinedMembers?.() || [];
          for (const member of members) {
            const userId = member.userId || "";
            // Track bridge bots for fallback (e.g., @linkedinbot:appmeee.com)
            if (userId.includes("bot:")) {
              bridgeBotMember = member;
              continue;
            }
            // Skip our own user (don't show in room name)
            if (userId.startsWith("@appmeee_")) continue;
            // Found a bridged contact
            if (
              userId.includes("@imessage_") ||
              userId.includes("@whatsapp_") ||
              userId.includes("@discord_") ||
              userId.includes("@slack_") ||
              userId.includes("@signal_") ||
              userId.includes("@telegram_") ||
              userId.includes("@linkedin_") ||
              userId.includes("@gmessages_") ||
              userId.includes("@gvoice_")
            ) {
              if (!contactMemberId) {
                contactMemberId = userId;
                // Use member's display name if valid, otherwise extract from userId
                // This handles cases where name is empty, just ".", or a bridge ID pattern
                const memberName = member.name || member.rawDisplayName;
                if (isValidDisplayName(memberName)) {
                  contactDisplayName = memberName;
                } else {
                  // Extract a meaningful fallback from the user ID (phone number, etc.)
                  contactDisplayName = extractFallbackNameFromUserId(userId);
                }
              } else {
                otherContactCount++;
              }
            }
          }
          // If no contact found but there's a bridge bot, this is a bridge management room
          if (!contactMemberId && bridgeBotMember) {
            isBridgeBotOnly = true;
            const botName =
              bridgeBotMember.name || bridgeBotMember.rawDisplayName;
            if (botName && isValidDisplayName(botName)) {
              contactDisplayName = botName;
            } else {
              // Use the raw userId (e.g., @linkedinbot:appmeee.com)
              contactDisplayName = bridgeBotMember.userId;
            }
          }
        } catch {
          // Ignore errors getting members
        }

        // Compute proper room name: prefer Slack channel name, then room name, then contact name
        // Start with room name, but validate it's meaningful (not just "." or empty)
        let displayName = isValidDisplayName(room.name)
          ? room.name
          : "Unknown Contact";

        // For Slack: Use channel name from bridge state if available
        if (bridgeType === "Slack" && bridgeState.channelName) {
          const slackChannel = bridgeState.channelName;
          displayName = slackChannel.startsWith("#")
            ? slackChannel
            : `#${slackChannel}`;
        } else if (
          contactDisplayName &&
          isValidDisplayName(contactDisplayName)
        ) {
          // For DMs or when no channel name: use contact display name
          displayName =
            otherContactCount > 0
              ? `${contactDisplayName} and ${otherContactCount} other${otherContactCount > 1 ? "s" : ""}`
              : contactDisplayName;
        } else if (contactMemberId) {
          // Fallback: extract meaningful name from user ID if we have a contact member
          displayName = extractFallbackNameFromUserId(contactMemberId);
          if (otherContactCount > 0) {
            displayName = `${displayName} and ${otherContactCount} other${otherContactCount > 1 ? "s" : ""}`;
          }
        } else if (displayName.includes("appmeee_")) {
          // SDK computed name includes user's ID - try to clean it up
          displayName = displayName
            .replace(/appmeee_[a-f0-9_]+\s*(and\s*)?/gi, "")
            .trim();
          if (
            !displayName ||
            displayName === "and" ||
            displayName.match(/^\d+\s*others?$/)
          ) {
            displayName = "Group Chat";
          }
        }

        return {
          id: messageId,
          conversationId: room.roomId,
          platform,
          from: {
            name: displayName,
            avatar: avatarUrl,
          },
          content: lastMessage,
          timestamp,
          isRead: isLocallyRead || isMatrixRead,
          category: "social" as const,
          priority: 3 as const,
          tags,
          isStarred: matrixRoomStateMap.get(room.roomId)?.isStarred ?? false,
          isArchived: matrixRoomStateMap.get(room.roomId)?.isArchived ?? false,
          attachments: 0,
          metadata: {
            matrixRoomId: room.roomId,
            bridgeType: bridgeType || undefined,
            guildId: bridgeState.guildId,
            guildName: bridgeState.guildName,
            categoryId: bridgeState.categoryId,
            categoryName: bridgeState.categoryName,
            contactMemberId, // For deduplication
            isBridgeBotOnly,
          },
        };
      })
      .filter((msg) => {
        // Filter out rooms from disconnected bridges
        const bridgeType = msg.metadata?.bridgeType?.toLowerCase();
        if (!bridgeType || bridgeType === "matrix") return true; // Keep pure Matrix rooms

        // Always keep bridge bot management rooms - they're needed for connecting
        if (msg.metadata?.isBridgeBotOnly) return true;

        // iMessage bridge status can't be checked from browser -
        // always show iMessage rooms since the desktop bridge manages them
        if (bridgeType === "imessage") return true;

        // Check if this bridge type is connected
        const status =
          bridgeStatuses[bridgeType as keyof typeof bridgeStatuses];
        if (status && status.connected) return true;

        // Bridge is disconnected or unknown - filter out
        console.log(
          `[Inbox Debug] Filtering out room from disconnected bridge: ${bridgeType}`,
        );
        return false;
      });
  }, [rooms, matrixConnected, accessToken, matrixRoomStateMap, bridgeStatuses]);

  // Merge all messages
  const allMessages = useMemo(() => {
    // Debug: Log room counts at each stage
    console.log(
      `[Inbox Debug] Matrix rooms from SDK: ${matrixMessages.length}`,
    );
    const platformBreakdown: Record<string, number> = {};
    for (const msg of matrixMessages) {
      platformBreakdown[msg.platform] =
        (platformBreakdown[msg.platform] || 0) + 1;
    }
    console.log(
      `[Inbox Debug] Platform breakdown (before dedup):`,
      platformBreakdown,
    );

    const liveMatrixRoomIds = new Set<string>();
    for (const msg of matrixMessages) {
      const roomId = msg.metadata?.matrixRoomId;
      if (roomId) {
        liveMatrixRoomIds.add(roomId);
      }
    }

    // Filter out all database messages that are Matrix-related (use live data only)
    const filteredDbMessages = messages.filter((msg) => {
      const roomId = (msg.metadata as { matrixRoomId?: string })?.matrixRoomId;
      if (roomId && liveMatrixRoomIds.has(roomId)) return false;
      if (msg.id.startsWith("matrix:") || roomId) return false;
      return true;
    });

    // Deduplicate Matrix rooms by contact member ID
    // Uses Matrix member ID as primary key, groups all rooms for same contact together
    // Priority: 1) has actual messages, 2) clean name (no bridge bot), 3) newer timestamp
    const contactToRoom = new Map<string, (typeof matrixMessages)[0]>();

    for (const msg of matrixMessages) {
      const name = msg.from?.name || "";
      const metadata = msg.metadata as
        | { contactMemberId?: string; matrixRoomId?: string; guildId?: string }
        | undefined;

      // Use Matrix member ID as primary key, falling back to room name patterns
      // IMPORTANT: Fall back to room ID to prevent merging different contacts with same generic name
      const memberId = metadata?.contactMemberId;
      const phoneMatch = name.match(/^\+?\d+/);
      const emailMatch = name.match(/^[\w.+-]+@[\w.-]+/);
      const roomId = metadata?.matrixRoomId || msg.id;

      // Server channels (rooms with guildId) should NOT be deduplicated by contact
      // They represent different conversations even if the same user is in multiple channels
      // Only DMs (no guildId) should be deduplicated by contactMemberId
      const isServerChannel = !!metadata?.guildId;

      // Don't deduplicate rooms with generic names like "Discord User" or "Unknown Contact"
      // These could be different people who just don't have display names yet
      const isGenericName =
        /^(Discord|Slack|WhatsApp|Signal|Matrix|Unknown)\s*(User|Contact)$/i.test(
          name,
        );

      // For server channels, always use roomId to keep them separate
      // For DMs, use contactMemberId to deduplicate same-contact conversations
      const contactId = isServerChannel
        ? roomId
        : memberId ||
          phoneMatch?.[0] ||
          emailMatch?.[0] ||
          (isGenericName ? roomId : name);

      // Skip bridge bot admin rooms (rooms with ONLY the bridge bot, no real contact)
      if (
        !memberId &&
        /^(imessage|whatsapp|discord|slack|signal|telegram|linkedin|googlemessages|googlevoice|messenger|instagram)\s*bridge\s*bot$/i.test(
          name,
        )
      ) {
        continue;
      }

      const existing = contactToRoom.get(contactId);
      if (!existing) {
        contactToRoom.set(contactId, msg);
      } else {
        // Check if rooms have actual messages (not "No messages yet")
        const existingHasMessages =
          existing.content !== "No messages yet" && existing.content?.trim();
        const currentHasMessages =
          msg.content !== "No messages yet" && msg.content?.trim();

        // Priority 1: Prefer room WITH actual messages
        if (currentHasMessages && !existingHasMessages) {
          contactToRoom.set(contactId, msg);
          continue;
        }
        if (existingHasMessages && !currentHasMessages) {
          // Existing has messages, current doesn't - keep existing
          continue;
        }

        // Priority 2: If both have messages (or both don't), prefer cleaner name
        const existingHasBridgeBot = /bridge\s*bot/i.test(
          existing.from?.name || "",
        );
        const currentHasBridgeBot = /bridge\s*bot/i.test(name);

        if (existingHasBridgeBot && !currentHasBridgeBot) {
          // Current is cleaner, use it
          contactToRoom.set(contactId, msg);
        } else if (!existingHasBridgeBot && currentHasBridgeBot) {
          // Existing is cleaner, keep it
        } else {
          // Priority 3: Both same type, prefer newer message
          const existingTime = new Date(existing.timestamp).getTime();
          const currentTime = new Date(msg.timestamp).getTime();
          if (currentTime > existingTime) {
            contactToRoom.set(contactId, msg);
          }
        }
      }
    }

    const deduplicatedMatrixMessages = Array.from(contactToRoom.values());

    // Debug: Log deduplication results
    console.log(
      `[Inbox Debug] After deduplication: ${deduplicatedMatrixMessages.length} unique contacts from ${matrixMessages.length} rooms`,
    );
    const dedupPlatformBreakdown: Record<string, number> = {};
    for (const msg of deduplicatedMatrixMessages) {
      dedupPlatformBreakdown[msg.platform] =
        (dedupPlatformBreakdown[msg.platform] || 0) + 1;
    }
    console.log(
      `[Inbox Debug] Platform breakdown (after dedup):`,
      dedupPlatformBreakdown,
    );

    const merged = [...filteredDbMessages, ...deduplicatedMatrixMessages, ...emailAsUnified];
    const uniqueIds = new Set<string>();

    return merged
      .filter((msg) => {
        if (uniqueIds.has(msg.id)) return false;
        uniqueIds.add(msg.id);
        return true;
      })
      .sort((a, b) => {
        // Sort by timestamp descending (most recent first)
        const timeA = new Date(a.timestamp).getTime();
        const timeB = new Date(b.timestamp).getTime();
        return timeB - timeA;
      });
  }, [messages, matrixMessages, emailAsUnified]);

  // Build O(1) lookup map for messages - prevents O(n) searches in callbacks
  // Used by toggleStar, toggleArchive, and other message operations
  const messageMap = useMemo(() => {
    const map = new Map<string, UnifiedMessage>();
    for (const msg of allMessages) {
      map.set(msg.id, msg);
    }
    return map;
  }, [allMessages]);

  // Update channel counts when messages change (including Matrix messages)
  useEffect(() => {
    if (onChannelCountsChange && allMessages.length > 0) {
      const counts: Record<string, number> = {};
      const platformStats: Record<string, { total: number; unread: number }> =
        {};
      allMessages.forEach((msg) => {
        // Track stats per platform
        if (!platformStats[msg.platform]) {
          platformStats[msg.platform] = { total: 0, unread: 0 };
        }
        platformStats[msg.platform].total++;

        if (!msg.isRead) {
          counts[msg.platform] = (counts[msg.platform] || 0) + 1;
          platformStats[msg.platform].unread++;
        }
      });
      console.log("[Inbox Unread Debug] Channel counts calculation:", {
        counts,
        platformStats,
      });
      onChannelCountsChange(counts);
    }
  }, [allMessages, onChannelCountsChange]);

  // Sync all messages (including Matrix) to the store so they're accessible app-wide
  useEffect(() => {
    if (allMessages.length > 0) {
      // Only update if there are Matrix messages not yet in the store
      const storeIds = new Set(messages.map((m) => m.id));
      const hasNewMessages = allMessages.some((m) => !storeIds.has(m.id));
      if (hasNewMessages) {
        setMessages(allMessages);
      }
    }
  }, [allMessages, messages, setMessages]);

  // Filter and sort messages
  const filteredMessages = useMemo(() => {
    let filtered = [...allMessages];

    // Hide empty conversations (no messages yet)
    if (hideEmpty) {
      filtered = filtered.filter((m) => {
        const content = m.content?.toLowerCase() || "";
        return content !== "no messages yet" && content !== "";
      });
    }

    // Bridge bot duplicates and admin rooms - only show in Matrix channel
    const bridgeBotPatterns = [
      /and\s+(imessage|whatsapp|discord|slack|signal|telegram|linkedin|googlemessages|googlevoice|messenger|instagram)\s*bridge/i,
      /^(imessage|whatsapp|discord|slack|signal|telegram|linkedin|googlemessages|googlevoice|messenger|instagram)\s*bridge\s*bot/i,
      /^@(discord|whatsapp|slack|signal|telegram|imessage|linkedin|googlemessages|googlevoice|messenger|instagram)bot:/i,
    ];
    const isBridgeBotRoom = (name: string) =>
      bridgeBotPatterns.some((pattern) => pattern.test(name));

    // If not viewing Matrix channel (and not in Bridges filter), filter out bridge bot rooms
    if (selectedChannel !== "matrix" && activeFilter !== "bridges") {
      filtered = filtered.filter((m) => {
        const meta = m.metadata as Record<string, unknown> | undefined;
        if (meta?.isBridgeBotOnly) return false;
        const name = m.from?.name || "";
        return !isBridgeBotRoom(name);
      });
    }

    // Channel filter
    if (selectedChannel === "starred") {
      filtered = filtered.filter((m) => m.isStarred);
    } else if (selectedChannel !== "all") {
      filtered = filtered.filter((m) => m.platform === selectedChannel);
    } else {
      // "All" view: exclude raw Matrix messages (bridge layer, not user-facing)
      filtered = filtered.filter((m) => m.platform !== "matrix");
    }

    // Discord guild filter - filter by specific server when selected
    if (
      selectedChannel === "discord" &&
      discordFilter?.type === "guild" &&
      discordFilter.guildId
    ) {
      filtered = filtered.filter((m) => {
        // Check metadata for guild ID (set by bridge sync)
        const meta = m.metadata as Record<string, unknown> | undefined;
        const msgGuildId = meta?.guildId || meta?.discord_guild_id;
        if (msgGuildId === discordFilter.guildId) return true;

        // Check metadata for guild name match (some rooms may not have ID but have name)
        const msgGuildName = meta?.guildName as string | undefined;
        if (discordFilter.guildName && msgGuildName === discordFilter.guildName)
          return true;

        // Also check room name for guild name match (fallback)
        if (discordFilter.guildName && m.from?.name) {
          // Discord bridged rooms often have format: "#channel (Server Name)" or "Server Name - #channel"
          const roomName = m.from.name;
          if (roomName.includes(discordFilter.guildName)) return true;
        }

        return false;
      });
    } else if (
      selectedChannel === "discord" &&
      discordFilter?.type === "channel" &&
      discordFilter.matrixRoomId
    ) {
      // Filter to only show messages from a specific channel
      filtered = filtered.filter((m) => {
        const meta = m.metadata as Record<string, unknown> | undefined;
        const msgRoomId = meta?.matrixRoomId as string | undefined;
        return msgRoomId === discordFilter.matrixRoomId;
      });
    } else if (selectedChannel === "discord" && discordFilter?.type === "dms") {
      // Filter to only show DMs (messages without a guild)
      filtered = filtered.filter((m) => {
        const meta = m.metadata as Record<string, unknown> | undefined;
        const msgGuildId = meta?.guildId || meta?.discord_guild_id;
        return !msgGuildId;
      });
    }

    // Starred filter
    if (starredOnly) {
      filtered = filtered.filter((m) => m.isStarred);
    }

    // Active filter (unread, priority, archived)
    switch (activeFilter) {
      case "unread":
        filtered = filtered.filter((m) => !m.isRead);
        break;
      case "priority":
        // Priority 1 = urgent, 2 = high
        filtered = filtered.filter((m) => m.priority <= 2);
        break;
      case "archived":
        filtered = filtered.filter((m) => m.isArchived);
        break;
      case "bridges": {
        const botRooms = [...allMessages].filter((m) => {
          const meta = m.metadata as Record<string, unknown> | undefined;
          if (meta?.isBridgeBotOnly) return true;
          const name = m.from?.name || "";
          return isBridgeBotRoom(name);
        });

        // Collect which bridge types already have rooms
        const existingBridgeTypes = new Set<string>();
        for (const room of botRooms) {
          const bt = (
            room.metadata as Record<string, unknown> | undefined
          )?.bridgeType;
          if (typeof bt === "string") existingBridgeTypes.add(bt.toLowerCase());
          // Also detect from room name as fallback
          const name = room.from?.name || "";
          for (const key of Object.keys(BRIDGE_BOTS)) {
            if (name.toLowerCase().includes(`@${key}bot:`)) {
              existingBridgeTypes.add(key);
            }
          }
        }

        // Bridge display names
        const bridgeDisplayNames: Record<string, string> = {
          whatsapp: "WhatsApp",
          discord: "Discord",
          slack: "Slack",
          signal: "Signal",
          imessage: "iMessage",
          googlemessages: "Messages",
          googlevoice: "Voice",
          linkedin: "LinkedIn",
          telegram: "Telegram",
          messenger: "Messenger",
          instagram: "Instagram",
        };

        // Add placeholder entries for bridges that don't have rooms yet
        const placeholders: typeof botRooms = [];
        for (const bridgeKey of Object.keys(BRIDGE_BOTS)) {
          if (!existingBridgeTypes.has(bridgeKey)) {
            const displayName = bridgeDisplayNames[bridgeKey] || bridgeKey;
            const status = bridgeStatuses[bridgeKey as keyof typeof bridgeStatuses];
            const statusText = status?.connected
              ? "Connected - no messages yet"
              : "Not connected";

            placeholders.push({
              id: `bridge-placeholder:${bridgeKey}`,
              conversationId: `bridge-placeholder:${bridgeKey}`,
              platform: bridgeKey as any,
              from: {
                name: BRIDGE_BOTS[bridgeKey as keyof typeof BRIDGE_BOTS],
                avatar: undefined,
              },
              content: statusText,
              timestamp: new Date(0),
              isRead: true,
              category: "social" as const,
              priority: 3 as const,
              tags: [displayName],
              isStarred: false,
              isArchived: false,
              attachments: 0,
              metadata: {
                bridgeType: displayName,
                isBridgeBotOnly: true,
              },
            });
          }
        }

        // Existing rooms first (sorted by timestamp), then placeholders (alphabetical)
        const sorted = botRooms.sort(
          (a, b) =>
            new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
        );
        placeholders.sort((a, b) => a.from.name.localeCompare(b.from.name));
        return [...sorted, ...placeholders];
      }
      case "all":
      default:
        // Exclude archived from "all" view
        filtered = filtered.filter((m) => !m.isArchived);
        break;
    }

    // Sort: unread first, then by timestamp (most recent first)
    return filtered.sort((a, b) => {
      // Unread messages come first
      if (!a.isRead && b.isRead) return -1;
      if (a.isRead && !b.isRead) return 1;

      // Within same read status, sort by timestamp (most recent first)
      const timeA = new Date(a.timestamp).getTime();
      const timeB = new Date(b.timestamp).getTime();
      return timeB - timeA;
    });
  }, [
    allMessages,
    selectedChannel,
    discordFilter,
    starredOnly,
    activeFilter,
    hideEmpty,
  ]);

  // Group messages by category when viewing a Discord guild
  const groupedByCategory = useMemo(() => {
    // Only group when viewing a specific Discord guild
    if (selectedChannel !== "discord" || discordFilter?.type !== "guild") {
      return null;
    }

    const groups: {
      categoryName: string;
      categoryId: string | null;
      messages: typeof filteredMessages;
    }[] = [];
    const categoryMap = new Map<string, typeof filteredMessages>();
    const categoryIds = new Map<string, string | null>();

    for (const msg of filteredMessages) {
      const meta = msg.metadata as Record<string, unknown> | undefined;
      const categoryName = (meta?.categoryName as string) || "Uncategorized";
      const categoryId = (meta?.categoryId as string) || null;

      if (!categoryMap.has(categoryName)) {
        categoryMap.set(categoryName, []);
        categoryIds.set(categoryName, categoryId);
      }
      categoryMap.get(categoryName)!.push(msg);
    }

    // Sort categories: Community first, Career second, Uncategorized last, others alphabetically
    const priorityOrder = ["Community", "Career"];
    const sortedNames = Array.from(categoryMap.keys()).sort((a, b) => {
      if (a === "Uncategorized") return 1;
      if (b === "Uncategorized") return -1;
      const aIdx = priorityOrder.indexOf(a);
      const bIdx = priorityOrder.indexOf(b);
      if (aIdx !== -1 && bIdx !== -1) return aIdx - bIdx;
      if (aIdx !== -1) return -1;
      if (bIdx !== -1) return 1;
      return a.localeCompare(b);
    });

    for (const name of sortedNames) {
      groups.push({
        categoryName: name,
        categoryId: categoryIds.get(name) || null,
        messages: categoryMap.get(name)!,
      });
    }

    return groups;
  }, [filteredMessages, selectedChannel, discordFilter]);

  // Toggle star
  const toggleStar = useCallback(
    async (messageId: string, e: React.MouseEvent | React.KeyboardEvent) => {
      e.stopPropagation();
      // O(1) lookup using messageMap (includes both database and Matrix SDK messages)
      const message = messageMap.get(messageId);
      const newStarred = !message?.isStarred;

      // Optimistic update
      updateMessage(messageId, { isStarred: newStarred });

      // Persist to database
      try {
        const res = await fetch(
          `/api/conversations/${encodeURIComponent(messageId)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ isStarred: newStarred }),
          },
        );
        if (!res.ok) {
          // Revert on error
          updateMessage(messageId, { isStarred: !newStarred });
          toast.error(t("inbox.starError"));
          return;
        }
        const data = await res.json();
        if (data.persisted === false) {
          // Matrix room not synced - star won't persist after refresh
          toast.info(t("inbox.starNotPersisted"));
        } else {
          toast.success(newStarred ? t("inbox.starred") : t("inbox.unstarred"));
        }
      } catch {
        // Revert on error
        updateMessage(messageId, { isStarred: !newStarred });
        toast.error(t("inbox.starError"));
      }
    },
    [messageMap, updateMessage, t],
  );

  // Toggle archive
  const toggleArchive = useCallback(
    async (messageId: string, e: React.MouseEvent | React.KeyboardEvent) => {
      e.stopPropagation();
      // O(1) lookup using messageMap (includes both database and Matrix SDK messages)
      const message = messageMap.get(messageId);
      const newArchived = !message?.isArchived;

      // Optimistic update
      updateMessage(messageId, { isArchived: newArchived });

      // Persist to database
      try {
        const res = await fetch(
          `/api/conversations/${encodeURIComponent(messageId)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ isArchived: newArchived }),
          },
        );
        if (!res.ok) {
          // Revert on error
          updateMessage(messageId, { isArchived: !newArchived });
          toast.error(t("inbox.archiveError"));
          return;
        }
        const data = await res.json();
        if (data.persisted === false) {
          // Matrix room not synced - archive won't persist after refresh
          toast.info(
            newArchived
              ? t("inbox.archivedNotPersisted")
              : t("inbox.unarchivedNotPersisted"),
          );
        } else {
          toast.success(
            newArchived ? t("inbox.archived") : t("inbox.unarchived"),
          );
        }
      } catch {
        // Revert on error
        updateMessage(messageId, { isArchived: !newArchived });
        toast.error(t("inbox.archiveError"));
      }
    },
    [messageMap, updateMessage, t],
  );

  // Mark as read
  const markAsRead = useCallback(
    (messageId: string, platform?: string) => {
      // Track locally and persist to localStorage
      locallyReadIdsRef.current.add(messageId);
      persistReadIds();
      updateMessage(messageId, { isRead: true });

      // For Gmail messages, sync read state with server (which syncs with Gmail API)
      // Matrix messages don't have a server-side read state to sync (handled by SDK)
      if (platform === "gmail" && !messageId.startsWith("matrix:")) {
        fetch(`/api/conversations/${messageId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isRead: true }),
        }).catch((err) => {
          console.error("[Gmail] Failed to sync read state:", err);
        });
      }
    },
    [updateMessage],
  );

  // Keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent, index: number, message: UnifiedMessage) => {
      // Don't process keyboard shortcuts when a modal/popover/menu is open
      if (isOverlayOpen()) return;

      // Don't process shortcuts when typing in an input or textarea (e.g. reply box)
      const target = e.target as HTMLElement;
      if (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target.isContentEditable
      ) {
        return;
      }

      switch (e.key) {
        case "Enter":
        case " ":
          e.preventDefault();
          markAsRead(message.id, message.platform);
          onSelectConversation?.(message.id);
          break;
        case "ArrowDown":
          e.preventDefault();
          setFocusedIndex(Math.min(index + 1, filteredMessages.length - 1));
          break;
        case "ArrowUp":
          e.preventDefault();
          setFocusedIndex(Math.max(index - 1, 0));
          break;
        case "s":
          e.preventDefault();
          toggleStar(message.id, e);
          break;
        case "e":
          e.preventDefault();
          toggleArchive(message.id, e);
          break;
      }
    },
    [
      filteredMessages.length,
      markAsRead,
      onSelectConversation,
      toggleStar,
      toggleArchive,
    ],
  );

  // Focus management with scroll into view
  useEffect(() => {
    if (focusedIndex >= 0) {
      const element = document.querySelector(
        `[data-message-index="${focusedIndex}"]`,
      ) as HTMLElement;
      if (element) {
        element.focus();
        // Scroll the focused item into view smoothly
        element.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
          inline: "nearest",
        });
      }
    }
  }, [focusedIndex]);

  // Inline reply handler — routes by platform
  const handleInlineReply = useCallback(
    async (
      messageId: string,
      body: string,
    ): Promise<{ success: boolean; error?: string }> => {
      const message = filteredMessages.find((m) => m.id === messageId);
      if (!message) return { success: false, error: "Message not found" };

      const metadata = message.metadata as Record<string, unknown> | undefined;

      if (message.platform === "gmail") {
        const threadId = metadata?.threadId as string | undefined;
        if (!threadId) return { success: false, error: "Missing thread ID" };
        if (!onSendEmailReply) return { success: false, error: "Email reply not available" };
        return onSendEmailReply({ threadId, body });
      }

      // All other platforms route through Matrix bridges
      const roomId = metadata?.matrixRoomId as string | undefined;
      if (!roomId) return { success: false, error: "Missing room ID" };
      if (!sendMessage) return { success: false, error: "Chat not connected" };

      try {
        await sendMessage(roomId, body);
        return { success: true };
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : "Failed to send";
        return { success: false, error: errMsg };
      }
    },
    [filteredMessages, onSendEmailReply, sendMessage],
  );

  // Unread count
  const unreadCount = filteredMessages.filter((m) => !m.isRead).length;

  return (
    <main
      id="main-content"
      className={cn(
        "flex flex-col h-full",
        "bg-background",
        className,
      )}
      aria-label={t("accessibility.messageInbox")}
    >
      {/* Header */}
      <header className="flex-shrink-0 border-b border-border/80">
        <div className="px-5 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h1 className="text-lg font-semibold tracking-tight text-foreground">
                {t("inbox.title")}
              </h1>
              {unreadCount > 0 && (
                <Badge
                  className="bg-brand-500/10 text-brand-600 dark:bg-brand-500/20 dark:text-brand-400
                             border-0 font-medium tabular-nums"
                  aria-label={`${unreadCount} ${t("common.unread")}`}
                >
                  {unreadCount} {t("common.unread")}
                </Badge>
              )}
            </div>

            <div className="flex items-center gap-2">
              {/* Filter Dropdown */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className={cn(
                      "gap-2 text-muted-foreground",
                      activeFilter !== "all" &&
                        "bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400",
                    )}
                  >
                    <CuteFilterIcon className="h-4 w-4" />
                    <span className="text-sm">
                      {activeFilter === "all" && t("inbox.filters.all")}
                      {activeFilter === "unread" && t("inbox.filters.unread")}
                      {activeFilter === "priority" &&
                        t("inbox.filters.priority")}
                      {activeFilter === "archived" &&
                        t("inbox.filters.archived")}
                      {activeFilter === "bridges" &&
                        t("inbox.filters.bridges")}
                    </span>
                    <CuteChevronDownIcon className="h-3 w-3 opacity-50" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem
                    onClick={() => setActiveFilter("all")}
                    className="gap-2"
                  >
                    <CuteInboxIcon className="h-4 w-4" />
                    {t("inbox.filters.all")}
                    {activeFilter === "all" && (
                      <CuteCheckIcon className="h-4 w-4 ml-auto" />
                    )}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setActiveFilter("unread")}
                    className="gap-2"
                  >
                    <CuteMailIcon className="h-4 w-4" />
                    {t("inbox.filters.unread")}
                    {activeFilter === "unread" && (
                      <CuteCheckIcon className="h-4 w-4 ml-auto" />
                    )}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setActiveFilter("priority")}
                    className="gap-2"
                  >
                    <CuteAlertIcon className="h-4 w-4" />
                    {t("inbox.filters.priority")}
                    {activeFilter === "priority" && (
                      <CuteCheckIcon className="h-4 w-4 ml-auto" />
                    )}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setActiveFilter("archived")}
                    className="gap-2"
                  >
                    <CuteArchiveIcon className="h-4 w-4" />
                    {t("inbox.filters.archived")}
                    {activeFilter === "archived" && (
                      <CuteCheckIcon className="h-4 w-4 ml-auto" />
                    )}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setActiveFilter("bridges")}
                    className="gap-2"
                  >
                    <CuteSettingsIcon className="h-4 w-4" />
                    {t("inbox.filters.bridges")}
                    {activeFilter === "bridges" && (
                      <CuteCheckIcon className="h-4 w-4 ml-auto" />
                    )}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setHideEmpty(!hideEmpty)}
                    className="gap-2"
                  >
                    <CuteMessageIcon className="h-4 w-4" />
                    {t("inbox.filters.hideEmpty")}
                    {hideEmpty && <CuteCheckIcon className="h-4 w-4 ml-auto" />}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {/* Starred Button */}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setStarredOnly(!starredOnly)}
                className={cn(
                  "gap-2 text-muted-foreground",
                  starredOnly &&
                    "bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-400",
                )}
                aria-pressed={starredOnly}
                aria-label={starredOnly ? t("common.all") : t("common.starred")}
              >
                <CuteStarIcon
                  className={cn("h-4 w-4", starredOnly && "fill-current")}
                />
                <span className="text-sm">{t("common.starred")}</span>
              </Button>
            </div>
          </div>
        </div>
      </header>

      {/* Split Inbox Tabs */}
      {inboxSections.length > 0 && (
        <SplitInboxTabs
          sections={inboxSections}
          activeSection={activeSection}
          onSectionChange={setActiveSection}
          onReorder={reorderSections}
          onToggleVisibility={toggleSectionVisibility}
          onDeleteSection={deleteSection}
          onEditSection={(id) => { setEditingSection(id); setShowSectionEditor(true); }}
          onAddSection={() => { setEditingSection(null); setShowSectionEditor(true); }}
        />
      )}

      {/* Message List */}
      <ScrollArea className="flex-1">
        {/* AI Briefing — only in expandable "All" view */}
        {isExpandableMode && (
          <MissedItemsBriefing
            unreadMessages={filteredMessages.filter((m) => !m.isRead)}
            onScrollToMessage={(messageId) => {
              setExpandedMessageId(messageId);
              const idx = filteredMessages.findIndex((m) => m.id === messageId);
              if (idx >= 0) {
                const el = document.querySelector(`[data-message-index="${idx}"]`);
                // Delay to let expand animation start
                setTimeout(() => el?.scrollIntoView({ behavior: "smooth", block: "center" }), 100);
              }
            }}
          />
        )}
        <div
          role="list"
          aria-label={t("accessibility.messageList")}
          className="divide-y divide-border"
        >
          <AnimatePresence mode="popLayout">
            {loading || matrixLoading ? (
              <div
                className="flex items-center justify-center py-16"
                role="status"
                aria-live="polite"
                aria-label={
                  matrixLoading
                    ? "Connecting to secure messaging server. Setting up end-to-end encryption."
                    : t("inbox.loadingMessages")
                }
              >
                <div className="flex flex-col items-center gap-3">
                  <div
                    className="h-8 w-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin"
                    aria-hidden="true"
                  />
                  <span className="text-sm text-muted-foreground">
                    {matrixLoading
                      ? "Connecting to secure messaging server..."
                      : t("inbox.loadingMessages")}
                  </span>
                  {matrixLoading && (
                    <span className="text-xs text-muted-foreground/60">
                      Setting up end-to-end encryption
                    </span>
                  )}
                </div>
              </div>
            ) : filteredMessages.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
                <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center mb-4">
                  <CuteMailIcon
                    className="h-7 w-7 text-muted-foreground"
                    aria-hidden="true"
                  />
                </div>
                <h2 className="text-base font-medium text-foreground mb-1">
                  {starredOnly ? t("inbox.emptyStarred") : t("inbox.empty")}
                </h2>
                <p className="text-sm text-muted-foreground max-w-xs">
                  {starredOnly
                    ? t("inbox.emptyStarredSubtitle")
                    : t("inbox.emptySubtitle")}
                </p>
              </div>
            ) : groupedByCategory ? (
              // Render grouped by category (Discord guild view)
              groupedByCategory.map((group) => {
                // Calculate starting index for this group
                let startIndex = 0;
                for (const g of groupedByCategory) {
                  if (g === group) break;
                  startIndex += g.messages.length;
                }

                return (
                  <div key={group.categoryName}>
                    {/* Category header */}
                    <div className="sticky top-0 z-10 px-5 py-2 bg-background/95 backdrop-blur-sm border-b border-border">
                      <div className="flex items-center gap-2">
                        <CuteFolderIcon className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-medium text-muted-foreground">
                          {group.categoryName}
                        </span>
                        <span className="text-xs text-muted-foreground/60">
                          ({group.messages.length})
                        </span>
                      </div>
                    </div>
                    {/* Category messages */}
                    {group.messages.map((message, i) => {
                      const globalIndex = startIndex + i;
                      return (
                        <MessageRow
                          key={message.id}
                          message={message}
                          index={globalIndex}
                          isSelected={selectedId === message.id}
                          isFocused={focusedIndex === globalIndex}
                          onSelect={() => {
                            console.log(
                              "[Inbox DEBUG] Selecting conversation:",
                              {
                                messageId: message.id,
                                conversationId: message.conversationId,
                                platform: message.platform,
                                from: message.from?.name,
                                metadata: message.metadata,
                              },
                            );
                            markAsRead(message.id, message.platform);
                            onSelectConversation?.(message.id);
                          }}
                          onStar={(e) => toggleStar(message.id, e)}
                          onArchive={(e) => toggleArchive(message.id, e)}
                          onKeyDown={(e) =>
                            handleKeyDown(e, globalIndex, message)
                          }
                          t={t}
                        />
                      );
                    })}
                  </div>
                );
              })
            ) : (
              // Render flat list (all other views)
              filteredMessages.map((message, index) =>
                isExpandableMode ? (
                  <ExpandableMessageRow
                    key={message.id}
                    message={message}
                    index={index}
                    isExpanded={expandedMessageId === message.id}
                    isFocused={focusedIndex === index}
                    onToggleExpand={() => {
                      const newId =
                        expandedMessageId === message.id ? null : message.id;
                      setExpandedMessageId(newId);
                      if (newId) {
                        markAsRead(message.id, message.platform);
                      }
                    }}
                    onStar={(e) => toggleStar(message.id, e)}
                    onArchive={(e) => toggleArchive(message.id, e)}
                    onSendReply={handleInlineReply}
                    onKeyDown={(e) => handleKeyDown(e, index, message)}
                    t={t}
                    getContextualTime={getContextualTime}
                  />
                ) : (
                <MessageRow
                  key={message.id}
                  message={message}
                  index={index}
                  isSelected={selectedId === message.id}
                  isFocused={focusedIndex === index}
                  onSelect={() => {
                    console.log("[Inbox DEBUG] Selecting conversation:", {
                      messageId: message.id,
                      conversationId: message.conversationId,
                      platform: message.platform,
                      from: message.from?.name,
                      metadata: message.metadata,
                    });
                    markAsRead(message.id, message.platform);
                    onSelectConversation?.(message.id);
                  }}
                  onStar={(e) => toggleStar(message.id, e)}
                  onArchive={(e) => toggleArchive(message.id, e)}
                  onKeyDown={(e) => handleKeyDown(e, index, message)}
                  t={t}
                />
              ))
            )}
          </AnimatePresence>
        </div>
      </ScrollArea>


      {/* Section Editor Modal */}
      <SectionEditor
        open={showSectionEditor}
        onClose={() => { setShowSectionEditor(false); setEditingSection(null); }}
        initialData={editingSection ? inboxSections.find((s) => s.id === editingSection) as any : undefined}
        onSave={async (data) => {
          try {
            if (data.id) {
              await fetch(`/api/inbox/sections/${data.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data),
              });
            } else {
              await fetch("/api/inbox/sections", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(data),
              });
            }
            setShowSectionEditor(false);
            setEditingSection(null);
            fetchSections();
          } catch {
            toast.error("Failed to save section");
          }
        }}
      />
    </main>
  );
});

// AI Priority Badge - displays priority from agent analysis
interface AgentAnalysis {
  priority?: {
    priority: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW" | "DEFER";
    score: number;
  };
  summary?: {
    summary: string;
    keyPoints?: string[];
  };
  analyzedAt?: string;
}

function AgentPriorityBadge({
  metadata,
}: {
  metadata?: Record<string, unknown>;
}) {
  const analysis = (metadata as { agentAnalysis?: AgentAnalysis })
    ?.agentAnalysis;
  if (!analysis?.priority) return null;

  const { priority, score } = analysis.priority;

  const config: Record<
    string,
    { bg: string; text: string; icon: React.ReactNode }
  > = {
    CRITICAL: {
      bg: "bg-red-100 dark:bg-red-900/30",
      text: "text-red-600 dark:text-red-400",
      icon: <CuteAlertIcon className="h-3 w-3" />,
    },
    HIGH: {
      bg: "bg-orange-100 dark:bg-orange-900/30",
      text: "text-orange-600 dark:text-orange-400",
      icon: <CuteAlertIcon className="h-3 w-3" />,
    },
    MEDIUM: {
      bg: "bg-yellow-100 dark:bg-yellow-900/30",
      text: "text-yellow-600 dark:text-yellow-400",
      icon: <CuteSparklesIcon className="h-3 w-3" />,
    },
    LOW: {
      bg: "bg-blue-100 dark:bg-blue-900/30",
      text: "text-blue-600 dark:text-blue-400",
      icon: <CuteSparklesIcon className="h-3 w-3" />,
    },
    DEFER: {
      bg: "bg-muted",
      text: "text-muted-foreground",
      icon: <CuteSparklesIcon className="h-3 w-3" />,
    },
  };

  const style = config[priority] || config.MEDIUM;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded",
        style.bg,
        style.text,
      )}
      title={`AI Priority: ${priority} (${score}%)`}
    >
      {style.icon}
      {priority}
    </span>
  );
}

// Individual message row component
interface MessageRowProps {
  message: UnifiedMessage;
  index: number;
  isSelected: boolean;
  isFocused: boolean;
  onSelect: () => void;
  onStar: (e: React.MouseEvent | React.KeyboardEvent) => void;
  onArchive: (e: React.MouseEvent | React.KeyboardEvent) => void;
  onKeyDown: (e: React.KeyboardEvent) => void;
  t: TimeTranslator;
}

function MessageRow({
  message,
  index,
  isSelected,
  isFocused,
  onSelect,
  onStar,
  onArchive,
  onKeyDown,
  t,
}: MessageRowProps) {
  const platform = platformConfig[message.platform];
  const PlatformIcon = platform.icon;
  const category = categoryConfig[message.category];
  const CategoryIcon = category.icon;

  // Get translated category label
  const categoryLabel = t(`inbox.categories.${message.category}`);

  return (
    <motion.article
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15, delay: Math.min(index * 0.015, 0.08) }}
      layout={false}
      data-message-index={index}
      tabIndex={0}
      role="listitem"
      aria-selected={isSelected}
      aria-label={`${t("inbox.messageFrom", { name: message.from.name })}. ${message.isRead ? "" : `${t("common.unread")}.`} ${message.content.substring(0, 100)}`}
      onClick={onSelect}
      onKeyDown={onKeyDown}
      className={cn(
        "group relative cursor-pointer outline-none",
        "transition-colors duration-150 ease-out",
        // Platform accent border
        "border-l-[3px]",
        // Base states
        "hover:bg-muted/50",
        // Selected state
        isSelected && "bg-muted/50",
        // Focus state (keyboard) - full opacity for accessibility
        isFocused && "ring-2 ring-inset ring-brand-500 dark:ring-brand-400",
        // Unread state - subtle but clear
        !message.isRead && "bg-brand-50/30 dark:bg-brand-950/20",
      )}
      style={{
        borderLeftColor:
          isSelected || !message.isRead ? platform.color : "transparent",
      }}
    >
      <div className="flex items-start gap-3 px-5 py-4">
        {/* Avatar with platform indicator */}
        <div className="relative flex-shrink-0">
          <Avatar className="h-11 w-11 ring-2 ring-background">
            {message.from.avatar && (
              <AvatarImage src={message.from.avatar} alt="" />
            )}
            <AvatarFallback
              className="text-sm font-semibold bg-brand-500/10 dark:bg-brand-500/15 text-brand-600 dark:text-brand-400"
              aria-hidden="true"
            >
              {message.from.name.charAt(0).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div
            className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full flex items-center justify-center
                       bg-card shadow-sm"
            style={{
              border: `2px solid ${platform.color}`,
              color: platform.color,
            }}
            aria-label={platform.label}
          >
            <PlatformIcon className="h-2.5 w-2.5" />
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0 overflow-hidden space-y-1">
          {/* Top row: sender, time, actions */}
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "font-medium text-[15px] truncate",
                message.isRead
                  ? "text-foreground/70"
                  : "text-foreground",
              )}
            >
              {message.from.name}
            </span>

            {/* Unread indicator */}
            {!message.isRead && (
              <span
                className="w-2 h-2 rounded-full bg-brand-500 flex-shrink-0"
                aria-label={t("common.unread")}
              />
            )}

            {/* Subject (if email) */}
            {message.subject && (
              <span className="text-muted-foreground/60 text-sm truncate hidden sm:inline">
                — {message.subject}
              </span>
            )}

            <div className="flex-1" />

            {/* Time */}
            <time
              dateTime={new Date(message.timestamp).toISOString()}
              className="text-xs text-muted-foreground flex-shrink-0 tabular-nums"
            >
              {getContextualTime(message.timestamp, t)}
            </time>
          </div>

          {/* Message preview */}
          <p
            className={cn(
              "text-sm leading-relaxed line-clamp-2 break-words",
              message.isRead
                ? "text-muted-foreground"
                : "text-foreground/80",
            )}
          >
            {sanitizeMessagePreview(stripHtmlForPreview(message.content))}
          </p>

          {/* Bottom row: category, AI priority, tags, attachments */}
          <div className="flex items-center gap-2 pt-1">
            {/* Category badge */}
            <span
              className="inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded"
              style={{
                backgroundColor: `${category.color}10`,
                color: category.color,
              }}
            >
              <CategoryIcon className="h-3 w-3" aria-hidden="true" />
              {categoryLabel}
            </span>

            {/* AI Priority badge (from agent analysis) */}
            <AgentPriorityBadge metadata={message.metadata} />

            {/* Tags */}
            {message.tags?.slice(0, 2).map((tag) => (
              <span
                key={tag}
                className="text-[11px] px-1.5 py-0.5 rounded bg-muted
                           text-muted-foreground"
              >
                {tag}
              </span>
            ))}

            {/* Attachments indicator */}
            {(message.attachments ?? 0) > 0 && (
              <span
                className="flex items-center gap-1 text-[11px] text-muted-foreground"
                aria-label={`${message.attachments} ${t("inbox.attachments")}`}
              >
                <CutePaperclipIcon className="h-3 w-3" aria-hidden="true" />
                {message.attachments}
              </span>
            )}

            {/* Quick actions - inline with tags */}
            <div
              className={cn(
                "flex items-center gap-0.5 flex-shrink-0",
                "opacity-0 transition-opacity duration-150",
                "group-hover:opacity-100 group-focus-within:opacity-100",
              )}
              role="group"
              aria-label={t("accessibility.messageActions")}
            >
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6 text-muted-foreground hover:text-amber-500"
                onClick={onStar}
                aria-label={
                  message.isStarred ? t("inbox.unstar") : t("inbox.star")
                }
                aria-pressed={message.isStarred}
              >
                <CuteStarIcon
                  className={cn(
                    "h-3.5 w-3.5",
                    message.isStarred && "fill-amber-400 text-amber-400",
                  )}
                  aria-hidden="true"
                />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className={cn(
                  "h-6 w-6 text-muted-foreground hover:text-foreground",
                  message.isArchived && "text-brand-500 dark:text-brand-400",
                )}
                onClick={onArchive}
                aria-label={
                  message.isArchived ? t("inbox.unarchive") : t("inbox.archive")
                }
                aria-pressed={message.isArchived}
              >
                <CuteArchiveIcon
                  className={cn(
                    "h-3.5 w-3.5",
                    message.isArchived && "fill-brand-400",
                  )}
                  aria-hidden="true"
                />
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6 text-muted-foreground hover:text-foreground"
                    aria-label={t("inbox.moreActions")}
                  >
                    <CuteMoreHorizontalIcon
                      className="h-3.5 w-3.5"
                      aria-hidden="true"
                    />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-40">
                  <DropdownMenuItem onClick={onStar} className="gap-2">
                    <CuteStarIcon
                      className={cn(
                        "h-4 w-4",
                        message.isStarred && "fill-amber-400 text-amber-400",
                      )}
                    />
                    {message.isStarred ? t("inbox.unstar") : t("inbox.star")}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={onArchive} className="gap-2">
                    <CuteArchiveIcon className="h-4 w-4" />
                    {message.isArchived
                      ? t("inbox.unarchive")
                      : t("inbox.archive")}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem className="gap-2 text-red-500 dark:text-red-400">
                    <CuteAlertIcon className="h-4 w-4" />
                    {t("inbox.markSpam")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </div>
      </div>
    </motion.article>
  );
}

// Helper functions for smart categorization
function categorizeMessage(conv: any): UnifiedMessage["category"] {
  const content = (conv.preview || conv.subject || "").toLowerCase();
  const from = (conv.from || "").toLowerCase();

  if (from.includes("noreply") || from.includes("notification"))
    return "updates";
  if (
    content.includes("sale") ||
    content.includes("offer") ||
    content.includes("discount")
  )
    return "promotions";
  if (conv.channel === "discord" && conv.isServer) return "forums";
  if (
    content.includes("urgent") ||
    content.includes("important") ||
    content.includes("asap")
  )
    return "important";

  return "social";
}

function calculatePriority(conv: any): UnifiedMessage["priority"] {
  if (!conv.unread) return 4;
  if (conv.preview?.includes("urgent") || conv.preview?.includes("ASAP"))
    return 1;
  if (conv.from?.includes("boss") || conv.from?.includes("manager")) return 2;
  return 3;
}

function extractTags(conv: any): string[] {
  const tags: string[] = [];
  if (conv.attachments > 0) tags.push("attachments");
  if (conv.preview?.includes("meeting")) tags.push("meeting");
  if (conv.preview?.includes("deadline")) tags.push("deadline");
  return tags;
}
