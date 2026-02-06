/**
 * Capabilities declaration for messaging integrations.
 * Each platform declares what features it supports upfront,
 * enabling the UI and business logic to adapt dynamically.
 */

import type { ChannelType } from "@prisma/client";

export interface ChannelCapabilities {
  // Message features
  /** Platform supports threaded conversations */
  supportsThreads: boolean;
  /** Platform supports emoji reactions */
  supportsReactions: boolean;
  /** Platform supports editing sent messages */
  supportsEditing: boolean;
  /** Platform supports deleting messages */
  supportsDeleting: boolean;
  /** Platform supports rich text (markdown, HTML, etc.) */
  supportsRichText: boolean;
  /** Platform supports polls/surveys */
  supportsPolls: boolean;

  // Chat types
  /** Platform supports direct messages (1:1) */
  supportsDMs: boolean;
  /** Platform supports group chats */
  supportsGroupChats: boolean;
  /** Platform supports server/workspace channels */
  supportsChannels: boolean;

  // Media support
  /** Platform supports image attachments */
  supportsImages: boolean;
  /** Platform supports video attachments */
  supportsVideos: boolean;
  /** Platform supports audio attachments */
  supportsAudio: boolean;
  /** Platform supports generic file attachments */
  supportsFiles: boolean;
  /** Platform supports any attachments (convenience flag) */
  supportsAttachments: boolean;
  /** Maximum attachment size in megabytes */
  maxAttachmentSizeMb: number;

  // Real-time features
  /** Platform supports typing indicators */
  supportsTypingIndicator: boolean;
  /** Platform supports read receipts */
  supportsReadReceipts: boolean;
  /** Platform supports push notifications via webhook/websocket */
  supportsPushNotifications: boolean;

  // Sync behavior
  /** Platform requires polling (no push) */
  requiresPolling: boolean;
  /** Platform allows fetching historical messages */
  supportsHistoricalSync: boolean;
  /** Maximum days of history available (null = unlimited) */
  maxHistoryDays: number | null;

  // Platform-specific
  /** Platform supports voice calls */
  supportsVoiceCalls?: boolean;
  /** Platform supports video conferencing */
  supportsVideoConference?: boolean;
  /** Platform supports scheduled/delayed messages */
  supportsScheduledMessages?: boolean;
  /** Integration requires desktop app (e.g., iMessage) */
  requiresDesktopApp: boolean;
}

/**
 * Default capabilities for platforms.
 * Override specific flags as needed.
 */
export const DEFAULT_CAPABILITIES: ChannelCapabilities = {
  supportsThreads: false,
  supportsReactions: false,
  supportsEditing: false,
  supportsDeleting: false,
  supportsRichText: false,
  supportsPolls: false,
  supportsDMs: true,
  supportsGroupChats: false,
  supportsChannels: false,
  supportsImages: false,
  supportsVideos: false,
  supportsAudio: false,
  supportsFiles: false,
  supportsAttachments: false,
  maxAttachmentSizeMb: 0,
  supportsTypingIndicator: false,
  supportsReadReceipts: false,
  supportsPushNotifications: false,
  requiresPolling: true,
  supportsHistoricalSync: false,
  maxHistoryDays: null,
  requiresDesktopApp: false,
};

/**
 * Platform-specific capability definitions.
 */
export const DISCORD_CAPABILITIES: ChannelCapabilities = {
  supportsThreads: true,
  supportsReactions: true,
  supportsEditing: true,
  supportsDeleting: true,
  supportsRichText: true, // Markdown
  supportsPolls: true,
  supportsDMs: true,
  supportsGroupChats: true,
  supportsChannels: true,
  supportsImages: true,
  supportsVideos: true,
  supportsAudio: true,
  supportsFiles: true,
  supportsAttachments: true,
  maxAttachmentSizeMb: 25, // 8MB for free, 25MB with Nitro
  supportsTypingIndicator: true,
  supportsReadReceipts: false,
  supportsPushNotifications: true, // Gateway events
  requiresPolling: false,
  supportsHistoricalSync: true,
  maxHistoryDays: null, // Unlimited
  supportsVoiceCalls: true,
  supportsVideoConference: true,
  requiresDesktopApp: false,
};

export const SLACK_CAPABILITIES: ChannelCapabilities = {
  supportsThreads: true,
  supportsReactions: true,
  supportsEditing: true,
  supportsDeleting: true,
  supportsRichText: true, // mrkdwn
  supportsPolls: false,
  supportsDMs: true,
  supportsGroupChats: true,
  supportsChannels: true,
  supportsImages: true,
  supportsVideos: true,
  supportsAudio: true,
  supportsFiles: true,
  supportsAttachments: true,
  maxAttachmentSizeMb: 1000, // 1GB
  supportsTypingIndicator: true,
  supportsReadReceipts: false,
  supportsPushNotifications: true, // Events API
  requiresPolling: false,
  supportsHistoricalSync: true,
  maxHistoryDays: 90, // Free plan limitation
  supportsScheduledMessages: true,
  requiresDesktopApp: false,
};

