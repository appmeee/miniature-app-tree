import type { ComponentType } from "react";
import {
  DiscordIcon,
  FacebookMessengerIcon,
  GmailIcon,
  IMessageIcon,
  InstagramIcon,
  LinkedInIcon,
  OutlookIcon,
  SignalIcon,
  SlackIcon,
  TeamsIcon,
  TelegramIcon,
  WhatsAppIcon,
} from "@/components/icons/channel-icons";
import type { PlatformId } from "./types";

interface PlatformMeta {
  label: string;
  Icon: ComponentType<{ className?: string; size?: number }>;
}

export const PLATFORMS: Readonly<Record<PlatformId, PlatformMeta>> = {
  gmail: { label: "Gmail", Icon: GmailIcon },
  slack: { label: "Slack", Icon: SlackIcon },
  whatsapp: { label: "WhatsApp", Icon: WhatsAppIcon },
  imessage: { label: "iMessage", Icon: IMessageIcon },
  teams: { label: "Teams", Icon: TeamsIcon },
  telegram: { label: "Telegram", Icon: TelegramIcon },
  discord: { label: "Discord", Icon: DiscordIcon },
  signal: { label: "Signal", Icon: SignalIcon },
  linkedin: { label: "LinkedIn", Icon: LinkedInIcon },
  outlook: { label: "Outlook", Icon: OutlookIcon },
  instagram: { label: "Instagram", Icon: InstagramIcon },
  messenger: { label: "Messenger", Icon: FacebookMessengerIcon },
};

export function PlatformIcon({
  platform,
  size = 16,
  className,
}: {
  platform: PlatformId;
  size?: number;
  className?: string;
}) {
  const { Icon } = PLATFORMS[platform];
  return <Icon size={size} className={className} />;
}

export const initialsOf = (name: string): string => {
  const fullName = name.match(/^([A-Z])[a-z]+ ([A-Z])[a-z]+$/);
  if (fullName) return `${fullName[1]}${fullName[2]}`;
  const firstLetter = name.match(/[A-Za-z]/);
  return firstLetter ? firstLetter[0].toUpperCase() : "#";
};
