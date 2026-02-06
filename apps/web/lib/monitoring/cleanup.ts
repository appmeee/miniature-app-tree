import { prisma } from "@/lib/db/prisma";
import { auditLogger } from "./audit-logger";
import { performanceMonitor } from "./performance-monitor";

export async function cleanupOldLogs(daysToKeep = 30): Promise<void> {
  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    // Clean up old audit logs
    const auditResult = await prisma.auditLog.deleteMany({
      where: {
        timestamp: { lt: cutoffDate },
        level: { in: ["INFO", "WARNING"] }, // Keep ERROR, SECURITY, CRITICAL logs longer
      },
    });

    // Clean up old performance metrics
    const perfResult = await performanceMonitor.cleanupOldMetrics(daysToKeep);

    console.log(
      `Cleanup completed: ${auditResult.count} audit logs and ${perfResult} performance metrics deleted`,
    );

    // Log the cleanup
    await auditLogger.logInfo(
      "CHANNEL_CONNECTED", // Using existing action as placeholder
      `Monitoring cleanup completed: ${auditResult.count} audit logs and ${perfResult} metrics removed`,
      {
        auditLogsDeleted: auditResult.count,
        performanceMetricsDeleted: perfResult,
        daysKept: daysToKeep,
      },
    );
  } catch (error) {
    console.error("Cleanup error:", error);
    await auditLogger.logError(
      "CHANNEL_ERROR",
      "Failed to clean up monitoring data",
      error instanceof Error ? error : undefined,
    );
  }
}

// Clean up critical logs after longer period
export async function cleanupCriticalLogs(daysToKeep = 90): Promise<void> {
  try {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    const result = await prisma.auditLog.deleteMany({
      where: {
        timestamp: { lt: cutoffDate },
        level: { in: ["ERROR", "SECURITY", "CRITICAL"] },
      },
    });

    console.log(
      `Critical logs cleanup completed: ${result.count} logs deleted`,
    );
  } catch (error) {
    console.error("Critical logs cleanup error:", error);
  }
}
