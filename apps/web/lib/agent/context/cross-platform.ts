/**
 * Cross-Platform Context Builder
 *
 * Builds unified context by finding a contact across all platforms
 * and gathering relevant conversation history from each.
 *
 * Detection Priority (Most to Least Reliable):
 * 1. Email exact match - Email is unique identifier
 * 2. Phone number match - Phone is reliable but needs normalization
 * 3. ConversationContact link - Existing database relationship
 * 4. Name + other signal - Name alone is ambiguous
 */

import { prisma } from "@/lib/db/prisma";
import type { ChannelType } from "@prisma/client";
import type {
  CrossPlatformContext,
  CrossPlatformConversation,
  ConversationMessage,
  RelationshipSignals,
} from "../core/types";

export interface BuildCrossPlatformContextInput {
  userId: string;
  senderEmail?: string;
  senderName?: string;
  senderPhone?: string;
  currentConversationId: string;
}

export interface BuildCrossPlatformContextOptions {
  /** Max conversations to include from other platforms */
  maxRelatedConversations?: number;
  /** Max messages to fetch per conversation */
  messagesPerConversation?: number;
  /** How far back to look for messages (days) */
  lookbackDays?: number;
}

const DEFAULT_OPTIONS: Required<BuildCrossPlatformContextOptions> = {
  maxRelatedConversations: 5,
  messagesPerConversation: 3,
  lookbackDays: 30,
};

/**
 * Build cross-platform context for a contact
 *
 * This is the main entry point. Given sender info from an incoming message,
 * it finds the contact across all platforms and gathers relationship context.
 */
export async function buildCrossPlatformContext(
  input: BuildCrossPlatformContextInput,
  options: BuildCrossPlatformContextOptions = {},
): Promise<CrossPlatformContext | undefined> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const {
    userId,
    senderEmail,
    senderName,
    senderPhone,
    currentConversationId,
  } = input;

  // Step 1: Find the contact using priority-based detection
  const contact = await findContact(
    userId,
    senderEmail,
    senderName,
    senderPhone,
  );
  if (!contact) {
    return undefined;
  }

  // Step 2: Find related conversations across platforms
  const relatedConversations = await findRelatedConversations(
    userId,
    contact,
    currentConversationId,
    opts,
  );

  // Step 3: Build relationship signals
  const relationshipSignals = await buildRelationshipSignals(
    userId,
    contact,
    relatedConversations,
  );

  // Step 4: Fetch recent messages from related conversations
  const conversationsWithMessages = await fetchRecentMessages(
    relatedConversations,
    opts.messagesPerConversation,
  );

  const platforms = extractPlatforms(contact, relatedConversations);

  return {
    contact: {
      id: contact.id,
      name: contact.name || senderName || "Unknown",
      email: contact.email || senderEmail,
      phone: extractPhone(contact),
      platforms,
    },
    relatedConversations: conversationsWithMessages,
    relationshipSignals,
  };
}

/**
 * Normalize phone number for comparison
 * Strips non-digits and handles US country code
 */
function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  // Handle US numbers: if 11 digits starting with 1, take last 10
  if (digits.length === 11 && digits.startsWith("1")) {
    return digits.slice(1);
  }
  return digits;
}

/**
 * Find contact using priority-based detection:
 * 1. Email (most reliable)
 * 2. Phone number (with normalization)
 * 3. Name (least reliable, requires minimum length)
 */
async function findContact(
  userId: string,
  email?: string,
  name?: string,
  phone?: string,
): Promise<{
  id: string;
  name: string | null;
  email: string | null;
  metadata: unknown;
} | null> {
  // Priority 1: Try email first (most reliable)
  if (email) {
    const contact = await prisma.contact.findFirst({
      where: { userId, email },
      select: { id: true, name: true, email: true, metadata: true },
    });
    if (contact) return contact;
  }

  // Priority 2: Try phone number (with normalization)
  if (phone) {
    const normalizedPhone = normalizePhone(phone);
    const orConditions = [
      { metadata: { path: ["phone"], string_contains: normalizedPhone } },
    ];

    // Also check last 10 digits in case stored format differs
    if (normalizedPhone.length >= 10) {
      orConditions.push({
        metadata: {
          path: ["phone"],
          string_contains: normalizedPhone.slice(-10),
        },
      });
    }

    const contact = await prisma.contact.findFirst({
      where: {
        userId,
        OR: orConditions,
      },
      select: { id: true, name: true, email: true, metadata: true },
    });
    if (contact) return contact;
  }

  // Priority 3: Try name (least reliable, requires min 2 chars)
  if (name && name.length >= 2) {
    // Clean platform suffixes like "(Slack)" or "(via Gmail)"
    const cleanName = name.replace(/\s*\([^)]+\)\s*$/, "").trim();
    if (cleanName.length >= 2) {
      const contact = await prisma.contact.findFirst({
        where: {
          userId,
          name: { contains: cleanName, mode: "insensitive" },
        },
        select: { id: true, name: true, email: true, metadata: true },
      });
      if (contact) return contact;
    }
  }

  return null;
}

