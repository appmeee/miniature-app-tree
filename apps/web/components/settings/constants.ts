/**
 * Settings Modal Constants
 *
 * Shared constants for settings components
 */

import {
  SlackIcon,
  DiscordIcon,
  WhatsAppIcon,
  GmailIcon,
  OutlookIcon,
  SignalIcon,
  IMessageIcon,
  GoogleMessagesIcon,
  GoogleVoiceIcon,
  LinkedInIcon,
  TelegramIcon,
  FacebookMessengerIcon,
  InstagramIcon,
} from "@/components/icons/channel-icons";
import { CuteMessageIcon } from "@/components/icons/cute-icons";
import type { ChannelConfig } from "./types";

/**
 * Color palette for custom labels
 */
export const LABEL_COLORS = [
  "#ef4444", // red
  "#f97316", // orange
  "#eab308", // yellow
  "#22c55e", // green
  "#4A8968", // jade
  "#06b6d4", // cyan
  "#3b82f6", // blue
  "#8b5cf6", // purple
  "#ec4899", // pink
  "#6b7280", // gray
] as const;

/**
 * Available channel integrations
 */
export const availableChannels: ChannelConfig[] = [
  {
    id: "imessage",
    name: "iMessage",
    icon: IMessageIcon,
    bridgeType: "imessage",
    description: "Apple iMessage (requires desktop app)",
  },
  {
    id: "whatsapp",
    name: "WhatsApp",
    icon: WhatsAppIcon,
    bridgeType: "whatsapp",
    description: "Connect via QR code",
  },
  {
    id: "discord",
    name: "Discord",
    icon: DiscordIcon,
    bridgeType: "discord",
    description: "Connect your Discord account",
  },
  {
    id: "slack",
    name: "Slack",
    icon: SlackIcon,
    bridgeType: "slack",
    description: "Connect your Slack workspace",
  },
  {
    id: "signal",
    name: "Signal",
    icon: SignalIcon,
    bridgeType: "signal",
    description: "Secure messaging",
  },
  {
    id: "gmail",
    name: "Gmail",
    icon: GmailIcon,
    bridgeType: "gmail",
    description: "Google email",
  },
  {
    id: "outlook",
    name: "Outlook",
    icon: OutlookIcon,
    bridgeType: "outlook",
    description: "Microsoft email",
  },
  {
    id: "googlemessages",
    name: "Google Messages",
    icon: GoogleMessagesIcon,
    bridgeType: "googlemessages",
    description: "Connect via QR code",
  },
  {
    id: "googlevoice",
    name: "Google Voice",
    icon: GoogleVoiceIcon,
    bridgeType: "googlevoice",
    description: "Google Voice calls & texts",
  },
  {
    id: "linkedin",
    name: "LinkedIn",
    icon: LinkedInIcon,
    bridgeType: "linkedin",
    description: "LinkedIn messages",
  },
  {
    id: "telegram",
    name: "Telegram",
    icon: TelegramIcon,
    bridgeType: "telegram",
    description: "Telegram messaging",
  },
  {
    id: "messenger",
    name: "Messenger",
    icon: FacebookMessengerIcon,
    bridgeType: "messenger",
    description: "Facebook Messenger",
  },
  {
    id: "instagram",
    name: "Instagram",
    icon: InstagramIcon,
    bridgeType: "instagram",
    description: "Instagram direct messages",
  },
  {
    id: "matrix",
    name: "Matrix",
    icon: CuteMessageIcon,
    bridgeType: null,
    description: "Direct Matrix protocol",
  },
];

/**
 * Built-in label configurations for automation
 */
export const builtInLabels = [
  {
    key: "autoLabelMarketing" as const,
    name: "Marketing",
    description: "Newsletters, promotions",
  },
  {
    key: "autoLabelNews" as const,
    name: "News",
    description: "News updates, alerts",
  },
  {
    key: "autoLabelPitch" as const,
    name: "Pitch",
    description: "Sales pitches",
  },
  {
    key: "autoLabelSocial" as const,
    name: "Social",
    description: "Social notifications",
  },
] as const;

/**
 * Draft writing styles
 */
export const draftStyles = [
  { value: "professional" as const, label: "Professional" },
  { value: "casual" as const, label: "Casual" },
  { value: "formal" as const, label: "Formal" },
] as const;
