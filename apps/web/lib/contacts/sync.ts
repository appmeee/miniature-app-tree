/**
 * Contact Sync Module
 *
 * Provides unified contact synchronization across all connected platforms.
 * Handles deduplication, merging, and enrichment of contact data.
 */

import { prisma } from "@/lib/db/prisma";
import { ChannelType, Prisma } from "@prisma/client";
import { SlackClient } from "@/lib/integrations/slack/client";
import { decryptAny } from "@/lib/security/encryption";
import { z } from "zod";

// ═══════════════════════════════════════════════════════════════════════════
// TYPES & SCHEMAS
// ═══════════════════════════════════════════════════════════════════════════

export const ContactSourceSchema = z.object({
  platform: z.nativeEnum(ChannelType),
  email: z.string().email().nullable(),
  name: z.string().min(1),
  avatar: z.string().url().nullable(),
  lastInteraction: z.date().nullable(),
});

export type ContactSource = z.infer<typeof ContactSourceSchema>;

export interface ContactSyncResult {
  created: number;
  updated: number;
  skipped: number;
  errors: number;
  total: number;
}

export interface ContactSyncStatus {
  platform: ChannelType;
  lastSyncAt: Date | null;
  contactCount: number;
  isConnected: boolean;
  isSyncing: boolean;
}

export interface MergedContact {
  name: string;
  email: string | null;
  phone: string | null;
  avatar: string | null;
  platforms: Set<ChannelType>;
  lastInteraction: Date | null;
  metadata: Record<string, unknown>;
}

// In-memory sync state tracking
const syncingPlatforms = new Map<string, Set<ChannelType>>();

// ═══════════════════════════════════════════════════════════════════════════
// CORE SYNC FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Sync contacts from a specific connected platform
 */
export async function syncContactsFromPlatform(
  userId: string,
  platform: ChannelType,
): Promise<ContactSyncResult> {
  const result: ContactSyncResult = {
    created: 0,
    updated: 0,
    skipped: 0,
    errors: 0,
    total: 0,
  };

  // Track syncing state
  if (!syncingPlatforms.has(userId)) {
    syncingPlatforms.set(userId, new Set());
  }
  syncingPlatforms.get(userId)!.add(platform);

  try {
    // Get contacts based on platform type
    let contacts: ContactSource[] = [];

    switch (platform) {
      case ChannelType.SLACK:
        contacts = await extractSlackContacts(userId);
        break;
      case ChannelType.DISCORD:
        contacts = await extractDiscordContacts(userId);
        break;
      case ChannelType.GMAIL:
        contacts = await extractGmailContacts(userId);
        break;
      case ChannelType.IMESSAGE:
        contacts = await extractIMessageContacts(userId);
        break;
      case ChannelType.MATRIX:
        contacts = await extractMatrixContacts(userId);
        break;
      default:
        // Generic extraction from conversations and messages
        contacts = await extractGenericContacts(userId, platform);
    }

    result.total = contacts.length;

    // Merge and deduplicate
    const merged = mergeContacts(contacts);

    // Save contacts using batched operations to avoid N+1
    // Was: 2-3 queries per contact (findUnique + findFirst + upsert)
    // Now: 2 batch queries + 1 transaction
    const saveResults = await batchSaveContacts(userId, merged);
    result.created = saveResults.created;
    result.updated = saveResults.updated;
    result.skipped = saveResults.skipped;
    result.errors = saveResults.errors;

    // Update channel last sync timestamp
    await prisma.channel.updateMany({
      where: {
        userId,
        type: platform,
        isActive: true,
      },
      data: {
        lastSyncAt: new Date(),
      },
    });

    return result;
  } finally {
    // Clear syncing state
    syncingPlatforms.get(userId)?.delete(platform);
  }
}

/**
 * Sync contacts from all connected platforms
 */