/**
 * Find conversations with this contact across all platforms
 */
async function findRelatedConversations(
  userId: string,
  contact: {
    id: string;
    name: string | null;
    email: string | null;
    metadata: unknown;
  },
  excludeConversationId: string,
  options: Required<BuildCrossPlatformContextOptions>,
): Promise<
  Array<{
    id: string;
    platform: ChannelType;
    title?: string;
    lastMessageAt: Date;
    messageCount: number;
  }>
> {
  const lookbackDate = new Date();
  lookbackDate.setDate(lookbackDate.getDate() - options.lookbackDays);

  // Build search conditions based on contact info
  const searchConditions: Array<Record<string, unknown>> = [];

  // Search by email in conversation title
  if (contact.email) {
    searchConditions.push({
      title: { contains: contact.email, mode: "insensitive" },
    });
  }

  // Search by name in conversation title
  if (contact.name) {
    const cleanName = contact.name
      .replace(/\s*\([^)]+\)\s*$/, "") // Remove platform suffixes
      .trim();
    if (cleanName.length >= 2) {
      searchConditions.push({
        title: { contains: cleanName, mode: "insensitive" },
      });
    }
  }

  // Search by phone in conversation title
  const phone = extractPhone(contact);
  if (phone) {
    const phoneDigits = phone.replace(/\D/g, "");
    searchConditions.push({ title: { contains: phoneDigits } });
    // Also try last 10 digits for US numbers
    if (phoneDigits.length > 10) {
      searchConditions.push({ title: { contains: phoneDigits.slice(-10) } });
    }
  }

  // Also search via ConversationContact junction table
  searchConditions.push({
    contacts: { some: { contactId: contact.id } },
  });

  if (searchConditions.length === 0) {
    return [];
  }

  const conversations = await prisma.conversation.findMany({
    where: {
      userId,
      id: { not: excludeConversationId },
      lastMessageAt: { gte: lookbackDate },
      OR: searchConditions,
    },
    include: {
      channel: { select: { type: true } },
      _count: { select: { messages: true } },
    },
    orderBy: { lastMessageAt: "desc" },
    take: options.maxRelatedConversations,
  });

  return conversations.map((conv) => ({
    id: conv.id,
    platform: conv.channel.type,
    title: conv.title || undefined,
    lastMessageAt: conv.lastMessageAt || new Date(),
    messageCount: conv._count.messages,
  }));
}

/**
 * Build aggregated relationship signals
 */
async function buildRelationshipSignals(
  userId: string,
  contact: { id: string; name: string | null; email: string | null },
  conversations: Array<{
    id: string;
    platform: ChannelType;
    messageCount: number;
    lastMessageAt: Date;
  }>,
): Promise<RelationshipSignals> {
  // Build OR conditions for counting total interactions
  const orConditions: Array<Record<string, unknown>> = [];
  if (contact.email) {
    orConditions.push({ from: contact.email });
  }
  if (contact.name) {
    orConditions.push({
      from: { contains: contact.name, mode: "insensitive" },
    });
  }

  // Count total interactions from this contact
  const totalInteractions =
    orConditions.length > 0
      ? await prisma.message.count({
          where: {
            userId,
            OR: orConditions,
          },
        })
      : 0;

  // Find primary platform (most messages)
  const platformCounts = conversations.reduce(
    (acc, conv) => {
      acc[conv.platform] = (acc[conv.platform] || 0) + conv.messageCount;
      return acc;
    },
    {} as Record<ChannelType, number>,
  );

  const primaryPlatform = Object.entries(platformCounts).sort(
    ([, a], [, b]) => b - a,
  )[0]?.[0] as ChannelType | undefined;

  // Find last interaction
  const lastInteraction =
    conversations.length > 0
      ? conversations.reduce(
          (latest, conv) =>
            conv.lastMessageAt > latest ? conv.lastMessageAt : latest,
          conversations[0].lastMessageAt,
        )
      : undefined;

  // Find pending commitments from user's outbound messages
  const pendingCommitments = await findPendingCommitments(
    userId,
    conversations.map((c) => c.id),
  );

  return {
    totalInteractions,
    lastInteraction,
    primaryPlatform,
    pendingCommitments,
  };
}

/**
 * Find pending commitments from user's outbound messages
 * Uses pattern matching to detect commitment language
 */
