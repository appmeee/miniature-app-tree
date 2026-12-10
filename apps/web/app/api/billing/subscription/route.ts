/**
 * Subscription API
 *
 * GET /api/billing/subscription - Returns the user's current subscription info
 *
 * Response:
 * {
 *   planId: 'free' | 'pro' | 'business' | 'enterprise',
 *   plan: Plan,
 *   isPro: boolean,
 *   isBusiness: boolean,
 *   isEnterprise: boolean,
 *   desktop: PlanLimits['desktop']
 * }
 */

import { auth } from "@/auth";
import { NextResponse } from "next/server";
import { getUserPlanId } from "@/lib/billing/subscription";
import { getPlan, type PlanId } from "@/lib/billing/plans";

export async function GET() {
  try {
    // Auth check
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const planId = await getUserPlanId(userId);
    const plan = getPlan(planId);

    // Determine tier access
    // Enterprise has all features, Business has Pro features, Pro has Pro features
    const tierOrder: PlanId[] = ["free", "pro", "business", "enterprise"];
    const userTierIndex = tierOrder.indexOf(planId);

    const isPro = userTierIndex >= tierOrder.indexOf("pro");
    const isBusiness = userTierIndex >= tierOrder.indexOf("business");
    const isEnterprise = userTierIndex >= tierOrder.indexOf("enterprise");

    return NextResponse.json({
      planId,
      plan: {
        id: plan.id,
        name: plan.name,
        description: plan.description,
      },
      isPro,
      isBusiness,
      isEnterprise,
      desktop: plan.limits.desktop,
      // Discord-specific limits for guild selection UI
      discordGuildsAllowed: plan.limits.discordGuildsAllowed,
    });
  } catch (error) {
    console.error("[API] Error fetching subscription:", error);
    return NextResponse.json(
      { error: "Failed to fetch subscription" },
      { status: 500 },
    );
  }
}
