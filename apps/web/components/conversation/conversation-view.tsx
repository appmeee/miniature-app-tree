"use client";

import React, { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn, isHtmlContent, sanitizeHtmlContent } from "@/lib/utils";
import { createDebugLogger } from "@/lib/debug";

const log = createDebugLogger("Conversation");
import {
  CuteSendIcon,
  CuteMoreHorizontalIcon,
  CuteCheckCheckIcon,
  CutePaperclipIcon,
  CuteImageIcon,
  CuteXIcon,
  CuteFileIcon,
  CuteLoaderIcon,
  CuteSmileIcon,
  CuteReplyIcon,
  CuteCornerDownRightIcon,
  CuteClockIcon,
  CuteSparklesIcon,
  CutePencilIcon,
  CuteTrashIcon,
  CuteVideoIcon,
  CuteCallIcon,
  CuteLockIcon,
} from "@/components/icons/cute-icons";
import { format } from "date-fns";
import { toast } from "sonner";
import {
  aiConnectionFailureFrom,
  useAIConnectionNotice,
} from "@/hooks/use-ai-connection-notice";
import { useTranslation } from "@/lib/i18n";
import { useMatrixCore } from "@/components/providers/matrix/core-provider";
import { usePerformance } from "@/hooks/use-performance";
import { useFaceTime } from "@/hooks/use-facetime";
import type { ReadReceipt } from "@/components/providers/matrix/types";
import { MediaPicker } from "@/components/ui/media-picker";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  DisappearingMessagesSettings,
  formatDisappearingTimer,
} from "@/components/conversation/disappearing-messages";
import {
  EncryptedMedia,
  ImagePreviewModal,
} from "@/components/conversation/encrypted-media";
import { getCachedMessage } from "@/components/providers/matrix/utils/sent-message-cache";
import { TypingIndicator } from "@/components/conversation/typing-indicator";
import { ReactionBar } from "@/components/conversation/reaction-bar";
import { ReactionPicker } from "@/components/conversation/reaction-picker";
import { VoiceRecorder } from "@/components/conversation/voice-recorder";
import {
  MuteDialog,
  useMute,
  MuteType,
} from "@/components/conversation/mute-dialog";
import {
  QuickQuote,
  type QuoteContext,
} from "@/components/conversation/quick-quote";
import { CuteBellOffIcon } from "@/components/icons/cute-icons";
import { CuteBookmarkIcon, CuteForwardIcon } from "@/components/icons";
import type { AggregatedReaction } from "@/components/providers/matrix/types";
import { LabelPicker } from "@/components/labels/label-picker";
import type { Label } from "@/lib/labels/types";
import { MeetingAction } from "@/components/conversation/meeting-action";
import { PopOutButton } from "@/components/conversation/pop-out-button";
import { LinkPreviews } from "@/components/messages/link-preview";
import {
  stripMatrixQuotePrefix,
  cleanMatrixUrls,
} from "@/lib/utils/message-sanitize";
import {
  parseMentionSegments,
  extractMentionUserIds,
  renderMentionSegments,
} from "@/lib/utils/mention-renderer";
import { getKeyRequestHelper } from "@/components/providers/matrix/helpers/key-request-helper";
import type { DetectedMeeting } from "@/lib/agent/capabilities/meeting-detector";
import { ConversationInsights } from "@/components/agent/insights/conversation-insights";
import type { PrioritizeOutput } from "@/lib/agent/capabilities/prioritize";
import type { SummarizeOutput } from "@/lib/agent/capabilities/summarize";
import { useSimpleAutocomplete } from "@/hooks/use-autocomplete";
import {
  ConversationSearch,
  type ConversationSearchHandle,
} from "@/components/conversation/conversation-search";
import { BookmarksPanel } from "@/components/conversation/bookmarks-panel";
import { ForwardModal } from "@/components/conversation/forward-modal";
import { detectBridgeType } from "@/components/providers/matrix/utils/bridge-detection";
import { AnimatePresence } from "framer-motion";

class InsightsErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <p className="text-xs text-muted-foreground p-2">
          Could not load insights.
        </p>
      );
    }
    return this.props.children;
  }
}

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

interface ReplyInfo {
  eventId: string;
  sender: string;
  body: string;
}

// Helper to replace Matrix puppet user IDs with display names in message content
// Converts "@discord_123456789:appmeee.com" to "@DisplayName" or just "User" if no display name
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
  // Pattern: @prefix_numbers:domain.tld
  const mentionPattern =
    /@(discord|slack|whatsapp|signal|imessage)_\d+:[a-z0-9.-]+/gi;

  return text.replace(mentionPattern, (match) => {
    // Try to get display name from room membership
    const member = room.getMember?.(match);
    if (
      member?.name &&
      !member.name.match(/^@?(discord|slack|whatsapp|signal)_\d+$/i)
    ) {
      return `@${member.name}`;
    }
    if (
      member?.rawDisplayName &&
      !member.rawDisplayName.match(/^@?(discord|slack|whatsapp|signal)_\d+$/i)
    ) {
      return `@${member.rawDisplayName}`;
    }
    // Fallback: just use a generic label
    return "@User";
  });
}

interface Message {
  id: string;
  from: string;
  content: string;
  sentAt: string;
  isRead: boolean;
  isBookmarked?: boolean;
  direction: "INBOUND" | "OUTBOUND";
  channel?: {
    type: string;
    name: string;
  };
  // Matrix-specific fields for read receipts
  matrixEventId?: string;
  // Reply information
  replyTo?: ReplyInfo;
  // Media fields for images/files
  mediaUrl?: string;
  mediaType?: "m.image" | "m.file" | "m.video" | "m.audio";
  mediaMimeType?: string;
  mediaInfo?: { w?: number; h?: number; size?: number };
  isEncryptedMedia?: boolean;
  encryptionInfo?: { key: any; iv: string; hashes: any };
  mentionedUserIds?: string[];
}

interface ConversationDetails {
  id: string;
  title: string;
  channel: {
    type: string;
    name: string;
  };
  metadata?: any;
  avatarUrl?: string;
}

const EMAIL_CHANNEL_TYPES = new Set(["gmail", "outlook"]);

function isEmailMessage(
  msg: Message,
  conversation: ConversationDetails | null,
): boolean {
  const channelType = msg.channel?.type ?? conversation?.channel?.type ?? "";
  return EMAIL_CHANNEL_TYPES.has(channelType.toLowerCase());
}

interface SmartReply {
  text: string;
  confidence: number;
}

interface ConversationViewProps {
  conversationId?: string;
  className?: string;
  smartReplies?: SmartReply[];
  smartRepliesLoading?: boolean;
  onSmartReplyUsed?: () => void;
  headerActions?: React.ReactNode;
}

const INITIAL_MESSAGE_LIMIT = 25; // Show last 25 messages initially