export async function syncAllPlatforms(
  userId: string,
): Promise<Record<ChannelType, ContactSyncResult>> {
  const results: Partial<Record<ChannelType, ContactSyncResult>> = {};

  // Get all active channels
  const channels = await prisma.channel.findMany({
    where: {
      userId,
      isActive: true,
    },
    select: {
      type: true,
    },
    distinct: ["type"],
  });

  // Sync each platform in parallel
  const syncPromises = channels.map(async (channel) => {
    try {
      results[channel.type] = await syncContactsFromPlatform(
        userId,
        channel.type,
      );
    } catch (error) {
      console.error(`Failed to sync ${channel.type}:`, error);
      results[channel.type] = {
        created: 0,
        updated: 0,
        skipped: 0,
        errors: 1,
        total: 0,
      };
    }
  });

  await Promise.all(syncPromises);
  return results as Record<ChannelType, ContactSyncResult>;
}

/**
 * Merge contacts by email or name to remove duplicates
 */
export function mergeContacts(contacts: ContactSource[]): MergedContact[] {
  const contactMap = new Map<string, MergedContact>();

  for (const contact of contacts) {
    // Create a unique key - prefer email, fallback to normalized name
    const key =
      contact.email?.toLowerCase() || contact.name.toLowerCase().trim();

    if (contactMap.has(key)) {
      // Merge with existing contact
      const existing = contactMap.get(key)!;
      existing.platforms.add(contact.platform);

      // Update fields if better data available
      if (contact.name.length > (existing.name?.length || 0)) {
        existing.name = contact.name;
      }
      if (contact.email && !existing.email) {
        existing.email = contact.email;
      }
      if (contact.avatar && !existing.avatar) {
        existing.avatar = contact.avatar;
      }
      if (
        contact.lastInteraction &&
        (!existing.lastInteraction ||
          contact.lastInteraction > existing.lastInteraction)
      ) {
        existing.lastInteraction = contact.lastInteraction;
      }
    } else {
      // Create new merged contact
      contactMap.set(key, {
        name: contact.name,
        email: contact.email,
        phone: null,
        avatar: contact.avatar,
        platforms: new Set([contact.platform]),
        lastInteraction: contact.lastInteraction,
        metadata: {},
      });
    }
  }

  return Array.from(contactMap.values());
}

/**
 * Enrich contact with metadata from interactions
 */
export async function enrichContact(
  userId: string,
  contactId: string,
): Promise<{
  messageCount: number;
  conversationCount: number;
  lastMessageAt: Date | null;
  frequentTopics: string[];
  responseRate: number;
}> {
  // Get contact
  const contact = await prisma.contact.findFirst({
    where: { id: contactId, userId },
    include: {
      conversations: {
        include: {
          conversation: {
            include: {
              messages: {
                orderBy: { sentAt: "desc" },
                take: 100,
              },
            },
          },
        },
      },
    },
  });

  if (!contact) {
    throw new Error("Contact not found");
  }

  let messageCount = 0;
  let lastMessageAt: Date | null = null;
  let inboundCount = 0;
  let outboundCount = 0;

  for (const cc of contact.conversations) {
    const conv = cc.conversation;
    messageCount += conv.messages.length;

    for (const msg of conv.messages) {
      if (!lastMessageAt || msg.sentAt > lastMessageAt) {
        lastMessageAt = msg.sentAt;
      }
      if (msg.direction === "INBOUND") {
        inboundCount++;
      } else {
        outboundCount++;
      }
    }
  }

  // Calculate response rate (how often we respond to their messages)
  const responseRate =
    inboundCount > 0 ? Math.round((outboundCount / inboundCount) * 100) : 0;

  // Update contact metadata with enrichment data
  await prisma.contact.update({
    where: { id: contactId },
    data: {
      metadata: {
        ...((contact.metadata as Record<string, unknown>) || {}),
        messageCount,
        conversationCount: contact.conversations.length,
        lastMessageAt: lastMessageAt?.toISOString(),
        responseRate,
        enrichedAt: new Date().toISOString(),
      },
    },
  });

  return {
    messageCount,
    conversationCount: contact.conversations.length,
    lastMessageAt,
    frequentTopics: [], // TODO: Extract topics using AI
    responseRate,
  };
}

