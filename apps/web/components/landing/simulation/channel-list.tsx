import { memo, type ReactNode } from "react";
import { motion } from "framer-motion";
import { AppLogo } from "@/components/icons/app-logo";
import {
  CuteInboxIcon,
  CuteListChecksIcon,
  CuteZapIcon,
} from "@/components/icons/cute-icons";
import { cn } from "@/lib/utils";
import { PLATFORMS, PlatformIcon } from "./platform-meta";
import { RollingNumber } from "./rolling-number";
import type { ChannelCount, PlatformId } from "./types";

function NavRow({
  icon,
  label,
  count,
  active,
  lit,
}: {
  icon: ReactNode;
  label: string;
  count: number;
  active: boolean;
  lit: boolean;
}) {
  return (
    <div
      className={cn(
        "flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition-colors duration-500",
        active ? "bg-neutral-200/60 font-semibold text-foreground dark:bg-neutral-800" : "text-muted-foreground",
        lit && "bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300",
      )}
    >
      {icon}
      <span className="flex-1">{label}</span>
      {count > 0 && (
        <RollingNumber
          value={count}
          className={cn(
            "min-w-[22px] justify-center rounded-full px-1.5 text-[11px] font-semibold leading-5",
            active || lit ? "bg-brand-600 text-brand-50 dark:bg-brand-500 dark:text-neutral-950" : "bg-neutral-200 text-foreground dark:bg-neutral-800",
          )}
        />
      )}
    </div>
  );
}

function ChannelRow({
  platform,
  count,
  latest,
}: {
  platform: PlatformId;
  count: number;
  latest: boolean;
}) {
  return (
    <motion.div
      animate={{ x: latest ? 3 : 0 }}
      transition={{ type: "spring", stiffness: 400, damping: 24 }}
      className={cn(
        "flex h-[26px] items-center gap-2.5 rounded-md px-2.5 text-[12.5px] transition-colors duration-500",
        count > 0 ? "text-foreground" : "text-muted-foreground/70",
        latest && "bg-neutral-200/60 dark:bg-neutral-800/80",
      )}
    >
      <PlatformIcon platform={platform} size={15} className={cn(count === 0 && "opacity-50 grayscale")} />
      <span className="flex-1 truncate">{PLATFORMS[platform].label}</span>
      {count > 0 && <RollingNumber value={count} className="text-[11px] font-medium text-muted-foreground" />}
    </motion.div>
  );
}

export const ChannelList = memo(function ChannelList({
  channels,
  latestPlatform,
  unreadCount,
  priorityCount,
  commitmentCount,
}: {
  channels: readonly ChannelCount[];
  latestPlatform: PlatformId | null;
  unreadCount: number;
  priorityCount: number;
  commitmentCount: number;
}) {
  return (
    <div className="flex h-full flex-col gap-0.5 px-2.5 pt-3">
      <div className="mb-2 flex items-center gap-2 px-2">
        <AppLogo size="sm" />
        <span className="text-[14px] font-bold tracking-tight">AppMeee</span>
      </div>
      <NavRow icon={<CuteInboxIcon className="h-4 w-4" />} label="Inbox" count={unreadCount} active lit={false} />
      <NavRow icon={<CuteZapIcon className="h-4 w-4" />} label="Priority" count={priorityCount} active={false} lit={priorityCount > 0} />
      <NavRow
        icon={<CuteListChecksIcon className="h-4 w-4" />}
        label="Commitments"
        count={commitmentCount}
        active={false}
        lit={commitmentCount > 0}
      />
      <div className="mb-1 mt-3 px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        Platforms
      </div>
      {channels.map((channel) => (
        <ChannelRow
          key={channel.platform}
          platform={channel.platform}
          count={channel.count}
          latest={channel.platform === latestPlatform && channel.count > 0}
        />
      ))}
    </div>
  );
});
