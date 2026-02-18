/**
 * Platform Configuration
 * Centralized configuration for all supported messaging platforms
 */

import { CuteMessageSquareIcon } from "@/components/icons/cute-icons";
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
  FacebookMessengerIcon,
  InstagramIcon,
  OutlookIcon,
} from "@/components/icons/channel-icons";

export type PlatformId =
  | "discord"
  | "slack"
  | "gmail"
  | "outlook"
  | "imessage"
  | "whatsapp"
  | "signal"
  | "telegram"
  | "linkedin"
  | "googlemessages"
  | "googlevoice"
  | "messenger"
  | "instagram"
  | "matrix";

export interface PlatformConfig {
  id: PlatformId;
  icon: React.ComponentType<{ className?: string; size?: number }>;
  color: string;
  label: string;
  bridgeType?: string;
}

/**
 * Platform configuration with brand colors and icons
 * Colors sourced from design-system.ts platform tokens
 */
export const platformConfig: Record<PlatformId, PlatformConfig> = {
  discord: {
    id: "discord",
    icon: DiscordIcon,
    color: "#5865f2",
    label: "Discord",
    bridgeType: "discord",
  },
  slack: {
    id: "slack",
    icon: SlackIcon,
    color: "#4a154b",
    label: "Slack",
    bridgeType: "slack",
  },
  gmail: {
    id: "gmail",
    icon: GmailIcon,
    color: "#ea4335",
    label: "Gmail",
  },
  imessage: {
    id: "imessage",
    icon: IMessageIcon,
    color: "#34c759",
    label: "iMessage",
    bridgeType: "imessage",
  },
  whatsapp: {
    id: "whatsapp",
    icon: WhatsAppIcon,
    color: "#25d366",
    label: "WhatsApp",
    bridgeType: "whatsapp",
  },
  signal: {
    id: "signal",
    icon: SignalIcon,
    color: "#3a76f0",
    label: "Signal",
    bridgeType: "signal",
  },
  telegram: {
    id: "telegram",
    icon: TelegramIcon,
    color: "#26a5e4",
    label: "Telegram",
    bridgeType: "telegram",
  },
  linkedin: {
    id: "linkedin",
    icon: LinkedInIcon,
    color: "#0077b5",
    label: "LinkedIn",
    bridgeType: "linkedin",
  },
  googlemessages: {
    id: "googlemessages",
    icon: GoogleMessagesIcon,
    color: "#1a73e8",
    label: "Google Messages",
    bridgeType: "googlemessages",
  },
  googlevoice: {
    id: "googlevoice",
    icon: GoogleVoiceIcon,
    color: "#34a853",
    label: "Google Voice",
    bridgeType: "googlevoice",
  },
  messenger: {
    id: "messenger",
    icon: FacebookMessengerIcon,
    color: "#0084ff",
    label: "Messenger",
    bridgeType: "messenger",
  },
  instagram: {
    id: "instagram",
    icon: InstagramIcon,
    color: "#e4405f",
    label: "Instagram",
    bridgeType: "instagram",
  },
  outlook: {
    id: "outlook",
    icon: OutlookIcon,
    color: "#0078d4",
    label: "Outlook",
  },
  matrix: {
    id: "matrix",
    icon: CuteMessageSquareIcon,
    color: "#0dbd8b",
    label: "Matrix",
  },
};

/**
 * Get platform config by ID with fallback
 */
export function getPlatformConfig(platformId: string): PlatformConfig {
  const normalized = platformId.toLowerCase() as PlatformId;
  return platformConfig[normalized] || platformConfig.matrix;
}

/**
 * Get platform color by ID
 */
export function getPlatformColor(platformId: string): string {
  return getPlatformConfig(platformId).color;
}

/**
 * Get platform icon by ID
 */
export function getPlatformIcon(platformId: string) {
  return getPlatformConfig(platformId).icon;
}

/**
 * All platform IDs
 */
export const platformIds = Object.keys(platformConfig) as PlatformId[];

/**
 * Platform IDs that use Matrix bridges
 */
export const bridgedPlatformIds = platformIds.filter(
  (id) => platformConfig[id].bridgeType,
);
