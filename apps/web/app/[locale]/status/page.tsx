"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useParams } from "next/navigation";
import {
  CuteRefreshIcon,
  CuteArrowLeftIcon,
  CuteServerIcon,
  CuteDatabaseIcon,
  CuteShieldIcon,
  CuteWifiIcon,
  CuteClockIcon,
  CutePhoneIcon,
  CuteHashIcon,
  CuteMessageCircleIcon,
  CuteMailIcon,
  CuteLockIcon,
  CuteSmartphoneIcon,
  CuteVoicemailIcon,
  CuteBriefcaseIcon,
  CuteMessageSquareIcon,
} from "@/components/icons/cute-icons";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AppLogo } from "@/components/icons/app-logo";
import {
  WhatsAppIcon,
  DiscordIcon,
  SlackIcon,
  IMessageIcon,
  GoogleMessagesIcon,
  GoogleVoiceIcon,
  LinkedInIcon,
  SignalIcon,
} from "@/components/icons/channel-icons";
import { ServiceGroup } from "@/components/status/service-group";
import { IncidentHistory } from "@/components/status/incident-history";
import { SubscribeToUpdates } from "@/components/status/subscribe-to-updates";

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

interface UptimeHistoryData {
  services: Record<
    string,
    {
      uptimePercent: number;
      avgResponseTime: number | null;
      p50ResponseTime: number | null;
      p95ResponseTime: number | null;
      p99ResponseTime: number | null;
      dailyHistory: Array<{
        date: string;
        status: "operational" | "degraded" | "outage";
        outageMinutes: number;
      }>;
    }
  >;
}

const statusColors = {
  operational: "bg-emerald-500",
  degraded: "bg-amber-500",
  outage: "bg-red-500",
  checking: "bg-gray-400",
};

// Define service configurations
const infrastructureServiceConfigs = [
  {
    name: "API Server",
    description: "Main application API",
    icon: CuteServerIcon,
  },
  {
    name: "Database",
    description: "PostgreSQL database",
    icon: CuteDatabaseIcon,
  },
  {
    name: "Authentication",
    description: "NextAuth service",
    icon: CuteShieldIcon,
  },
];

const matrixServiceConfigs = [
  {
    name: "Matrix Homeserver",
    description: "Synapse Matrix server",
    icon: CuteWifiIcon,
  },
];

const bridgeServiceConfigs = [
  {
    name: "WhatsApp Bridge",
    description: "mautrix-whatsapp bridge",
    icon: CutePhoneIcon,
    customIcon: WhatsAppIcon,
  },
  {
    name: "Discord Bridge",
    description: "mautrix-discord bridge",
    icon: CuteHashIcon,
    customIcon: DiscordIcon,
  },
  {
    name: "Slack Bridge",
    description: "mautrix-slack bridge",
    icon: CuteMessageSquareIcon,
    customIcon: SlackIcon,
  },
  {
    name: "Signal Bridge",
    description: "mautrix-signal bridge",
    icon: CuteMessageCircleIcon,
    customIcon: SignalIcon,
  },
  {
    name: "iMessage Bridge",
    description: "mautrix-imessage bridge",
    icon: CuteMailIcon,
    customIcon: IMessageIcon,
  },
  {
    name: "Google Messages Bridge",
    description: "mautrix-gmessages bridge",
    icon: CuteSmartphoneIcon,
    customIcon: GoogleMessagesIcon,
  },
  {
    name: "Google Voice Bridge",
    description: "mautrix-gvoice bridge",
    icon: CuteVoicemailIcon,
    customIcon: GoogleVoiceIcon,
  },
  {
    name: "LinkedIn Bridge",
    description: "mautrix-linkedin bridge",
    icon: CuteBriefcaseIcon,
    customIcon: LinkedInIcon,
  },
];