/**
 * Get sync status for all platforms
 */
export async function getSyncStatus(
  userId: string,
): Promise<ContactSyncStatus[]> {
  // Get all channel types with their last sync info
  const channels = await prisma.channel.findMany({
    where: { userId },
    select: {
      type: true,
      lastSyncAt: true,
      isActive: true,
    },
  });

  // Get contact counts per platform
  const contacts = await prisma.contact.findMany({
    where: { userId },
    select: {
      metadata: true,
    },
  });

  // Count contacts per platform
  const platformCounts = new Map<ChannelType, number>();
  for (const contact of contacts) {
    const metadata = contact.metadata as Record<string, unknown> | null;
    const platforms = (metadata?.platforms as string[]) || [];
    for (const platform of platforms) {
      const count = platformCounts.get(platform as ChannelType) || 0;
      platformCounts.set(platform as ChannelType, count + 1);
    }
  }

  // Build status array, deduplicated by platform type
  const syncingSet = syncingPlatforms.get(userId) || new Set();
  const seen = new Set<string>();

  return channels
    .filter((channel) => {
      if (seen.has(channel.type)) return false;
      seen.add(channel.type);
      return true;
    })
    .map((channel) => ({
      platform: channel.type,
      lastSyncAt: channel.lastSyncAt,
      contactCount: platformCounts.get(channel.type) || 0,
      isConnected: channel.isActive,
      isSyncing: syncingSet.has(channel.type),
    }));
}

/**
 * Check if a specific platform is currently syncing
 */
export function isPlatformSyncing(
  userId: string,
  platform: ChannelType,
): boolean {
  return syncingPlatforms.get(userId)?.has(platform) || false;
}

// ═══════════════════════════════════════════════════════════════════════════
// PLATFORM-SPECIFIC EXTRACTION
// ═══════════════════════════════════════════════════════════════════════════

async function extractSlackContacts(userId: string): Promise<ContactSource[]> {
  const contacts: ContactSource[] = [];

  try {
    const slackChannel = await prisma.channel.findFirst({
      where: {
        userId,
        type: ChannelType.SLACK,
        isActive: true,
      },
    });

    if (!slackChannel) return contacts;

    const client = new SlackClient(userId);
    await client.initialize();

    // Get DM channels (these represent actual contacts)
    const channels = await client.listChannels();
    const dmChannels = channels.filter((c) => c.is_im);

    // Get user info for DM contacts
    const userIds = dmChannels
      .map((c) => (c as unknown as { user?: string }).user)
      .filter(Boolean) as string[];

    if (userIds.length > 0) {
      const userInfo = await client.getUsersInfo(userIds);

      for (const [, user] of Object.entries(userInfo)) {
        if (!user || user.is_bot) continue;

        const name = user.real_name || user.name || user.profile?.real_name;
        if (!name) continue;

        contacts.push({
          platform: ChannelType.SLACK,
          email: user.profile?.email || null,
          name,
          avatar: user.profile?.image_72 || user.profile?.image_48 || null,
          lastInteraction: null, // Could be enriched from message history
        });
      }
    }
  } catch (error) {
    console.error("Failed to extract Slack contacts:", error);
  }

  return contacts;
}

