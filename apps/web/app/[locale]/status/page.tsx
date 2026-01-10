'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useParams } from 'next/navigation';
import {
  CuteMessageSquareIcon,
  CuteCheckCircleIcon,
  CuteXCircleIcon,
  CuteAlertIcon,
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
  CuteBriefcaseIcon
} from '@/components/icons/cute-icons';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { AppLogo } from '@/components/icons/app-logo';
import {
  WhatsAppIcon,
  DiscordIcon,
  SlackIcon,
  IMessageIcon,
  GoogleMessagesIcon,
  GoogleVoiceIcon,
  LinkedInIcon,
  SignalIcon
} from '@/components/icons/channel-icons';

interface ServiceStatus {
  name: string;
  status: 'operational' | 'degraded' | 'outage' | 'checking';
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  customIcon?: React.ComponentType<{ size?: number; className?: string }>;
  lastChecked?: Date;
  responseTime?: number;
}

const StatusIcon = ({ status }: { status: ServiceStatus['status'] }) => {
  switch (status) {
    case 'operational':
      return <CuteCheckCircleIcon className="h-5 w-5 text-emerald-500" />;
    case 'degraded':
      return <CuteAlertIcon className="h-5 w-5 text-amber-500" />;
    case 'outage':
      return <CuteXCircleIcon className="h-5 w-5 text-red-500" />;
    case 'checking':
      return <CuteRefreshIcon className="h-5 w-5 text-gray-400 animate-spin" />;
  }
};

const statusColors = {
  operational: 'bg-emerald-500',
  degraded: 'bg-amber-500',
  outage: 'bg-red-500',
  checking: 'bg-gray-400',
};

const statusText = {
  operational: 'Operational',
  degraded: 'Degraded',
  outage: 'Outage',
  checking: 'Checking...',
};

