"use client";

import { useState, useEffect, useMemo } from "react";
import { TabsContent } from "@/components/ui/tabs";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CuteGlobeIcon } from "@/components/icons/cute-icons";
import { LocaleSwitcher } from "@/components/i18n/locale-switcher";
import { useSession } from "next-auth/react";
import {
  getTimezoneOptions,
  detectUserTimezone,
} from "@/lib/calendar/availability";
import { usePreferences } from "@/hooks/use-preferences";

interface ProfileTabProps {
  onTimezoneChange?: (timezone: string) => void;
}

/**
 * Gets the current UTC offset for a timezone in format "UTC-8" or "UTC+5:30"
 */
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
      // Convert "GMT-8" to "UTC-8"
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

  // Initialize timezone from preferences or auto-detect
  useEffect(() => {
    if (preferences?.timezone) {
      // Use saved preference
      setSelectedTimezone(preferences.timezone);
    } else if (!isLoading) {
      // No saved preference, auto-detect
      const detected = detectUserTimezone();
      setSelectedTimezone(detected);
    }
  }, [preferences?.timezone, isLoading]);

  const timezoneOptions = useMemo(() => getTimezoneOptions(), []);

  // Get display label with dynamic offset
  const getTimezoneDisplayLabel = (timezone: string): string => {
    const option = timezoneOptions.find((opt) => opt.value === timezone);
    const offset = getTimezoneOffset(timezone);
    if (option) {
      return `${option.label} - ${offset}`;
    }
    // Fallback for timezones not in our predefined list
    return `${timezone} - ${offset}`;
  };

  const handleTimezoneChange = async (value: string) => {
    setSelectedTimezone(value);
    onTimezoneChange?.(value);
    // Persist to user preferences
    await updatePreferences({ timezone: value });
  };

  const userData = {
    name: session?.user?.name || "",
    email: session?.user?.email || "",
    image: session?.user?.image || "",
  };

  return (
    <TabsContent value="profile" className="space-y-6">
      <div>
        <h3 className="text-lg font-medium mb-4">Profile Information</h3>
        <div className="space-y-4">
          <div className="flex items-center gap-4">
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
            <div className="space-y-1">
              <p className="text-lg font-medium">
                {userData.name || userData.email?.split("@")[0] || "User"}
              </p>
              <p className="text-sm text-muted-foreground">{userData.email}</p>
            </div>
          </div>
        </div>
      </div>

      <Separator />

      <div>
        <h3 className="text-lg font-medium mb-4">Account Settings</h3>
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <CuteGlobeIcon className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="font-medium">Language</p>
                <p className="text-sm text-muted-foreground">
                  Select your preferred language
                </p>
              </div>
            </div>
            <LocaleSwitcher showIcon={false} />
          </div>

          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Timezone</p>
              <p className="text-sm text-muted-foreground">
                Set your local timezone
              </p>
            </div>
            <Select
              value={selectedTimezone}
              onValueChange={handleTimezoneChange}
            >
              <SelectTrigger className="w-64">
                <SelectValue placeholder="Select timezone">
                  {selectedTimezone &&
                    getTimezoneDisplayLabel(selectedTimezone)}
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
          </div>
        </div>
      </div>
    </TabsContent>
  );
}