async function extractDiscordContacts(
  userId: string,
): Promise<ContactSource[]> {
  const contacts: ContactSource[] = [];

  try {
    // Extract from Discord conversations (DMs only - not servers or groups)
    const conversations = await prisma.conversation.findMany({
      where: {
        userId,
        channel: {
          type: ChannelType.DISCORD,
          isActive: true,
        },
      },
      select: {
        title: true,
        metadata: true,
        lastMessageAt: true,
      },
    });

    for (const conv of conversations) {
      if (!conv.title) continue;

      const metadata = conv.metadata as Record<string, unknown> | null;
      const title = conv.title.trim();

      // Skip guild channels and text channels
      if (metadata?.type === "guild" || metadata?.type === "text") continue;

      // Skip if metadata indicates this is NOT a DM
      if (metadata?.isDirect === false) continue;

      // Skip channel-style names (start with #)
      if (title.startsWith("#")) continue;

      // Skip group DMs (usually have metadata indicating multiple members)
      const memberCount = metadata?.memberCount as number | undefined;
      if (memberCount && memberCount > 2) continue;

      // Skip server/guild-like names - these typically have:
      // - Emojis in the name (servers often have decorative names)
      // - Common server naming patterns
      if (isLikelyServerOrGroup(title)) continue;

      // Skip bridge admin/bot rooms
      if (isBridgeAdminRoom(title)) continue;

      contacts.push({
        platform: ChannelType.DISCORD,
        email: null,
        name: title,
        avatar: (metadata?.avatarUrl as string) || null,
        lastInteraction: conv.lastMessageAt,
      });
    }
  } catch (error) {
    console.error("Failed to extract Discord contacts:", error);
  }

  return contacts;
}

async function extractGmailContacts(userId: string): Promise<ContactSource[]> {
  const contacts: ContactSource[] = [];

  try {
    // Extract unique senders from Gmail messages
    const messages = await prisma.message.findMany({
      where: {
        userId,
        direction: "INBOUND",
        channel: {
          type: ChannelType.GMAIL,
          isActive: true,
        },
      },
      select: {
        from: true,
        sentAt: true,
      },
      distinct: ["from"],
      orderBy: {
        sentAt: "desc",
      },
      take: 500, // Limit to recent senders
    });

    // Parse email addresses and names (decrypt from field — Gmail encrypts at rest)
    for (const msg of messages) {
      let fromStr = msg.from;
      try {
        fromStr = await decryptAny(fromStr);
      } catch {
        // Use raw value if decryption fails
      }

      const { name, email } = parseEmailAddress(fromStr);

      // Skip newsletters, automated emails, etc.
      if (isAutomatedEmail(email, name)) continue;

      contacts.push({
        platform: ChannelType.GMAIL,
        email,
        name: name || email.split("@")[0],
        avatar: null,
        lastInteraction: msg.sentAt,
      });
    }
  } catch (error) {
    console.error("Failed to extract Gmail contacts:", error);
  }

  return contacts;
}

async function extractIMessageContacts(
  userId: string,
): Promise<ContactSource[]> {
  const contacts: ContactSource[] = [];

  try {
    const conversations = await prisma.conversation.findMany({
      where: {
        userId,
        channel: {
          type: ChannelType.IMESSAGE,
          isActive: true,
        },
      },
      select: {
        title: true,
        metadata: true,
        lastMessageAt: true,
      },
    });

    for (const conv of conversations) {
      if (!conv.title) continue;

      const metadata = conv.metadata as Record<string, unknown> | null;

      contacts.push({
        platform: ChannelType.IMESSAGE,
        email: null,
        name: conv.title.replace(/\s*\([^)]+\)\s*$/, "").trim(),
        avatar: (metadata?.avatarUrl as string) || null,
        lastInteraction: conv.lastMessageAt,
      });
    }
  } catch (error) {
    console.error("Failed to extract iMessage contacts:", error);
  }

  return contacts;
}

