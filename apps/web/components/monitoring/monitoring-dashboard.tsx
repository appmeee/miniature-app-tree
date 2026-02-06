"use client";

import { useState, useEffect, useMemo } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  CuteActivityIcon,
  CuteAlertIcon,
  CuteCheckCircleIcon,
  CuteClockIcon,
  CuteDatabaseIcon,
  CuteServerIcon,
  CuteTrendingUpIcon,
  CuteUsersIcon,
  CuteXCircleIcon,
} from "@/components/icons/cute-icons";
import { formatDistanceToNow } from "date-fns";

interface SystemHealth {
  status: "healthy" | "warning" | "critical";
  system: {
    cpuCount: number;
    memoryTotal: number;
    memoryUsed: number;
    memoryUsagePercent: number;
    loadAverage: number[];
    uptime: number;
  };
  application: {
    avgResponseTime: number;
    errorRate: number;
    requestsPerMinute: number;
  };
}

interface AuditLog {
  id: string;
  timestamp: string;
  userId?: string;
  action: string;
  level: string;
  message: string;
  ipAddress?: string;
  duration?: number;
  statusCode?: number;
}

export function MonitoringDashboard() {
  const [health, setHealth] = useState<SystemHealth | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [slowEndpoints, setSlowEndpoints] = useState<any[]>([]);
  const [errorEndpoints, setErrorEndpoints] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTab, setSelectedTab] = useState("overview");

  // O(n) unique user count using Set instead of O(n^2) findIndex in filter
  const uniqueUsersCount = useMemo(() => {
    const userIds = new Set(
      auditLogs.filter((log) => log.userId).map((log) => log.userId),
    );
    return userIds.size;
  }, [auditLogs]);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 30000); // Refresh every 30 seconds
    return () => clearInterval(interval);
  }, []);

  const fetchData = async () => {
    try {
      const [healthRes, logsRes, metricsRes] = await Promise.all([
        fetch("/api/monitoring/health"),
        fetch("/api/monitoring/audit-logs?type=recent&limit=50"),
        fetch("/api/monitoring/metrics"),
      ]);

      if (healthRes.ok) {
        const healthData = await healthRes.json();
        setHealth(healthData.metrics);
      }

      if (logsRes.ok) {
        const logsData = await logsRes.json();
        setAuditLogs(logsData.logs);
      }

      if (metricsRes.ok) {
        const metricsData = await metricsRes.json();
        setSlowEndpoints(metricsData.metrics.slowEndpoints || []);
        setErrorEndpoints(metricsData.metrics.errorEndpoints || []);
      }
    } catch (error) {
      console.error("Error fetching monitoring data:", error);
    } finally {
      setLoading(false);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "healthy":
        return <CuteCheckCircleIcon className="h-5 w-5 text-green-500" />;
      case "warning":
        return <CuteAlertIcon className="h-5 w-5 text-yellow-500" />;
      case "critical":
        return <CuteXCircleIcon className="h-5 w-5 text-red-500" />;
      default:
        return null;
    }
  };

  const getLevelBadgeVariant = (level: string) => {
    switch (level) {
      case "INFO":
        return "secondary";
      case "WARNING":
        return "outline";
      case "ERROR":
        return "destructive";
      case "SECURITY":
        return "default";
      case "CRITICAL":
        return "destructive";
      default:
        return "secondary";
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold tracking-tight">System Monitoring</h2>
        <Button onClick={fetchData} variant="outline">
          Refresh
        </Button>
      </div>

      <Tabs value={selectedTab} onValueChange={setSelectedTab}>
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
          <TabsTrigger value="audit">Audit Logs</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          {/* Health Status */}
          {health && (
            <Alert>
              <div className="flex items-center space-x-2">
                {getStatusIcon(health.status)}
                <AlertTitle>
                  System Status: {health.status.toUpperCase()}
                </AlertTitle>
              </div>
              <AlertDescription>
                Last updated: {new Date().toLocaleTimeString()}
              </AlertDescription>
            </Alert>
          )}

          {/* System Metrics Grid */}
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">CPU Cores</CardTitle>
                <CuteServerIcon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {health?.system.cpuCount}
                </div>
                <p className="text-xs text-muted-foreground">
                  Load: {health?.system.loadAverage[0].toFixed(2)}
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Memory Usage
                </CardTitle>
                <CuteDatabaseIcon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {health?.system.memoryUsagePercent.toFixed(1)}%
                </div>
                <p className="text-xs text-muted-foreground">
                  {health?.system.memoryUsed.toFixed(1)} /{" "}
                  {health?.system.memoryTotal.toFixed(1)} GB
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Avg Response Time
                </CardTitle>
                <CuteClockIcon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {health?.application.avgResponseTime}ms
                </div>
                <div className="flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">
                    {health?.application.requestsPerMinute.toFixed(1)} req/min
                  </p>
                  <CuteTrendingUpIcon className="h-3 w-3 text-green-500" />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Error Rate
                </CardTitle>
                <CuteAlertIcon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {health?.application.errorRate.toFixed(2)}%
                </div>
                <p className="text-xs text-muted-foreground">Last 5 minutes</p>
              </CardContent>
            </Card>
          </div>

          {/* Activity Status Card */}
          <div className="grid gap-4 md:grid-cols-2 mt-4">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  System Activity
                </CardTitle>
                <CuteActivityIcon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">
                  {health?.system.uptime
                    ? `${(health.system.uptime / 3600).toFixed(1)}h`
                    : "0h"}
                </div>
                <p className="text-xs text-muted-foreground">
                  Uptime since last restart
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  Active Users
                </CardTitle>
                <CuteUsersIcon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{uniqueUsersCount}</div>
                <p className="text-xs text-muted-foreground">
                  Unique users today
                </p>
              </CardContent>
            </Card>
          </div>

          {/* Recent Activity */}
          <Card>
            <CardHeader>
              <CardTitle>Recent Activity</CardTitle>
              <CardDescription>
                Latest system events and user actions
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {auditLogs.slice(0, 5).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between"
                  >
                    <div className="flex items-center space-x-2">
                      <Badge variant={getLevelBadgeVariant(log.level) as any}>
                        {log.level}
                      </Badge>
                      <span className="text-sm">{log.message}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {formatDistanceToNow(new Date(log.timestamp), {
                        addSuffix: true,
                      })}
                    </span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="performance" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Slow Endpoints */}
            <Card>
              <CardHeader>
                <CardTitle>Slowest Endpoints</CardTitle>
                <CardDescription>
                  Endpoints with highest average response time
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Endpoint</TableHead>
                      <TableHead>Avg Duration</TableHead>
                      <TableHead>Requests</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {slowEndpoints.map((endpoint, i) => (
                      <TableRow key={i}>
                        <TableCell className="font-mono text-sm">
                          {endpoint.method} {endpoint.endpoint}
                        </TableCell>
                        <TableCell>
                          {endpoint.avgDuration?.toFixed(0)}ms
                        </TableCell>
                        <TableCell>{endpoint.requestCount}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* Error-Prone Endpoints */}
            <Card>
              <CardHeader>
                <CardTitle>Error-Prone Endpoints</CardTitle>
                <CardDescription>Endpoints with most errors</CardDescription>
              </CardHeader>
              <CardContent>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Endpoint</TableHead>
                      <TableHead>Error Count</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {errorEndpoints.map((endpoint, i) => (
                      <TableRow key={i}>
                        <TableCell className="font-mono text-sm">
                          {endpoint.method} {endpoint.endpoint}
                        </TableCell>
                        <TableCell>{endpoint.count}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="audit" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Audit Log</CardTitle>
              <CardDescription>Detailed system activity log</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>Level</TableHead>
                    <TableHead>Action</TableHead>
                    <TableHead>Message</TableHead>
                    <TableHead>Duration</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {auditLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="text-xs">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </TableCell>
                      <TableCell>
                        <Badge variant={getLevelBadgeVariant(log.level) as any}>
                          {log.level}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs">{log.action}</TableCell>
                      <TableCell className="text-sm">{log.message}</TableCell>
                      <TableCell>
                        {log.duration ? `${log.duration}ms` : "-"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
