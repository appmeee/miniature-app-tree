"use client";

import { useState, useEffect, useMemo } from "react";
import { TabsContent } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { LocaleSwitcher } from "@/components/i18n/locale-switcher";
import { useSession } from "next-auth/react";
import {
  getTimezoneOptions,
  detectUserTimezone,
} from "@/lib/calendar/availability";
import { usePreferences } from "@/hooks/use-preferences";
import { SettingsRow } from "../settings-row";
import { SettingsSection } from "../settings-section";

interface ProfileTabProps {
  onTimezoneChange?: (timezone: string) => void;
}

function getTimezoneOffset(timezone: string): string {
  try {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      timeZoneName: "shortOffset",
    });
    const parts = formatter.formatToParts(now);
    const offsetPart = parts.find((p) => p.type === "timeZoneName");
    if (offsetPart?.value) {
      return offsetPart.value.replace("GMT", "UTC");
    }
    return "UTC";
  } catch {
    return "UTC";
  }
}

export function ProfileTab({ onTimezoneChange }: ProfileTabProps) {
  const { data: session } = useSession();
  const { preferences, updatePreferences, isLoading } = usePreferences();
  const [selectedTimezone, setSelectedTimezone] = useState<string>("");
  useEffect(() => {
    if (preferences?.timezone) {
      setSelectedTimezone(preferences.timezone);
    } else if (!isLoading) {
      const detected = detectUserTimezone();
      setSelectedTimezone(detected);
    }
  }, [preferences?.timezone, isLoading]);

  const timezoneOptions = useMemo(() => getTimezoneOptions(), []);
  const getTimezoneDisplayLabel = (timezone: string): string => {
    const option = timezoneOptions.find((opt) => opt.value === timezone);
    const offset = getTimezoneOffset(timezone);
    if (option) {
      return `${option.label} - ${offset}`;
    }
    return `${timezone} - ${offset}`;
  };

  const handleTimezoneChange = async (value: string) => {
    setSelectedTimezone(value);
    onTimezoneChange?.(value);
    await updatePreferences({ timezone: value });
  };

  const userData = {
    name: session?.user?.name || "",
    email: session?.user?.email || "",
    image: session?.user?.image || "",
  };

  return (
    <TabsContent value="profile" className="space-y-8">
      <SettingsSection title="Profile Information">
        <div className="flex items-center gap-4 py-3">
          <Avatar className="h-20 w-20 ring-4 ring-background">
            {userData.image && (
              <AvatarImage
                src={userData.image}
                alt={userData.name || "Profile"}
              />
            )}
            <AvatarFallback className="text-2xl">
              {userData.name?.[0]?.toUpperCase() ||
                userData.email?.[0]?.toUpperCase() ||
                "U"}
            </AvatarFallback>
          </Avatar>
          <div className="min-w-0 space-y-1">
            <p className="text-base font-medium truncate">
              {userData.name || userData.email?.split("@")[0] || "User"}
            </p>
            <p className="text-sm text-muted-foreground truncate">
              {userData.email}
            </p>
          </div>
        </div>
      </SettingsSection>

      <SettingsSection title="Account Settings">
        <SettingsRow
          label="Language"
          description="Select your preferred language"
        >
          <LocaleSwitcher showIcon={false} className="w-full sm:w-64" />
        </SettingsRow>

        <SettingsRow label="Timezone" description="Set your local timezone">
          <Select
            value={selectedTimezone}
            onValueChange={handleTimezoneChange}
          >
            <SelectTrigger className="w-full sm:w-64">
              <SelectValue placeholder="Select timezone">
                {selectedTimezone && getTimezoneDisplayLabel(selectedTimezone)}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {timezoneOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label} - {getTimezoneOffset(option.value)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </SettingsRow>
      </SettingsSection>
    </TabsContent>
  );
}
