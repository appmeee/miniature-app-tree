import React from "react";
import { cn } from "@/lib/utils";

export interface MentionSegment {
  type: "text" | "mention";
  content: string;
  isCurrentUser?: boolean;
}

// Match bridge puppet user IDs: @discord_123:server, @whatsapp_456:server, etc.
const BRIDGE_PUPPET_PATTERN =
  /@(discord|slack|whatsapp|signal|imessage|telegram|linkedin|gmessages|gvoice)_[\w.-]+:[a-z0-9.-]+/gi;

// Match display-name mentions that were already resolved: @Name or @Name Name
// Captures the @ plus the name, stopping at sentence-ending punctuation or newline
const DISPLAY_MENTION_PATTERN = /@([\w][\w ]*?)(?=\s*[.,!?;:\n]|$)/g;

/**
 * Extract mentioned user IDs from Matrix formatted_body HTML.
 * Parses anchor tags pointing to matrix.to user links via regex (no DOM).
 */
export function extractMentionUserIds(formattedBody: string): string[] {
  const pattern =
    /<a\s+href=["']https?:\/\/matrix\.to\/#\/([@][^"']+)["'][^>]*>[^<]*<\/a>/gi;
  const userIds: string[] = [];
  let match;
  while ((match = pattern.exec(formattedBody)) !== null) {
    const userId = match[1];
    if (userId.startsWith("@")) {
      userIds.push(userId);
    }
  }
  return userIds;
}

/**
 * Parse message text into segments, identifying @mentions and styling them.
 *
 * Handles two formats:
 * 1. Unresolved bridge puppet IDs (@discord_123:appmeee.com) — resolves via roomMemberLookup
 * 2. Already-resolved display names (@Ema, @John) — detected by pattern
 *
 * Uses mentionedUserIds (from m.mentions + formatted_body) to confirm real mentions
 * vs. text that just happens to start with @.
 */
export function parseMentionSegments(
  text: string,
  mentionedUserIds: string[],
  currentUserId: string,
  roomMemberLookup?: (
    userId: string,
  ) => { name?: string; rawDisplayName?: string } | null,
): MentionSegment[] {
  if (!text) return [{ type: "text", content: text }];

  // Build a set of mentioned user display names for cross-referencing
  const mentionedDisplayNames = new Set<string>();
  const mentionedUserIdSet = new Set(
    mentionedUserIds.map((id) => id.toLowerCase()),
  );

  if (roomMemberLookup && mentionedUserIds.length > 0) {
    for (const uid of mentionedUserIds) {
      const member = roomMemberLookup(uid);
      if (member?.name) mentionedDisplayNames.add(member.name.toLowerCase());
      if (member?.rawDisplayName)
        mentionedDisplayNames.add(member.rawDisplayName.toLowerCase());
    }
  }

  // First pass: find all bridge puppet IDs and already-resolved @mentions
  interface MentionMatch {
    start: number;
    end: number;
    displayName: string;
    isCurrentUser: boolean;
  }

  const matches: MentionMatch[] = [];

  // Find unresolved bridge puppet IDs
  let m;
  BRIDGE_PUPPET_PATTERN.lastIndex = 0;
  while ((m = BRIDGE_PUPPET_PATTERN.exec(text)) !== null) {
    const puppetId = m[0];
    const member = roomMemberLookup?.(puppetId);
    const name =
      member?.name || member?.rawDisplayName || puppetId.split(":")[0];
    const isCurrentUser =
      mentionedUserIdSet.has(puppetId.toLowerCase()) &&
      puppetId.toLowerCase() === currentUserId.toLowerCase();

    matches.push({
      start: m.index,
      end: m.index + puppetId.length,
      displayName: `@${name.replace(/^@/, "")}`,
      isCurrentUser,
    });
  }

  // Find already-resolved @DisplayName mentions (from replaceMentionsWithDisplayNames)
  DISPLAY_MENTION_PATTERN.lastIndex = 0;
  while ((m = DISPLAY_MENTION_PATTERN.exec(text)) !== null) {
    const fullMatch = m[0]; // e.g. "@Ema"
    const name = m[1]; // e.g. "Ema"

    // Skip if this overlaps with a bridge puppet match we already found
    const overlaps = matches.some(
      (existing) =>
        m!.index >= existing.start && m!.index < existing.end,
    );
    if (overlaps) continue;

    // Only highlight if:
    // 1. We have mentionedUserIds and the name matches a known mentioned user, OR
    // 2. We have no mentionedUserIds data (fallback — highlight all @patterns)
    const nameLower = name.toLowerCase();
    const isConfirmedMention =
      mentionedUserIds.length === 0 ||
      mentionedDisplayNames.has(nameLower) ||
      mentionedUserIdSet.has(fullMatch.toLowerCase());

    if (!isConfirmedMention) continue;

    // Check if this mentions the current user
    const currentMember = roomMemberLookup?.(currentUserId);
    const currentNames = [
      currentMember?.name?.toLowerCase(),
      currentMember?.rawDisplayName?.toLowerCase(),
    ].filter(Boolean);
    const isCurrentUser = currentNames.includes(nameLower);

    matches.push({
      start: m.index,
      end: m.index + fullMatch.length,
      displayName: fullMatch,
      isCurrentUser,
    });
  }

  if (matches.length === 0) {
    return [{ type: "text", content: text }];
  }

  // Sort by position and build segments
  matches.sort((a, b) => a.start - b.start);

  const segments: MentionSegment[] = [];
  let cursor = 0;

  for (const match of matches) {
    if (match.start > cursor) {
      segments.push({ type: "text", content: text.slice(cursor, match.start) });
    }
    segments.push({
      type: "mention",
      content: match.displayName,
      isCurrentUser: match.isCurrentUser,
    });
    cursor = match.end;
  }

  if (cursor < text.length) {
    segments.push({ type: "text", content: text.slice(cursor) });
  }

  return segments;
}

/**
 * Render mention segments as styled React elements.
 */
export function renderMentionSegments(
  segments: MentionSegment[],
): React.ReactNode[] {
  return segments.map((seg, i) =>
    seg.type === "mention" ? (
      <span
        key={i}
        className={cn(
          "rounded px-0.5 font-medium",
          seg.isCurrentUser
            ? "bg-brand-100 dark:bg-brand-950/50 text-brand-700 dark:text-brand-300 font-semibold"
            : "bg-brand-50 dark:bg-brand-950/30 text-brand-600 dark:text-brand-400",
        )}
      >
        {seg.content}
      </span>
    ) : (
      <React.Fragment key={i}>{seg.content}</React.Fragment>
    ),
  );
}

/**
 * Lightweight mention highlighting for inbox previews.
 * Detects @Word patterns and renders with subtle styling (no background).
 */
export function renderPreviewWithMentions(text: string): React.ReactNode {
  if (!text || !text.includes("@")) return text;

  const pattern = /@[\w][\w ]*?(?=\s*[.,!?;:\n]|$)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    parts.push(
      <span
        key={match.index}
        className="font-medium text-brand-600 dark:text-brand-400"
      >
        {match[0]}
      </span>,
    );
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex === 0) return text;
  if (lastIndex < text.length) parts.push(text.slice(lastIndex));

  return <>{parts}</>;
}