export function ConversationView({
  conversationId,
  className,
  smartReplies = [],
  smartRepliesLoading = false,
  onSmartReplyUsed,
  headerActions,
}: ConversationViewProps) {
  log.log("Render:", conversationId);

  const { t } = useTranslation();
  const aiConnectionNotice = useAIConnectionNotice();
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversation, setConversation] = useState<ConversationDetails | null>(
    null,
  );
  const [loading, setLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [displayLimit, setDisplayLimit] = useState(INITIAL_MESSAGE_LIMIT); // Pagination for messages
  const [previewImage, setPreviewImage] = useState<{
    src: string;
    alt: string;
  } | null>(null);
  const scrollAreaRef = React.useRef<HTMLDivElement>(null);
  const messagesContainerRef = React.useRef<HTMLDivElement>(null);
  const isNearBottomRef = useRef(true);
  const prevMessageCountRef = useRef(0);
  const searchRef = useRef<ConversationSearchHandle>(null);
  const [highlightedMessageId, setHighlightedMessageId] = useState<
    string | null
  >(null);
  const [showBookmarks, setShowBookmarks] = useState(false);
  const [forwardingMessage, setForwardingMessage] = useState<Message | null>(
    null,
  );
  const [showForwardModal, setShowForwardModal] = useState(false);

  // Performance tracking
  const perf = usePerformance("ConversationView");

  // Matrix context for sending messages and read receipts
  const {
    sendMessage,
    sendAttachment,
    sendVoiceMessage,
    isConnected: matrixConnected,
    client: matrixClient,
    rooms,
    sendReadReceipt,
    getReadReceipts,
    getDisappearingTimer,
    // Rich features
    sendTyping,
    getTypingUsers,
    sendReaction,
    removeReaction,
    getAggregatedReactions,
    editMessage,
    redactMessage,
  } = useMatrixCore();

  // FaceTime integration (for iMessage conversations)
  const {
    isAvailable: faceTimeAvailable,
    isLoading: faceTimeLoading,
    startCall: startFaceTimeCall,
  } = useFaceTime();

  // Mute conversation hook
  const { mute: muteConversation } = useMute();

  // Ghost text autocomplete for messaging
  const autocomplete = useSimpleAutocomplete({
    enabled: !!conversationId,
    debounceDelayMs: 500,
  });

  // DEBUG: Log matrixClient state
  log.log(" Matrix context:", {
    matrixConnected,
    hasMatrixClient: !!matrixClient,
    clientHasGetRoom: typeof matrixClient?.getRoom,
    roomsCount: rooms?.length,
  });

  // Track read receipts for outbound messages
  const [messageReceipts, setMessageReceipts] = useState<
    Record<string, ReadReceipt[]>
  >({});
  const lastReadReceiptSentRef = useRef<string | null>(null);

  // Attachment handling
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Emoji picker
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const messageInputRef = useRef<HTMLInputElement>(null);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);

  // Drag and drop state
  const [isDragging, setIsDragging] = useState(false);
  const dragCounterRef = useRef(0);

  // Reply state
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);

  // Edit state
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [editText, setEditText] = useState("");

  // Disappearing messages popover state
  const [showDisappearingSettings, setShowDisappearingSettings] =
    useState(false);

  // Labels state
  const [userLabels, setUserLabels] = useState<Label[]>([]);
  const [conversationLabelIds, setConversationLabelIds] = useState<string[]>(
    [],
  );
  const [labelsLoading, setLabelsLoading] = useState(false);

  // Meeting detection state
  const [detectedMeetings, setDetectedMeetings] = useState<
    Record<string, DetectedMeeting>
  >({});
  const [dismissedMeetings, setDismissedMeetings] = useState<Set<string>>(
    new Set(),
  );

  // Conversation insights state
  const [insightsPriority, setInsightsPriority] = useState<
    PrioritizeOutput | undefined
  >();
  const [insightsSummary, setInsightsSummary] = useState<
    SummarizeOutput | undefined
  >();
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [showInsights, setShowInsights] = useState(false);

  // Typing debounce ref
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Debounce for Matrix message loading (persists across effect re-runs)
  const matrixLoadTimeRef = useRef(0);
  const shownConversationIdRef = useRef(conversationId);

  useEffect(() => {
    shownConversationIdRef.current = conversationId;
    // CRITICAL: Clear stale state immediately when conversation changes
    // This prevents showing messages from the previous conversation
    setMessages([]);
    setConversation(null);
    setDisplayLimit(INITIAL_MESSAGE_LIMIT); // Reset pagination
    matrixLoadTimeRef.current = 0; // Reset debounce so new conversation loads immediately
    isNearBottomRef.current = true; // Scroll to bottom on new conversation
    prevMessageCountRef.current = 0;

    if (conversationId) {
      // For Matrix rooms: Skip API calls - data comes from Matrix SDK
      // This is handled by the separate useEffects below
      if (conversationId.startsWith("matrix:")) {
        // Matrix messages load from SDK timeline, not API
        // Just ensure loading is false
        setLoading(false);
        return;
      }

      // For non-Matrix: Show loading and fetch conversation details + messages in parallel
      setLoading(true);
      Promise.all([
        fetchConversationDetails(conversationId),
        fetchMessages(conversationId),
      ]).finally(() => {
        setLoading(false);
      });
    }
  }, [conversationId]);

  // For Matrix rooms, get details directly from Matrix client
  useEffect(() => {
    if (!conversationId?.startsWith("matrix:") || !matrixClient) return;

    const matrixRoomId = conversationId.replace("matrix:", "");
    // Use matrixClient.getRoom() directly to ensure we get the exact room by ID
    // (rooms.find() could potentially return wrong room if array is stale/reordered)
    const room = matrixClient.getRoom?.(matrixRoomId);

    if (room) {
      // Get room members to determine channel type
      const members = room.getJoinedMembers?.() || [];
      const memberIds = members.map((m: any) => m.userId?.toLowerCase() || "");

      // Single-pass O(n) channel type detection instead of O(n²) from multiple .some() calls
      let channelType = "matrix";
      const channelKeywords = [
        "discord",
        "slack",
        "whatsapp",
        "imessage",
      ] as const;
      for (const id of memberIds) {
        const matchedChannel = channelKeywords.find((keyword) =>
          id.includes(keyword),
        );
        if (matchedChannel) {
          channelType = matchedChannel;
          break;
        }
      }

      // Get room name - try to use other member's name for DMs
      let displayName = room.name || "Matrix Room";
      const isRawBridgeId = /^(discord|slack|whatsapp|signal)_\d+$/i.test(
        room.name || "",
      );
      const isEmptyRoom = !room.name || room.name === "Empty room";

      if (isEmptyRoom || isRawBridgeId) {
        // First try to find a real contact (non-bot, non-bridge member)
        const otherMember = members.find(
          (m: any) =>
            !m.userId?.includes("appmeee") &&
            !m.userId?.includes("bot") &&
            !m.userId?.includes("bridge"),
        );
        if (otherMember) {
          const memberName = otherMember.name || otherMember.rawDisplayName;
          if (memberName && !memberName.match(/^@?[a-z]+_\d+:/i)) {
            displayName = memberName;
          } else {
            displayName = `${channelType.charAt(0).toUpperCase() + channelType.slice(1)} User`;
          }
        } else {
          // No real contact found - check for bridge bot (management room)
          const botMember = members.find((m: any) =>
            m.userId?.includes("bot:"),
          );
          if (botMember) {
            const botName = botMember.name || botMember.rawDisplayName;
            if (botName && botName !== "Empty room") {
              displayName = botName;
            } else {
              // Use the raw userId (e.g., @linkedinbot:appmeee.com)
              displayName = botMember.userId;
            }
          } else if (isRawBridgeId) {
            displayName = `${channelType.charAt(0).toUpperCase() + channelType.slice(1)} Conversation`;
          }
        }
      }

      // Get avatar URL — try room avatar first, then fall back to other member's avatar for DMs
      const accessToken = matrixClient.getAccessToken?.();
      const roomAvatarMxc = room.getMxcAvatarUrl?.() || room.getAvatarUrl?.();
      let avatarUrl = mxcToHttp(roomAvatarMxc, accessToken);

      if (!avatarUrl) {
        // For DMs, use the other member's avatar
        const myUserId = matrixClient.getUserId?.();
        const otherMember = members.find(
          (m: any) =>
            m.userId !== myUserId &&
            !m.userId?.includes("bot:"),
        );
        if (otherMember) {
          const memberAvatarMxc = otherMember.getMxcAvatarUrl?.();
          avatarUrl = mxcToHttp(memberAvatarMxc, accessToken);
        }
      }

      setConversation({
        id: conversationId,
        title: displayName,
        channel: {
          type: channelType,
          name: channelType.charAt(0).toUpperCase() + channelType.slice(1),
        },
        metadata: { matrixRoomId },
        avatarUrl,
      });
    }
  }, [conversationId, matrixClient, rooms]);

  // For Matrix rooms, load messages directly from Matrix timeline (decrypted)
  // This bypasses the Prisma database which may have encrypted/error content
  useEffect(() => {
    if (!conversationId?.startsWith("matrix:") || !matrixClient) return;

    const matrixRoomId = conversationId.replace("matrix:", "");
    const room = matrixClient.getRoom?.(matrixRoomId);

    if (!room) {
      log.log("Room not yet available in SDK:", matrixRoomId);
      return;
    }

    log.log("Loading messages for", { name: room.name, roomId: room.roomId });

    const MIN_LOAD_INTERVAL = 300; // ms - minimum time between loads
    let cancelled = false;

    const loadMatrixMessages = async () => {
      // Debounce: skip if called too recently (ref persists across effect re-runs)
      const now = Date.now();
      if (now - matrixLoadTimeRef.current < MIN_LOAD_INTERVAL) {
        log.log(" Skipping load - debounced (too soon after last load)");
        return;
      }
      matrixLoadTimeRef.current = now;
      // Re-fetch room to ensure we have latest state
      const currentRoom = matrixClient.getRoom?.(matrixRoomId);
      if (!currentRoom) {
        log.log(" Room not found:", matrixRoomId);
        return;
      }

      log.log("Loading messages for room", {
        matrixRoomId,
        roomName: currentRoom.name,
        roomId: currentRoom.roomId,
      });

      // Always scrollback to fetch fresh messages from the server when opening a room
      // This ensures we have the latest messages, not just cached timeline data
      try {
        const timeline = currentRoom.getLiveTimeline?.();
        const existingEvents = timeline?.getEvents?.() || [];
        log.log("Timeline events before scrollback", existingEvents.length);
        // Always fetch messages from server to ensure we have latest
        // scrollback will get older messages; for fresh sync we rely on the client's sync loop
        await matrixClient.scrollback?.(currentRoom, 50);
      } catch (scrollErr) {
        log.log(" Scrollback error:", scrollErr);
      }

      const timeline = currentRoom.getLiveTimeline?.();
      const events = timeline?.getEvents?.() || [];
      const myUserId = matrixClient.getUserId?.();

      // Retry decryption for any failed encrypted events in this room
      // Keys may have arrived since the last retry window closed
      const hasEncryptedFailures = events.some(
        (e: any) =>
          e.isDecryptionFailure?.() ||
          (e.isEncrypted?.() && !e.getContent?.()?.body && !e.getClearContent?.()?.body),
      );
      if (hasEncryptedFailures) {
        getKeyRequestHelper().retryDecryptionForRoom(matrixRoomId).then((count) => {
          if (count > 0 && !cancelled) {
            log.log(` Decrypted ${count} previously failed events on room open`);
            loadMatrixMessages();
          }
        }).catch(() => {});
      }

      // Debug: Log all events and their types
      log.log(" Total events in timeline:", events.length);
      const eventTypeCounts: Record<string, number> = {};
      events.forEach((event: any) => {
        const type = event.getType?.() || "unknown";
        eventTypeCounts[type] = (eventTypeCounts[type] || 0) + 1;
      });
      log.log(" Event type breakdown:", eventTypeCounts);

      // Convert Matrix events to Message format
      // Filter to message types and deduplicate by eventId (encrypted messages can appear twice)
      const seenEventIds = new Set<string>();
      const messageEvents = events.filter((event: any) => {
        const eventType = event.getType?.();
        const isMessage =
          eventType === "m.room.message" || eventType === "m.room.encrypted";
        if (!isMessage) return false;

        // Deduplicate by event ID - encrypted events can appear as both encrypted and decrypted
        const eventId = event.getId?.();
        if (eventId && seenEventIds.has(eventId)) {
          log.log(" Skipping duplicate event:", eventId);
          return false;
        }
        if (eventId) seenEventIds.add(eventId);
        return true;
      });
      log.log(
        " Message/encrypted events found (after dedup):",
        messageEvents.length,
      );

      // Build a Map for O(1) event lookup by ID (used for reply resolution)
      const eventById = new Map(events.map((e: any) => [e.getId?.(), e]));

      const matrixMessages: Message[] = messageEvents
        .map((event: any) => {
          // Use getClearContent() as fallback for encrypted events where getContent() returns wire content
          const rawContent = event.getContent?.();
          const clearContent = event.getClearContent?.();
          const content = (rawContent?.body ? rawContent : clearContent) || rawContent;

          // Extract mention data from m.mentions and formatted_body
          const mMentions = content?.["m.mentions"] as { user_ids?: string[] } | undefined;
          const formattedBody = content?.formatted_body as string | undefined;
          const mentionedUserIds: string[] = [];
          if (mMentions?.user_ids) {
            mentionedUserIds.push(...mMentions.user_ids);
          }
          if (formattedBody) {
            for (const uid of extractMentionUserIds(formattedBody)) {
              if (!mentionedUserIds.includes(uid)) mentionedUserIds.push(uid);
            }
          }

          const sender = event.getSender?.();
          const eventType = event.getType?.();
          const isEncrypted = event.isEncrypted?.();
          const isDecryptionFailure = event.isDecryptionFailure?.();

          const isOutbound =
            sender === myUserId || sender?.startsWith("@appmeee_");
          log.log(" Processing event:", {
            eventId: event.getId?.(),
            type: eventType,
            sender,
            myUserId,
            isOutbound,
            isEncrypted,
            isDecryptionFailure,
            hasBody: !!content?.body,
            bodyLength: content?.body?.length ?? 0,
          });
          const eventId = event.getId?.();
          const timestamp = event.getDate?.();

          // Get message body - handle encrypted messages
          let messageBody = content?.body || "";

          // Extract media information for images/files
          const msgtype = content?.msgtype;
          let mediaUrl: string | undefined;
          let mediaType: Message["mediaType"];
          let mediaMimeType: string | undefined;
          let mediaInfo: Message["mediaInfo"] | undefined;
          let isEncryptedMedia = false;
          let encryptionInfo: Message["encryptionInfo"] | undefined;

          // Debug: Log content structure for potential media messages
          if (
            content?.body &&
            /\.(png|jpg|jpeg|gif|webp|mp4|mov|pdf)$/i.test(content.body)
          ) {
            log.log(" Potential media message detected:", {
              eventId,
              bodyLength: content.body.length,
              msgtype: content.msgtype,
              hasUrl: !!content.url,
              hasFile: !!content.file,
              fileUrl: content.file?.url,
              contentKeys: Object.keys(content || {}),
              mimeType: content?.info?.mimetype,
            });
          }

          // Detect media type - check msgtype first, then infer from MIME type or file extension
          let detectedMediaType: string | undefined = msgtype;

          // If msgtype is missing but we have media info, try to infer it
          if (!detectedMediaType && (content?.url || content?.file?.url)) {
            const mimeType = content?.info?.mimetype || "";
            if (mimeType.startsWith("image/")) {
              detectedMediaType = "m.image";
            } else if (mimeType.startsWith("video/")) {
              detectedMediaType = "m.video";
            } else if (mimeType.startsWith("audio/")) {
              detectedMediaType = "m.audio";
            } else if (
              content?.body &&
              /\.(png|jpg|jpeg|gif|webp|svg|bmp)$/i.test(content.body)
            ) {
              detectedMediaType = "m.image";
            } else if (
              content?.body &&
              /\.(mp4|mov|avi|webm|mkv)$/i.test(content.body)
            ) {
              detectedMediaType = "m.video";
            } else if (
              content?.body &&
              /\.(mp3|ogg|wav|m4a|flac)$/i.test(content.body)
            ) {
              detectedMediaType = "m.audio";
            } else if (content?.url || content?.file?.url) {
              detectedMediaType = "m.file";
            }
          }

          if (
            detectedMediaType === "m.image" ||
            detectedMediaType === "m.file" ||
            detectedMediaType === "m.video" ||
            detectedMediaType === "m.audio"
          ) {
            mediaType = detectedMediaType as Message["mediaType"];
            // Matrix uses 'url' for unencrypted, 'file' for encrypted media
            if (content?.file?.url) {
              // Encrypted media - need to decrypt
              mediaUrl = content.file.url;
              isEncryptedMedia = true;
              encryptionInfo = {
                key: content.file.key,
                iv: content.file.iv,
                hashes: content.file.hashes,
              };
              log.log(" Encrypted media detected:", {
                url: content.file.url,
                hasKey: !!content.file.key,
                hasIv: !!content.file.iv,
                detectedType: detectedMediaType,
              });
            } else if (content?.url) {
              // Unencrypted media
              mediaUrl = content.url;
              log.log(" Unencrypted media:", {
                url: content.url,
                type: detectedMediaType,
              });
            }
            mediaMimeType = content?.info?.mimetype;
            mediaInfo = content?.info
              ? {
                  w: content.info.w,
                  h: content.info.h,
                  size: content.info.size,
                }
              : undefined;
          }

          // Check for external image URLs in message body (Discord CDN, etc.)
          // These are URLs that point directly to images, not mxc:// URLs
          // Be careful to NOT match non-image URLs like Discord remote auth (/ra/)
          if (!mediaUrl && messageBody) {
            // Match URLs with explicit image extensions
            const imageExtensionMatch = messageBody.match(
              /^(https?:\/\/[^\s]+\.(png|jpg|jpeg|gif|webp|svg|bmp)(\?[^\s]*)?)$/i,
            );
            // Match Discord CDN/attachment URLs (but NOT /ra/ remote auth URLs)
            const discordCdnMatch =
              messageBody.match(
                /^(https?:\/\/(cdn\.discordapp\.com|media\.discordapp\.net)[^\s]+)$/i,
              ) ||
              messageBody.match(
                /^(https?:\/\/(discordapp\.com|discord\.com)\/attachments\/[^\s]+)$/i,
              );

            if (imageExtensionMatch) {
              mediaUrl = imageExtensionMatch[1];
              mediaType = "m.image";
              log.log(" External image URL detected (by extension):", {
                eventId,
              });
            } else if (discordCdnMatch) {
              mediaUrl = discordCdnMatch[1];
              mediaType = "m.image";
              log.log(" Discord CDN image URL detected:", { eventId });
            }
          }

          // Check if this is a decryption failure
          if (event.isDecryptionFailure?.()) {
            // For our own outbound messages, check the sent message cache
            if (isOutbound && timestamp) {
              const cached = getCachedMessage(
                currentRoom.roomId,
                timestamp.getTime(),
              );
              if (cached) {
                messageBody = cached;
              } else {
                messageBody = "Message unavailable";
              }
            } else {
              messageBody = "Message unavailable";
            }
          } else if (event.isEncrypted?.() && !content?.body) {
            if (isOutbound && timestamp) {
              const cached = getCachedMessage(
                currentRoom.roomId,
                timestamp.getTime(),
              );
              if (cached) {
                messageBody = cached;
              } else {
                messageBody = "Message unavailable";
              }
            } else {
              messageBody = "Message unavailable";
            }
          }

          // Get sender display name
          const member = currentRoom.getMember?.(sender);
          const displayName =
            member?.name ||
            member?.rawDisplayName ||
            sender?.split(":")[0]?.replace("@", "") ||
            "Unknown";

          // Replace Matrix puppet mentions in message body with display names
          // Converts "@discord_123:appmeee.com" to "@DisplayName"
          messageBody = replaceMentionsWithDisplayNames(
            messageBody,
            currentRoom,
          );

          // Check for reply
          let replyTo: ReplyInfo | undefined;
          const relatesTo = content?.["m.relates_to"];
          if (relatesTo?.["m.in_reply_to"]?.event_id) {
            const replyEventId = relatesTo["m.in_reply_to"].event_id;
            const replyEvent = replyEventId
              ? (eventById.get(replyEventId) as any)
              : undefined;
            if (replyEvent) {
              // Resolve reply sender to display name (not raw Matrix puppet ID like @discord_123:server)
              const replySenderId = replyEvent.getSender?.() || "";
              const replyMember = currentRoom.getMember?.(replySenderId);
              const rawFallback = replySenderId
                ?.split(":")[0]
                ?.replace("@", "");
              const isBridgePuppet =
                /^(discord|slack|whatsapp|signal|imessage|telegram|googlemessages)_/i.test(rawFallback || "") ||
                /^appmeee_[a-f0-9]+$/i.test(rawFallback || "");
              const replySenderName =
                replyMember?.name ||
                replyMember?.rawDisplayName ||
                (isBridgePuppet ? "User" : rawFallback) ||
                "Unknown";

              // Also replace mentions in reply body
              const replyBody = replaceMentionsWithDisplayNames(
                replyEvent.getContent?.()?.body || "",
                currentRoom,
              );

              replyTo = {
                eventId: replyEventId,
                sender: replySenderName,
                body: replyBody,
              };
            }
          }

          return {
            id: eventId || `matrix-${Date.now()}-${Math.random()}`,
            from: displayName,
            content: messageBody,
            sentAt: timestamp?.toISOString() || new Date().toISOString(),
            isRead: true,
            direction: isOutbound ? "OUTBOUND" : "INBOUND",
            matrixEventId: eventId,
            replyTo,
            mediaUrl,
            mediaType,
            mediaMimeType,
            mediaInfo,
            isEncryptedMedia,
            encryptionInfo,
            mentionedUserIds: mentionedUserIds.length > 0 ? mentionedUserIds : undefined,
          } as Message;
        })
        .sort(
          (a: Message, b: Message) =>
            new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime(),
        );

      // Check for decryption failures and trigger key backup restore if needed
      const hasDecryptionFailures = events.some((e: any) =>
        e.isDecryptionFailure?.(),
      );
      if (hasDecryptionFailures) {
        // Trigger key backup restoration for this room in the background
        const crypto = matrixClient.getCrypto?.();
        if (crypto) {
          log.log(
            " Decryption failures detected, triggering key backup restore for room:",
            matrixRoomId,
          );
          // restoreKeyBackup can optionally take a targetRoomId parameter
          crypto
            .restoreKeyBackup?.({
              targetRoomId: matrixRoomId,
            } as any)
            .catch((err: any) => {
              // Ignore errors - backup might not be available
              log.log(
                " Key backup restore attempt:",
                err?.message || "completed",
              );
            });
        }
      }

      log.log(" Final message count to display:", matrixMessages.length);
      if (matrixMessages.length > 0) {
        log.log(" First message:", matrixMessages[0].id);
        log.log(" Last message:", matrixMessages[matrixMessages.length - 1].id);
      }

      // Don't update state if effect was cleaned up (conversation changed)
      if (cancelled) return;

      // Merge with existing messages to preserve optimistic messages
      // Only replace optimistic messages when real Matrix event has valid content
      setMessages((prev) => {
        // Get optimistic messages (temp-* IDs) that don't have a "Message unavailable" replacement yet
        const optimisticMessages = prev.filter((m) => m.id.startsWith("temp-"));

        // Filter out "Message unavailable" messages if we have a corresponding optimistic message
        // that was sent recently (within last 30 seconds)
        const now = Date.now();
        const recentOptimisticContent = new Set(
          optimisticMessages
            .filter((m) => now - new Date(m.sentAt).getTime() < 30000)
            .map((m) => m.content),
        );

        const filteredMatrixMessages = matrixMessages.filter((m) => {
          // Keep message if it's not "Message unavailable"
          if (m.content !== "Message unavailable") return true;

          // If it's "Message unavailable" but we have a recent optimistic message
          // with same direction, skip the unavailable one (optimistic will show instead)
          if (m.direction === "OUTBOUND" && recentOptimisticContent.size > 0) {
            log.log(
              ' Filtering out "Message unavailable" for outbound - optimistic exists',
            );
            return false;
          }
          return true;
        });

        // Combine: Matrix messages + optimistic messages that don't have real equivalents yet
        // Track which real messages have been "claimed" to prevent one real message
        // matching multiple optimistic messages (e.g., rapid message sending)
        const claimedRealMessageIds = new Set<string>();

        const pendingOptimistic = optimisticMessages.filter((m) => {
          // Keep optimistic if no real Matrix message matches
          // For outbound messages, be more lenient - content may differ due to:
          // - Mention replacement (@discord_123 → @DisplayName)
          // - Bridge modifications (formatting, emoji conversion)
          // - HTML processing
          const matchingReal = filteredMatrixMessages.find((real) => {
            // Skip if already claimed by another optimistic message
            if (claimedRealMessageIds.has(real.id)) return false;

            // Direction must match
            if (real.direction !== m.direction) return false;

            // Timestamp must be within 15 seconds (bridges can have latency)
            const timeDiff = Math.abs(
              new Date(real.sentAt).getTime() - new Date(m.sentAt).getTime(),
            );
            if (timeDiff > 15000) return false;

            // For outbound messages, timestamp proximity is sufficient
            // (user just sent this, any matching outbound within 15s is likely the same)
            if (m.direction === "OUTBOUND") return true;

            // For inbound messages, also require content match
            return real.content === m.content;
          });

          if (matchingReal) {
            // Claim this real message so it can't match other optimistic messages
            claimedRealMessageIds.add(matchingReal.id);
            return false; // Don't keep optimistic, we have a real match
          }
          return true; // Keep optimistic, no real match found
        });

        // Merge and sort by timestamp
        const merged = [...filteredMatrixMessages, ...pendingOptimistic].sort(
          (a, b) => new Date(a.sentAt).getTime() - new Date(b.sentAt).getTime(),
        );

        return merged;
      });
      setLoading(false);
    };

    // Load initially
    loadMatrixMessages();

    // Re-load after a short delay to catch any sync that was in progress
    // This ensures we get the latest messages when opening a conversation
    const refreshTimeout = setTimeout(() => {
      loadMatrixMessages();
    }, 500);

    // Listen for new timeline events at the CLIENT level for this room
    // This is more reliable than room.on() since the room reference can change
    const handleTimeline = (event: any, eventRoom: any) => {
      const eventType = event?.getType?.();
      const isMessage =
        eventType === "m.room.message" || eventType === "m.room.encrypted";
      if (eventRoom?.roomId === matrixRoomId) {
        log.log(
          " [ConversationView] Room.timeline event received for current room",
          {
            eventType,
            isMessage,
            roomId: matrixRoomId.substring(0, 30) + "...",
          },
        );
        loadMatrixMessages();
      }
    };

    // Listen for successful decryptions - when keys arrive from backup,
    // events that previously failed to decrypt will fire this event.
    // Use a dedicated debounce timer so decryption events aren't blocked
    // by the main load debounce (which causes stale "encrypted" UI).
    let decryptionRefreshTimer: NodeJS.Timeout | null = null;
    const handleDecrypted = (event: any) => {
      const eventRoomId = event.getRoomId?.();
      if (eventRoomId === matrixRoomId && !event.isDecryptionFailure?.()) {
        // Batch multiple rapid decryption events into a single reload
        if (decryptionRefreshTimer) clearTimeout(decryptionRefreshTimer);
        decryptionRefreshTimer = setTimeout(() => {
          decryptionRefreshTimer = null;
          // Reset debounce so the reload isn't blocked
          matrixLoadTimeRef.current = 0;
          loadMatrixMessages();
        }, 200);
      }
    };

    // Listen for redaction events to remove deleted messages from UI immediately
    const handleRedaction = (event: any, eventRoom: any) => {
      const eventType = event?.getType?.();
      if (
        eventType === "m.room.redaction" &&
        eventRoom?.roomId === matrixRoomId
      ) {
        const redactedEventId =
          event.event?.redacts || event.getAssociatedId?.();
        if (redactedEventId) {
          log.log(
            " [ConversationView] Redaction event received, removing message:",
            redactedEventId,
          );
          setMessages((prev) =>
            prev.filter(
              (m) =>
                m.matrixEventId !== redactedEventId && m.id !== redactedEventId,
            ),
          );
        }
      }
    };

    // Only set up Matrix event listeners if matrixClient is a proper Matrix SDK client
    // Check for the actual MatrixClient instance methods and verify they are callable
    const onFn = matrixClient && (matrixClient as any).on;
    const offFn = matrixClient && (matrixClient as any).off;
    const getRoomFn = matrixClient && (matrixClient as any).getRoom;

    const hasEventEmitter =
      matrixClient &&
      typeof onFn === "function" &&
      typeof offFn === "function" &&
      typeof getRoomFn === "function" &&
      // Additional check: verify it's a proper EventEmitter by checking for listenerCount
      (typeof (matrixClient as any).listenerCount === "function" ||
        typeof (matrixClient as any).listeners === "function");

    let listenersAttached = false;

    if (hasEventEmitter) {
      try {
        // Use .call() to ensure proper 'this' binding
        onFn.call(matrixClient, "Room.timeline", handleTimeline);
        onFn.call(matrixClient, "Room.timeline", handleRedaction);
        onFn.call(matrixClient, "Event.decrypted", handleDecrypted);
        listenersAttached = true;
        log.log(
          " [ConversationView] Real-time listeners attached for room",
          matrixRoomId.substring(0, 30) + "...",
        );
      } catch (e) {
        log.warn(
          " [ConversationView] Failed to attach real-time listeners:",
          e,
        );
      }
    } else {
      log.warn(
        " [ConversationView] Cannot attach real-time listeners - matrixClient missing event emitter",
        {
          hasClient: !!matrixClient,
          hasOn: typeof onFn === "function",
          hasOff: typeof offFn === "function",
          hasGetRoom: typeof getRoomFn === "function",
        },
      );
    }

    return () => {
      cancelled = true;
      clearTimeout(refreshTimeout);
      if (decryptionRefreshTimer) clearTimeout(decryptionRefreshTimer);

      if (listenersAttached && offFn) {
        try {
          offFn.call(matrixClient, "Room.timeline", handleTimeline);
          offFn.call(matrixClient, "Room.timeline", handleRedaction);
          offFn.call(matrixClient, "Event.decrypted", handleDecrypted);
        } catch {
          // Silently ignore cleanup errors
        }
      }
    };
    // rooms: re-run when sync populates rooms (initial load may fail if room not yet synced)
  }, [conversationId, matrixClient, rooms]);

  // Track whether user is near the bottom of the scroll area
  useEffect(() => {
    const scrollContainer = scrollAreaRef.current?.querySelector(
      "[data-radix-scroll-area-viewport]",
    );
    if (!scrollContainer) return;

    const handleScroll = () => {
      const { scrollTop, scrollHeight, clientHeight } = scrollContainer;
      // "Near bottom" = within 150px of the bottom
      isNearBottomRef.current =
        scrollHeight - scrollTop - clientHeight < 150;
    };

    scrollContainer.addEventListener("scroll", handleScroll, {
      passive: true,
    });
    return () => scrollContainer.removeEventListener("scroll", handleScroll);
  }, []);

  // Scroll to bottom when messages change, but only if user is near bottom
  // or if this is a new conversation (message count went from 0 to >0)
  useEffect(() => {
    if (scrollAreaRef.current && messages.length > 0) {
      const isInitialLoad = prevMessageCountRef.current === 0;
      prevMessageCountRef.current = messages.length;

      if (!isNearBottomRef.current && !isInitialLoad) return;

      const scrollContainer = scrollAreaRef.current.querySelector(
        "[data-radix-scroll-area-viewport]",
      );
      if (scrollContainer) {
        scrollContainer.scrollTop = scrollContainer.scrollHeight;
      }
    }
  }, [messages]);

  // Auto-focus message input when conversation is selected
  useEffect(() => {
    if (conversationId && !loading) {
      // Small delay to ensure DOM is ready after conversation loads
      const timer = setTimeout(() => {
        messageInputRef.current?.focus();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [conversationId, loading]);

  // Send read receipt for the last inbound message when viewing conversation
  useEffect(() => {
    if (
      !conversationId?.startsWith("matrix:") ||
      !matrixConnected ||
      messages.length === 0
    )
      return;

    const matrixRoomId = conversationId.replace("matrix:", "");

    // Find the last inbound message with a Matrix event ID
    const lastInboundMessage = [...messages]
      .reverse()
      .find((msg) => msg.direction === "INBOUND" && msg.matrixEventId);

    if (
      lastInboundMessage?.matrixEventId &&
      lastInboundMessage.matrixEventId !== lastReadReceiptSentRef.current
    ) {
      // Send read receipt for this message
      sendReadReceipt(matrixRoomId, lastInboundMessage.matrixEventId);
      lastReadReceiptSentRef.current = lastInboundMessage.matrixEventId;
    }
  }, [conversationId, matrixConnected, messages, sendReadReceipt]);

  // Fetch read receipts for outbound messages
  useEffect(() => {
    if (!conversationId?.startsWith("matrix:") || !matrixConnected) return;

    const matrixRoomId = conversationId.replace("matrix:", "");

    // Get receipts for all outbound messages that have Matrix event IDs
    const outboundMessages = messages.filter(
      (msg) => msg.direction === "OUTBOUND" && msg.matrixEventId,
    );

    const receiptsMap: Record<string, ReadReceipt[]> = {};
    for (const msg of outboundMessages) {
      if (msg.matrixEventId) {
        const receipts = getReadReceipts(matrixRoomId, msg.matrixEventId);
        if (receipts.length > 0) {
          receiptsMap[msg.id] = receipts;
        }
      }
    }

    setMessageReceipts(receiptsMap);
  }, [conversationId, matrixConnected, messages, getReadReceipts]);

  const fetchConversationDetails = async (convId: string) => {
    try {
      const response = await perf.timeAsync(
        "fetch /api/conversations/[id]",
        "fetch",
        () => fetch(`/api/conversations/${encodeURIComponent(convId)}`),
      );
      if (response.ok) {
        const endParse = perf.startTiming("parse conversation JSON", "compute");
        const data = await response.json();
        endParse();
        if (convId !== shownConversationIdRef.current) return;
        if (data.conversation) {
          setConversation({
            id: data.conversation.id,
            title: data.conversation.title,
            channel: {
              type: data.conversation.channel.type,
              name: data.conversation.channel.name,
            },
            metadata: data.conversation.metadata,
            avatarUrl: data.conversation.avatarUrl,
          });
        }
      }
    } catch (error) {
      log.error("Error fetching conversation details", error);
    }
  };

  const fetchMessages = async (convId: string) => {
    try {
      const response = await perf.timeAsync(
        "fetch /api/messages",
        "fetch",
        () => fetch(`/api/messages?conversationId=${convId}`),
      );

      if (!response.ok) {
        throw new Error("Failed to fetch messages");
      }

      const endParse = perf.startTiming("parse messages JSON", "compute");
      const data = await response.json();
      endParse();

      setMessages(data.messages || []);
      perf.printReport();
    } catch (error) {
      log.error("Error fetching messages", error);
      toast.error(t("conversation.failedToLoad"));
    }
    // Note: loading state is managed by the parent useEffect
  };

  // Send message handler
  const handleSendMessage = useCallback(async () => {
    if (!message.trim() || !conversationId || isSending) return;

    setIsSending(true);
    const messageText = message.trim();
    const currentReply = replyingTo;
    setMessage(""); // Clear immediately for responsiveness
    setReplyingTo(null); // Clear reply

    try {
      // Try to find Matrix room ID from conversation metadata
      const matrixRoomId = conversation?.metadata?.matrixRoomId;

      if (matrixRoomId && matrixConnected) {
        // Send via Matrix (with optional reply)
        await sendMessage(
          matrixRoomId,
          messageText,
          currentReply?.matrixEventId,
        );

        // Optimistically add message to UI
        const optimisticMessage: Message = {
          id: `temp-${Date.now()}`,
          from: "You",
          content: messageText,
          sentAt: new Date().toISOString(),
          isRead: true,
          direction: "OUTBOUND",
          replyTo: currentReply
            ? {
                eventId: currentReply.matrixEventId || currentReply.id,
                sender: currentReply.from,
                body: currentReply.content,
              }
            : undefined,
        };
        setMessages((prev) => [...prev, optimisticMessage]);
      } else {
        // Fallback to API
        const response = await fetch("/api/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            conversationId,
            content: messageText,
          }),
        });

        if (!response.ok) {
          throw new Error("Failed to send message");
        }

        // Refresh messages
        fetchMessages(conversationId);
      }
    } catch (error) {
      log.error("Error sending message", error);
      toast.error(t("conversation.failedToSend"));
      setMessage(messageText); // Restore message on error
      setReplyingTo(currentReply); // Restore reply on error
    } finally {
      setIsSending(false);
      // Keep focus on input for continuous messaging
      // Use multiple attempts to ensure focus persists through re-renders
      const focusInput = () => {
        if (
          messageInputRef.current &&
          document.activeElement !== messageInputRef.current
        ) {
          messageInputRef.current.focus();
        }
      };
      // Immediate attempt
      focusInput();
      // Backup attempts after React state flushes
      requestAnimationFrame(focusInput);
      setTimeout(focusInput, 50);
    }
  }, [
    message,
    conversationId,
    conversation,
    matrixConnected,
    sendMessage,
    isSending,
    replyingTo,
  ]);

  // Handle file selection
  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        // Check file size (25MB limit for Matrix)
        if (file.size > 25 * 1024 * 1024) {
          toast.error(
            t("conversation.attachments.fileTooLarge", { size: "25" }),
          );
          return;
        }
        setSelectedFile(file);
      }
    },
    [],
  );

  // Handle sending attachment (with optional text message)
  const handleSendAttachment = useCallback(async () => {
    if (!selectedFile || !conversationId || isUploading) return;

    const matrixRoomId = conversation?.metadata?.matrixRoomId;
    if (!matrixRoomId || !matrixConnected) {
      // Clear the file and inform user
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      // If there's a text message, inform them to try again
      if (message.trim()) {
        toast.info(t("conversation.attachments.notSupportedRetry"));
      } else {
        toast.error(t("conversation.attachments.cannotSend"));
      }
      return;
    }

    setIsUploading(true);
    setUploadProgress(0);

    try {
      // If there's text in the message input, send it first as a separate message
      const textMessage = message.trim();
      if (textMessage) {
        await sendMessage(matrixRoomId, textMessage);
        // Add optimistic text message to UI
        const optimisticTextMessage: Message = {
          id: `temp-text-${Date.now()}`,
          from: "You",
          content: textMessage,
          sentAt: new Date().toISOString(),
          isRead: true,
          direction: "OUTBOUND",
        };
        setMessages((prev) => [...prev, optimisticTextMessage]);
        setMessage(""); // Clear the text input
      }

      // Then send the attachment
      await sendAttachment(matrixRoomId, selectedFile, (progress) => {
        setUploadProgress(progress);
      });

      // Optimistically add attachment message to UI with local preview
      const isImage = selectedFile.type.startsWith("image/");
      const isVideo = selectedFile.type.startsWith("video/");
      const isAudio = selectedFile.type.startsWith("audio/");

      // Create local blob URL for immediate preview
      const localBlobUrl = URL.createObjectURL(selectedFile);

      const optimisticMessage: Message = {
        id: `temp-${Date.now()}`,
        from: "You",
        content: selectedFile.name,
        sentAt: new Date().toISOString(),
        isRead: true,
        direction: "OUTBOUND",
        // Add media fields for proper rendering
        mediaUrl: localBlobUrl,
        mediaType: isImage
          ? "m.image"
          : isVideo
            ? "m.video"
            : isAudio
              ? "m.audio"
              : "m.file",
        mediaMimeType: selectedFile.type,
      };
      setMessages((prev) => [...prev, optimisticMessage]);
      setSelectedFile(null);
      toast.success(t("conversation.attachments.sentSuccess"));
    } catch (error) {
      log.error("Error sending attachment", error);
      toast.error(t("conversation.attachments.failedToSend"));
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
      // Keep focus on input for continuous messaging
      requestAnimationFrame(() => {
        messageInputRef.current?.focus();
      });
    }
  }, [
    selectedFile,
    conversationId,
    conversation,
    matrixConnected,
    sendAttachment,
    sendMessage,
    message,
    isUploading,
  ]);

  // Clear selected file
  const clearSelectedFile = useCallback(() => {
    setSelectedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }, []);

  // Handle emoji selection
  const handleEmojiSelect = useCallback((emoji: string) => {
    setMessage((prev) => prev + emoji);
    setShowMediaPicker(false);
    // Focus back on input
    messageInputRef.current?.focus();
  }, []);

  // Handle GIF selection - sends as image message
  const handleGifSelect = useCallback(
    async (gifUrl: string) => {
      const matrixRoomId = conversation?.metadata?.matrixRoomId;
      if (!matrixRoomId || !matrixConnected || !sendAttachment) {
        toast.error(t("conversation.attachments.cannotSend"));
        return;
      }

      setShowMediaPicker(false);
      setIsSending(true);

      try {
        // Fetch the GIF and send as image
        const response = await fetch(gifUrl);
        const blob = await response.blob();
        const file = new File([blob], "reaction.gif", { type: "image/gif" });

        await sendAttachment(matrixRoomId, file);
        toast.success(t("conversation.attachments.sentSuccess"));
      } catch (error) {
        console.error("Failed to send GIF:", error);
        toast.error(t("conversation.attachments.failedToSend"));
      } finally {
        setIsSending(false);
      }
    },
    [conversation?.metadata?.matrixRoomId, matrixConnected, sendAttachment, t],
  );

  // Handle sticker selection - sends as image message
  const handleStickerSelect = useCallback(
    async (stickerUrl: string) => {
      const matrixRoomId = conversation?.metadata?.matrixRoomId;
      if (!matrixRoomId || !matrixConnected || !sendAttachment) {
        toast.error(t("conversation.attachments.cannotSend"));
        return;
      }

      setShowMediaPicker(false);
      setIsSending(true);

      try {
        // Handle base64 data URLs (custom stickers) vs regular URLs
        const response = await fetch(stickerUrl);
        const blob = await response.blob();

        const extension = stickerUrl.includes("webp") ? "webp" : "png";
        const file = new File([blob], `sticker.${extension}`, {
          type: `image/${extension}`,
        });

        await sendAttachment(matrixRoomId, file);
        toast.success(t("conversation.attachments.sentSuccess"));
      } catch (error) {
        console.error("Failed to send sticker:", error);
        toast.error(t("conversation.attachments.failedToSend"));
      } finally {
        setIsSending(false);
      }
    },
    [conversation?.metadata?.matrixRoomId, matrixConnected, sendAttachment, t],
  );

  // Handle voice message send
  const handleSendVoiceMessage = useCallback(
    async (audioBlob: Blob, duration: number) => {
      const matrixRoomId = conversation?.metadata?.matrixRoomId;
      if (!matrixRoomId || !matrixConnected || !sendVoiceMessage) {
        toast.error(t("conversation.voice.cannotSend"));
        return;
      }

      setIsRecording(false);

      try {
        // Send via dedicated voice message function (includes MSC3245 voice flag)
        await sendVoiceMessage(matrixRoomId, audioBlob, duration);

        // Optimistically add voice message to UI
        const optimisticMessage: Message = {
          id: `temp-voice-${Date.now()}`,
          from: "You",
          content: `🎤 Voice message (${Math.floor(duration / 60)}:${(duration % 60).toString().padStart(2, "0")})`,
          sentAt: new Date().toISOString(),
          isRead: true,
          direction: "OUTBOUND",
        };
        setMessages((prev) => [...prev, optimisticMessage]);
        toast.success(t("conversation.voice.sent"));
      } catch (error) {
        log.error("VoiceMessage failed to send", error);
        toast.error(t("conversation.voice.failedToSend"));
      }
    },
    [conversation?.metadata?.matrixRoomId, matrixConnected, sendVoiceMessage],
  );

  // Drag and drop handlers
  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current++;
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounterRef.current--;
    if (dragCounterRef.current === 0) {
      setIsDragging(false);
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    dragCounterRef.current = 0;

    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      const file = files[0];
      // Validate file type (images, videos, audio, documents)
      const validTypes = [
        "image/",
        "video/",
        "audio/",
        "application/pdf",
        "text/",
      ];
      const isValid = validTypes.some((type) => file.type.startsWith(type));

      if (isValid) {
        setSelectedFile(file);
        toast.info(t("conversation.readyToSend", { filename: file.name }));
      } else {
        toast.error(t("conversation.unsupportedFileType"));
      }
    }
  }, []);

  // Handle typing indicator
  const handleTyping = useCallback(() => {
    const matrixRoomId = conversation?.metadata?.matrixRoomId;
    if (!matrixRoomId || !matrixConnected || !sendTyping) return;

    // Send typing notification
    sendTyping(matrixRoomId, true);

    // Clear previous timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Set timeout to stop typing indicator after 4 seconds of inactivity
    typingTimeoutRef.current = setTimeout(() => {
      sendTyping(matrixRoomId, false);
    }, 4000);
  }, [conversation?.metadata?.matrixRoomId, matrixConnected, sendTyping]);

  // Stop typing when component unmounts or conversation changes
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, [conversationId]);

  // Handle reaction toggle
  const handleReactionToggle = useCallback(
    async (
      messageEventId: string,
      emoji: string,
      myReactionEventId?: string,
    ) => {
      const matrixRoomId = conversation?.metadata?.matrixRoomId;
      if (!matrixRoomId || !matrixConnected) return;

      try {
        if (myReactionEventId) {
          // Remove existing reaction
          await removeReaction(matrixRoomId, myReactionEventId);
        } else {
          // Add new reaction
          await sendReaction(matrixRoomId, messageEventId, emoji);
        }
      } catch (error) {
        log.error("Error toggling reaction", error);
        toast.error(t("conversation.reaction.failed"));
      }
    },
    [
      conversation?.metadata?.matrixRoomId,
      matrixConnected,
      sendReaction,
      removeReaction,
    ],
  );

  // Handle edit message
  const handleStartEdit = useCallback((msg: Message) => {
    setEditingMessage(msg);
    setEditText(msg.content);
  }, []);

  const handleSaveEdit = useCallback(async () => {
    if (!editingMessage?.matrixEventId || !editText.trim()) return;

    const matrixRoomId = conversation?.metadata?.matrixRoomId;
    if (!matrixRoomId || !matrixConnected) return;

    try {
      await editMessage(
        matrixRoomId,
        editingMessage.matrixEventId,
        editText.trim(),
      );
      setEditingMessage(null);
      setEditText("");
      toast.success(t("conversation.edit.success"));
    } catch (error) {
      log.error("Error editing message", error);
      toast.error(t("conversation.edit.failed"));
    }
  }, [
    editingMessage,
    editText,
    conversation?.metadata?.matrixRoomId,
    matrixConnected,
    editMessage,
  ]);

  const handleCancelEdit = useCallback(() => {
    setEditingMessage(null);
    setEditText("");
  }, []);

  // Handle unsend message
  const handleUnsend = useCallback(
    async (msg: Message) => {
      if (!msg.matrixEventId) return;

      const matrixRoomId = conversation?.metadata?.matrixRoomId;
      if (!matrixRoomId || !matrixConnected) return;

      try {
        await redactMessage(matrixRoomId, msg.matrixEventId);
        toast.success(t("conversation.unsend.success"));
      } catch (error) {
        log.error("Error unsending message", error);
        toast.error(t("conversation.unsend.failed"));
      }
    },
    [conversation?.metadata?.matrixRoomId, matrixConnected, redactMessage],
  );

  // Handle mute conversation
  const handleMuteConversation = useCallback(
    async (mutedUntil: Date | null, muteType: MuteType) => {
      if (!conversationId) return;

      try {
        await muteConversation(conversationId, mutedUntil, muteType);
        toast.success(
          mutedUntil === null
            ? t("conversation.mute.successForever")
            : t("conversation.mute.success", {
                time: format(mutedUntil, "MMM d, h:mm a"),
              }),
        );
      } catch (error) {
        log.error("Error muting conversation", error);
        toast.error(t("conversation.mute.failed"));
      }
    },
    [conversationId, muteConversation],
  );

  // Handle quick quote - insert quoted text into message input
  const handleQuickQuote = useCallback((context: QuoteContext) => {
    // Insert the formatted quote into the message input
    const quoteText = context.formattedQuote.plainText || context.originalText;
    setMessage((prev) => (prev ? `${prev}\n\n${quoteText}` : quoteText));
    messageInputRef.current?.focus();
    toast.success(t("conversation.quote.added"));
  }, []);

  // Load labels for the conversation
  useEffect(() => {
    const loadLabels = async () => {
      setLabelsLoading(true);
      try {
        // Fetch user's labels
        const labelsRes = await fetch("/api/labels");
        if (labelsRes.ok) {
          const labelsData = await labelsRes.json();
          setUserLabels(labelsData.labels || []);
        }

        // Fetch conversation's labels if we have a conversation
        if (conversationId) {
          const convLabelsRes = await fetch(
            `/api/conversations/${encodeURIComponent(conversationId)}/labels`,
          );
          if (convLabelsRes.ok) {
            const convLabelsData = await convLabelsRes.json();
            setConversationLabelIds(convLabelsData.labelIds || []);
          }
        }
      } catch (error) {
        log.error("Error loading labels", error);
      } finally {
        setLabelsLoading(false);
      }
    };

    loadLabels();
  }, [conversationId]);

  // Handle labels selection change
  const handleLabelsChange = useCallback(
    async (labelIds: string[]) => {
      if (!conversationId) return;

      // Optimistic update
      setConversationLabelIds(labelIds);

      try {
        const response = await fetch(
          `/api/conversations/${encodeURIComponent(conversationId)}/labels`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ labelIds }),
          },
        );

        if (!response.ok) {
          throw new Error("Failed to update labels");
        }
      } catch (error) {
        log.error("Error updating labels", error);
        toast.error(t("conversation.labels.updateFailed"));
        // Revert on error
        const convLabelsRes = await fetch(
          `/api/conversations/${encodeURIComponent(conversationId)}/labels`,
        );
        if (convLabelsRes.ok) {
          const convLabelsData = await convLabelsRes.json();
          setConversationLabelIds(convLabelsData.labelIds || []);
        }
      }
    },
    [conversationId],
  );

  // Handle create new label
  const handleCreateLabel = useCallback(
    async (name: string, color: string): Promise<Label> => {
      const response = await fetch("/api/labels", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, color }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || "Failed to create label");
      }

      const newLabel = await response.json();
      setUserLabels((prev) => [...prev, newLabel]);
      toast.success(t("conversation.labels.created", { name }));
      return newLabel;
    },
    [],
  );

  // Simple pattern-based meeting detection for inbound messages
  // This checks for common meeting-related phrases and extracts time references
  const detectMeetingInMessage = useCallback(
    (msg: Message): DetectedMeeting | null => {
      // Only check inbound messages
      if (msg.direction !== "INBOUND") return null;

      // Meeting-related keywords (case-insensitive flags handle lowercase check)
      const meetingPatterns = [
        /\b(let'?s|shall we|can we|could we|want to|wanna)\s+(meet|call|chat|talk|hop on|sync|catch up)/i,
        /\b(schedule|setup|set up|arrange)\s+(a\s+)?(meeting|call|chat|video)/i,
        /\b(meeting|call|appointment|zoom|google meet|teams call)\s+(at|on|for|tomorrow|today|next)/i,
        /\b(available|free)\s+(at|on|for|tomorrow|today|next|this)/i,
        /\b(coffee|lunch|dinner|breakfast)\s+(meeting|tomorrow|today|next|this|at)/i,
      ];

      const hasMeetingIntent = meetingPatterns.some((pattern) =>
        pattern.test(msg.content),
      );
      if (!hasMeetingIntent) return null;

      // Try to extract time references
      const timePatterns = [
        /\b(at|around)\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i,
        /\b(tomorrow|today|monday|tuesday|wednesday|thursday|friday|saturday|sunday)/i,
        /\b(next\s+week|this\s+week|next\s+month)/i,
        /\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?/i,
      ];

      let proposedTime: string | undefined;
      for (const pattern of timePatterns) {
        const match = msg.content.match(pattern);
        if (match) {
          proposedTime = match[0];
          break;
        }
      }

      return {
        isMeetingRequest: true,
        confidence: hasMeetingIntent ? 0.75 : 0.5,
        title: `Meeting from ${msg.from}`,
        proposedDateTime: proposedTime
          ? {
              type: "relative",
              value: proposedTime,
            }
          : undefined,
        attendees: [],
        platform: conversation?.channel?.type || "unknown",
        messageId: msg.id,
        conversationId: conversationId || "",
        originalMessage: msg.content,
        senderName: msg.from,
      };
    },
    [conversationId, conversation],
  );

  // Detect meetings in new messages
  useEffect(() => {
    if (!messages.length) return;

    const newMeetings: Record<string, DetectedMeeting> = {};

    // Check recent inbound messages for meeting intent
    messages.slice(-10).forEach((msg) => {
      if (dismissedMeetings.has(msg.id)) return;
      if (detectedMeetings[msg.id]) return;

      const detected = detectMeetingInMessage(msg);
      if (detected) {
        newMeetings[msg.id] = detected;
      }
    });

    if (Object.keys(newMeetings).length > 0) {
      setDetectedMeetings((prev) => ({ ...prev, ...newMeetings }));
    }
  }, [messages, detectMeetingInMessage, dismissedMeetings, detectedMeetings]);

  // Handle dismissing a meeting detection
  const handleDismissMeeting = useCallback((messageId: string) => {
    setDismissedMeetings((prev) => new Set([...prev, messageId]));
    setDetectedMeetings((prev) => {
      const updated = { ...prev };
      delete updated[messageId];
      return updated;
    });
  }, []);

  // Toggle bookmark on a message (optimistic UI + API)
  const handleToggleBookmark = useCallback(
    async (messageId: string, currentValue?: boolean) => {
      const newValue = !currentValue;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId ? { ...m, isBookmarked: newValue } : m,
        ),
      );
      try {
        const res = await fetch(`/api/messages/${messageId}/bookmark`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isBookmarked: newValue }),
        });
        if (!res.ok) throw new Error("Failed to update bookmark");
      } catch {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId ? { ...m, isBookmarked: currentValue } : m,
          ),
        );
        toast.error("Failed to update bookmark");
      }
    },
    [],
  );

  // Transform messages for conversation search component
  const searchMessages = useMemo(
    () =>
      messages.map((m) => ({
        id: m.id,
        content: m.content,
        from: { name: m.from },
        timestamp: m.sentAt,
      })),
    [messages],
  );

  // Scroll highlighted search result into view
  useEffect(() => {
    if (!highlightedMessageId || !messagesContainerRef.current) return;
    const el = messagesContainerRef.current.querySelector(
      `[data-message-id="${highlightedMessageId}"]`,
    );
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [highlightedMessageId]);

  // Cmd+F opens in-conversation search instead of browser find
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "f" && conversationId) {
        e.preventDefault();
        e.stopPropagation();
        searchRef.current?.open();
      }
    };
    window.addEventListener("keydown", handler, true);
    return () => window.removeEventListener("keydown", handler, true);
  }, [conversationId]);

  // Fetch AI insights for the conversation
  const fetchConversationInsights = useCallback(async () => {
    if (!conversationId || insightsLoading) return;

    setInsightsLoading(true);
    setShowInsights(true);

    try {
      // Get message content for analysis - format for AI API schema
      // API expects: { id, content, sender, timestamp, channel, isFromMe? }
      const channelType = conversation?.channel?.type || "unknown";
      const messageContent = messages.slice(-20).map((m) => ({
        id: m.id,
        content: m.content,
        sender: m.from,
        senderName: m.from,
        timestamp: m.sentAt,
        channel: channelType,
        isFromMe: m.direction === "OUTBOUND",
      }));

      // Fetch priority and summary in parallel
      const [priorityRes, summaryRes] = await Promise.allSettled([
        fetch("/api/ai/prioritize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: messageContent,
          }),
        }),
        fetch("/api/ai/summarize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: messageContent,
          }),
        }),
      ]);

      if (priorityRes.status === "fulfilled" && priorityRes.value.ok) {
        const priorityData = await priorityRes.value.json();
        setInsightsPriority(priorityData);
      }

      if (summaryRes.status === "fulfilled" && summaryRes.value.ok) {
        const summaryData = await summaryRes.value.json();
        setInsightsSummary(summaryData);
      }

      for (const settled of [priorityRes, summaryRes]) {
        if (settled.status !== "fulfilled" || settled.value.ok) continue;
        const connectionFailure = await aiConnectionFailureFrom(settled.value);
        if (connectionFailure) {
          aiConnectionNotice.show(connectionFailure);
          break;
        }
      }
    } catch (error) {
      log.error("Error fetching insights", error);
      toast.error(t("conversation.insights.analyzeFailed"));
    } finally {
      setInsightsLoading(false);
    }
  }, [conversationId, messages, insightsLoading, conversation, aiConnectionNotice]);

  // Get typing users for current room
  const matrixRoomId = conversationId?.startsWith("matrix:")
    ? conversationId.replace("matrix:", "")
    : null;
  const typingUsers =
    matrixRoomId && getTypingUsers ? getTypingUsers(matrixRoomId) : [];

  if (!conversationId) {
    return (
      <div
        className={cn(
          "flex items-center justify-center h-full",
          "bg-background",
          className,
        )}
      >
        <div className="text-center space-y-2">
          <p className="text-muted-foreground">
            {t("conversation.selectConversation")}
          </p>
          <p className="text-sm text-muted-foreground/60">
            {t("conversation.selectConversationDesc")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col h-full relative",
        "bg-background",
        className,
      )}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {/* Drag and drop overlay */}
      {isDragging && (
        <div className="absolute inset-0 z-50 bg-brand-500/10 border-2 border-dashed border-brand-500 rounded-lg flex items-center justify-center backdrop-blur-sm">
          <div className="text-center">
            <div className="w-16 h-16 mx-auto mb-3 rounded-full bg-brand-500/20 flex items-center justify-center">
              <svg
                className="w-8 h-8 text-brand-500"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                />
              </svg>
            </div>
            <p className="text-lg font-medium text-brand-600 dark:text-brand-400">
              {t("conversation.dropFileToAttach")}
            </p>
            <p className="text-sm text-brand-500/70">
              {t("conversation.supportedFileTypes")}
            </p>
          </div>
        </div>
      )}

      {/* Header - minimal */}
      <div className="h-14 md:h-16 px-3 md:px-6 border-b border-border flex items-center justify-between bg-background/50 backdrop-blur-sm">
        <div className="flex items-center gap-2 md:gap-3 min-w-0 flex-1 mr-2">
          <Avatar className="h-8 w-8 md:h-9 md:w-9 ring-2 ring-border shrink-0">
            {conversation?.avatarUrl && (
              <AvatarImage src={conversation.avatarUrl} alt={conversation.title || ""} />
            )}
            <AvatarFallback className="text-xs md:text-sm bg-muted text-foreground">
              {conversation?.title?.charAt(0).toUpperCase() || "?"}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <p className="font-medium text-sm truncate">
              {conversation?.title || "Loading..."}
            </p>
            <p className="text-xs text-muted-foreground truncate">
              {conversation?.channel.name || "Matrix"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-0.5 md:gap-1 shrink-0">
          {/* FaceTime Buttons (iMessage only - native or Matrix-bridged) */}
          {faceTimeAvailable &&
            (conversation?.channel.type === "IMESSAGE" ||
              (conversation?.channel.type === "MATRIX" &&
                (conversation?.metadata as Record<string, unknown>)?.bridgeType
                  ?.toString()
                  .toLowerCase() === "imessage")) && (
              <div className="hidden md:flex items-center">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground hover:text-green-600"
                  onClick={async () => {
                    // Get recipient from conversation metadata or title
                    const recipient =
                      conversation?.metadata?.phoneNumber ||
                      conversation?.metadata?.email ||
                      conversation?.title ||
                      "";
                    if (recipient) {
                      const success = await startFaceTimeCall(recipient, false);
                      if (success) {
                        toast.success(t("conversation.facetime.audioStarting"));
                      } else {
                        toast.error(t("conversation.facetime.audioFailed"));
                      }
                    }
                  }}
                  disabled={faceTimeLoading}
                  title="FaceTime Audio"
                >
                  <CuteCallIcon className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground hover:text-green-600"
                  onClick={async () => {
                    // Get recipient from conversation metadata or title
                    const recipient =
                      conversation?.metadata?.phoneNumber ||
                      conversation?.metadata?.email ||
                      conversation?.title ||
                      "";
                    if (recipient) {
                      const success = await startFaceTimeCall(recipient, true);
                      if (success) {
                        toast.success(t("conversation.facetime.videoStarting"));
                      } else {
                        toast.error(t("conversation.facetime.videoFailed"));
                      }
                    }
                  }}
                  disabled={faceTimeLoading}
                  title="FaceTime Video"
                >
                  <CuteVideoIcon className="h-4 w-4" />
                </Button>
              </div>
            )}

          {/* Disappearing Messages Button - hidden on mobile */}
          {conversationId?.startsWith("matrix:") && (
            <div className="hidden md:block">
            <Popover
              open={showDisappearingSettings}
              onOpenChange={setShowDisappearingSettings}
            >
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8 gap-1.5 text-muted-foreground"
                >
                  <CuteClockIcon
                    className={cn(
                      "h-4 w-4",
                      getDisappearingTimer(
                        conversationId.replace("matrix:", ""),
                      ) && "text-primary",
                    )}
                  />
                  <span className="text-xs">
                    {formatDisappearingTimer(
                      getDisappearingTimer(
                        conversationId.replace("matrix:", ""),
                      ),
                    )}
                  </span>
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-80 p-4">
                <DisappearingMessagesSettings
                  roomId={conversationId.replace("matrix:", "")}
                  onClose={() => setShowDisappearingSettings(false)}
                />
              </PopoverContent>
            </Popover>
            </div>
          )}

          {/* Mute Conversation Button */}
          {conversationId && (
            <MuteDialog
              conversationId={conversationId}
              conversationTitle={conversation?.title}
              onMute={handleMuteConversation}
              trigger={
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 text-muted-foreground hover:text-orange-500"
                  title="Mute conversation"
                >
                  <CuteBellOffIcon className="h-4 w-4" />
                </Button>
              }
            />
          )}

          {/* AI Insights Button - hidden on mobile */}
          {conversationId && messages.length > 0 && (
            <span className="hidden md:inline-flex">
            <Button
              variant="ghost"
              size="icon"
              className={cn(
                "h-8 w-8 text-muted-foreground hover:text-purple-500",
                showInsights && "bg-purple-500/10 text-purple-500",
              )}
              onClick={() => {
                if (!showInsights) {
                  fetchConversationInsights();
                } else {
                  setShowInsights(false);
                }
              }}
              disabled={insightsLoading}
              title="AI Insights"
            >
              <CuteSparklesIcon
                className={cn("h-4 w-4", insightsLoading && "animate-pulse")}
              />
            </Button>
            </span>
          )}

          {/* In-conversation search (Cmd+F) - hidden on mobile */}
          <span className="hidden md:inline-flex">
          <ConversationSearch
            ref={searchRef}
            messages={searchMessages}
            onHighlight={setHighlightedMessageId}
          />
          </span>

          {/* Bookmarks toggle */}
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "h-8 w-8",
              showBookmarks
                ? "text-blue-500"
                : "text-muted-foreground hover:text-primary",
            )}
            onClick={() => setShowBookmarks((v) => !v)}
            aria-label="Toggle bookmarks"
          >
            <CuteBookmarkIcon className="h-4 w-4" />
          </Button>

          {/* Labels Picker - hidden on mobile */}
          {conversationId && (
            <span className="hidden md:inline-flex">
            <LabelPicker
              labels={userLabels}
              selectedLabelIds={conversationLabelIds}
              onSelectionChange={handleLabelsChange}
              onCreateLabel={handleCreateLabel}
              loading={labelsLoading}
              triggerClassName="text-muted-foreground hover:text-primary"
              align="end"
            />
            </span>
          )}

          {/* Pop-out Window Button (Business+ tier, Desktop only) - hidden on mobile */}
          {conversationId && (
            <PopOutButton
              conversationId={conversationId}
              conversationTitle={conversation?.title || "Conversation"}
              variant="ghost"
              size="icon"
              className="hidden md:inline-flex h-8 w-8 text-muted-foreground hover:text-primary"
            />
          )}

          {headerActions}

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                aria-label={t("conversation.messageActions.moreOptions")}
              >
                <CuteMoreHorizontalIcon
                  className="h-4 w-4"
                  aria-hidden="true"
                />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem
                onClick={() => {
                  if (!conversationId) return;
                  const matrixRoomId = conversationId.replace("matrix:", "");
                  const lastInbound = [...messages]
                    .reverse()
                    .find(
                      (msg) =>
                        msg.direction === "INBOUND" && msg.matrixEventId,
                    );
                  if (lastInbound?.matrixEventId) {
                    sendReadReceipt(matrixRoomId, lastInbound.matrixEventId);
                    toast.success("Marked as read");
                  }
                }}
              >
                <CuteCheckCheckIcon className="h-4 w-4 mr-2" />
                Mark as read
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => {
                  const id = conversationId || "";
                  navigator.clipboard.writeText(id);
                  toast.success("Conversation ID copied");
                }}
              >
                <CuteFileIcon className="h-4 w-4 mr-2" />
                Copy ID
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* AI Insights Panel */}
      {showInsights && (
        <div className="flex-shrink-0 border-b border-border/50 p-3 bg-muted/20">
          <InsightsErrorBoundary>
            <ConversationInsights
              priority={insightsPriority}
              summary={insightsSummary}
              isLoading={insightsLoading}
              compact={true}
            />
          </InsightsErrorBoundary>
        </div>
      )}

      {/* Bookmarks Panel */}
      <AnimatePresence>
        {showBookmarks && (
          <BookmarksPanel
            messages={messages.filter((m) => m.isBookmarked)}
            onNavigate={(id) => {
              setHighlightedMessageId(id);
              setTimeout(() => setHighlightedMessageId(null), 2000);
            }}
            onRemoveBookmark={(id) => handleToggleBookmark(id, true)}
            onClose={() => setShowBookmarks(false)}
          />
        )}
      </AnimatePresence>

      {/* Messages - paginated layout */}
      <ScrollArea ref={scrollAreaRef} className="flex-1">
        <div
          ref={messagesContainerRef}
          className="px-6 py-4 space-y-4 overflow-hidden"
        >
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin h-5 w-5 border-2 border-primary border-t-transparent rounded-full" />
            </div>
          ) : messages.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground text-sm">
                {t("conversation.noMessages")}
              </p>
            </div>
          ) : (
            <>
              {/* Load older messages button */}
              {messages.length > displayLimit && (
                <div className="flex justify-center py-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setDisplayLimit((prev) => prev + INITIAL_MESSAGE_LIMIT)
                    }
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    {t("conversation.loadOlderMessages", {
                      count: Math.min(
                        INITIAL_MESSAGE_LIMIT,
                        messages.length - displayLimit,
                      ),
                    })}
                    <span className="ml-1 text-muted-foreground/60">
                      {t("conversation.remainingMessages", {
                        count: messages.length - displayLimit,
                      })}
                    </span>
                  </Button>
                </div>
              )}
              {/* Render only the last displayLimit messages */}
              {messages.slice(-displayLimit).map((msg) => {
                const isOutbound = msg.direction === "OUTBOUND";
                const receipts = messageReceipts[msg.id] || [];
                // Get reactions for this message
                const reactions: AggregatedReaction[] =
                  msg.matrixEventId && matrixRoomId && getAggregatedReactions
                    ? getAggregatedReactions(matrixRoomId, msg.matrixEventId)
                    : [];
                return (
                  <div
                    key={msg.id}
                    data-message-id={msg.id}
                    className={cn(
                      "flex group overflow-hidden",
                      isOutbound ? "justify-end" : "justify-start",
                      highlightedMessageId === msg.id &&
                        "ring-2 ring-brand-500 bg-brand-50/20 dark:bg-brand-950/20 rounded-lg transition-all duration-300",
                    )}
                  >
                    {/* Action buttons for inbound messages (left side) */}
                    {!isOutbound && (
                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity self-center mr-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          aria-label={t("conversation.messageActions.reply")}
                          onClick={() => {
                            setReplyingTo(msg);
                            messageInputRef.current?.focus();
                          }}
                        >
                          <CuteReplyIcon
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          aria-label="Toggle bookmark"
                          onClick={() =>
                            handleToggleBookmark(msg.id, msg.isBookmarked)
                          }
                        >
                          <CuteBookmarkIcon
                            className={cn(
                              "h-3.5 w-3.5",
                              msg.isBookmarked &&
                                "fill-current text-blue-500",
                            )}
                            aria-hidden="true"
                          />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          aria-label="Forward message"
                          onClick={() => {
                            setForwardingMessage(msg);
                            setShowForwardModal(true);
                          }}
                        >
                          <CuteForwardIcon
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </Button>
                        {msg.matrixEventId && (
                          <ReactionPicker
                            onSelect={(emoji) =>
                              handleReactionToggle(msg.matrixEventId!, emoji)
                            }
                            trigger={
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                aria-label={t(
                                  "conversation.messageActions.addReaction",
                                )}
                              >
                                <CuteSmileIcon
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              </Button>
                            }
                          />
                        )}
                      </div>
                    )}

                    <div
                      className={cn(
                        "max-w-[85%] lg:max-w-[75%] min-w-0 space-y-1",
                        isOutbound && "items-end",
                      )}
                    >
                      {!isOutbound && (
                        <p className="text-xs text-muted-foreground px-1">
                          {msg.from}
                        </p>
                      )}

                      {/* Reply context */}
                      {msg.replyTo && (
                        <div
                          className={cn(
                            "flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs mb-1 overflow-hidden max-w-full",
                            isOutbound
                              ? "bg-primary/80 text-primary-foreground/80"
                              : "bg-muted/80",
                          )}
                        >
                          <CuteCornerDownRightIcon className="h-3 w-3 flex-shrink-0" />
                          <span className="font-medium">
                            {msg.replyTo.sender}:
                          </span>
                          <span className="truncate">{msg.replyTo.body}</span>
                        </div>
                      )}

                      <div
                        className={cn(
                          "px-3 py-2 lg:px-4 lg:py-2.5 rounded-2xl text-xs lg:text-sm break-words overflow-hidden [overflow-wrap:anywhere]",
                          isOutbound
                            ? "bg-primary text-primary-foreground rounded-br-md"
                            : "bg-muted text-foreground rounded-bl-md",
                        )}
                      >
                        {msg.mediaUrl && msg.mediaType === "m.image" ? (
                          <div>
                            {/* Render image - handle blob URLs, mxc URLs, and encrypted media */}
                            {(() => {
                              // Local blob URL (optimistic outbound message)
                              if (msg.mediaUrl.startsWith("blob:")) {
                                const blobUrl = msg.mediaUrl;
                                return (
                                  <img
                                    src={blobUrl}
                                    alt={msg.content || "Image"}
                                    className="max-w-[280px] max-h-[280px] rounded-lg object-contain cursor-pointer hover:opacity-90 transition-opacity"
                                    onClick={() =>
                                      setPreviewImage({
                                        src: blobUrl,
                                        alt: msg.content || "Image",
                                      })
                                    }
                                    loading="lazy"
                                  />
                                );
                              }

                              // Encrypted media - decrypt and display
                              if (
                                msg.isEncryptedMedia &&
                                msg.encryptionInfo &&
                                msg.mediaUrl
                              ) {
                                return (
                                  <EncryptedMedia
                                    mxcUrl={msg.mediaUrl}
                                    encryptionInfo={msg.encryptionInfo}
                                    mimeType={msg.mediaMimeType}
                                    alt={msg.content || "Encrypted image"}
                                    matrixClient={matrixClient}
                                  />
                                );
                              }

                              // Unencrypted mxc:// URLs - use authenticated fetch
                              if (msg.mediaUrl.startsWith("mxc://")) {
                                return (
                                  <EncryptedMedia
                                    mxcUrl={msg.mediaUrl}
                                    mimeType={msg.mediaMimeType}
                                    alt={msg.content || "Image"}
                                    matrixClient={matrixClient}
                                  />
                                );
                              }

                              // External HTTP/HTTPS URLs (Discord CDN, etc.)
                              if (
                                msg.mediaUrl.startsWith("http://") ||
                                msg.mediaUrl.startsWith("https://")
                              ) {
                                return (
                                  <img
                                    src={msg.mediaUrl}
                                    alt={msg.content || "Image"}
                                    className="max-w-[280px] max-h-[280px] rounded-lg object-contain cursor-pointer hover:opacity-90 transition-opacity"
                                    onClick={() =>
                                      setPreviewImage({
                                        src: msg.mediaUrl!,
                                        alt: msg.content || "Image",
                                      })
                                    }
                                    loading="lazy"
                                    onError={(e) => {
                                      const target =
                                        e.target as HTMLImageElement;
                                      target.style.display = "none";
                                      const parent = target.parentElement;
                                      if (parent) {
                                        const fallback =
                                          document.createElement("a");
                                        fallback.href = msg.mediaUrl!;
                                        fallback.target = "_blank";
                                        fallback.rel = "noopener noreferrer";
                                        fallback.className =
                                          "text-blue-500 underline break-all";
                                        fallback.textContent = msg.mediaUrl!;
                                        parent.appendChild(fallback);
                                      }
                                    }}
                                  />
                                );
                              }

                              // Final fallback - show download link
                              return (
                                <a
                                  href={msg.mediaUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs text-blue-500 underline break-all"
                                >
                                  {msg.content || "Download attachment"}
                                </a>
                              );
                            })()}
                          </div>
                        ) : msg.mediaUrl &&
                          (msg.mediaType === "m.file" ||
                            msg.mediaType === "m.video" ||
                            msg.mediaType === "m.audio") ? (
                          <div className="flex items-center gap-2">
                            <CuteFileIcon className="h-4 w-4 flex-shrink-0" />
                            <span className="break-all">{msg.content}</span>
                          </div>
                        ) : isEmailMessage(msg, conversation) &&
                          isHtmlContent(msg.content) ? (
                          // Render HTML emails properly (Gmail, etc.)
                          <div
                            className="prose prose-sm dark:prose-invert max-w-none [&_table]:w-full [&_img]:max-w-full [&_img]:h-auto email-content"
                            dangerouslySetInnerHTML={{
                              __html: sanitizeHtmlContent(msg.content),
                            }}
                          />
                        ) : msg.content === "Message unavailable" ? (
                          <span className="flex items-center gap-1.5 text-muted-foreground italic text-xs">
                            <CuteLockIcon className="h-3 w-3 flex-shrink-0" />
                            Message unavailable (encrypted)
                          </span>
                        ) : (
                          <span className="break-all [word-break:break-all] whitespace-pre-wrap text-inherit">
                            {msg.mentionedUserIds && msg.mentionedUserIds.length > 0
                              ? renderMentionSegments(
                                  parseMentionSegments(
                                    cleanMatrixUrls(stripMatrixQuotePrefix(msg.content)),
                                    msg.mentionedUserIds,
                                    matrixClient?.getUserId?.() || "",
                                    (userId: string) =>
                                      matrixClient?.getRoom?.(conversation?.metadata?.matrixRoomId)?.getMember?.(userId) || null,
                                  ),
                                )
                              : cleanMatrixUrls(stripMatrixQuotePrefix(msg.content))}
                          </span>
                        )}

                        {/* Link previews for text messages */}
                        {msg.content &&
                          !msg.mediaUrl &&
                          !isHtmlContent(msg.content) && (
                            <LinkPreviews text={msg.content} maxPreviews={2} />
                          )}
                      </div>
                      <div
                        className={cn(
                          "flex items-center gap-1 px-1",
                          isOutbound && "justify-end",
                        )}
                      >
                        <p className="text-[10px] text-muted-foreground">
                          {format(new Date(msg.sentAt), "h:mm a")}
                        </p>
                        {/* Read receipts for outbound messages */}
                        {isOutbound && receipts.length > 0 && (
                          <div className="flex items-center -space-x-1.5 ml-1">
                            {receipts.slice(0, 3).map((receipt) => (
                              <Avatar
                                key={receipt.userId}
                                className="h-3.5 w-3.5 border border-background"
                                title={`Read by ${receipt.displayName || receipt.userId}`}
                              >
                                {receipt.avatarUrl && (
                                  <AvatarImage
                                    src={receipt.avatarUrl}
                                    alt={receipt.displayName || receipt.userId}
                                  />
                                )}
                                <AvatarFallback className="text-[6px]">
                                  {(receipt.displayName || receipt.userId)
                                    .charAt(0)
                                    .toUpperCase()}
                                </AvatarFallback>
                              </Avatar>
                            ))}
                            {receipts.length > 3 && (
                              <span className="text-[9px] text-muted-foreground ml-1">
                                +{receipts.length - 3}
                              </span>
                            )}
                          </div>
                        )}
                        {/* Double check for delivered/read (single chat) */}
                        {isOutbound && receipts.length === 0 && msg.isRead && (
                          <CuteCheckCheckIcon className="h-3 w-3 text-brand-500 ml-0.5" />
                        )}
                      </div>

                      {/* Reactions bar */}
                      {reactions.length > 0 && msg.matrixEventId && (
                        <ReactionBar
                          reactions={reactions}
                          onToggle={(emoji, myReactionEventId) =>
                            handleReactionToggle(
                              msg.matrixEventId!,
                              emoji,
                              myReactionEventId,
                            )
                          }
                          className={
                            isOutbound ? "justify-end" : "justify-start"
                          }
                        />
                      )}

                      {/* Meeting Detection Banner - shows for inbound messages with detected meetings */}
                      {!isOutbound &&
                        detectedMeetings[msg.id] &&
                        !dismissedMeetings.has(msg.id) && (
                          <MeetingAction
                            meeting={detectedMeetings[msg.id]}
                            onDismiss={() => handleDismissMeeting(msg.id)}
                            className="mt-2"
                          />
                        )}
                    </div>

                    {/* Action buttons for outbound messages (right side) */}
                    {isOutbound && (
                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity self-center ml-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          aria-label={t("conversation.messageActions.reply")}
                          onClick={() => {
                            setReplyingTo(msg);
                            messageInputRef.current?.focus();
                          }}
                        >
                          <CuteReplyIcon
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          aria-label="Toggle bookmark"
                          onClick={() =>
                            handleToggleBookmark(msg.id, msg.isBookmarked)
                          }
                        >
                          <CuteBookmarkIcon
                            className={cn(
                              "h-3.5 w-3.5",
                              msg.isBookmarked &&
                                "fill-current text-blue-500",
                            )}
                            aria-hidden="true"
                          />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6"
                          aria-label="Forward message"
                          onClick={() => {
                            setForwardingMessage(msg);
                            setShowForwardModal(true);
                          }}
                        >
                          <CuteForwardIcon
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                        </Button>
                        {msg.matrixEventId && (
                          <>
                            <ReactionPicker
                              onSelect={(emoji) =>
                                handleReactionToggle(msg.matrixEventId!, emoji)
                              }
                              trigger={
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6"
                                  aria-label={t(
                                    "conversation.messageActions.addReaction",
                                  )}
                                >
                                  <CuteSmileIcon
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </Button>
                              }
                            />
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              aria-label={t("conversation.messageActions.edit")}
                              onClick={() => handleStartEdit(msg)}
                            >
                              <CutePencilIcon
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6 text-destructive hover:text-destructive"
                              aria-label={t(
                                "conversation.messageActions.unsend",
                              )}
                              onClick={() => handleUnsend(msg)}
                            >
                              <CuteTrashIcon
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            </Button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>
      </ScrollArea>

      {/* Quick Quote - appears when user selects text in messages */}
      {messagesContainerRef.current && (
        <QuickQuote
          containerRef={messagesContainerRef as React.RefObject<HTMLElement>}
          platform={
            (conversation?.channel?.type?.toLowerCase() || "email") as
              | "email"
              | "slack"
              | "discord"
              | "matrix"
          }
          onQuote={handleQuickQuote}
          messageAuthor={
            messages.length > 0
              ? messages[messages.length - 1]?.from
              : undefined
          }
          conversationId={conversationId}
          originalSubject={conversation?.metadata?.subject}
          enabled={true}
          minSelectionLength={5}
        />
      )}

      {/* Typing Indicator */}
      {typingUsers.length > 0 && (
        <TypingIndicator
          typingUsers={typingUsers}
          className="border-t border-border/50"
        />
      )}

      {/* Edit mode inline editor */}
      {editingMessage && (
        <div className="border-t border-border bg-amber-50 dark:bg-amber-900/20 px-4 py-3">
          <div className="flex items-center gap-2 mb-2">
            <CutePencilIcon
              className="h-4 w-4 text-amber-600"
              aria-hidden="true"
            />
            <span
              className="text-xs font-medium text-amber-700 dark:text-amber-400"
              id="edit-message-label"
            >
              {t("conversation.editingMessage")}
            </span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              className="flex-1 h-10 px-3 rounded-lg border border-amber-200 dark:border-amber-800 bg-card text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/20"
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSaveEdit();
                if (e.key === "Escape") handleCancelEdit();
              }}
              autoFocus
              aria-labelledby="edit-message-label"
            />
            <Button size="sm" variant="outline" onClick={handleCancelEdit}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleSaveEdit}
              disabled={!editText.trim()}
            >
              Save
            </Button>
          </div>
        </div>
      )}

      {/* Message Input - minimal */}
      <div className="border-t border-border bg-background/50 backdrop-blur-sm">
        {/* Smart Reply Suggestions */}
        {(smartReplies.length > 0 || smartRepliesLoading) && (
          <div className="px-4 pt-3 pb-2">
            <div className="flex items-center gap-2 mb-2">
              <CuteSparklesIcon className="h-4 w-4 text-brand-500" />
              <span className="text-xs font-medium text-muted-foreground">
                {smartRepliesLoading
                  ? t("conversation.generatingReplies")
                  : t("conversation.smartReplies")}
              </span>
            </div>
            {smartRepliesLoading ? (
              <div className="flex gap-2">
                {[1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-9 flex-1 bg-brand-100/50 dark:bg-brand-950/20 rounded-full animate-pulse"
                  />
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {smartReplies.map((reply, index) => (
                  <button
                    key={index}
                    onClick={() => {
                      setMessage(reply.text);
                      onSmartReplyUsed?.();
                      messageInputRef.current?.focus();
                    }}
                    className={cn(
                      "px-4 py-2 rounded-full text-sm transition-all",
                      "bg-brand-50 dark:bg-brand-950/30 hover:bg-brand-100 dark:hover:bg-brand-950/50",
                      "border border-brand-200 dark:border-brand-800 hover:border-brand-300 dark:hover:border-brand-700",
                      "text-brand-700 dark:text-brand-300",
                      "max-w-full truncate",
                    )}
                    title={reply.text}
                  >
                    {reply.text.length > 60
                      ? reply.text.substring(0, 60) + "..."
                      : reply.text}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Reply preview */}
        {replyingTo && (
          <div className="px-4 pt-3 pb-2">
            <div className="flex items-center gap-2 p-2 bg-brand-50 dark:bg-brand-950/20 rounded-lg border-l-2 border-brand-500">
              <CuteReplyIcon className="h-4 w-4 text-brand-500 flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-brand-700 dark:text-brand-400">
                  Replying to {replyingTo.from}
                </p>
                <p className="text-sm text-muted-foreground truncate">
                  {replyingTo.content}
                </p>
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={() => setReplyingTo(null)}
                aria-label={t("conversation.cancelReply")}
              >
                <CuteXIcon className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
          </div>
        )}

        {/* Selected file preview */}
        {selectedFile && (
          <div className="px-4 pt-3 pb-2">
            <div className="flex items-center gap-2 p-2 bg-muted rounded-lg">
              {selectedFile.type.startsWith("image/") ? (
                <CuteImageIcon className="h-5 w-5 text-brand-500" />
              ) : (
                <CuteFileIcon className="h-5 w-5 text-muted-foreground" />
              )}
              <span className="text-sm flex-1 truncate">
                {selectedFile.name}
              </span>
              <span className="text-xs text-muted-foreground">
                {(selectedFile.size / 1024).toFixed(1)} KB
              </span>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={clearSelectedFile}
                disabled={isUploading}
                aria-label={t("common.remove")}
              >
                <CuteXIcon className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>
            {isUploading && (
              <div className="mt-2">
                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-brand-500 to-cyan-500 transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
                <p className="text-xs text-muted-foreground mt-1 text-center">
                  {t("conversation.uploadingProgress", {
                    progress: uploadProgress,
                  })}
                </p>
              </div>
            )}
          </div>
        )}

        <div className="p-4 flex items-center gap-2">
          {/* Hidden file input */}
          <input
            ref={fileInputRef}
            type="file"
            onChange={handleFileSelect}
            className="hidden"
            accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt,.zip"
            aria-label={t("conversation.attachments.selectFile")}
          />

          {/* Attachment button */}
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10 rounded-full text-muted-foreground hover:text-foreground"
            onClick={() => fileInputRef.current?.click()}
            disabled={isSending || isUploading}
            aria-label={t("conversation.attachments.attach")}
          >
            <CutePaperclipIcon className="h-5 w-5" aria-hidden="true" />
          </Button>

          {/* Media picker (Emoji, GIF, Sticker) */}
          {!isRecording && (
            <Popover open={showMediaPicker} onOpenChange={setShowMediaPicker}>
              <PopoverTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-10 w-10 rounded-full text-muted-foreground hover:text-foreground"
                  disabled={isSending || isUploading}
                  aria-label={t("conversation.messageActions.addReaction")}
                >
                  <CuteSmileIcon className="h-5 w-5" aria-hidden="true" />
                </Button>
              </PopoverTrigger>
              <PopoverContent
                side="top"
                align="start"
                className="w-[380px] p-0 border-0 bg-transparent shadow-none"
              >
                <MediaPicker
                  onEmojiSelect={handleEmojiSelect}
                  onGifSelect={handleGifSelect}
                  onStickerSelect={handleStickerSelect}
                  onClose={() => setShowMediaPicker(false)}
                  giphyApiKey={process.env.NEXT_PUBLIC_GIPHY_API_KEY}
                />
              </PopoverContent>
            </Popover>
          )}

          {/* Voice recorder - shows mic button when idle, recording UI when recording */}
          <VoiceRecorder
            onSend={handleSendVoiceMessage}
            onRecordingChange={setIsRecording}
            disabled={isSending || isUploading || !!selectedFile}
          />

          {/* Text input and send - hidden when recording */}
          {!isRecording && (
            <>
              <div className="relative flex-1">
                <input
                  ref={messageInputRef}
                  type="text"
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    handleTyping();
                    autocomplete.updateInput(e.target.value);
                  }}
                  placeholder={t("conversation.typeMessage")}
                  aria-label={t("conversation.typeMessage")}
                  className="w-full h-11 px-4 rounded-full border border-border bg-card text-foreground text-base placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500"
                  onKeyDown={(e) => {
                    if (e.key === "Tab" && autocomplete.ghostText) {
                      e.preventDefault();
                      const result = autocomplete.accept();
                      if (result) {
                        setMessage(result);
                        autocomplete.updateInput(result);
                      }
                      return;
                    }
                    if (e.key === "Escape" && autocomplete.ghostText) {
                      e.preventDefault();
                      autocomplete.dismiss();
                      return;
                    }
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      autocomplete.dismiss();
                      if (selectedFile) {
                        handleSendAttachment();
                      } else {
                        handleSendMessage();
                      }
                    }
                  }}
                  disabled={isSending || isUploading}
                />
                {/* Ghost text overlay */}
                {autocomplete.ghostText && (
                  <div
                    className="absolute inset-0 h-11 px-4 flex items-center pointer-events-none overflow-hidden"
                    aria-hidden="true"
                  >
                    <span className="text-sm whitespace-pre invisible">{message}</span>
                    <span className="text-sm text-muted-foreground/40 whitespace-pre">
                      {autocomplete.ghostText}
                    </span>
                  </div>
                )}
              </div>
              <Button
                size="icon"
                className="h-11 w-11 rounded-full bg-gradient-to-r from-brand-500 to-cyan-500 hover:from-brand-600 hover:to-cyan-600 text-white border-0"
                disabled={
                  (!message.trim() && !selectedFile) || isSending || isUploading
                }
                onClick={
                  selectedFile ? handleSendAttachment : handleSendMessage
                }
                aria-label={t("conversation.send")}
              >
                {isSending || isUploading ? (
                  <CuteLoaderIcon
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <CuteSendIcon className="h-4 w-4" aria-hidden="true" />
                )}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Image preview modal */}
      {previewImage && (
        <ImagePreviewModal
          src={previewImage.src}
          alt={previewImage.alt}
          onClose={() => setPreviewImage(null)}
        />
      )}

      {/* Forward Modal */}
      <ForwardModal
        open={showForwardModal}
        onOpenChange={setShowForwardModal}
        message={
          forwardingMessage
            ? {
                id: forwardingMessage.id,
                from: forwardingMessage.from,
                content: forwardingMessage.content,
                platform: conversation?.channel?.type,
              }
            : null
        }
        rooms={(rooms || []).map((r: any) => {
          const members = (r.getJoinedMembers?.() || []) as any[];
          const bridgeType = detectBridgeType(
            members.map((m: any) => ({ userId: m.userId })),
          );
          // Resolve a meaningful display name — room.name can be the bot user ID
          let displayName = r.name || "";
          const isBotName = /^@\w+bot:/i.test(displayName) || /^@mautrix-/i.test(displayName);
          if (!displayName || isBotName) {
            const myId = matrixClient?.getUserId?.();
            const otherMembers = members.filter(
              (m: any) =>
                m.userId !== myId &&
                !/bot:/i.test(m.userId) &&
                !/^@mautrix-/i.test(m.userId),
            );
            const names = otherMembers
              .map((m: any) => m.name || m.rawDisplayName)
              .filter(Boolean);
            if (names.length > 0) {
              displayName = names.slice(0, 3).join(", ");
              if (names.length > 3) displayName += ` +${names.length - 3}`;
            }
          }
          return {
            roomId: r.roomId,
            name: displayName,
            bridgeType,
          };
        })}
        onForwardToRoom={async (roomId, text) => {
          await sendMessage(roomId, text);
        }}
      />
    </div>
  );
}
