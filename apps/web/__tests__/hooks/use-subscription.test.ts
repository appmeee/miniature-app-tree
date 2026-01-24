import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import type { PlanId, PlanLimits } from '@/lib/billing/plans';

// Unmock the hook we're testing (it's mocked globally in vitest.setup.ts)
vi.unmock('@/hooks/use-subscription');

// Import after unmocking
import { useSubscription, type SubscriptionInfo } from '@/hooks/use-subscription';
import { HOOK_ERROR_CODES } from '@/hooks/error-codes';

// Mock fetch
const mockFetch = vi.fn();
global.fetch = mockFetch;

// Mock console.error to suppress expected errors
vi.spyOn(console, 'error').mockImplementation(() => {});

// ========================================================================
// TEST DATA FACTORIES
// ========================================================================

/**
 * Default desktop features for free tier
 */
const FREE_DESKTOP_FEATURES: PlanLimits['desktop'] = {
  customThemes: false,
  customAccentColor: false,
  focusMode: false,
  messageScheduling: false,
  messageTemplates: 3,
  quickCompose: false,
  multiWindow: false,
  prioritySync: false,
  enhancedNotifications: false,
};

/**
 * Desktop features for pro tier
 */
const PRO_DESKTOP_FEATURES: PlanLimits['desktop'] = {
  customThemes: true,
  customAccentColor: true,
  focusMode: true,
  messageScheduling: true,
  messageTemplates: 20,
  quickCompose: true,
  multiWindow: false,
  prioritySync: true,
  enhancedNotifications: true,
};

/**
 * Desktop features for business tier
 */
const BUSINESS_DESKTOP_FEATURES: PlanLimits['desktop'] = {
  customThemes: true,
  customAccentColor: true,
  focusMode: true,
  messageScheduling: true,
  messageTemplates: 100,
  quickCompose: true,
  multiWindow: true,
  prioritySync: true,
  enhancedNotifications: true,
};

/**
 * Desktop features for enterprise tier
 */
const ENTERPRISE_DESKTOP_FEATURES: PlanLimits['desktop'] = {
  customThemes: true,
  customAccentColor: true,
  focusMode: true,
  messageScheduling: true,
  messageTemplates: -1, // Unlimited
  quickCompose: true,
  multiWindow: true,
  prioritySync: true,
  enhancedNotifications: true,
};

/**
 * Helper to create a mock subscription info object
 */
function createMockSubscription(
  overrides: Partial<SubscriptionInfo> = {}
): SubscriptionInfo {
  return {
    planId: 'free',
    plan: {
      id: 'free',
      name: 'Free',
      description: 'For personal use and trying out AppMeee',
    },
    isPro: false,
    isBusiness: false,
    isEnterprise: false,
    desktop: FREE_DESKTOP_FEATURES,
    ...overrides,
  };
}

/**
 * Helper to create a Pro subscription
 */
function createProSubscription(): SubscriptionInfo {
  return createMockSubscription({
    planId: 'pro',
    plan: {
      id: 'pro',
      name: 'Pro',
      description: 'For professionals who need smart automation',
    },
    isPro: true,
    isBusiness: false,
    isEnterprise: false,
    desktop: PRO_DESKTOP_FEATURES,
  });
}

/**
 * Helper to create a Business subscription
 */
function createBusinessSubscription(): SubscriptionInfo {
  return createMockSubscription({
    planId: 'business',
    plan: {
      id: 'business',
      name: 'Business',
      description: 'Per-user pricing for growing teams',
    },
    isPro: true,
    isBusiness: true,
    isEnterprise: false,
    desktop: BUSINESS_DESKTOP_FEATURES,
  });
}

/**
 * Helper to create an Enterprise subscription
 */
function createEnterpriseSubscription(): SubscriptionInfo {
  return createMockSubscription({
    planId: 'enterprise',
    plan: {
      id: 'enterprise',
      name: 'Enterprise',
      description: 'Custom solutions for organizations',
    },
    isPro: true,
    isBusiness: true,
    isEnterprise: true,
    desktop: ENTERPRISE_DESKTOP_FEATURES,
  });
}

// ========================================================================
// TEST SUITES
// ========================================================================

