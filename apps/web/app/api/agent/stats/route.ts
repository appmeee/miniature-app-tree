import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";
import { NextResponse } from "next/server";
import { AgentAction, ChannelType } from "@prisma/client";

// ═══════════════════════════════════════════════════════════════════════════
// GET - Get agent statistics
// ═══════════════════════════════════════════════════════════════════════════

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

    // Run all database queries in parallel for maximum efficiency
    const [
      statusCounts,
      actionStatusBreakdown,
      platformStatusBreakdown,
      aggregates,
      modifiedCount,
      undoneCount,
      last24HoursCount,
      last7DaysCount,
      last30DaysCount,
    ] = await Promise.all([
      // Count by status
      prisma.agentActionHistory.groupBy({
        by: ["status"],
        where: { agentSettingsId: settings.id },
        _count: { status: true },
      }),

      // Breakdown by action and status
      prisma.agentActionHistory.groupBy({
        by: ["action", "status"],
        where: { agentSettingsId: settings.id },
        _count: true,
      }),

      // Breakdown by platform and status
      prisma.agentActionHistory.groupBy({
        by: ["platform", "status"],
        where: { agentSettingsId: settings.id },
        _count: true,
      }),

      // Get average confidence and total count
      prisma.agentActionHistory.aggregate({
        where: { agentSettingsId: settings.id },
        _avg: { confidence: true },
        _count: true,
      }),

      // Count modified approved actions
      prisma.agentActionHistory.count({
        where: {
          agentSettingsId: settings.id,
          status: "APPROVED",
          wasModified: true,
        },
      }),

      // Count undone actions (approved or auto)
      prisma.agentActionHistory.count({
        where: {
          agentSettingsId: settings.id,
          status: { in: ["APPROVED", "AUTO"] },
          undoneAt: { not: null },
        },
      }),

      // Time-based counts
      prisma.agentActionHistory.count({
        where: {
          agentSettingsId: settings.id,
          proposedAt: { gte: last24Hours },
        },
      }),

      prisma.agentActionHistory.count({
        where: {
          agentSettingsId: settings.id,
          proposedAt: { gte: last7Days },
        },
      }),

      prisma.agentActionHistory.count({
        where: {
          agentSettingsId: settings.id,
          proposedAt: { gte: last30Days },
        },
      }),
    ]);

    // Process status counts
    const statusCountMap = new Map(
      statusCounts.map((s) => [s.status, s._count.status]),
    );
    const totalActionsProposed = aggregates._count;
    const totalActionsApproved = statusCountMap.get("APPROVED") ?? 0;
    const totalActionsRejected = statusCountMap.get("REJECTED") ?? 0;
    const totalActionsAuto = statusCountMap.get("AUTO") ?? 0;

    // Calculate rates
    const approvedOrAutoCount = totalActionsApproved + totalActionsAuto;
    const averageConfidence = aggregates._avg.confidence ?? 0;
    const approvalRate =
      totalActionsProposed > 0
        ? (approvedOrAutoCount / totalActionsProposed) * 100
        : 0;
    const modificationRate =
      totalActionsApproved > 0
        ? (modifiedCount / totalActionsApproved) * 100
        : 0;
    const undoRate =
      approvedOrAutoCount > 0 ? (undoneCount / approvedOrAutoCount) * 100 : 0;

    // Build byAction breakdown
    const byAction = Object.values(AgentAction).reduce(
      (acc, action) => {
        acc[action] = { proposed: 0, approved: 0, rejected: 0, auto: 0 };
        return acc;
      },
      {} as Record<
        AgentAction,
        { proposed: number; approved: number; rejected: number; auto: number }
      >,
    );

    for (const item of actionStatusBreakdown) {
      const actionStats = byAction[item.action];
      if (actionStats) {
        actionStats.proposed += item._count;
        if (item.status === "APPROVED") {
          actionStats.approved = item._count;
        } else if (item.status === "REJECTED") {
          actionStats.rejected = item._count;
        } else if (item.status === "AUTO") {
          actionStats.auto = item._count;
        }
      }
    }

    // Build byPlatform breakdown
    const byPlatform = Object.values(ChannelType).reduce(
      (acc, platform) => {
        acc[platform] = { proposed: 0, approved: 0, rejected: 0 };
        return acc;
      },
      {} as Record<
        ChannelType,
        { proposed: number; approved: number; rejected: number }
      >,
    );

    for (const item of platformStatusBreakdown) {
      if (item.platform === null) continue;
      const platformStats = byPlatform[item.platform];
      if (platformStats) {
        platformStats.proposed += item._count;
        if (item.status === "APPROVED") {
          platformStats.approved = item._count;
        } else if (item.status === "REJECTED") {
          platformStats.rejected = item._count;
        }
      }
    }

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
      actionsLast24Hours: last24HoursCount,
      actionsLast7Days: last7DaysCount,
      actionsLast30Days: last30DaysCount,
    };

    return NextResponse.json({ stats });
  } catch (error) {
    console.error("Failed to get agent stats:", error);
    return NextResponse.json(
      { error: "Failed to get agent stats" },
      { status: 500 },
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
    >,
  );

  const byPlatform = Object.values(ChannelType).reduce(
    (acc, platform) => {
      acc[platform] = { proposed: 0, approved: 0, rejected: 0 };
      return acc;
    },
    {} as Record<
      ChannelType,
      { proposed: number; approved: number; rejected: number }
    >,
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
