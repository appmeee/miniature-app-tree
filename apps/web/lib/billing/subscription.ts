/**
 * Subscription Service
 *
 * Manages user subscriptions and provides access to plan limits.
 * Reads planId from User table in database.
 *
 * TODO: Connect to Stripe payment system:
 * - Add Stripe customer ID and subscription ID to User model
 * - Create webhook handler for subscription.created, subscription.updated, subscription.deleted
 * - Sync planId from Stripe subscription metadata on webhook events
 * - Add checkout session creation for upgrades
 * - Add customer portal link for subscription management
 */

import { PlanId, PlanLimits, PLANS, getPlan } from "./plans";
import { prisma } from "@/lib/db/prisma";

export interface UserSubscription {
  userId: string;
  planId: PlanId;
  status: "active" | "canceled" | "past_due" | "trialing";
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
}

// In-memory cache for plan limits (1 minute TTL)
const planLimitsCache = new Map<
  string,
  { limits: PlanLimits; expiresAt: number }
>();
const CACHE_TTL_MS = 60000; // 1 minute

// Cache for user plan IDs (avoids repeated DB lookups)
const userPlanCache = new Map<string, { planId: PlanId; expiresAt: number }>();
const PLAN_CACHE_TTL_MS = 60000; // 1 minute

/**
 * Get user's current plan ID from database
 * Falls back to 'free' if no subscription found
 */
export async function getUserPlanId(userId: string): Promise<PlanId> {
  // Check cache first
  const cached = userPlanCache.get(userId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.planId;
  }

  try {
    // Fetch from database
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { planId: true },
    });

    // Normalize planId to lowercase (database might have ENTERPRISE, Enterprise, etc.)
    const rawPlanId = user?.planId?.toLowerCase() || "free";
    const planId = rawPlanId as PlanId;

    // Validate it's a known plan
    if (!PLANS[planId]) {
      console.warn(
        `[Subscription] Unknown planId "${rawPlanId}" for user ${userId}, defaulting to free`,
      );
      return "free";
    }

    // Cache the result
    userPlanCache.set(userId, {
      planId,
      expiresAt: Date.now() + PLAN_CACHE_TTL_MS,
    });

    return planId;
  } catch (error) {
    console.error(
      `[Subscription] Error fetching plan for user ${userId}:`,
      error,
    );
    return "free";
  }
}

/**
 * Get user's plan limits (with caching)
 */
export async function getUserLimits(userId: string): Promise<PlanLimits> {
  // Check cache first
  const cached = planLimitsCache.get(userId);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.limits;
  }

  // Get plan and limits
  const planId = await getUserPlanId(userId);
  const plan = getPlan(planId);

  // Cache the limits
  planLimitsCache.set(userId, {
    limits: plan.limits,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });

  return plan.limits;
}

/**
 * Check if user can perform an action based on their plan
 * Note: For complex limits like accountsPerIntegration, use getIntegrationAccountLimit instead
 */
export async function canUserPerformAction(
  userId: string,
  action: Exclude<keyof PlanLimits, "accountsPerIntegration">,
): Promise<{ allowed: boolean; limit: number; reason?: string }> {
  const limits = await getUserLimits(userId);
  const limit = limits[action];

  // -1 means unlimited
  if (limit === -1) {
    return { allowed: true, limit: -1 };
  }

  // Boolean features
  if (typeof limit === "boolean") {
    return {
      allowed: limit,
      limit: limit ? 1 : 0,
      reason: limit ? undefined : "Feature not available on your plan",
    };
  }

  // Numeric limits - caller needs to track usage
  return { allowed: true, limit: limit as number };
}

/**
 * Get the account limit for a specific integration type
 */
export async function getIntegrationAccountLimit(
  userId: string,
  integration: keyof PlanLimits["accountsPerIntegration"],
): Promise<number> {
  const limits = await getUserLimits(userId);
  return limits.accountsPerIntegration[integration];
}

/**
 * Clear cached limits for a user (call after plan change)
 */
export function clearUserLimitsCache(userId: string): void {
  planLimitsCache.delete(userId);
}

/**
 * Update user's plan
 * Used by admin tools or Stripe webhook handlers
 *
 * TODO: In production, this should primarily be called from Stripe webhook handlers
 * after processing subscription.created/updated/deleted events
 */