async function extractMatrixContacts(
  userId: string,
): Promise<ContactSource[]> {
  const contacts: ContactSource[] = [];

  try {
    // Matrix rooms are the bridge transport for Discord, WhatsApp, Signal, Telegram, etc.
    // Extract contacts from all bridged conversations with proper display names.
    const conversations = await prisma.conversation.findMany({
      where: {
        userId,
        channel: {
          type: ChannelType.MATRIX,
          isActive: true,
        },
      },
      select: {
        title: true,
        metadata: true,
        lastMessageAt: true,
      },
    });

    for (const conv of conversations) {
      if (!conv.title) continue;

      const metadata = (conv.metadata as Record<string, unknown>) || {};
      const bridgeType = metadata.bridgeType as string | undefined;
      const isDirect = metadata.isDirect as boolean | undefined;
      const members = metadata.members as
        | Array<{ userId?: string; displayName?: string }>
        | undefined;

      // Skip non-DM rooms (channels, groups with many members)
      if (!isDirect && (members?.length ?? 0) > 3) continue;

      // Skip bot management rooms
      if (conv.title.toLowerCase().includes("bot")) continue;
      if (conv.title.startsWith("#")) continue;

      // Map bridge type to ChannelType for platform attribution
      const platformMap: Record<string, ChannelType> = {
        WHATSAPP: ChannelType.WHATSAPP,
        DISCORD: ChannelType.DISCORD,
        SLACK: ChannelType.SLACK,
        SIGNAL: ChannelType.SIGNAL,
        TELEGRAM: ChannelType.TELEGRAM,
        IMESSAGE: ChannelType.IMESSAGE,
        GOOGLEMESSAGES: ChannelType.GOOGLEMESSAGES,
        GOOGLEVOICE: ChannelType.GOOGLEVOICE,
      };
      const platform = (bridgeType && platformMap[bridgeType]) || ChannelType.MATRIX;

      // Extract name from conversation title
      // Titles often have format: "Name (Platform)" or just "Name"
      let name = conv.title
        .replace(/\s*\([^)]+\)\s*$/, "") // strip trailing (Platform)
        .trim();

      // If the name is a raw Matrix ID like @discord_123:server, try members
      if (name.startsWith("@") && name.includes(":")) {
        const displayMember = members?.find(
          (m) => m.displayName && !m.userId?.includes("bot:"),
        );
        if (displayMember?.displayName) {
          name = displayMember.displayName;
        } else {
          // Skip raw Matrix IDs as contacts
          continue;
        }
      }

      // Skip numeric-only names and very short names
      if (!name || name.length < 2) continue;
      if (/^\d+$/.test(name)) continue;

      const phoneMatch = conv.title.match(/^\+?(\d{10,15})/);

      contacts.push({
        platform,
        email: null,
        name: phoneMatch ? name || `+${phoneMatch[1]}` : name,
        avatar: (metadata.avatarUrl as string) || null,
        lastInteraction: conv.lastMessageAt,
      });
    }
  } catch (error) {
    console.error("Failed to extract Matrix contacts:", error);
  }

  return contacts;
}

async function extractGenericContacts(
  userId: string,
  platform: ChannelType,
): Promise<ContactSource[]> {
  const contacts: ContactSource[] = [];

  try {
    // Extract from conversations
    const conversations = await prisma.conversation.findMany({
      where: {
        userId,
        channel: {
          type: platform,
          isActive: true,
        },
      },
      select: {
        title: true,
        metadata: true,
        lastMessageAt: true,
      },
    });

    for (const conv of conversations) {
      if (!conv.title) continue;

      const metadata = conv.metadata as Record<string, unknown> | null;
      const title = conv.title.trim();

      // Skip channel-style names
      if (title.startsWith("#")) continue;

      // Only include direct messages
      if (metadata?.isDirect === false) continue;

      // Skip groups with multiple members
      const memberCount = metadata?.memberCount as number | undefined;
      if (memberCount && memberCount > 2) continue;

      // Skip server/group-like names and bridge admin rooms
      if (isLikelyServerOrGroup(title)) continue;
      if (isBridgeAdminRoom(title)) continue;

      contacts.push({
        platform,
        email: null,
        name: title,
        avatar: (metadata?.avatarUrl as string) || null,
        lastInteraction: conv.lastMessageAt,
      });
    }
  } catch (error) {
    console.error(`Failed to extract ${platform} contacts:`, error);
  }

  return contacts;
}

// ═══════════════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Check if a room name looks like a server, guild, or group chat
 * rather than an individual person's name
 */
