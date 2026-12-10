"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import {
  FULL_ACCESS_LIMITS,
  type PlanId,
  type PlanLimits,
} from "@/lib/billing/plans";

export interface SubscriptionInfo {
  planId: PlanId;
  plan: {
    id: PlanId;
    name: string;
    description: string;
  };
  isPro: boolean;
  isBusiness: boolean;
  isEnterprise: boolean;
  desktop: PlanLimits["desktop"];
  /** Max Discord servers allowed on current plan (-1 = unlimited) */
  discordGuildsAllowed: number;
}

interface UseSubscriptionResult {
  /** User's subscription tier: 'free' | 'pro' | 'business' | 'enterprise' */
  tier: PlanId;
  /** Whether user has Pro or higher tier (unlocks Pro features) */
  isPro: boolean;
  /** Whether user has Business or higher tier */
  isBusiness: boolean;
  /** Whether user has Enterprise tier */
  isEnterprise: boolean;
  /** Desktop premium feature flags */
  desktop: PlanLimits["desktop"] | null;
  /** Max Discord servers allowed on current plan (-1 = unlimited) */
  discordGuildsAllowed: number;
  /** Full subscription info */
  subscription: SubscriptionInfo | null;
  /** Loading state */
  isLoading: boolean;
  /** Error message if fetch failed */
  error: string | null;
  /** Refetch subscription data */
  refetch: () => Promise<void>;
}

/**
 * Hook to access the current user's subscription information.
 * Fetches from /api/billing/subscription and provides tier-based access helpers.
 *
 * @example
 * const { isPro, desktop } = useSubscription();
 *
 * // Check if user can use premium themes
 * if (isPro && desktop?.customThemes) {
 *   // Show theme selector
 * }
 */
export function useSubscription(): UseSubscriptionResult {
  const { status } = useSession();
  const [subscription, setSubscription] = useState<SubscriptionInfo | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSubscription = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/billing/subscription");
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to fetch subscription");
      }

      setSubscription(data);
    } catch (err) {
      console.error("[useSubscription] Error:", err);
      setError(
        err instanceof Error ? err.message : "Failed to fetch subscription",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === "loading") return;
    if (status === "unauthenticated") {
      setSubscription(null);
      setIsLoading(false);
      return;
    }
    fetchSubscription();
  }, [status, fetchSubscription]);

  return {
    tier: subscription?.planId ?? "free",
    isPro: subscription?.isPro ?? true,
    isBusiness: subscription?.isBusiness ?? true,
    isEnterprise: subscription?.isEnterprise ?? true,
    desktop: subscription?.desktop ?? FULL_ACCESS_LIMITS.desktop,
    discordGuildsAllowed:
      subscription?.discordGuildsAllowed ??
      FULL_ACCESS_LIMITS.discordGuildsAllowed,
    subscription,
    isLoading,
    error,
    refetch: fetchSubscription,
  };
}
