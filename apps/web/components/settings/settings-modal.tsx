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
  CuteKeyIcon,
  CuteSparklesIcon,
} from "@/components/icons";
import { useTranslation } from "@/lib/i18n";
import {
  ProfileTab,
  ChannelsTab,
  PreferencesTab,
  NotificationsTab,
  SecurityTab,
  PasskeysTab,
  AutomationTab,
  AgentTab,
  AITab,
} from "./tabs";
import type { SettingsModalProps, SettingsTab } from "./types";

export function SettingsModal({
  open,
  onOpenChange,
  initialTab = "profile",
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = React.useState<SettingsTab>(initialTab);
  const { t } = useTranslation();
  const tabsContainerRef = React.useRef<HTMLDivElement>(null);
  const [hasMoreTabs, setHasMoreTabs] = React.useState(false);
  const [tabsOrientation, setTabsOrientation] = React.useState<
    "horizontal" | "vertical"
  >("horizontal");
  const [preferences] = React.useState({
    notifications: true,
    soundEnabled: true,
    autoSync: true,
    syncInterval: "5",
    ambientMode: "focus",
    highContrast: false,
  });
  React.useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);
  React.useEffect(() => {
    const sideBySide = window.matchMedia("(min-width: 768px)");
    const applyOrientation = () =>
      setTabsOrientation(sideBySide.matches ? "vertical" : "horizontal");
    applyOrientation();
    sideBySide.addEventListener("change", applyOrientation);
    return () => sideBySide.removeEventListener("change", applyOrientation);
  }, []);
  React.useEffect(() => {
    if (tabsContainerRef.current) {
      const activeTabElement = tabsContainerRef.current.querySelector(
        `[data-state="active"]`,
      );
      if (activeTabElement) {
        activeTabElement.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
          inline: "center",
        });
      }
    }
  }, [activeTab]);

  const settingsTabs: {
    value: SettingsTab;
    Icon: React.ComponentType<{ className?: string }>;
    label: string;
  }[] = [
    { value: "profile", Icon: CuteUserIcon, label: t("common.profile") },
    { value: "channels", Icon: CuteLinkIcon, label: "Channels" },
    { value: "preferences", Icon: CutePaletteIcon, label: "Preferences" },
    {
      value: "notifications",
      Icon: CuteBellIcon,
      label: t("settings.notifications"),
    },
    { value: "security", Icon: CuteShieldIcon, label: "Security" },
    { value: "passkeys", Icon: CuteKeyIcon, label: "Passkeys" },
    { value: "automation", Icon: CuteZapIcon, label: "Automation" },
    { value: "ai", Icon: CuteSparklesIcon, label: t("settings.ai.tab") },
    { value: "agent", Icon: CuteBotIcon, label: "Agent" },
  ];

  const updateTabsFade = React.useCallback(() => {
    const container = tabsContainerRef.current;
    if (!container) return;
    setHasMoreTabs(
      container.scrollLeft + container.clientWidth < container.scrollWidth - 1,
    );
  }, []);

  React.useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(updateTabsFade);
    window.addEventListener("resize", updateTabsFade);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", updateTabsFade);
    };
  }, [open, updateTabsFade]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl h-[90vh] p-0 gap-0 flex flex-col overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-4 shrink-0">
          <DialogTitle className="text-lg font-semibold">
            {t("settings.title")}
          </DialogTitle>
          <DialogDescription>
            Manage your account settings, connected channels, and preferences.
          </DialogDescription>
        </DialogHeader>

        <Tabs
          orientation={tabsOrientation}
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as SettingsTab)}
          className="flex-1 flex flex-col md:flex-row min-h-0 min-w-0 border-t border-border"
        >
          <div className="relative shrink-0 md:w-56 md:border-r md:border-border md:overflow-y-auto">
            <div
              ref={tabsContainerRef}
              onScroll={updateTabsFade}
              className="px-6 py-2 overflow-x-auto scrollbar-none md:px-3 md:py-4 md:overflow-x-visible"
            >
              <TabsList className="inline-flex h-auto w-max min-w-full justify-start gap-1 md:flex md:w-full md:min-w-0 md:flex-col md:items-stretch md:bg-transparent md:p-0">
                {settingsTabs.map(({ value, Icon, label }) => (
                  <TabsTrigger
                    key={value}
                    value={value}
                    className="gap-2 whitespace-nowrap md:justify-start md:px-3 md:py-2 md:data-[state=active]:bg-accent md:data-[state=active]:shadow-none"
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
            {hasMoreTabs && (
              <div
                aria-hidden="true"
                data-testid="tabs-fade"
                className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-background to-transparent md:hidden"
              />
            )}
          </div>

          <ScrollArea className="flex-1 min-h-0 min-w-0 [&>[data-radix-scroll-area-viewport]>div]:!block">
            <div className="p-6">
              <ProfileTab />
              <ChannelsTab />
              <PreferencesTab />
              <NotificationsTab />
              <SecurityTab />
              <PasskeysTab />
              <AutomationTab />
              <AITab />
              <AgentTab />
            </div>
          </ScrollArea>
        </Tabs>

        <DialogFooter className="px-6 py-4 border-t border-border shrink-0 flex-row justify-end gap-2 space-x-0">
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

export type { SettingsModalProps, SettingsTab } from "./types";
