"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import {
  CuteAlertIcon,
  CuteClockIcon,
  CuteStarIcon,
  CuteTrendingUpIcon,
} from "@/components/icons/cute-icons";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface PriorityCardProps {
  title: string;
  sender: string;
  senderAvatar?: string;
  preview: string;
  channel: "gmail" | "slack" | "discord";
  priority: "urgent" | "high" | "trending" | "starred";
  timestamp: string;
  onClick?: () => void;
  className?: string;
}

const priorityConfig = {
  urgent: {
    icon: CuteAlertIcon,
    color: "bg-brand-500/10 border-brand-500/20 hover:border-brand-500/40",
    iconColor: "text-brand-500",
    label: "Urgent",
  },
  high: {
    icon: CuteClockIcon,
    color: "bg-cyan-500/10 border-cyan-500/20 hover:border-cyan-500/40",
    iconColor: "text-cyan-500",
    label: "High Priority",
  },
  trending: {
    icon: CuteTrendingUpIcon,
    color:
      "bg-emerald-500/10 border-emerald-500/20 hover:border-emerald-500/40",
    iconColor: "text-emerald-500",
    label: "Trending",
  },
  starred: {
    icon: CuteStarIcon,
    color: "bg-brand-400/10 border-brand-400/20 hover:border-brand-400/40",
    iconColor: "text-brand-400",
    label: "Starred",
  },
};

export const PriorityCard = React.memo(function PriorityCard({
  title,
  sender,
  senderAvatar,
  preview,
  channel,
  priority,
  timestamp,
  onClick,
  className,
}: PriorityCardProps) {
  const config = priorityConfig[priority];
  const Icon = config.icon;

  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full p-4 rounded-xl border-2 transition-all duration-300",
        "hover:shadow-lg hover:-translate-y-0.5 active:translate-y-0",
        "focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2",
        "text-left group relative overflow-hidden",
        config.color,
        className,
      )}
      aria-label={`${config.label} message from ${sender}: ${title}`}
      role="article"
    >
      {/* Animated background gradient */}
      <div
        className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-500"
        style={{
          background: `radial-gradient(circle at var(--mouse-x, 50%) var(--mouse-y, 50%), rgba(255,255,255,0.1), transparent 50%)`,
        }}
        aria-hidden="true"
      />

      <div className="relative z-10">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10 ring-2 ring-background">
              <AvatarImage src={senderAvatar} alt={sender} />
              <AvatarFallback>{sender[0]}</AvatarFallback>
            </Avatar>
            <div>
              <h3 className="font-semibold text-sm">{sender}</h3>
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <Icon
                  className={cn("h-3 w-3", config.iconColor)}
                  aria-hidden="true"
                />
                {config.label} • {channel}
              </p>
            </div>
          </div>
          <time className="text-xs text-muted-foreground" dateTime={timestamp}>
            {timestamp}
          </time>
        </div>

        {/* Content */}
        <div>
          <h4 className="font-medium text-sm mb-1 line-clamp-1">{title}</h4>
          <p className="text-sm text-muted-foreground line-clamp-2">
            {preview}
          </p>
        </div>

        {/* Hover indicator */}
        <div
          className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-primary/50 via-primary to-primary/50 transform scale-x-0 group-hover:scale-x-100 transition-transform duration-300"
          aria-hidden="true"
        />
      </div>
    </button>
  );
});
