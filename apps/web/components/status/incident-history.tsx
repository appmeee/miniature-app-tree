"use client";

import { useState, useEffect } from "react";
import { cn } from "@/lib/utils";
import {
  CuteCheckCircleIcon,
  CuteAlertIcon,
  CuteClockIcon,
} from "@/components/icons/cute-icons";

interface IncidentUpdate {
  id: string;
  message: string;
  status: string;
  createdAt: string;
}

interface Incident {
  id: string;
  title: string;
  description: string | null;
  severity: "minor" | "major" | "critical";
  status: "investigating" | "identified" | "monitoring" | "resolved";
  services: string[];
  startedAt: string;
  resolvedAt: string | null;
  duration: number | null;
  updates: IncidentUpdate[];
}

const severityColors = {
  minor:
    "text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-500/20",
  major:
    "text-orange-600 dark:text-orange-400 bg-orange-50 dark:bg-orange-900/20 border-orange-200 dark:border-orange-500/20",
  critical:
    "text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-500/20",
};

const statusIcons = {
  investigating: CuteAlertIcon,
  identified: CuteAlertIcon,
  monitoring: CuteClockIcon,
  resolved: CuteCheckCircleIcon,
};

const statusColors = {
  investigating: "text-amber-500",
  identified: "text-orange-500",
  monitoring: "text-blue-500",
  resolved: "text-emerald-500",
};

function formatDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} minutes`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (mins === 0) return `${hours} hour${hours > 1 ? "s" : ""}`;
  return `${hours}h ${mins}m`;
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year:
      date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
  });
}

function formatTime(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function IncidentHistory() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedIncident, setExpandedIncident] = useState<string | null>(null);

  useEffect(() => {
    async function fetchIncidents() {
      try {
        const response = await fetch("/api/status/incidents?limit=10");
        if (response.ok) {
          const data = await response.json();
          setIncidents(data.incidents);
        }
      } catch (error) {
        console.error("Failed to fetch incidents:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchIncidents();
  }, []);

  if (loading) {
    return (
      <div className="p-6 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 shadow-sm">
        <div className="animate-pulse space-y-4">
          <div className="h-6 w-32 bg-slate-200 dark:bg-gray-700 rounded" />
          <div className="h-20 bg-slate-200 dark:bg-gray-700 rounded" />
          <div className="h-20 bg-slate-200 dark:bg-gray-700 rounded" />
        </div>
      </div>
    );
  }

  if (incidents.length === 0) {
    return (
      <div className="p-6 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 shadow-sm">
        <h3 className="font-semibold mb-2">Past Incidents</h3>
        <div className="flex items-center gap-3 text-slate-500 dark:text-gray-400">
          <CuteCheckCircleIcon className="h-5 w-5 text-emerald-500" />
          <p>No incidents reported in the past 90 days.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 shadow-sm">
      <h3 className="font-semibold mb-4">Past Incidents</h3>
      <div className="space-y-4">
        {incidents.map((incident) => {
          const StatusIcon = statusIcons[incident.status];
          const isExpanded = expandedIncident === incident.id;

          return (
            <div
              key={incident.id}
              className={cn(
                "p-4 rounded-lg border transition-colors cursor-pointer",
                severityColors[incident.severity],
                isExpanded && "ring-2 ring-slate-300 dark:ring-gray-600",
              )}
              onClick={() =>
                setExpandedIncident(isExpanded ? null : incident.id)
              }
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <StatusIcon
                      className={cn("h-4 w-4", statusColors[incident.status])}
                    />
                    <span className="font-medium">{incident.title}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-white/50 dark:bg-black/20 capitalize">
                      {incident.severity}
                    </span>
                  </div>
                  <p className="text-sm text-slate-600 dark:text-gray-400 mt-1">
                    {formatDate(incident.startedAt)} at{" "}
                    {formatTime(incident.startedAt)}
                    {incident.status === "resolved" && incident.duration && (
                      <> · Resolved after {formatDuration(incident.duration)}</>
                    )}
                  </p>
                  {incident.services.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {incident.services.map((service) => (
                        <span
                          key={service}
                          className="text-xs px-2 py-0.5 rounded bg-white/50 dark:bg-black/20"
                        >
                          {service}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <span
                  className={cn(
                    "text-xs capitalize font-medium",
                    statusColors[incident.status],
                  )}
                >
                  {incident.status}
                </span>
              </div>

              {isExpanded && incident.updates.length > 0 && (
                <div className="mt-4 pt-4 border-t border-slate-200/50 dark:border-white/10 space-y-3">
                  {incident.updates.map((update) => (
                    <div key={update.id} className="text-sm">
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-gray-400">
                        <span>{formatTime(update.createdAt)}</span>
                        <span className="capitalize">{update.status}</span>
                      </div>
                      <p className="mt-1">{update.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
