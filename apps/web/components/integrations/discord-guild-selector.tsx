"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import {
  CuteLoaderIcon,
  CuteServerIcon,
  CuteCheckIcon,
  CuteAlertIcon,
  CuteRefreshIcon,
  CuteCrownIcon,
} from "@/components/icons/cute-icons";

interface DiscordGuild {
  id: string;
  name: string;
  icon: string | null;
  owner: boolean;
  syncEnabled: boolean;
  channelFilter: { include?: string[]; exclude?: string[] } | null;
  lastSyncAt: string | null;
}

interface DiscordGuildSelectorProps {
  onComplete?: () => void;
  onCancel?: () => void;
  showHeader?: boolean;
  className?: string;
}

export function DiscordGuildSelector({
  onComplete,
  onCancel,
  showHeader = true,
  className,
}: DiscordGuildSelectorProps) {
  const [guilds, setGuilds] = useState<DiscordGuild[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasChanges, setHasChanges] = useState(false);

  // Track original sync states to detect changes
  const [originalStates, setOriginalStates] = useState<Map<string, boolean>>(
    new Map(),
  );

  const fetchGuilds = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/integrations/discord/guilds");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to fetch guilds");
      }

      setGuilds(data.guilds);

      // Store original states
      const states = new Map<string, boolean>();
      data.guilds.forEach((g: DiscordGuild) => states.set(g.id, g.syncEnabled));
      setOriginalStates(states);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to load servers";
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchGuilds();
  }, [fetchGuilds]);

  // Check for changes
  useEffect(() => {
    const changed = guilds.some(
      (g) => originalStates.get(g.id) !== g.syncEnabled,
    );
    setHasChanges(changed);
  }, [guilds, originalStates]);

  const toggleGuild = (guildId: string) => {
    setGuilds((prev) =>
      prev.map((g) =>
        g.id === guildId ? { ...g, syncEnabled: !g.syncEnabled } : g,
      ),
    );
  };

  const enableAll = () => {
    setGuilds((prev) => prev.map((g) => ({ ...g, syncEnabled: true })));
  };

  const disableAll = () => {
    setGuilds((prev) => prev.map((g) => ({ ...g, syncEnabled: false })));
  };

  const savePreferences = async () => {
    setSaving(true);

    try {
      const response = await fetch("/api/integrations/discord/guilds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guilds }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to save preferences");
      }

      toast.success("Server preferences saved");

      // Update original states to current
      const states = new Map<string, boolean>();
      guilds.forEach((g) => states.set(g.id, g.syncEnabled));
      setOriginalStates(states);
      setHasChanges(false);

      onComplete?.();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to save";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const enabledCount = guilds.filter((g) => g.syncEnabled).length;

  if (loading) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center py-12",
          className,
        )}
      >
        <CuteLoaderIcon className="h-8 w-8 animate-spin text-indigo-600 mb-4" />
        <p className="text-sm text-muted-foreground">
          Loading your Discord servers...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className={cn("space-y-4", className)}>
        <div className="flex items-center gap-2 p-4 rounded-lg bg-red-50 text-red-700">
          <CuteAlertIcon className="h-5 w-5 flex-shrink-0" />
          <span className="text-sm">{error}</span>
        </div>
        <Button onClick={fetchGuilds} variant="outline" className="w-full">
          <CuteRefreshIcon className="h-4 w-4 mr-2" />
          Try Again
        </Button>
      </div>
    );
  }

  if (guilds.length === 0) {
    return (
      <div className={cn("text-center py-12", className)}>
        <CuteServerIcon className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
        <p className="text-sm text-muted-foreground mb-2">
          No Discord servers found
        </p>
        <p className="text-xs text-muted-foreground">
          Make sure you&apos;re a member of at least one server.
        </p>
      </div>
    );
  }

  return (
    <div className={cn("space-y-4", className)}>
      {showHeader && (
        <div className="space-y-2">
          <h3 className="font-semibold flex items-center gap-2">
            <CuteServerIcon className="h-5 w-5 text-indigo-600" />
            Select Discord Servers
          </h3>
          <p className="text-sm text-muted-foreground">
            Choose which servers to sync messages from. DMs are always included.
          </p>
        </div>
      )}

      {/* Quick actions */}
      <div className="flex items-center justify-between px-1">
        <span className="text-sm text-muted-foreground">
          {enabledCount} of {guilds.length} servers enabled
        </span>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={enableAll}>
            Enable all
          </Button>
          <Button variant="ghost" size="sm" onClick={disableAll}>
            Disable all
          </Button>
        </div>
      </div>

      {/* Guild list */}
      <ScrollArea className="h-[300px] rounded-lg border">
        <div className="p-2 space-y-1">
          <AnimatePresence>
            {guilds.map((guild, index) => (
              <motion.div
                key={guild.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.02 }}
                className={cn(
                  "flex items-center gap-3 p-3 rounded-lg transition-colors",
                  guild.syncEnabled
                    ? "bg-indigo-50/50 hover:bg-indigo-50"
                    : "hover:bg-muted/50",
                )}
              >
                {/* Guild icon */}
                <div className="relative">
                  {guild.icon ? (
                    <img
                      src={guild.icon}
                      alt={guild.name}
                      className="h-10 w-10 rounded-full"
                    />
                  ) : (
                    <div className="h-10 w-10 rounded-full bg-muted flex items-center justify-center">
                      <span className="text-sm font-medium text-muted-foreground">
                        {guild.name.slice(0, 2).toUpperCase()}
                      </span>
                    </div>
                  )}
                  {guild.owner && (
                    <div
                      className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-yellow-400 flex items-center justify-center"
                      title="Server Owner"
                    >
                      <CuteCrownIcon className="h-3 w-3 text-yellow-900" />
                    </div>
                  )}
                </div>

                {/* Guild info */}
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{guild.name}</p>
                  {guild.lastSyncAt && (
                    <p className="text-xs text-muted-foreground">
                      Last synced:{" "}
                      {new Date(guild.lastSyncAt).toLocaleDateString()}
                    </p>
                  )}
                </div>

                {/* Toggle */}
                <Switch
                  checked={guild.syncEnabled}
                  onCheckedChange={() => toggleGuild(guild.id)}
                  aria-label={`Sync ${guild.name}`}
                />
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </ScrollArea>

      {/* Actions */}
      <div className="flex gap-2">
        {onCancel && (
          <Button variant="outline" onClick={onCancel} className="flex-1">
            Cancel
          </Button>
        )}
        <Button
          onClick={savePreferences}
          disabled={saving || !hasChanges}
          className="flex-1 bg-indigo-600 hover:bg-indigo-700"
        >
          {saving ? (
            <>
              <CuteLoaderIcon className="h-4 w-4 mr-2 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <CuteCheckIcon className="h-4 w-4 mr-2" />
              Save Preferences
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
