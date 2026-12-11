/**
 * Settings Modal Types
 *
 * Shared types for settings components
 */

import type { ReactNode } from "react";
import type { ControlMode, AgentAction } from "@prisma/client";

export interface SettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialTab?: SettingsTab;
}

export const SETTINGS_TABS = [
  "profile",
  "channels",
  "preferences",
  "notifications",
  "security",
  "passkeys",
  "automation",
  "agent",
  "ai",
] as const;

export type SettingsTab = (typeof SETTINGS_TABS)[number];

export interface ChannelConfig {
  id: string;
  name: string;
  icon: React.ComponentType<{ className?: string }>;
  bridgeType:
    | "imessage"
    | "whatsapp"
    | "discord"
    | "slack"
    | "signal"
    | "gmail"
    | "outlook"
    | "googlemessages"
    | "googlevoice"
    | "linkedin"
    | "telegram"
    | "messenger"
    | "instagram"
    | null;
  description: string;
}

export interface ModeConfig {
  label: string;
  description: string;
  icon: ReactNode;
  gradient: string;
  features: string[];
}

export interface AgentFeature {
  action: AgentAction;
  label: string;
  description: string;
  icon: ReactNode;
}

export type ModeConfigRecord = Record<ControlMode, ModeConfig>;
