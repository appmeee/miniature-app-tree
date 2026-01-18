/**
 * Subscription Service
 *
 * Manages user subscriptions and provides access to plan limits.
 *
 * TODO: Integrate with Stripe for proper subscription management
 * Current implementation uses in-memory storage for testing
 */

import { PlanId, PlanLimits, PLANS, getPlan } from './plans';

export interface UserSubscription {
  userId: string;
  planId: PlanId;
  status: 'active' | 'canceled' | 'past_due' | 'trialing';
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  cancelAtPeriodEnd: boolean;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
}

// In-memory cache for plan limits (1 minute TTL)
const planLimitsCache = new Map<string, { limits: PlanLimits; expiresAt: number }>();
const CACHE_TTL_MS = 60000; // 1 minute

// In-memory user plan storage (for testing - will be replaced with DB/Stripe)
const userPlans = new Map<string, PlanId>();

// Hard-coded enterprise users (temporary until Stripe integration)
// These users get enterprise tier regardless of payment status
const ENTERPRISE_USER_IDS: Set<string> = new Set([
  'cmk4uwmhd000804l50w6csw5r', // Admin/owner account
]);

/**
 * Get user's current plan ID
 * Falls back to 'free' if no subscription found
 *
 * TODO: Replace with Stripe subscription lookup
 */
export async function getUserPlanId(userId: string): Promise<PlanId> {
  // Check hard-coded enterprise users first
  if (ENTERPRISE_USER_IDS.has(userId)) {
    return 'enterprise';
  }

  // Check in-memory storage (for testing)
  const storedPlan = userPlans.get(userId);
  if (storedPlan && PLANS[storedPlan]) {
    return storedPlan;
  }

  // Default to free plan
  return 'free';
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
  action: Exclude<keyof PlanLimits, 'accountsPerIntegration'>
): Promise<{ allowed: boolean; limit: number; reason?: string }> {
  const limits = await getUserLimits(userId);
  const limit = limits[action];

  // -1 means unlimited
  if (limit === -1) {
    return { allowed: true, limit: -1 };
  }

  // Boolean features
  if (typeof limit === 'boolean') {
    return {
      allowed: limit,
      limit: limit ? 1 : 0,
      reason: limit ? undefined : 'Feature not available on your plan',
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
  integration: keyof PlanLimits['accountsPerIntegration']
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
 * Update user's plan (for testing or admin use)
 * In production, this would be triggered by Stripe webhooks
 *
 * TODO: Replace with Stripe webhook handler
 */
export async function updateUserPlan(userId: string, planId: PlanId): Promise<void> {
  // Store in memory (for testing)
  userPlans.set(userId, planId);

  // Clear cache
  clearUserLimitsCache(userId);

  console.log(`[Subscription] Updated user ${userId} to plan: ${planId}`);
}

/**
 * Check if user can add another account for a specific integration
 * Returns { allowed, currentCount, limit, reason? }
 */
export async function canAddIntegrationAccount(
  userId: string,
  integration: keyof PlanLimits['accountsPerIntegration'],
  currentAccountCount: number
): Promise<{ allowed: boolean; currentCount: number; limit: number; reason?: string }> {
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
    reason: allowed ? undefined : `You've reached the maximum of ${limit} ${integration} account${limit === 1 ? '' : 's'} on your current plan. Upgrade to add more.`,
  };
}

/**
 * Check total integrations limit across all platforms
 */
export async function canAddAnyIntegration(
  userId: string,
  currentTotalCount: number
): Promise<{ allowed: boolean; currentCount: number; limit: number; reason?: string }> {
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
    reason: allowed ? undefined : `You've reached the maximum of ${limit} total integration${limit === 1 ? '' : 's'} on your current plan. Upgrade to add more.`,
  };
}

/**
 * Check if user has access to a feature
 */
export async function hasFeatureAccess(
  userId: string,
  feature: 'autoReply' | 'summarization' | 'webhooks' | 'apiAccess' | 'customRules'
): Promise<boolean> {
  const limits = await getUserLimits(userId);

  switch (feature) {
    case 'autoReply':
      return limits.autoReplyEnabled;
    case 'summarization':
      return limits.summarizationEnabled;
    case 'webhooks':
      return limits.webhooksEnabled;
    case 'apiAccess':
      return limits.apiAccessEnabled;
    case 'customRules':
      return limits.customRulesEnabled;
    default:
      return false;
  }
}