export default function StatusPage() {
  const { data: session } = useSession();
  const params = useParams();
  const locale = (params?.locale as string) || "en";
  const isAuthenticated = !!session?.user;

  const [infrastructureServices, setInfrastructureServices] = useState<
    ServiceStatus[]
  >(
    infrastructureServiceConfigs.map((s) => ({
      ...s,
      status: "checking" as const,
    })),
  );

  const [matrixServices, setMatrixServices] = useState<ServiceStatus[]>(
    matrixServiceConfigs.map((s) => ({ ...s, status: "checking" as const })),
  );

  const [bridgeServices, setBridgeServices] = useState<ServiceStatus[]>(
    bridgeServiceConfigs.map((s) => ({ ...s, status: "checking" as const })),
  );

  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [uptimeHistory, setUptimeHistory] = useState<UptimeHistoryData | null>(
    null,
  );

  // Fetch uptime history
  useEffect(() => {
    async function fetchHistory() {
      try {
        const response = await fetch("/api/status/history?days=90");
        if (response.ok) {
          const data = await response.json();
          setUptimeHistory(data);
        }
      } catch (error) {
        console.error("Failed to fetch uptime history:", error);
      }
    }

    fetchHistory();
  }, []);

  // Merge uptime history into services
  const mergeHistory = useCallback(
    (services: ServiceStatus[]): ServiceStatus[] => {
      if (!uptimeHistory) return services;

      return services.map((service) => {
        const history = uptimeHistory.services[service.name];
        if (history) {
          return {
            ...service,
            uptimeHistory: history,
          };
        }
        return service;
      });
    },
    [uptimeHistory],
  );

  const checkServices = useCallback(async () => {
    if (typeof window === "undefined") return;

    setIsRefreshing(true);

    let apiOperational = false;
    let matrixOperational = false;

    // Check API health
    try {
      const start = Date.now();
      const apiRes = await fetch("/api/monitoring/health", {
        cache: "no-store",
      });
      const apiTime = Date.now() - start;
      const apiData = await apiRes.json();

      apiOperational = apiRes.ok && apiData.status === "healthy";

      setInfrastructureServices((prev) =>
        prev.map((s) => {
          if (s.name === "API Server") {
            return {
              ...s,
              status: apiOperational ? "operational" : "outage",
              responseTime: isAuthenticated ? apiTime : undefined,
              lastChecked: new Date(),
            };
          }
          if (s.name === "Database") {
            return {
              ...s,
              status:
                apiData.database === "connected" ? "operational" : "outage",
              lastChecked: new Date(),
            };
          }
          if (s.name === "Authentication") {
            return {
              ...s,
              status: apiOperational ? "operational" : "outage",
              lastChecked: new Date(),
            };
          }
          return s;
        }),
      );
    } catch {
      setInfrastructureServices((prev) =>
        prev.map((s) => ({
          ...s,
          status: "outage",
          lastChecked: new Date(),
        })),
      );
    }

    // Check Matrix homeserver
    try {
      const matrixRes = await fetch(
        "http://localhost:8008/_matrix/client/versions",
        {
          cache: "no-store",
          mode: "cors",
          headers: { Accept: "application/json" },
        },
      ).catch(() => null);

      matrixOperational = matrixRes?.ok ?? false;

      setMatrixServices((prev) =>
        prev.map((s) => ({
          ...s,
          status: matrixOperational ? "operational" : "outage",
          lastChecked: new Date(),
        })),
      );
    } catch {
      setMatrixServices((prev) =>
        prev.map((s) => ({
          ...s,
          status: "outage",
          lastChecked: new Date(),
        })),
      );
    }

    // Update bridge services (only for authenticated users)
    if (isAuthenticated) {
      setBridgeServices((prev) =>
        prev.map((s) => ({
          ...s,
          status: matrixOperational ? "operational" : "outage",
          lastChecked: new Date(),
        })),
      );
    }

    setLastUpdated(new Date());
    setIsRefreshing(false);
  }, [isAuthenticated]);

  useEffect(() => {
    checkServices();
    const interval = setInterval(checkServices, 60000);
    return () => clearInterval(interval);
  }, [checkServices]);

  // Get overall status
  const allServices = [
    ...infrastructureServices,
    ...matrixServices,
    ...(isAuthenticated ? bridgeServices : []),
  ];

  const overallStatus = allServices.some((s) => s.status === "outage")
    ? "outage"
    : allServices.some((s) => s.status === "degraded")
      ? "degraded"
      : allServices.every((s) => s.status === "operational")
        ? "operational"
        : "checking";

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-100 via-cyan-50 to-white dark:from-[#0a0a0f] dark:via-[#0a0a0f] dark:to-[#0a0a0f] text-slate-900 dark:text-white">
      {/* Header */}
      <header className="border-b border-slate-200 dark:border-white/5">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link
            href={isAuthenticated ? `/${locale}/app` : `/${locale}`}
            className="flex items-center gap-2 text-slate-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white transition-colors"
          >
            <CuteArrowLeftIcon className="h-4 w-4" />
            <span className="text-sm">Back to AppMeee</span>
          </Link>

          <Button
            variant="ghost"
            size="sm"
            onClick={checkServices}
            disabled={isRefreshing}
            className="text-slate-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white"
          >
            <CuteRefreshIcon
              className={cn("h-4 w-4 mr-2", isRefreshing && "animate-spin")}
            />
            Refresh
          </Button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-12">
        {/* Title */}
        <div className="text-center mb-12">
          <div className="flex items-center justify-center gap-3 mb-4">
            <AppLogo size="lg" />
            <h1 className="text-3xl font-bold">AppMeee Status</h1>
          </div>
          <p className="text-slate-500 dark:text-gray-400">
            Current status of all services
          </p>
        </div>

        {/* Overall Status + Subscribe */}
        <div className="flex flex-col sm:flex-row gap-4 mb-8">
          <div
            className={cn(
              "flex-1 p-6 rounded-2xl border",
              overallStatus === "operational" &&
                "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-500/20",
              overallStatus === "degraded" &&
                "bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-500/20",
              overallStatus === "outage" &&
                "bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-500/20",
              overallStatus === "checking" &&
                "bg-slate-100 dark:bg-gray-900/50 border-slate-200 dark:border-white/10",
            )}
          >
            <div className="flex items-center gap-4">
              <div
                className={cn(
                  "w-4 h-4 rounded-full",
                  statusColors[overallStatus],
                )}
              />
              <div>
                <h2 className="text-xl font-semibold">
                  {overallStatus === "operational" && "All Systems Operational"}
                  {overallStatus === "degraded" && "Some Systems Degraded"}
                  {overallStatus === "outage" && "System Outage Detected"}
                  {overallStatus === "checking" && "Checking Systems..."}
                </h2>
                {lastUpdated && (
                  <p className="text-sm text-slate-500 dark:text-gray-500 flex items-center gap-1 mt-1">
                    <CuteClockIcon className="h-3 w-3" />
                    Last updated: {lastUpdated.toLocaleTimeString()}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="sm:w-auto flex-shrink-0">
            <SubscribeToUpdates />
          </div>
        </div>

        {/* Service Groups */}
        <ServiceGroup
          title="Core Infrastructure"
          icon={CuteServerIcon}
          services={mergeHistory(infrastructureServices)}
          defaultExpanded={true}
          showUptimeHistory={true}
        />

        <ServiceGroup
          title="Matrix Services"
          icon={CuteWifiIcon}
          services={mergeHistory(matrixServices)}
          defaultExpanded={true}
          showUptimeHistory={true}
        />

        {isAuthenticated ? (
          <ServiceGroup
            title="Messaging Bridges"
            icon={CuteLockIcon}
            services={mergeHistory(bridgeServices)}
            defaultExpanded={true}
            showUptimeHistory={true}
          />
        ) : (
          <div className="p-6 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 border-dashed shadow-sm mb-6">
            <div className="flex items-center gap-3 text-slate-500 dark:text-gray-400">
              <CuteLockIcon className="h-5 w-5" />
              <div>
                <h3 className="font-medium text-slate-700 dark:text-gray-300">
                  Messaging Bridges
                </h3>
                <p className="text-sm">
                  <Link
                    href="/auth/signin"
                    className="text-teal-600 dark:text-indigo-400 hover:text-teal-700 dark:hover:text-indigo-300"
                  >
                    Sign in
                  </Link>{" "}
                  to view your connected messaging bridges status
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Incident History */}
        <IncidentHistory />

        {/* Info */}
        <div className="mt-8 p-6 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 shadow-sm">
          <h3 className="font-semibold mb-2">About this page</h3>
          <p className="text-sm text-slate-600 dark:text-gray-400">
            This page shows the real-time status of AppMeee services. The status
            is automatically refreshed every minute. Historical uptime data
            shows the past 90 days of service availability. If you&apos;re
            experiencing issues that aren&apos;t reflected here, please check
            your local network connection or contact support.
          </p>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-white/5 py-8 mt-12">
        <div className="max-w-4xl mx-auto px-4 text-center text-sm text-slate-500 dark:text-gray-600">
          <p>&copy; {new Date().getFullYear()} AppMeee. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