function isLikelyServerOrGroup(name: string): boolean {
  // Skip names that are too short (likely not valid contact names anyway)
  if (name.length < 2) return true;

  // Names with multiple emojis are likely servers (decorative names)
  const emojiRegex =
    /[\u{1F300}-\u{1F9FF}]|[\u{2600}-\u{26FF}]|[\u{2700}-\u{27BF}]/gu;
  const emojiMatches = name.match(emojiRegex);
  if (emojiMatches && emojiMatches.length >= 2) return true;

  // Common server/group naming patterns (case insensitive)
  const serverPatterns = [
    /\b(server|guild|community|club|group|team|squad|gang|crew)\b/i,
    /\b(official|hub|lounge|cafe|zone|central|hq)\b/i,
    /\b(discord|chat|room|channel)\b/i,
    /\|\s*\w+/i, // "Name | Something" format common in servers
    /『.*』/, // Japanese-style brackets often used in server names
    /【.*】/, // Chinese-style brackets
    /\[.*\]/, // Bracketed tags like "[EN]" or "[Gaming]"
  ];

  for (const pattern of serverPatterns) {
    if (pattern.test(name)) return true;
  }

  return false;
}

/**
 * Check if a room name indicates a bridge admin/bot room
 * These are system rooms for managing bridges, not actual contacts
 */
function isBridgeAdminRoom(name: string): boolean {
  const adminPatterns = [
    /bridge\s*(bot|admin|status|room)?/i,
    /\b(admin|system|status|bot)\s*(room|chat)?\b/i,
    /^(whatsapp|telegram|signal|slack|discord)\s+bridge/i,
    /management\s*room/i,
    /^\s*@?[a-z]+bot\s*$/i, // Names like "whatsappbot" or "@telegrambot"
    /^(matrix|element|synapse)\s+(admin|help)/i,
  ];

  for (const pattern of adminPatterns) {
    if (pattern.test(name)) return true;
  }

  return false;
}

/**
 * Batch save contacts to avoid N+1 queries
 * Was: 2-3 queries per contact (findUnique + findFirst + upsert)
 * Now: 2 batch queries + 1 transaction for all creates/updates
 */
