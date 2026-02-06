"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import {
  CuteChevronDownIcon,
  CuteCheckCircleIcon,
  CuteAlertIcon,
  CuteXCircleIcon,
  CuteRefreshIcon,
} from "@/components/icons/cute-icons";
import { UptimeHistoryBar } from "./uptime-history-bar";

interface ServiceStatus {
  name: string;
  status: "operational" | "degraded" | "outage" | "checking";
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  customIcon?: React.ComponentType<{ size?: number; className?: string }>;
  lastChecked?: Date;
  responseTime?: number;
  uptimeHistory?: {
    uptimePercent: number;
    dailyHistory: Array<{
      date: string;
      status: "operational" | "degraded" | "outage";
      outageMinutes: number;
    }>;
    avgResponseTime: number | null;
    p50ResponseTime: number | null;
    p95ResponseTime: number | null;
    p99ResponseTime: number | null;
  };
}

interface ServiceGroupProps {
  title: string;
  icon?: React.ComponentType<{ className?: string }>;
  services: ServiceStatus[];
  defaultExpanded?: boolean;
  showUptimeHistory?: boolean;
}

const StatusIcon = ({ status }: { status: ServiceStatus["status"] }) => {
  switch (status) {
    case "operational":
      return <CuteCheckCircleIcon className="h-5 w-5 text-emerald-500" />;
    case "degraded":
      return <CuteAlertIcon className="h-5 w-5 text-amber-500" />;
    case "outage":
      return <CuteXCircleIcon className="h-5 w-5 text-red-500" />;
    case "checking":
      return <CuteRefreshIcon className="h-5 w-5 text-gray-400 animate-spin" />;
  }
};

const statusColors = {
  operational: "bg-emerald-500",
  degraded: "bg-amber-500",
  outage: "bg-red-500",
  checking: "bg-gray-400",
};

const statusText = {
  operational: "Operational",
  degraded: "Degraded",
  outage: "Outage",
  checking: "Checking...",
};

export function ServiceGroup({
  title,
  icon: GroupIcon,
  services,
  defaultExpanded = true,
  showUptimeHistory = false,
}: ServiceGroupProps) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  const groupStatus = services.some((s) => s.status === "outage")
    ? "outage"
    : services.some((s) => s.status === "degraded")
      ? "degraded"
      : services.every((s) => s.status === "operational")
        ? "operational"
        : "checking";

  return (
    <div className="mb-6">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between py-2 text-sm font-medium text-slate-500 dark:text-gray-400 uppercase tracking-wider hover:text-slate-700 dark:hover:text-gray-300 transition-colors"
      >
        <div className="flex items-center gap-2">
          {GroupIcon && <GroupIcon className="h-4 w-4" />}
          <span>{title}</span>
          <span className="text-xs font-normal lowercase">
            ({services.length})
          </span>
          <span
            className={cn("w-2 h-2 rounded-full", statusColors[groupStatus])}
          />
        </div>
        <CuteChevronDownIcon
          className={cn(
            "h-4 w-4 transition-transform",
            isExpanded && "rotate-180",
          )}
        />
      </button>

      {isExpanded && (
        <div className="space-y-3 mt-2">
          {services.map((service) => (
            <div
              key={service.name}
              className="p-4 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-white/5 flex items-center justify-center">
                    {service.customIcon ? (
                      <service.customIcon size={24} />
                    ) : (
                      <service.icon className="h-5 w-5 text-slate-500 dark:text-gray-400" />
                    )}
                  </div>
                  <div>
                    <h3 className="font-medium">{service.name}</h3>
                    <p className="text-sm text-slate-500 dark:text-gray-500">
                      {service.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {service.responseTime !== undefined && (
                    <span className="text-xs text-slate-500 dark:text-gray-500">
                      {service.responseTime}ms
                    </span>
                  )}
                  <div className="flex items-center gap-2">
                    <StatusIcon status={service.status} />
                    <span
                      className={cn(
                        "text-sm",
                        service.status === "operational" &&
                          "text-emerald-600 dark:text-emerald-400",
                        service.status === "degraded" &&
                          "text-amber-600 dark:text-amber-400",
                        service.status === "outage" &&
                          "text-red-600 dark:text-red-400",
                        service.status === "checking" &&
                          "text-slate-400 dark:text-gray-400",
                      )}
                    >
                      {statusText[service.status]}
                    </span>
                  </div>
                </div>
              </div>

              {showUptimeHistory && service.uptimeHistory && (
                <div className="mt-4 pt-4 border-t border-slate-200 dark:border-white/5">
                  <UptimeHistoryBar
                    dailyHistory={service.uptimeHistory.dailyHistory}
                    uptimePercent={service.uptimeHistory.uptimePercent}
                    days={90}
                  />
                  {service.uptimeHistory.avgResponseTime !== null && (
                    <div className="flex items-center justify-center gap-6 mt-3 text-xs text-slate-500 dark:text-gray-500">
                      <span>
                        Avg: {service.uptimeHistory.avgResponseTime}ms
                      </span>
                      {service.uptimeHistory.p50ResponseTime !== null && (
                        <span>
                          p50: {service.uptimeHistory.p50ResponseTime}ms
                        </span>
                      )}
                      {service.uptimeHistory.p95ResponseTime !== null && (
                        <span>
                          p95: {service.uptimeHistory.p95ResponseTime}ms
                        </span>
                      )}
                      {service.uptimeHistory.p99ResponseTime !== null && (
                        <span>
                          p99: {service.uptimeHistory.p99ResponseTime}ms
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
