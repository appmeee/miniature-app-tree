import { auth } from '@/auth';
import { prisma } from '@/lib/db/prisma';
import { NextResponse } from 'next/server';
import { AgentAction, ChannelType } from '@prisma/client';

// ═══════════════════════════════════════════════════════════════════════════
// GET - Get agent statistics
// ═══════════════════════════════════════════════════════════════════════════

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const settings = await prisma.agentSettings.findUnique({
      where: { userId: session.user.id },
    });

    if (!settings) {
      return NextResponse.json({ stats: getEmptyStats() });
    }

    const now = new Date();
    const last24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const last7Days = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const last30Days = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Get all history for this user
    const history = await prisma.agentActionHistory.findMany({
      where: { agentSettingsId: settings.id },
      select: {
        action: true,
        status: true,
        confidence: true,
        wasModified: true,
        undoneAt: true,
        proposedAt: true,
        platform: true,
      },
    });

    // Calculate totals
    const totalActionsProposed = history.length;
    const totalActionsApproved = history.filter(
      (h) => h.status === 'APPROVED'
    ).length;
    const totalActionsRejected = history.filter(
      (h) => h.status === 'REJECTED'
    ).length;
    const totalActionsAuto = history.filter((h) => h.status === 'AUTO').length;

    // Calculate averages
    const averageConfidence =
      history.length > 0
        ? history.reduce((sum, h) => sum + h.confidence, 0) / history.length
        : 0;

    const approvedOrAuto = history.filter(
      (h) => h.status === 'APPROVED' || h.status === 'AUTO'
    );
    const approvalRate =
      totalActionsProposed > 0
        ? (approvedOrAuto.length / totalActionsProposed) * 100
        : 0;

    const modificationRate =
      totalActionsApproved > 0
        ? (history.filter((h) => h.status === 'APPROVED' && h.wasModified)
          .length /
          totalActionsApproved) *
        100
        : 0;

    const undoRate =
      approvedOrAuto.length > 0
        ? (approvedOrAuto.filter((h) => h.undoneAt !== null).length /
          approvedOrAuto.length) *
        100
        : 0;

    // Breakdown by action type
    const byAction = Object.values(AgentAction).reduce(
      (acc, action) => {
        const actionHistory = history.filter((h) => h.action === action);
        acc[action] = {
          proposed: actionHistory.length,
          approved: actionHistory.filter((h) => h.status === 'APPROVED').length,
          rejected: actionHistory.filter((h) => h.status === 'REJECTED').length,
          auto: actionHistory.filter((h) => h.status === 'AUTO').length,
        };
        return acc;
      },
      {} as Record<
        AgentAction,
        { proposed: number; approved: number; rejected: number; auto: number }
      >
    );

    // Breakdown by platform
    const byPlatform = Object.values(ChannelType).reduce(
      (acc, platform) => {
        const platformHistory = history.filter((h) => h.platform === platform);
        acc[platform] = {
          proposed: platformHistory.length,
          approved: platformHistory.filter((h) => h.status === 'APPROVED')
            .length,
          rejected: platformHistory.filter((h) => h.status === 'REJECTED')
            .length,
        };
        return acc;
      },
      {} as Record<
        ChannelType,
        { proposed: number; approved: number; rejected: number }
      >
    );

    // Time-based metrics
    const actionsLast24Hours = history.filter(
      (h) => h.proposedAt >= last24Hours
    ).length;
    const actionsLast7Days = history.filter(
      (h) => h.proposedAt >= last7Days
    ).length;
    const actionsLast30Days = history.filter(
      (h) => h.proposedAt >= last30Days
    ).length;

    const stats = {
      totalActionsProposed,
      totalActionsApproved,
      totalActionsRejected,
      totalActionsAuto,
      averageConfidence: Math.round(averageConfidence * 100) / 100,
      approvalRate: Math.round(approvalRate * 10) / 10,
      modificationRate: Math.round(modificationRate * 10) / 10,
      undoRate: Math.round(undoRate * 10) / 10,
      byAction,
      byPlatform,
      actionsLast24Hours,
      actionsLast7Days,
      actionsLast30Days,
    };

    return NextResponse.json({ stats });
  } catch (error) {
    console.error('Failed to get agent stats:', error);
    return NextResponse.json(
      { error: 'Failed to get agent stats' },
      { status: 500 }
    );
  }
}

function getEmptyStats() {
  const byAction = Object.values(AgentAction).reduce(
    (acc, action) => {
      acc[action] = { proposed: 0, approved: 0, rejected: 0, auto: 0 };
      return acc;
    },
    {} as Record<
      AgentAction,
      { proposed: number; approved: number; rejected: number; auto: number }
    >
  );

  const byPlatform = Object.values(ChannelType).reduce(
    (acc, platform) => {
      acc[platform] = { proposed: 0, approved: 0, rejected: 0 };
      return acc;
    },
    {} as Record<
      ChannelType,
      { proposed: number; approved: number; rejected: number }
    >
  );

  return {
    totalActionsProposed: 0,
    totalActionsApproved: 0,
    totalActionsRejected: 0,
    totalActionsAuto: 0,
    averageConfidence: 0,
    approvalRate: 0,
    modificationRate: 0,
    undoRate: 0,
    byAction,
    byPlatform,
    actionsLast24Hours: 0,
    actionsLast7Days: 0,
    actionsLast30Days: 0,
  };
}
