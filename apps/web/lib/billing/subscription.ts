import { PLANS, isUnlimited, type PlanLimits } from "./plans";

export async function getUserLimits(): Promise<PlanLimits> {
  return PLANS.free.limits;
}

export async function getIntegrationAccountLimit(
  integration: keyof PlanLimits["accountsPerIntegration"],
): Promise<number> {
  const limits = await getUserLimits();
  return limits.accountsPerIntegration[integration];
}

export async function canAddIntegrationAccount(
  integration: keyof PlanLimits["accountsPerIntegration"],
  currentAccountCount: number,
): Promise<{
  allowed: boolean;
  currentCount: number;
  limit: number;
  reason?: string;
}> {
  const limit = await getIntegrationAccountLimit(integration);

  if (isUnlimited(limit)) {
    return { allowed: true, currentCount: currentAccountCount, limit };
  }

  const allowed = currentAccountCount < limit;
  return {
    allowed,
    currentCount: currentAccountCount,
    limit,
    reason: allowed
      ? undefined
      : `You've reached the maximum of ${limit} ${integration} account${limit === 1 ? "" : "s"}.`,
  };
}

export async function canAddAnyIntegration(currentTotalCount: number): Promise<{
  allowed: boolean;
  currentCount: number;
  limit: number;
  reason?: string;
}> {
  const limits = await getUserLimits();
  const limit = limits.totalIntegrationsAllowed;

  if (isUnlimited(limit)) {
    return { allowed: true, currentCount: currentTotalCount, limit };
  }

  const allowed = currentTotalCount < limit;
  return {
    allowed,
    currentCount: currentTotalCount,
    limit,
    reason: allowed
      ? undefined
      : `You've reached the maximum of ${limit} total integration${limit === 1 ? "" : "s"}.`,
  };
}