async function findPendingCommitments(
  userId: string,
  conversationIds: string[],
): Promise<string[]> {
  if (conversationIds.length === 0) {
    return [];
  }

  // Commitment patterns to look for in recent outbound messages
  const commitmentPatterns = [
    /I('ll| will) (send|get back|follow up|check|look into|get you)/i,
    /Let me (send|get back|check|look into|find out)/i,
    /I('ll| will) have (it|that|this) (to you|ready|done)/i,
    /(Will|I'll) (do|complete|finish) (this|that|it)/i,
    /I('ll| will) (schedule|set up|arrange|book)/i,
  ];

  // Look back 7 days for recent commitments
  const lookbackDate = new Date();
  lookbackDate.setDate(lookbackDate.getDate() - 7);

  const recentOutboundMessages = await prisma.message.findMany({
    where: {
      userId,
      conversationId: { in: conversationIds },
      direction: "OUTBOUND",
      sentAt: { gte: lookbackDate },
    },
    orderBy: { sentAt: "desc" },
    take: 50, // Limit to recent messages
    select: {
      content: true,
    },
  });

  const commitments: string[] = [];

  for (const msg of recentOutboundMessages) {
    for (const pattern of commitmentPatterns) {
      const match = msg.content.match(pattern);
      if (match) {
        // Extract a short snippet around the match
        const snippet = extractCommitmentSnippet(msg.content, match[0]);
        if (snippet && !commitments.includes(snippet)) {
          commitments.push(snippet);
          if (commitments.length >= 5) break; // Limit to 5 commitments
        }
      }
    }
    if (commitments.length >= 5) break;
  }

  return commitments;
}

/**
 * Extract a short snippet containing the commitment
 */
function extractCommitmentSnippet(content: string, match: string): string {
  const maxLength = 100;
  const matchIndex = content.indexOf(match);

  if (content.length <= maxLength) {
    return content.trim();
  }

  // Try to get context around the match
  const start = Math.max(0, matchIndex - 20);
  const end = Math.min(content.length, matchIndex + match.length + 50);
  let snippet = content.slice(start, end).trim();

  // Add ellipsis if truncated
  if (start > 0) snippet = "..." + snippet;
  if (end < content.length) snippet = snippet + "...";

  return snippet;
}

/**
 * Fetch recent messages from each conversation
 * Uses a single batched query to avoid N+1 problem
 */
async function fetchRecentMessages(
  conversations: Array<{
    id: string;
    platform: ChannelType;
    title?: string;
    lastMessageAt: Date;
    messageCount: number;
  }>,
  messagesPerConversation: number,
): Promise<CrossPlatformConversation[]> {
  if (conversations.length === 0) {
    return [];
  }

  const conversationIds = conversations.map((c) => c.id);

  // Batch query: fetch all messages for all conversations at once
  // We fetch more than needed and slice per-conversation in memory
  // to avoid multiple round trips
  const allMessages = await prisma.message.findMany({
    where: { conversationId: { in: conversationIds } },
    orderBy: { sentAt: "desc" },
    select: {
      id: true,
      content: true,
      from: true,
      direction: true,
      sentAt: true,
      conversationId: true,
    },
  });

  // Group messages by conversation ID
  const messagesByConversation = new Map<
    string,
    Array<{
      id: string;
      content: string;
      from: string;
      direction: string;
      sentAt: Date;
    }>
  >();

  for (const msg of allMessages) {
    const existing = messagesByConversation.get(msg.conversationId) || [];
    // Only keep up to messagesPerConversation per conversation
    if (existing.length < messagesPerConversation) {
      existing.push(msg);
      messagesByConversation.set(msg.conversationId, existing);
    }
  }

  // Build results
  return conversations.map((conv) => {
    const messages = messagesByConversation.get(conv.id) || [];
    const recentMessages: ConversationMessage[] = messages
      .reverse() // Restore chronological order
      .map((msg) => ({
        id: msg.id,
        content: msg.content,
        sender: msg.from,
        isFromUser: msg.direction === "OUTBOUND",
        timestamp: msg.sentAt,
      }));

    return {
      id: conv.id,
      platform: conv.platform,
      title: conv.title,
      lastMessageAt: conv.lastMessageAt,
      messageCount: conv.messageCount,
      recentMessages,
    };
  });
}

/**
 * Extract phone from contact metadata
 */
function extractPhone(contact: { metadata: unknown }): string | undefined {
  const metadata = contact.metadata as Record<string, unknown> | null;
  return metadata?.phone as string | undefined;
}

/**
 * Extract platforms from contact and conversations
 */
function extractPlatforms(
  contact: { metadata: unknown },
  conversations: Array<{ platform: ChannelType }>,
): ChannelType[] {
  const metadata = contact.metadata as Record<string, unknown> | null;
  const storedPlatforms = (metadata?.platforms as ChannelType[]) || [];
  const conversationPlatforms = conversations.map((c) => c.platform);

  return [...new Set([...storedPlatforms, ...conversationPlatforms])];
}