export const GMAIL_CAPABILITIES: ChannelCapabilities = {
  supportsThreads: true,
  supportsReactions: false,
  supportsEditing: false,
  supportsDeleting: true,
  supportsRichText: true, // HTML
  supportsPolls: false,
  supportsDMs: true,
  supportsGroupChats: false,
  supportsChannels: false,
  supportsImages: true,
  supportsVideos: true,
  supportsAudio: true,
  supportsFiles: true,
  supportsAttachments: true,
  maxAttachmentSizeMb: 25,
  supportsTypingIndicator: false,
  supportsReadReceipts: false,
  supportsPushNotifications: true, // Pub/Sub
  requiresPolling: false,
  supportsHistoricalSync: true,
  maxHistoryDays: null, // Unlimited
  supportsScheduledMessages: true,
  requiresDesktopApp: false,
};

export const IMESSAGE_CAPABILITIES: ChannelCapabilities = {
  supportsThreads: false,
  supportsReactions: true, // Tapbacks
  supportsEditing: true, // iOS 16+
  supportsDeleting: true, // Unsend
  supportsRichText: false,
  supportsPolls: false,
  supportsDMs: true,
  supportsGroupChats: true,
  supportsChannels: false,
  supportsImages: true,
  supportsVideos: true,
  supportsAudio: true,
  supportsFiles: true,
  supportsAttachments: true,
  maxAttachmentSizeMb: 100,
  supportsTypingIndicator: true,
  supportsReadReceipts: true,
  supportsPushNotifications: false, // Requires desktop bridge
  requiresPolling: true, // Via desktop bridge
  supportsHistoricalSync: true,
  maxHistoryDays: null, // Device-dependent
  requiresDesktopApp: true,
};

export const MATRIX_CAPABILITIES: ChannelCapabilities = {
  supportsThreads: true,
  supportsReactions: true,
  supportsEditing: true,
  supportsDeleting: true,
  supportsRichText: true, // HTML
  supportsPolls: true,
  supportsDMs: true,
  supportsGroupChats: true,
  supportsChannels: true,
  supportsImages: true,
  supportsVideos: true,
  supportsAudio: true,
  supportsFiles: true,
  supportsAttachments: true,
  maxAttachmentSizeMb: 100, // Server-dependent
  supportsTypingIndicator: true,
  supportsReadReceipts: true,
  supportsPushNotifications: true, // Sync API
  requiresPolling: false,
  supportsHistoricalSync: true,
  maxHistoryDays: null, // Unlimited
  supportsVoiceCalls: true,
  supportsVideoConference: true,
  requiresDesktopApp: false,
};

export const OUTLOOK_CAPABILITIES: ChannelCapabilities = {
  supportsThreads: true,
  supportsReactions: true, // Likes
  supportsEditing: false,
  supportsDeleting: true,
  supportsRichText: true, // HTML
  supportsPolls: false,
  supportsDMs: true,
  supportsGroupChats: false,
  supportsChannels: false,
  supportsImages: true,
  supportsVideos: true,
  supportsAudio: true,
  supportsFiles: true,
  supportsAttachments: true,
  maxAttachmentSizeMb: 150, // With large file support
  supportsTypingIndicator: false,
  supportsReadReceipts: true,
  supportsPushNotifications: true, // Graph subscriptions
  requiresPolling: false,
  supportsHistoricalSync: true,
  maxHistoryDays: null,
  supportsScheduledMessages: true,
  requiresDesktopApp: false,
};

export const TEAMS_CAPABILITIES: ChannelCapabilities = {
  supportsThreads: true,
  supportsReactions: true,
  supportsEditing: true,
  supportsDeleting: true,
  supportsRichText: true, // HTML
  supportsPolls: true,
  supportsDMs: true,
  supportsGroupChats: true,
  supportsChannels: true,
  supportsImages: true,
  supportsVideos: true,
  supportsAudio: true,
  supportsFiles: true,
  supportsAttachments: true,
  maxAttachmentSizeMb: 250, // SharePoint limit
  supportsTypingIndicator: true,
  supportsReadReceipts: true,
  supportsPushNotifications: true, // Graph subscriptions
  requiresPolling: false,
  supportsHistoricalSync: true,
  maxHistoryDays: null,
  supportsVoiceCalls: true,
  supportsVideoConference: true,
  requiresDesktopApp: false,
};

/**
 * Get capabilities for a channel type.
 */
export function getCapabilities(channelType: ChannelType): ChannelCapabilities {
  switch (channelType) {
    case "DISCORD":
      return DISCORD_CAPABILITIES;
    case "SLACK":
      return SLACK_CAPABILITIES;
    case "GMAIL":
      return GMAIL_CAPABILITIES;
    case "IMESSAGE":
      return IMESSAGE_CAPABILITIES;
    case "MATRIX":
      return MATRIX_CAPABILITIES;
    case "OUTLOOK":
      return OUTLOOK_CAPABILITIES;
    case "TEAMS":
      return TEAMS_CAPABILITIES;
    default:
      return DEFAULT_CAPABILITIES;
  }
}

/**
 * Check if a specific capability is supported.
 */
export function hasCapability(
  capabilities: ChannelCapabilities,
  capability: keyof ChannelCapabilities,
): boolean {
  const value = capabilities[capability];
  if (typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    return value > 0;
  }
  return value !== null;
}