export default function StatusPage() {
  const { data: session } = useSession();
  const params = useParams();
  const locale = (params?.locale as string) || 'en';
  const isAuthenticated = !!session?.user;

  // Public services shown to everyone
  const publicServices: ServiceStatus[] = [
    { name: 'API Server', status: 'checking', description: 'Main application API', icon: CuteServerIcon },
    { name: 'Database', status: 'checking', description: 'PostgreSQL database', icon: CuteDatabaseIcon },
    { name: 'Authentication', status: 'checking', description: 'NextAuth service', icon: CuteShieldIcon },
    { name: 'Matrix Homeserver', status: 'checking', description: 'Synapse Matrix server', icon: CuteWifiIcon },
  ];

  // Bridge services only shown to authenticated users (contains connection-specific info)
  const bridgeServices: ServiceStatus[] = [
    { name: 'WhatsApp Bridge', status: 'checking', description: 'mautrix-whatsapp bridge', icon: CutePhoneIcon, customIcon: WhatsAppIcon },
    { name: 'Discord Bridge', status: 'checking', description: 'mautrix-discord bridge', icon: CuteHashIcon, customIcon: DiscordIcon },
    { name: 'Slack Bridge', status: 'checking', description: 'mautrix-slack bridge', icon: CuteMessageSquareIcon, customIcon: SlackIcon },
    { name: 'Signal Bridge', status: 'checking', description: 'mautrix-signal bridge', icon: CuteMessageCircleIcon, customIcon: SignalIcon },
    { name: 'iMessage Bridge', status: 'checking', description: 'mautrix-imessage bridge', icon: CuteMailIcon, customIcon: IMessageIcon },
    { name: 'Google Messages Bridge', status: 'checking', description: 'mautrix-gmessages bridge', icon: CuteSmartphoneIcon, customIcon: GoogleMessagesIcon },
    { name: 'Google Voice Bridge', status: 'checking', description: 'mautrix-gvoice bridge', icon: CuteVoicemailIcon, customIcon: GoogleVoiceIcon },
    { name: 'LinkedIn Bridge', status: 'checking', description: 'mautrix-linkedin bridge', icon: CuteBriefcaseIcon, customIcon: LinkedInIcon },
  ];

  const [services, setServices] = useState<ServiceStatus[]>([
    ...publicServices,
    ...(isAuthenticated ? bridgeServices : []),
  ]);

  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Update services list when authentication status changes
  useEffect(() => {
    setServices(prev => {
      const publicOnes = prev.filter(s => publicServices.some(p => p.name === s.name));
      if (isAuthenticated) {
        const existingBridges = prev.filter(s => bridgeServices.some(b => b.name === s.name));
        if (existingBridges.length === 0) {
          return [...publicOnes, ...bridgeServices];
        }
        return [...publicOnes, ...existingBridges];
      }
      return publicOnes;
    });
  }, [isAuthenticated]);

  const checkServices = async () => {
    // Only run in browser environment
    if (typeof window === 'undefined') return;

    setIsRefreshing(true);

    let apiOperational = false;
    let matrixOperational = false;

    try {
      // Check API health (now public endpoint)
      try {
        const start = Date.now();
        const apiRes = await fetch('/api/monitoring/health', { cache: 'no-store' });
        const apiTime = Date.now() - start;
        const apiData = await apiRes.json();

        apiOperational = apiRes.ok && apiData.status === 'healthy';

        setServices(prev => prev.map(s => {
          if (s.name === 'API Server') {
            return {
              ...s,
              status: apiOperational ? 'operational' : 'outage',
              // Only show response time to authenticated users
              responseTime: isAuthenticated ? apiTime : undefined,
              lastChecked: new Date()
            };
          }
          if (s.name === 'Database') {
            return {
              ...s,
              status: apiData.database === 'connected' ? 'operational' : 'outage',
              lastChecked: new Date()
            };
          }
          if (s.name === 'Authentication') {
            return {
              ...s,
              status: apiOperational ? 'operational' : 'outage',
              lastChecked: new Date()
            };
          }
          return s;
        }));
      } catch {
        setServices(prev => prev.map(s =>
          ['API Server', 'Database', 'Authentication'].includes(s.name)
            ? { ...s, status: 'outage', lastChecked: new Date() }
            : s
        ));
      }

      // Check Matrix homeserver
      try {
        const matrixRes = await fetch('http://localhost:8008/_matrix/client/versions', {
          cache: 'no-store',
          mode: 'cors',
          headers: {
            'Accept': 'application/json'
          }
        }).catch(() => null);

        matrixOperational = matrixRes?.ok ?? false;

        setServices(prev => prev.map(s =>
          s.name === 'Matrix Homeserver'
            ? { ...s, status: matrixOperational ? 'operational' : 'outage', lastChecked: new Date() }
            : s
        ));
      } catch (error) {
        console.warn('Matrix homeserver check failed:', error);
        setServices(prev => prev.map(s =>
          s.name === 'Matrix Homeserver'
            ? { ...s, status: 'outage', lastChecked: new Date() }
            : s
        ));
      }

      // Bridges - only check and show for authenticated users
      if (isAuthenticated) {
        const bridgeNames = [
          'WhatsApp Bridge', 'Discord Bridge', 'Slack Bridge', 'Signal Bridge', 'iMessage Bridge',
          'Google Messages Bridge', 'Google Voice Bridge', 'LinkedIn Bridge'
        ];
        setServices(prev => prev.map(s => {
          if (bridgeNames.includes(s.name)) {
            return {
              ...s,
              status: matrixOperational ? 'operational' : 'outage',
              lastChecked: new Date()
            };
          }
          return s;
        }));
      }

      setLastUpdated(new Date());
    } catch (error) {
      console.error('Service check error:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    checkServices();
    const interval = setInterval(checkServices, 60000); // Check every minute
    return () => clearInterval(interval);
  }, []);

  const overallStatus = services.some(s => s.status === 'outage')
    ? 'outage'
    : services.some(s => s.status === 'degraded')
      ? 'degraded'
      : services.every(s => s.status === 'operational')
        ? 'operational'
        : 'checking';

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
            <CuteRefreshIcon className={cn("h-4 w-4 mr-2", isRefreshing && "animate-spin")} />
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
          <p className="text-slate-500 dark:text-gray-400">Current status of all services</p>
        </div>

        {/* Overall Status */}
        <div className={cn(
          "p-6 rounded-2xl mb-8 border",
          overallStatus === 'operational' && "bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-500/20",
          overallStatus === 'degraded' && "bg-amber-50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-500/20",
          overallStatus === 'outage' && "bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-500/20",
          overallStatus === 'checking' && "bg-slate-100 dark:bg-gray-900/50 border-slate-200 dark:border-white/10"
        )}>
          <div className="flex items-center gap-4">
            <div className={cn("w-4 h-4 rounded-full", statusColors[overallStatus])} />
            <div>
              <h2 className="text-xl font-semibold">
                {overallStatus === 'operational' && 'All Systems Operational'}
                {overallStatus === 'degraded' && 'Some Systems Degraded'}
                {overallStatus === 'outage' && 'System Outage Detected'}
                {overallStatus === 'checking' && 'Checking Systems...'}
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

        {/* Public Services - visible to everyone */}
        <div className="mb-8">
          <h2 className="text-sm font-medium text-slate-500 dark:text-gray-400 uppercase tracking-wider mb-3">
            Infrastructure Services
          </h2>
          <div className="space-y-3">
            {services
              .filter(s => ['API Server', 'Database', 'Authentication', 'Matrix Homeserver'].includes(s.name))
              .map((service) => (
                <div
                  key={service.name}
                  className="p-4 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 flex items-center justify-between shadow-sm"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-white/5 flex items-center justify-center">
                      <service.icon className="h-5 w-5 text-slate-500 dark:text-gray-400" />
                    </div>
                    <div>
                      <h3 className="font-medium">{service.name}</h3>
                      <p className="text-sm text-slate-500 dark:text-gray-500">{service.description}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    {service.responseTime && (
                      <span className="text-xs text-slate-500 dark:text-gray-500">{service.responseTime}ms</span>
                    )}
                    <div className="flex items-center gap-2">
                      <StatusIcon status={service.status} />
                      <span className={cn(
                        "text-sm",
                        service.status === 'operational' && "text-emerald-600 dark:text-emerald-400",
                        service.status === 'degraded' && "text-amber-600 dark:text-amber-400",
                        service.status === 'outage' && "text-red-600 dark:text-red-400",
                        service.status === 'checking' && "text-slate-400 dark:text-gray-400"
                      )}>
                        {statusText[service.status]}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>

        {/* Bridge Services - only for authenticated users */}
        {isAuthenticated ? (
          <div>
            <h2 className="text-sm font-medium text-slate-500 dark:text-gray-400 uppercase tracking-wider mb-3 flex items-center gap-2">
              <CuteLockIcon className="h-3 w-3" />
              Your Connected Bridges
            </h2>
            <div className="space-y-3">
              {services
                .filter(s => s.name.includes('Bridge') && s.name !== 'Matrix Homeserver')
                .map((service) => (
                  <div
                    key={service.name}
                    className="p-4 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 flex items-center justify-between shadow-sm"
                  >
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
                        <p className="text-sm text-slate-500 dark:text-gray-500">{service.description}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-2">
                        <StatusIcon status={service.status} />
                        <span className={cn(
                          "text-sm",
                          service.status === 'operational' && "text-emerald-600 dark:text-emerald-400",
                          service.status === 'degraded' && "text-amber-600 dark:text-amber-400",
                          service.status === 'outage' && "text-red-600 dark:text-red-400",
                          service.status === 'checking' && "text-slate-400 dark:text-gray-400"
                        )}>
                          {statusText[service.status]}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </div>
        ) : (
          <div className="p-6 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 border-dashed shadow-sm">
            <div className="flex items-center gap-3 text-slate-500 dark:text-gray-400">
              <CuteLockIcon className="h-5 w-5" />
              <div>
                <h3 className="font-medium text-slate-700 dark:text-gray-300">Bridge Status</h3>
                <p className="text-sm">
                  <Link href="/auth/signin" className="text-teal-600 dark:text-indigo-400 hover:text-teal-700 dark:hover:text-indigo-300">
                    Sign in
                  </Link>
                  {' '}to view your connected messaging bridges status
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Info */}
        <div className="mt-12 p-6 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 shadow-sm">
          <h3 className="font-semibold mb-2">About this page</h3>
          <p className="text-sm text-slate-600 dark:text-gray-400">
            This page shows the real-time status of AppMeee services. The status is automatically
            refreshed every minute. If you&apos;re experiencing issues that aren&apos;t reflected here,
            please check your local network connection or contact support.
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