describe('useSubscription', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  // ======================================================================
  // INITIAL STATE
  // ======================================================================

  describe('Initial State', () => {
    it('should have correct initial state before fetch completes', () => {
      mockFetch.mockImplementation(
        () => new Promise(() => {}) // Never resolves
      );

      const { result } = renderHook(() => useSubscription());

      expect(result.current.tier).toBe('free');
      expect(result.current.isPro).toBe(false);
      expect(result.current.isBusiness).toBe(false);
      expect(result.current.isEnterprise).toBe(false);
      expect(result.current.desktop).toBeNull();
      expect(result.current.subscription).toBeNull();
      expect(result.current.isLoading).toBe(true);
      expect(result.current.error).toBeNull();
    });

    it('should expose refetch function', () => {
      mockFetch.mockImplementation(
        () => new Promise(() => {})
      );

      const { result } = renderHook(() => useSubscription());

      expect(typeof result.current.refetch).toBe('function');
    });

    it('should default tier to free when subscription is null', () => {
      mockFetch.mockImplementation(
        () => new Promise(() => {})
      );

      const { result } = renderHook(() => useSubscription());

      expect(result.current.tier).toBe('free');
    });

    it('should default boolean flags to false when subscription is null', () => {
      mockFetch.mockImplementation(
        () => new Promise(() => {})
      );

      const { result } = renderHook(() => useSubscription());

      expect(result.current.isPro).toBe(false);
      expect(result.current.isBusiness).toBe(false);
      expect(result.current.isEnterprise).toBe(false);
    });

    it('should default desktop to null when subscription is null', () => {
      mockFetch.mockImplementation(
        () => new Promise(() => {})
      );

      const { result } = renderHook(() => useSubscription());

      expect(result.current.desktop).toBeNull();
    });
  });

  // ======================================================================
  // FETCHING SUBSCRIPTION
  // ======================================================================

  describe('Fetching Subscription', () => {
    it('should fetch subscription on mount', async () => {
      const subscription = createMockSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(mockFetch).toHaveBeenCalledWith('/api/billing/subscription');
      expect(result.current.subscription).toEqual(subscription);
    });

    it('should set isLoading to false after successful fetch', async () => {
      const subscription = createMockSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      expect(result.current.isLoading).toBe(true);

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });
    });

    it('should set subscription data after successful fetch', async () => {
      const subscription = createProSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.subscription).toEqual(subscription);
      expect(result.current.tier).toBe('pro');
      expect(result.current.isPro).toBe(true);
    });

    it('should call fetch endpoint only once on mount', async () => {
      const subscription = createMockSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      renderHook(() => useSubscription());

      await waitFor(() => {
        expect(mockFetch).toHaveBeenCalledTimes(1);
      });

      expect(mockFetch).toHaveBeenCalledWith('/api/billing/subscription');
    });
  });

  // ======================================================================
  // SUBSCRIPTION TIER DETECTION
  // ======================================================================

  describe('Subscription Tier Detection', () => {
    it('should correctly identify free tier', async () => {
      const subscription = createMockSubscription({ planId: 'free' });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.tier).toBe('free');
      expect(result.current.isPro).toBe(false);
      expect(result.current.isBusiness).toBe(false);
      expect(result.current.isEnterprise).toBe(false);
    });

    it('should correctly identify pro tier', async () => {
      const subscription = createProSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.tier).toBe('pro');
      expect(result.current.isPro).toBe(true);
      expect(result.current.isBusiness).toBe(false);
      expect(result.current.isEnterprise).toBe(false);
    });

    it('should correctly identify business tier', async () => {
      const subscription = createBusinessSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.tier).toBe('business');
      expect(result.current.isPro).toBe(true);
      expect(result.current.isBusiness).toBe(true);
      expect(result.current.isEnterprise).toBe(false);
    });

    it('should correctly identify enterprise tier', async () => {
      const subscription = createEnterpriseSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.tier).toBe('enterprise');
      expect(result.current.isPro).toBe(true);
      expect(result.current.isBusiness).toBe(true);
      expect(result.current.isEnterprise).toBe(true);
    });

    it('should handle all PlanId types', async () => {
      const planIds: PlanId[] = ['free', 'pro', 'business', 'enterprise'];

      for (const planId of planIds) {
        mockFetch.mockReset();
        const subscription = createMockSubscription({ planId });

        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(subscription),
        });

        const { result, unmount } = renderHook(() => useSubscription());

        await waitFor(() => {
          expect(result.current.isLoading).toBe(false);
        });

        expect(result.current.tier).toBe(planId);
        unmount();
      }
    });
  });

  // ======================================================================
  // FEATURE ACCESS - DESKTOP FEATURES
  // ======================================================================

  describe('Feature Access - Desktop Features', () => {
    it('should return free desktop features for free tier', async () => {
      const subscription = createMockSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.desktop).toEqual(FREE_DESKTOP_FEATURES);
      expect(result.current.desktop?.customThemes).toBe(false);
      expect(result.current.desktop?.messageTemplates).toBe(3);
    });

    it('should return pro desktop features for pro tier', async () => {
      const subscription = createProSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.desktop).toEqual(PRO_DESKTOP_FEATURES);
      expect(result.current.desktop?.customThemes).toBe(true);
      expect(result.current.desktop?.multiWindow).toBe(false);
    });

    it('should return business desktop features for business tier', async () => {
      const subscription = createBusinessSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.desktop).toEqual(BUSINESS_DESKTOP_FEATURES);
      expect(result.current.desktop?.multiWindow).toBe(true);
      expect(result.current.desktop?.messageTemplates).toBe(100);
    });

    it('should return enterprise desktop features for enterprise tier', async () => {
      const subscription = createEnterpriseSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.desktop).toEqual(ENTERPRISE_DESKTOP_FEATURES);
      expect(result.current.desktop?.messageTemplates).toBe(-1);
    });

    it('should correctly identify unlimited message templates (-1)', async () => {
      const subscription = createEnterpriseSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.desktop?.messageTemplates).toBe(-1);
    });
  });

  // ======================================================================
  // ERROR HANDLING
  // ======================================================================

  describe('Error Handling', () => {
    it('should handle API error response', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: 'Unauthorized' }),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.error).toBe('Unauthorized');
      expect(result.current.subscription).toBeNull();
    });

    it('should use default error message when API returns no error', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({}),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.error).toBe('Failed to fetch subscription');
    });

    it('should handle network error', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.error).toBe('Network error');
    });

    it('should handle non-Error thrown values', async () => {
      mockFetch.mockRejectedValueOnce('Unknown error');

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.error).toBe('Failed to fetch subscription');
    });

    it('should set isLoading to false after error', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.isLoading).toBe(false);
    });

    it('should maintain default values on error', async () => {
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.tier).toBe('free');
      expect(result.current.isPro).toBe(false);
      expect(result.current.isBusiness).toBe(false);
      expect(result.current.isEnterprise).toBe(false);
      expect(result.current.desktop).toBeNull();
    });

    it('should handle 401 unauthorized error', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 401,
        json: () => Promise.resolve({ error: 'Unauthorized' }),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.error).toBe('Unauthorized');
    });

    it('should handle 500 server error', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        status: 500,
        json: () => Promise.resolve({ error: 'Internal server error' }),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.error).toBe('Internal server error');
    });
  });

  // ======================================================================
  // LOADING STATES
  // ======================================================================

  describe('Loading States', () => {
    it('should set isLoading to true during fetch', async () => {
      let resolveJson: () => void;
      const jsonPromise = new Promise<SubscriptionInfo>((resolve) => {
        resolveJson = () => resolve(createMockSubscription());
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => jsonPromise,
      });

      const { result } = renderHook(() => useSubscription());

      expect(result.current.isLoading).toBe(true);

      await act(async () => {
        resolveJson!();
        await jsonPromise;
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });
    });

    it('should transition from loading to loaded', async () => {
      const subscription = createMockSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      // Initially loading
      expect(result.current.isLoading).toBe(true);
      expect(result.current.subscription).toBeNull();

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      // After loading
      expect(result.current.subscription).toEqual(subscription);
    });

    it('should set isLoading true when refetching', async () => {
      const subscription = createMockSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      let resolveSecondFetch: () => void;
      const secondFetchPromise = new Promise<SubscriptionInfo>((resolve) => {
        resolveSecondFetch = () => resolve(createProSubscription());
      });

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => secondFetchPromise,
      });

      act(() => {
        result.current.refetch();
      });

      expect(result.current.isLoading).toBe(true);

      await act(async () => {
        resolveSecondFetch!();
        await secondFetchPromise;
      });

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });
    });
  });

  // ======================================================================
  // REFETCH
  // ======================================================================

  describe('Refetch', () => {
    it('should allow manual refetch', async () => {
      const initialSubscription = createMockSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(initialSubscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.tier).toBe('free');

      const updatedSubscription = createProSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(updatedSubscription),
      });

      await act(async () => {
        await result.current.refetch();
      });

      expect(result.current.tier).toBe('pro');
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    it('should clear error on refetch', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: false,
        json: () => Promise.resolve({ error: 'Error' }),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.error).toBe('Error');

      const subscription = createMockSubscription();
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      await act(async () => {
        await result.current.refetch();
      });

      expect(result.current.error).toBeNull();
    });

    it('should update subscription data on refetch', async () => {
      const freeSubscription = createMockSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(freeSubscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.isPro).toBe(false);

      const businessSubscription = createBusinessSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(businessSubscription),
      });

      await act(async () => {
        await result.current.refetch();
      });

      expect(result.current.isPro).toBe(true);
      expect(result.current.isBusiness).toBe(true);
    });

    it('should handle refetch error', async () => {
      const subscription = createMockSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      mockFetch.mockRejectedValueOnce(new Error('Refetch error'));

      await act(async () => {
        await result.current.refetch();
      });

      expect(result.current.error).toBe('Refetch error');
    });
  });

  // ======================================================================
  // PLAN INFORMATION
  // ======================================================================

  describe('Plan Information', () => {
    it('should include plan details for free tier', async () => {
      const subscription = createMockSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.subscription?.plan.id).toBe('free');
      expect(result.current.subscription?.plan.name).toBe('Free');
      expect(result.current.subscription?.plan.description).toBeDefined();
    });

    it('should include plan details for pro tier', async () => {
      const subscription = createProSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.subscription?.plan.id).toBe('pro');
      expect(result.current.subscription?.plan.name).toBe('Pro');
    });

    it('should include plan details for business tier', async () => {
      const subscription = createBusinessSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.subscription?.plan.id).toBe('business');
      expect(result.current.subscription?.plan.name).toBe('Business');
    });

    it('should include plan details for enterprise tier', async () => {
      const subscription = createEnterpriseSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.subscription?.plan.id).toBe('enterprise');
      expect(result.current.subscription?.plan.name).toBe('Enterprise');
    });
  });

  // ======================================================================
  // EDGE CASES
  // ======================================================================

  describe('Edge Cases', () => {
    it('should handle empty response gracefully', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(null),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      // Should use defaults when response is null
      expect(result.current.tier).toBe('free');
      expect(result.current.isPro).toBe(false);
    });

    it('should handle partial response', async () => {
      // Response missing some fields
      const partialSubscription = {
        planId: 'pro' as PlanId,
        plan: {
          id: 'pro' as PlanId,
          name: 'Pro',
          description: 'Pro plan',
        },
        // Missing isPro, isBusiness, etc.
      };

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(partialSubscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.tier).toBe('pro');
      // Missing fields should use defaults from ?? operator
      expect(result.current.isPro).toBe(false);
    });

    it('should handle JSON parse error', async () => {
      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.reject(new Error('Invalid JSON')),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.error).toBe('Invalid JSON');
    });

    it('should handle fetch timeout', async () => {
      const timeoutError = new Error('Request timed out');
      timeoutError.name = 'AbortError';

      mockFetch.mockRejectedValueOnce(timeoutError);

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.error).toBe('Request timed out');
    });

    it('should handle concurrent refetch calls', async () => {
      const subscription = createMockSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const proSubscription = createProSubscription();

      // Multiple concurrent refetch calls
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(proSubscription),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: () => Promise.resolve(proSubscription),
        });

      await act(async () => {
        await Promise.all([
          result.current.refetch(),
          result.current.refetch(),
        ]);
      });

      // Should handle gracefully
      expect(result.current.tier).toBe('pro');
    });

    it('should preserve previous subscription on error during refetch', async () => {
      const subscription = createProSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.tier).toBe('pro');

      // Refetch fails
      mockFetch.mockRejectedValueOnce(new Error('Network error'));

      await act(async () => {
        await result.current.refetch();
      });

      // Previous subscription should still be available
      expect(result.current.subscription).toEqual(subscription);
      expect(result.current.tier).toBe('pro');
      expect(result.current.error).toBe('Network error');
    });
  });

  // ======================================================================
  // BOOLEAN FLAG COMBINATIONS
  // ======================================================================

  describe('Boolean Flag Combinations', () => {
    it('should have isPro=false, isBusiness=false, isEnterprise=false for free tier', async () => {
      const subscription = createMockSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.isPro).toBe(false);
      expect(result.current.isBusiness).toBe(false);
      expect(result.current.isEnterprise).toBe(false);
    });

    it('should have isPro=true, isBusiness=false, isEnterprise=false for pro tier', async () => {
      const subscription = createProSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.isPro).toBe(true);
      expect(result.current.isBusiness).toBe(false);
      expect(result.current.isEnterprise).toBe(false);
    });

    it('should have isPro=true, isBusiness=true, isEnterprise=false for business tier', async () => {
      const subscription = createBusinessSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.isPro).toBe(true);
      expect(result.current.isBusiness).toBe(true);
      expect(result.current.isEnterprise).toBe(false);
    });

    it('should have isPro=true, isBusiness=true, isEnterprise=true for enterprise tier', async () => {
      const subscription = createEnterpriseSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.isPro).toBe(true);
      expect(result.current.isBusiness).toBe(true);
      expect(result.current.isEnterprise).toBe(true);
    });
  });

  // ======================================================================
  // SPECIFIC DESKTOP FEATURE CHECKS
  // ======================================================================

  describe('Specific Desktop Feature Checks', () => {
    it('should not have customThemes for free tier', async () => {
      const subscription = createMockSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.desktop?.customThemes).toBe(false);
    });

    it('should have customThemes for pro tier', async () => {
      const subscription = createProSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.desktop?.customThemes).toBe(true);
    });

    it('should not have multiWindow for pro tier', async () => {
      const subscription = createProSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.desktop?.multiWindow).toBe(false);
    });

    it('should have multiWindow for business tier', async () => {
      const subscription = createBusinessSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.desktop?.multiWindow).toBe(true);
    });

    it('should have focusMode for pro and above', async () => {
      const proSubscription = createProSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(proSubscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.desktop?.focusMode).toBe(true);
    });

    it('should have quickCompose for pro and above', async () => {
      const proSubscription = createProSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(proSubscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.desktop?.quickCompose).toBe(true);
    });

    it('should have prioritySync for pro and above', async () => {
      const proSubscription = createProSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(proSubscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.desktop?.prioritySync).toBe(true);
    });

    it('should have enhancedNotifications for pro and above', async () => {
      const proSubscription = createProSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(proSubscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.desktop?.enhancedNotifications).toBe(true);
    });
  });

  // ======================================================================
  // SUBSCRIPTION INFO STRUCTURE
  // ======================================================================

  describe('Subscription Info Structure', () => {
    it('should have all required fields in subscription object', async () => {
      const subscription = createProSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const sub = result.current.subscription;
      expect(sub).not.toBeNull();
      expect(sub?.planId).toBeDefined();
      expect(sub?.plan).toBeDefined();
      expect(sub?.plan.id).toBeDefined();
      expect(sub?.plan.name).toBeDefined();
      expect(sub?.plan.description).toBeDefined();
      expect(sub?.isPro).toBeDefined();
      expect(sub?.isBusiness).toBeDefined();
      expect(sub?.isEnterprise).toBeDefined();
      expect(sub?.desktop).toBeDefined();
    });

    it('should have all required fields in desktop object', async () => {
      const subscription = createBusinessSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      const desktop = result.current.desktop;
      expect(desktop).not.toBeNull();
      expect(desktop?.customThemes).toBeDefined();
      expect(desktop?.customAccentColor).toBeDefined();
      expect(desktop?.focusMode).toBeDefined();
      expect(desktop?.messageScheduling).toBeDefined();
      expect(desktop?.messageTemplates).toBeDefined();
      expect(desktop?.quickCompose).toBeDefined();
      expect(desktop?.multiWindow).toBeDefined();
      expect(desktop?.prioritySync).toBeDefined();
      expect(desktop?.enhancedNotifications).toBeDefined();
    });
  });

  // ======================================================================
  // HOOK RETURN VALUE CONSISTENCY
  // ======================================================================

  describe('Hook Return Value Consistency', () => {
    it('should return consistent tier value from planId', async () => {
      const subscription = createBusinessSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.tier).toBe(result.current.subscription?.planId);
    });

    it('should return consistent desktop value from subscription', async () => {
      const subscription = createProSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.desktop).toEqual(result.current.subscription?.desktop);
    });

    it('should return consistent boolean flags from subscription', async () => {
      const subscription = createEnterpriseSubscription();

      mockFetch.mockResolvedValueOnce({
        ok: true,
        json: () => Promise.resolve(subscription),
      });

      const { result } = renderHook(() => useSubscription());

      await waitFor(() => {
        expect(result.current.isLoading).toBe(false);
      });

      expect(result.current.isPro).toBe(result.current.subscription?.isPro);
      expect(result.current.isBusiness).toBe(result.current.subscription?.isBusiness);
      expect(result.current.isEnterprise).toBe(result.current.subscription?.isEnterprise);
    });
  });
});
