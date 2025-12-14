import { prisma } from '@/lib/db/prisma';
import type { AuditLogAction, AuditLogLevel } from '@prisma/client';

interface AuditLogContext {
  userId?: string;
  action: AuditLogAction;
  level: AuditLogLevel;
  resource?: string;
  resourceId?: string;
  message: string;
  metadata?: Record<string, any>;
  duration?: number;
  statusCode?: number;
  error?: Error;
}

export class AuditLogger {
  private static instance: AuditLogger;

  private constructor() {}

  static getInstance(): AuditLogger {
    if (!AuditLogger.instance) {
      AuditLogger.instance = new AuditLogger();
    }
    return AuditLogger.instance;
  }

  async log(context: AuditLogContext): Promise<void> {
    try {
      let ipAddress: string | null = null;
      let userAgent: string | null = null;

      // Headers are only available in server components/api routes
      // This will be called from various contexts, so we need to handle the case
      // where headers are not available
      try {
        const { headers } = await import('next/headers');
        const headersList = await headers();
        ipAddress = headersList.get('x-forwarded-for') || headersList.get('x-real-ip');
        userAgent = headersList.get('user-agent');
      } catch {
        // Headers not available in this context
      }

      await prisma.auditLog.create({
        data: {
          userId: context.userId,
          action: context.action,
          level: context.level,
          ipAddress: ipAddress || undefined,
          userAgent: userAgent || undefined,
          resource: context.resource,
          resourceId: context.resourceId,
          message: context.message,
          metadata: context.metadata,
          duration: context.duration,
          statusCode: context.statusCode,
          stackTrace: context.error?.stack,
          errorCode: context.error?.name,
        },
      });
    } catch (error) {
      // Log to console as fallback
      console.error('Failed to write audit log:', error);
      console.error('Original audit context:', context);
    }
  }

  async logInfo(action: AuditLogAction, message: string, metadata?: Record<string, any>) {
    await this.log({
      action,
      level: 'INFO',
      message,
      metadata,
    });
  }

  async logWarning(action: AuditLogAction, message: string, metadata?: Record<string, any>) {
    await this.log({
      action,
      level: 'WARNING',
      message,
      metadata,
    });
  }

  async logError(
    action: AuditLogAction,
    message: string,
    error?: Error,
    metadata?: Record<string, any>
  ) {
    await this.log({
      action,
      level: 'ERROR',
      message,
      error,
      metadata,
    });
  }

  async logSecurity(
    action: AuditLogAction,
    message: string,
    metadata?: Record<string, any>
  ) {
    await this.log({
      action,
      level: 'SECURITY',
      message,
      metadata,
    });
  }

  async logCritical(
    action: AuditLogAction,
    message: string,
    error?: Error,
    metadata?: Record<string, any>
  ) {
    await this.log({
      action,
      level: 'CRITICAL',
      message,
      error,
      metadata,
    });
  }

  // Convenience methods for common actions
  async logLogin(userId: string, success: boolean, metadata?: Record<string, any>) {
    if (success) {
      await this.log({
        userId,
        action: 'USER_LOGIN',
        level: 'INFO',
        message: 'User logged in successfully',
        metadata,
      });
    } else {
      await this.log({
        action: 'USER_LOGIN',
        level: 'WARNING',
        message: 'Failed login attempt',
        metadata,
      });
    }
  }

  async logChannelConnection(
    userId: string,
    channelType: string,
    success: boolean,
    error?: Error
  ) {
    if (success) {
      await this.log({
        userId,
        action: 'CHANNEL_CONNECTED',
        level: 'INFO',
        message: `${channelType} channel connected successfully`,
        metadata: { channelType },
      });
    } else {
      await this.log({
        userId,
        action: 'CHANNEL_ERROR',
        level: 'ERROR',
        message: `Failed to connect ${channelType} channel`,
        error,
        metadata: { channelType },
      });
    }
  }

  async logMessageActivity(
    userId: string,
    action: 'MESSAGE_SENT' | 'MESSAGE_RECEIVED' | 'MESSAGE_DELETED',
    messageId: string,
    channelType: string
  ) {
    await this.log({
      userId,
      action,
      level: 'INFO',
      resource: 'message',
      resourceId: messageId,
      message: `${action.toLowerCase().replace('_', ' ')} via ${channelType}`,
      metadata: { channelType },
    });
  }

  async logSmartReplyActivity(
    userId: string,
    action: 'SMART_REPLY_GENERATED' | 'SMART_REPLY_USED',
    messageId: string,
    metadata?: Record<string, any>
  ) {
    await this.log({
      userId,
      action,
      level: 'INFO',
      resource: 'message',
      resourceId: messageId,
      message: action === 'SMART_REPLY_GENERATED'
        ? 'Smart reply suggestions generated'
        : 'Smart reply suggestion used',
      metadata,
    });
  }

  async logSuspiciousActivity(
    activity: string,
    userId?: string,
    metadata?: Record<string, any>
  ) {
    await this.log({
      userId,
      action: 'SUSPICIOUS_ACTIVITY',
      level: 'SECURITY',
      message: `Suspicious activity detected: ${activity}`,
      metadata,
    });
  }

  async logRateLimitExceeded(
    endpoint: string,
    userId?: string,
    metadata?: Record<string, any>
  ) {
    await this.log({
      userId,
      action: 'RATE_LIMIT_EXCEEDED',
      level: 'WARNING',
      message: `Rate limit exceeded for endpoint: ${endpoint}`,
      metadata: { endpoint, ...metadata },
    });
  }

  // Query methods for retrieving logs
  async getUserLogs(userId: string, limit = 100) {
    return prisma.auditLog.findMany({
      where: { userId },
      orderBy: { timestamp: 'desc' },
      take: limit,
    });
  }

  async getSecurityLogs(limit = 100) {
    return prisma.auditLog.findMany({
      where: {
        OR: [
          { level: 'SECURITY' },
          { level: 'CRITICAL' },
          { action: 'SUSPICIOUS_ACTIVITY' },
        ],
      },
      orderBy: { timestamp: 'desc' },
      take: limit,
    });
  }

  async getErrorLogs(limit = 100) {
    return prisma.auditLog.findMany({
      where: {
        level: 'ERROR',
      },
      orderBy: { timestamp: 'desc' },
      take: limit,
    });
  }

  async getLogsByResource(resource: string, resourceId?: string, limit = 100) {
    return prisma.auditLog.findMany({
      where: {
        resource,
        ...(resourceId && { resourceId }),
      },
      orderBy: { timestamp: 'desc' },
      take: limit,
    });
  }

  async getRecentActivity(hours = 24, limit = 500) {
    const since = new Date();
    since.setHours(since.getHours() - hours);

    return prisma.auditLog.findMany({
      where: {
        timestamp: { gte: since },
      },
      orderBy: { timestamp: 'desc' },
      take: limit,
    });
  }
}

export const auditLogger = AuditLogger.getInstance();