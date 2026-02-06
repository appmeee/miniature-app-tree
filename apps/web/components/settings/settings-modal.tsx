"use client";

import React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  CuteUserIcon,
  CuteBellIcon,
  CuteShieldIcon,
  CutePaletteIcon,
  CuteLinkIcon,
  CuteZapIcon,
  CuteBotIcon,
} from "@/components/icons/cute-icons";
import { useTranslation } from "@/lib/i18n";
import { KeyRound, Command } from "lucide-react";

// Import tab components
import {
  ProfileTab,
  ChannelsTab,
  PreferencesTab,
  NotificationsTab,
  SecurityTab,
  PasskeysTab,
  AutomationTab,
  AgentTab,
  ShortcutsTab,
} from "./tabs";

// Import types
import type { SettingsModalProps, SettingsTab } from "./types";

export function SettingsModal({
  open,
  onOpenChange,
  initialTab = "profile",
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = React.useState<SettingsTab>(initialTab);
  const { t } = useTranslation();
  const tabsContainerRef = React.useRef<HTMLDivElement>(null);

  // Local preferences state for save functionality
  const [preferences] = React.useState({
    notifications: true,
    soundEnabled: true,
    autoSync: true,
    syncInterval: "5",
    ambientMode: "focus",
    highContrast: false,
  });

  // Reset to initialTab when modal opens
  React.useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  // Auto-scroll tabs container when active tab changes
  React.useEffect(() => {
    if (tabsContainerRef.current) {
      const activeTabElement = tabsContainerRef.current.querySelector(
        `[data-state="active"]`,
      ) as HTMLElement;
      if (activeTabElement) {
        activeTabElement.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
          inline: "center",
        });
      }
    }
  }, [activeTab]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl h-[90vh] p-0 flex flex-col overflow-hidden">
        <DialogHeader className="p-6 pb-0 shrink-0">
          <DialogTitle>{t("settings.title")}</DialogTitle>
          <DialogDescription>
            Manage your account settings, connected channels, and preferences.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as SettingsTab)}
          className="flex-1 flex flex-col min-h-0"
        >
          {/* Scrollable tabs container for dynamic tab count */}
          <div
            ref={tabsContainerRef}
            className="px-6 shrink-0 overflow-x-auto scrollbar-none"
          >
            <TabsList className="inline-flex w-max min-w-full justify-start gap-1">
              <TabsTrigger value="profile" className="gap-2 whitespace-nowrap">
                <CuteUserIcon className="h-4 w-4" />
                {t("common.profile")}
              </TabsTrigger>
              <TabsTrigger value="channels" className="gap-2 whitespace-nowrap">
                <CuteLinkIcon className="h-4 w-4" />
                Channels
              </TabsTrigger>
              <TabsTrigger
                value="preferences"
                className="gap-2 whitespace-nowrap"
              >
                <CutePaletteIcon className="h-4 w-4" />
                Preferences
              </TabsTrigger>
              <TabsTrigger
                value="notifications"
                className="gap-2 whitespace-nowrap"
              >
                <CuteBellIcon className="h-4 w-4" />
                {t("settings.notifications")}
              </TabsTrigger>
              <TabsTrigger value="security" className="gap-2 whitespace-nowrap">
                <CuteShieldIcon className="h-4 w-4" />
                Security
              </TabsTrigger>
              <TabsTrigger value="passkeys" className="gap-2 whitespace-nowrap">
                <KeyRound className="h-4 w-4" />
                Passkeys
              </TabsTrigger>
              <TabsTrigger
                value="automation"
                className="gap-2 whitespace-nowrap"
              >
                <CuteZapIcon className="h-4 w-4" />
                Automation
              </TabsTrigger>
              <TabsTrigger value="agent" className="gap-2 whitespace-nowrap">
                <CuteBotIcon className="h-4 w-4" />
                Agent
              </TabsTrigger>
              <TabsTrigger value="shortcuts" className="gap-2 whitespace-nowrap">
                <Command className="h-4 w-4" />
                Shortcuts
              </TabsTrigger>
            </TabsList>
          </div>

          <ScrollArea className="flex-1 min-h-0 mt-4">
            <div className="p-6">
              <ProfileTab />
              <ChannelsTab />
              <PreferencesTab />
              <NotificationsTab />
              <SecurityTab />
              <PasskeysTab />
              <AutomationTab />
              <AgentTab />
              <ShortcutsTab />
            </div>
          </ScrollArea>
        </Tabs>

        <DialogFooter className="p-6 border-t shrink-0 flex-row gap-2">
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            tabIndex={0}
          >
            Close
          </Button>
          <Button
            tabIndex={0}
            onClick={() => {
              // Save preferences to localStorage
              localStorage.setItem(
                "userPreferences",
                JSON.stringify(preferences),
              );
              onOpenChange(false);
            }}
          >
            Save Preferences
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Re-export types for consumers
export type { SettingsModalProps, SettingsTab } from "./types";
