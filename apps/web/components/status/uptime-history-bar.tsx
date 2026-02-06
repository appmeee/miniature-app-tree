"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface DailyStatus {
  date: string;
  status: "operational" | "degraded" | "outage";
  outageMinutes: number;
}

interface UptimeHistoryBarProps {
  dailyHistory: DailyStatus[];
  uptimePercent: number;
  days?: number;
}

const statusColors = {
  operational: "bg-emerald-500",
  degraded: "bg-amber-500",
  outage: "bg-red-500",
};

const statusLabels = {
  operational: "Operational",
  degraded: "Degraded Performance",
  outage: "Outage",
};

export function UptimeHistoryBar({
  dailyHistory,
  uptimePercent,
  days = 90,
}: UptimeHistoryBarProps) {
  const [hoveredDay, setHoveredDay] = useState<DailyStatus | null>(null);

  // Pad or trim the history to match the requested number of days
  const displayHistory = [...dailyHistory];
  while (displayHistory.length < days) {
    // Add placeholder days for missing history
    const lastDate =
      displayHistory.length > 0 ? new Date(displayHistory[0].date) : new Date();
    lastDate.setDate(lastDate.getDate() - 1);
    displayHistory.unshift({
      date: lastDate.toISOString().split("T")[0],
      status: "operational",
      outageMinutes: 0,
    });
  }

  // Keep only the most recent days
  const history = displayHistory.slice(-days);

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="text-slate-500 dark:text-gray-400">
          {days} days ago
        </span>
        <span className="font-medium text-emerald-600 dark:text-emerald-400">
          {uptimePercent.toFixed(2)}% uptime
        </span>
        <span className="text-slate-500 dark:text-gray-400">Today</span>
      </div>

      <TooltipProvider delayDuration={0}>
        <div className="flex gap-px h-8 rounded-md overflow-hidden bg-slate-200 dark:bg-gray-800">
          {history.map((day, index) => (
            <Tooltip key={day.date}>
              <TooltipTrigger asChild>
                <div
                  className={cn(
                    "flex-1 cursor-pointer transition-all hover:opacity-80",
                    statusColors[day.status],
                    hoveredDay?.date === day.date &&
                      "ring-2 ring-white dark:ring-gray-900",
                  )}
                  onMouseEnter={() => setHoveredDay(day)}
                  onMouseLeave={() => setHoveredDay(null)}
                />
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-xs">
                <div className="text-sm">
                  <p className="font-medium">{formatDate(day.date)}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span
                      className={cn(
                        "w-2 h-2 rounded-full",
                        statusColors[day.status],
                      )}
                    />
                    <span>{statusLabels[day.status]}</span>
                  </div>
                  {day.outageMinutes > 0 && (
                    <p className="text-slate-500 dark:text-gray-400 mt-1">
                      {day.outageMinutes} min downtime
                    </p>
                  )}
                </div>
              </TooltipContent>
            </Tooltip>
          ))}
        </div>
      </TooltipProvider>
    </div>
  );
}