async function batchSaveContacts(
  userId: string,
  contacts: MergedContact[],
): Promise<{
  created: number;
  updated: number;
  skipped: number;
  errors: number;
}> {
  const result = { created: 0, updated: 0, skipped: 0, errors: 0 };

  // Filter out invalid contacts first
  const validContacts = contacts.filter((c) => c.name && c.name.length >= 2);
  result.skipped = contacts.length - validContacts.length;

  if (validContacts.length === 0) {
    return result;
  }

  try {
    // Step 1: Batch fetch existing contacts by email (O(1) lookup per email)
    const emailsToFind = validContacts
      .map((c) => c.email)
      .filter((e): e is string => !!e);

    const existingByEmail = new Map<
      string,
      {
        id: string;
        name: string | null;
        metadata: unknown;
        avatarUrl: string | null;
      }
    >();
    if (emailsToFind.length > 0) {
      const emailMatches = await prisma.contact.findMany({
        where: {
          userId,
          email: { in: emailsToFind },
        },
        select: {
          id: true,
          name: true,
          email: true,
          metadata: true,
          avatarUrl: true,
        },
      });
      for (const match of emailMatches) {
        if (match.email) {
          existingByEmail.set(match.email.toLowerCase(), match);
        }
      }
    }

    // Step 2: Batch fetch existing contacts by name for those not found by email
    const contactsNeedingNameLookup = validContacts.filter(
      (c) => !c.email || !existingByEmail.has(c.email.toLowerCase()),
    );
    const namesToFind = contactsNeedingNameLookup.map((c) =>
      c.name.toLowerCase(),
    );

    const existingByName = new Map<
      string,
      {
        id: string;
        name: string | null;
        metadata: unknown;
        avatarUrl: string | null;
      }
    >();
    if (namesToFind.length > 0) {
      // Use raw query for case-insensitive matching in batch
      const nameMatches = await prisma.contact.findMany({
        where: {
          userId,
          name: { in: namesToFind, mode: "insensitive" },
        },
        select: { id: true, name: true, metadata: true, avatarUrl: true },
      });
      for (const match of nameMatches) {
        if (match.name) {
          existingByName.set(match.name.toLowerCase(), match);
        }
      }
    }

    // Step 3: Categorize contacts into creates and updates
    const toCreate: Array<Prisma.ContactCreateManyInput> = [];

    const toUpdate: Array<{
      id: string;
      name: string;
      avatarUrl: string | null;
      metadata: Prisma.InputJsonValue;
    }> = [];

    for (const contact of validContacts) {
      const metadata = {
        platforms: Array.from(contact.platforms),
        phone: contact.phone,
        lastInteraction: contact.lastInteraction?.toISOString(),
        autoCreated: true,
        syncedAt: new Date().toISOString(),
      };

      // Check if exists by email first
      let existing = contact.email
        ? existingByEmail.get(contact.email.toLowerCase())
        : undefined;

      // Then check by name
      if (!existing) {
        existing = existingByName.get(contact.name.toLowerCase());
      }

      if (existing) {
        // Merge platforms and prepare update
        const existingMeta =
          (existing.metadata as Record<string, unknown>) || {};
        const existingPlatforms = new Set<string>(
          (existingMeta.platforms as string[]) || [],
        );
        contact.platforms.forEach((p) => existingPlatforms.add(p));

        toUpdate.push({
          id: existing.id,
          name:
            contact.name.length > (existing.name?.length || 0)
              ? contact.name
              : existing.name!,
          avatarUrl: contact.avatar || existing.avatarUrl,
          metadata: {
            ...existingMeta,
            platforms: Array.from(existingPlatforms),
            lastSyncedAt: new Date().toISOString(),
          } as Prisma.InputJsonValue,
        });
      } else {
        toCreate.push({
          userId,
          name: contact.name,
          email: contact.email,
          avatarUrl: contact.avatar,
          metadata: metadata as Prisma.InputJsonValue,
        });
      }
    }

    // Step 4: Execute all operations in a transaction
    await prisma.$transaction(async (tx) => {
      // Batch create
      if (toCreate.length > 0) {
        await tx.contact.createMany({
          data: toCreate,
          skipDuplicates: true,
        });
      }

      // Updates must be done individually (Prisma doesn't support batch update with different values)
      // But we're still saving the 2 lookup queries per contact
      for (const update of toUpdate) {
        await tx.contact.update({
          where: { id: update.id },
          data: {
            name: update.name,
            avatarUrl: update.avatarUrl,
            metadata: update.metadata,
          },
        });
      }
    });

    result.created = toCreate.length;
    result.updated = toUpdate.length;
  } catch (error) {
    console.error("Failed to batch save contacts:", error);
    result.errors = validContacts.length;
  }

  return result;
}

function parseEmailAddress(from: string): {
  name: string | null;
  email: string;
} {
  // Parse "Name <email@example.com>" format
  const match = from.match(/^(.+?)\s*<(.+?)>$/);
  if (match) {
    return {
      name: match[1].replace(/^["']|["']$/g, "").trim(),
      email: match[2].toLowerCase(),
    };
  }

  // Plain email address
  return {
    name: null,
    email: from.toLowerCase().trim(),
  };
}

function isAutomatedEmail(email: string, name: string | null): boolean {
  const automatedPatterns = [
    /noreply/i,
    /no-reply/i,
    /donotreply/i,
    /newsletter/i,
    /notifications?@/i,
    /updates?@/i,
    /digest@/i,
    /marketing@/i,
    /promo(tions?)?@/i,
    /support@/i,
    /info@/i,
    /hello@/i,
    /team@/i,
    /sales@/i,
    /billing@/i,
    /admin@/i,
    /contact@/i,
    /help@/i,
    /feedback@/i,
    /accounts?@/i,
    /service@/i,
    /orders?@/i,
    /receipts?@/i,
    /confirm(ation)?@/i,
    /welcome@/i,
    /invite@/i,
  ];

  const namePatterns = [
    /newsletter/i,
    /digest/i,
    /update/i,
    /notification/i,
    /team$/i,
  ];

  for (const pattern of automatedPatterns) {
    if (pattern.test(email)) return true;
  }

  if (name) {
    for (const pattern of namePatterns) {
      if (pattern.test(name)) return true;
    }
  }

  return false;
}