export async function updateUserPlan(
  userId: string,
  planId: PlanId,
): Promise<void> {
  // Validate plan ID
  if (!PLANS[planId]) {
    throw new Error(`Invalid plan ID: ${planId}`);
  }

  // Update in database
  await prisma.user.update({
    where: { id: userId },
    data: { planId },
  });

  // Clear caches
  clearUserLimitsCache(userId);
  userPlanCache.delete(userId);

  console.log(`[Subscription] Updated user ${userId} to plan: ${planId}`);
}

/**
 * Check if user can add another account for a specific integration
 * Returns { allowed, currentCount, limit, reason? }
 */
export async function canAddIntegrationAccount(
  userId: string,
  integration: keyof PlanLimits["accountsPerIntegration"],
  currentAccountCount: number,
): Promise<{
  allowed: boolean;
  currentCount: number;
  limit: number;
  reason?: string;
}> {
  const limit = await getIntegrationAccountLimit(userId, integration);

  // -1 means unlimited
  if (limit === -1) {
    return { allowed: true, currentCount: currentAccountCount, limit: -1 };
  }

  const allowed = currentAccountCount < limit;
  return {
    allowed,
    currentCount: currentAccountCount,
    limit,
    reason: allowed
      ? undefined
      : `You've reached the maximum of ${limit} ${integration} account${limit === 1 ? "" : "s"} on your current plan. Upgrade to add more.`,
  };
}

/**
 * Check total integrations limit across all platforms
 */
export async function canAddAnyIntegration(
  userId: string,
  currentTotalCount: number,
): Promise<{
  allowed: boolean;
  currentCount: number;
  limit: number;
  reason?: string;
}> {
  const limits = await getUserLimits(userId);
  const limit = limits.totalIntegrationsAllowed;

  // -1 means unlimited
  if (limit === -1) {
    return { allowed: true, currentCount: currentTotalCount, limit: -1 };
  }

  const allowed = currentTotalCount < limit;
  return {
    allowed,
    currentCount: currentTotalCount,
    limit,
    reason: allowed
      ? undefined
      : `You've reached the maximum of ${limit} total integration${limit === 1 ? "" : "s"} on your current plan. Upgrade to add more.`,
  };
}

/**
 * Check if user has access to a feature
 */
export async function hasFeatureAccess(
  userId: string,
  feature:
    | "autoReply"
    | "summarization"
    | "webhooks"
    | "apiAccess"
    | "customRules",
): Promise<boolean> {
  const limits = await getUserLimits(userId);

  switch (feature) {
    case "autoReply":
      return limits.autoReplyEnabled;
    case "summarization":
      return limits.summarizationEnabled;
    case "webhooks":
      return limits.webhooksEnabled;
    case "apiAccess":
      return limits.apiAccessEnabled;
    case "customRules":
      return limits.customRulesEnabled;
    default:
      return false;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// CATEGORY-SPECIFIC AI LIMITS
// ═══════════════════════════════════════════════════════════════════════════

export type AiCategory = "email" | "messaging";

export interface CategoryLimits {
  hourlyLimit: number;
  dailyLimit: number;
  prioritizationEnabled: boolean;
  summarizationEnabled: boolean;
}

/**
 * Get AI limits for a specific category (email or messaging)
 */
export async function getCategoryLimits(
  userId: string,
  category: AiCategory,
): Promise<CategoryLimits> {
  const limits = await getUserLimits(userId);

  if (category === "email") {
    return {
      hourlyLimit: limits.emailAiAnalysesPerHour,
      dailyLimit: limits.emailAiAnalysesPerDay,
      prioritizationEnabled: true, // Email always has prioritization
      summarizationEnabled: limits.emailSummarizationEnabled,
    };
  }

  // Messaging category
  return {
    hourlyLimit: limits.messageAiAnalysesPerHour,
    dailyLimit: limits.messageAiAnalysesPerDay,
    prioritizationEnabled: limits.messagePrioritizationEnabled,
    summarizationEnabled: limits.messageSummarizationEnabled,
  };
}

/**
 * Check if a specific AI feature is enabled for a category
 */
export async function isCategoryFeatureEnabled(
  userId: string,
  category: AiCategory,
  feature: "prioritization" | "summarization",
): Promise<boolean> {
  const categoryLimits = await getCategoryLimits(userId, category);

  return feature === "prioritization"
    ? categoryLimits.prioritizationEnabled
    : categoryLimits.summarizationEnabled;
}
