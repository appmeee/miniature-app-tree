/**
 * Subscription Plans & Pricing
 *
 * Defines the different subscription tiers and their limits.
 * These limits control AI API usage, sync frequency, and features.
 */

export type PlanId = 'free' | 'pro' | 'business' | 'enterprise';

export interface PlanLimits {
  // Legacy unified AI limits (deprecated - use category-specific limits below)
  aiAnalysesPerHour: number;
  aiAnalysesPerDay: number;
  conversationThrottleMinutes: number; // How often same conversation can be re-analyzed

  // Email AI limits (Gmail, Outlook - longer content, higher cost per analysis)
  emailAiAnalysesPerHour: number;
  emailAiAnalysesPerDay: number;
  emailSummarizationEnabled: boolean;

  // Messaging AI limits (Discord, Slack, iMessage, etc. - shorter content, lower cost)
  messageAiAnalysesPerHour: number;
  messageAiAnalysesPerDay: number;
  messagePrioritizationEnabled: boolean;
  messageSummarizationEnabled: boolean;

  // Per-Integration Account Limits
  // Users can connect multiple accounts per platform based on their plan
  // -1 means unlimited
  accountsPerIntegration: {
    discord: number;      // Discord accounts (bot connections)
    slack: number;        // Slack workspaces
    gmail: number;        // Gmail accounts
    outlook: number;      // Outlook/Microsoft accounts
    teams: number;        // Microsoft Teams accounts
    googlemessages: number; // Google Messages accounts (via Matrix bridge)
    googlevoice: number;  // Google Voice accounts (via Matrix bridge)
    linkedin: number;     // LinkedIn accounts (via Matrix bridge)
    whatsapp: number;     // WhatsApp accounts (via Matrix bridge)
    imessage: number;     // iMessage accounts (requires macOS)
    signal: number;       // Signal accounts (via Matrix bridge)
    matrix: number;       // Matrix accounts
    googlecalendar: number; // Google Calendar accounts
    calcom: number;       // Cal.com accounts
  };

  // Discord-specific limits
  discordSyncDays: number; // How far back to sync messages
  discordMessagesPerChannel: number; // Max messages per channel per sync
  discordGuildsAllowed: number; // Max Discord servers per account

  // Slack-specific limits
  slackSyncDays: number; // How far back to sync messages
  slackMessagesPerChannel: number; // Max messages per channel per sync
  slackWorkspacesAllowed: number; // Max Slack workspaces per account

  // General limits
  totalIntegrationsAllowed: number; // Total number of connected accounts across all platforms
  smartRepliesPerDay: number;
  messageHistoryDays: number; // How long to keep message history

  // Features
  autoReplyEnabled: boolean;
  prioritizationEnabled: boolean;
  summarizationEnabled: boolean;
  webhooksEnabled: boolean;
  apiAccessEnabled: boolean;
  customRulesEnabled: boolean;
  teamMembersAllowed: number;

  // Desktop Premium Features
  desktop: {
    customThemes: boolean;           // Access to premium themes (Nord, Solarized, etc.)
    customAccentColor: boolean;      // Pick custom accent color
    focusMode: boolean;              // Distraction-free mode
    messageScheduling: boolean;      // Schedule messages for later
    messageTemplates: number;        // Number of saved templates (-1 = unlimited)
    quickCompose: boolean;           // Global hotkey to compose
    multiWindow: boolean;            // Multiple chat windows
    prioritySync: boolean;           // Faster sync polling
    enhancedNotifications: boolean;  // Quick-reply from notification
  };
}

export interface Plan {
  id: PlanId;
  name: string;
  description: string;
  priceMonthly: number; // USD
  priceYearly: number; // USD (annual price)
  limits: PlanLimits;
  features: string[];
  highlighted?: boolean; // For UI display
  badge?: string; // e.g., "Most Popular"
}

/**
 * Plan definitions with limits
 * These should be kept in sync with your payment provider (Stripe, etc.)
 */
export const PLANS: Record<PlanId, Plan> = {
  free: {
    id: 'free',
    name: 'Free',
    description: 'For personal use and trying out AppMeee',
    priceMonthly: 0,
    priceYearly: 0,
    limits: {
      // Very conservative AI limits to stay within free tier APIs
      aiAnalysesPerHour: 10,
      aiAnalysesPerDay: 50,
      conversationThrottleMinutes: 30, // Only re-analyze every 30 min

      // Email AI limits (conservative for free tier)
      emailAiAnalysesPerHour: 5,
      emailAiAnalysesPerDay: 25,
      emailSummarizationEnabled: false,

      // Messaging AI limits (more generous - lower cost per analysis)
      messageAiAnalysesPerHour: 20,
      messageAiAnalysesPerDay: 100,
      messagePrioritizationEnabled: true,
      messageSummarizationEnabled: false,

      // Per-integration account limits (1 account each for free)
      accountsPerIntegration: {
        discord: 1,
        slack: 1,
        gmail: 1,
        outlook: 1,
        teams: 0,           // Teams is Pro+ only
        googlemessages: 0,  // Pro+ only (Matrix bridge)
        googlevoice: 0,     // Pro+ only (Matrix bridge)
        linkedin: 0,        // Pro+ only (Matrix bridge)
        whatsapp: 1,
        imessage: 1,
        signal: 1,
        matrix: 1,
        googlecalendar: 1,  // Google Calendar basic
        calcom: 1,          // Cal.com (open source)
      },

      // Limited Discord sync
      discordSyncDays: 7,
      discordMessagesPerChannel: 20,
      discordGuildsAllowed: 3,

      // Limited Slack sync
      slackSyncDays: 7,
      slackMessagesPerChannel: 20,
      slackWorkspacesAllowed: 3,

      // General limits
      totalIntegrationsAllowed: 3, // Can only connect 3 platforms total
      smartRepliesPerDay: 10,
      messageHistoryDays: 30,

      // Features
      autoReplyEnabled: false, // Manual only
      prioritizationEnabled: true,
      summarizationEnabled: false,
      webhooksEnabled: false,
      apiAccessEnabled: false,
      customRulesEnabled: false,
      teamMembersAllowed: 1,

      // Desktop - Basic only
      desktop: {
        customThemes: false,
        customAccentColor: false,
        focusMode: false,
        messageScheduling: false,
        messageTemplates: 3,
        quickCompose: false,
        multiWindow: false,
        prioritySync: false,
        enhancedNotifications: false,
      },
    },
    features: [
      '3 platform connections',
      '1 account per platform',
      'Basic unified inbox',
      'Message prioritization',
      '30-day message history',
    ],
  },

  pro: {
    id: 'pro',
    name: 'Pro',
    description: 'For professionals who need smart automation',
    priceMonthly: 20,
    priceYearly: 200, // ~$16.67/mo (17% annual discount to attract users)
    limits: {
      aiAnalysesPerHour: 60,
      aiAnalysesPerDay: 500,
      conversationThrottleMinutes: 5,

      // Email AI limits (generous for professionals)
      emailAiAnalysesPerHour: 30,
      emailAiAnalysesPerDay: 250,
      emailSummarizationEnabled: true,

      // Messaging AI limits (high volume for active users)
      messageAiAnalysesPerHour: 120,
      messageAiAnalysesPerDay: 1000,
      messagePrioritizationEnabled: true,
      messageSummarizationEnabled: true,

      // Pro gets 3 accounts per platform
      accountsPerIntegration: {
        discord: 3,
        slack: 3,
        gmail: 3,
        outlook: 3,
        teams: 3,
        googlemessages: 2,
        googlevoice: 2,
        linkedin: 2,
        whatsapp: 2,
        imessage: 1, // Limited by device
        signal: 2,
        matrix: 3,
        googlecalendar: 3,
        calcom: 2,
      },

      discordSyncDays: 30,
      discordMessagesPerChannel: 100,
      discordGuildsAllowed: 10,

      slackSyncDays: 30,
      slackMessagesPerChannel: 100,
      slackWorkspacesAllowed: 10,

      totalIntegrationsAllowed: 15, // Total accounts across all platforms
      smartRepliesPerDay: 100,
      messageHistoryDays: 90,

      autoReplyEnabled: true,
      prioritizationEnabled: true,
      summarizationEnabled: true,
      webhooksEnabled: false,
      apiAccessEnabled: false,
      customRulesEnabled: true,
      teamMembersAllowed: 1,

      // Desktop - Pro features
      desktop: {
        customThemes: true,            // Premium themes unlocked
        customAccentColor: true,       // Custom accent color
        focusMode: true,               // Focus mode
        messageScheduling: true,       // Schedule messages
        messageTemplates: 20,          // 20 templates
        quickCompose: true,            // Global hotkey
        multiWindow: false,            // Business+ only
        prioritySync: true,            // Faster polling
        enhancedNotifications: true,   // Quick-reply
      },
    },
    features: [
      'Up to 15 total connections',
      '3 accounts per platform',
      'AI-powered smart replies',
      'Conversation summaries',
      'Auto-reply for important messages',
      '90-day message history',
      'Custom rules & filters',
      'Desktop themes & personalization',
    ],
    highlighted: true,
    badge: 'Most Popular',
  },

  business: {
    id: 'business',
    name: 'Business',
    description: 'Per-user pricing for growing teams',
    priceMonthly: 45,
    priceYearly: 399, // ~$33/mo per user
    limits: {
      aiAnalysesPerHour: 200,
      aiAnalysesPerDay: 2000,
      conversationThrottleMinutes: 2,

      // Email AI limits (high volume for business teams)
      emailAiAnalysesPerHour: 100,
      emailAiAnalysesPerDay: 1000,
      emailSummarizationEnabled: true,

      // Messaging AI limits (very high volume for team communication)
      messageAiAnalysesPerHour: 400,
      messageAiAnalysesPerDay: 4000,
      messagePrioritizationEnabled: true,
      messageSummarizationEnabled: true,

      // Business gets 10 accounts per platform
      accountsPerIntegration: {
        discord: 10,
        slack: 10,
        gmail: 10,
        outlook: 10,
        teams: 10,
        googlemessages: 5,
        googlevoice: 5,
        linkedin: 5,
        whatsapp: 5,
        imessage: 2,
        signal: 5,
        matrix: 10,
        googlecalendar: 10,
        calcom: 5,
      },

      discordSyncDays: 90,
      discordMessagesPerChannel: 500,
      discordGuildsAllowed: 50,

      slackSyncDays: 90,
      slackMessagesPerChannel: 500,
      slackWorkspacesAllowed: 50,

      totalIntegrationsAllowed: 50, // Total accounts across all platforms
      smartRepliesPerDay: 500,
      messageHistoryDays: 365,

      autoReplyEnabled: true,
      prioritizationEnabled: true,
      summarizationEnabled: true,
      webhooksEnabled: true,
      apiAccessEnabled: true,
      customRulesEnabled: true,
      teamMembersAllowed: 5,

      // Desktop - Business features (all Pro + multi-window)
      desktop: {
        customThemes: true,
        customAccentColor: true,
        focusMode: true,
        messageScheduling: true,
        messageTemplates: 100,         // 100 templates
        quickCompose: true,
        multiWindow: true,             // Multiple chat windows
        prioritySync: true,
        enhancedNotifications: true,
      },
    },
    features: [
      'Up to 50 total connections',
      '10 accounts per platform',
      'Webhook integrations (n8n, Zapier)',
      'Full API access',
      '1-year message history',
      'Up to 5 team members',
      'Priority support',
      'Multi-window desktop mode',
    ],
  },

  enterprise: {
    id: 'enterprise',
    name: 'Enterprise',
    description: 'Custom solutions for organizations',
    priceMonthly: -1, // Contact Us pricing
    priceYearly: -1, // Contact Us pricing
    limits: {
      aiAnalysesPerHour: 1000,
      aiAnalysesPerDay: 10000,
      conversationThrottleMinutes: 1,

      // Email AI limits (enterprise scale)
      emailAiAnalysesPerHour: 500,
      emailAiAnalysesPerDay: 5000,
      emailSummarizationEnabled: true,

      // Messaging AI limits (enterprise scale)
      messageAiAnalysesPerHour: 2000,
      messageAiAnalysesPerDay: 20000,
      messagePrioritizationEnabled: true,
      messageSummarizationEnabled: true,

      // Enterprise gets unlimited accounts
      accountsPerIntegration: {
        discord: -1,
        slack: -1,
        gmail: -1,
        outlook: -1,
        teams: -1,
        googlemessages: -1,
        googlevoice: -1,
        linkedin: -1,
        whatsapp: -1,
        imessage: -1,
        signal: -1,
        matrix: -1,
        googlecalendar: -1,
        calcom: -1,
      },

      discordSyncDays: 365,
      discordMessagesPerChannel: 1000,
      discordGuildsAllowed: -1, // Unlimited

      slackSyncDays: 365,
      slackMessagesPerChannel: 1000,
      slackWorkspacesAllowed: -1, // Unlimited

      totalIntegrationsAllowed: -1, // Unlimited
      smartRepliesPerDay: -1, // Unlimited
      messageHistoryDays: -1, // Unlimited

      autoReplyEnabled: true,
      prioritizationEnabled: true,
      summarizationEnabled: true,
      webhooksEnabled: true,
      apiAccessEnabled: true,
      customRulesEnabled: true,
      teamMembersAllowed: -1, // Unlimited

      // Desktop - Enterprise (everything unlimited)
      desktop: {
        customThemes: true,
        customAccentColor: true,
        focusMode: true,
        messageScheduling: true,
        messageTemplates: -1,          // Unlimited templates
        quickCompose: true,
        multiWindow: true,
        prioritySync: true,
        enhancedNotifications: true,
      },
    },
    features: [
      'Unlimited connections',
      'Unlimited accounts per platform',
      'Unlimited team members',
      'Full message history',
      'Dedicated support',
      'Custom SLAs',
      'SSO/SAML support',
      'On-premise option',
      'All desktop premium features',
      'Dedicated feature prioritization',
    ],
  },
};

/**
 * Get plan by ID
 */
export function getPlan(planId: PlanId): Plan {
  return PLANS[planId] || PLANS.free;
}

/**
 * Get all plans for display
 */
export function getAllPlans(): Plan[] {
  return Object.values(PLANS);
}

/**
 * Check if a limit is unlimited (-1)
 */
export function isUnlimited(limit: number): boolean {
  return limit === -1;
}

/**
 * Format price for display
 */
export function formatPrice(price: number, period: 'monthly' | 'yearly' = 'monthly'): string {
  if (price === -1) return 'Contact Us';
  if (price === 0) return 'Free';
  return `$${price}/${period === 'monthly' ? 'mo' : 'yr'}`;
}

/**
 * Calculate savings for yearly plan
 */
export function calculateYearlySavings(plan: Plan): { savings: number; percentage: number } {
  // No savings calculation for Contact Us or Free plans
  if (plan.priceMonthly <= 0 || plan.priceYearly <= 0) {
    return { savings: 0, percentage: 0 };
  }
  const monthlyTotal = plan.priceMonthly * 12;
  const savings = monthlyTotal - plan.priceYearly;
  const percentage = Math.round((savings / monthlyTotal) * 100);
  return { savings, percentage };
}

/**
 * Get desktop premium features for a plan
 */
export function getDesktopFeatures(planId: PlanId): PlanLimits['desktop'] {
  const plan = getPlan(planId);
  return plan.limits.desktop;
}

/**
 * Check if user has access to a specific desktop feature
 */
export function hasDesktopFeature(
  planId: PlanId,
  feature: keyof PlanLimits['desktop']
): boolean | number {
  const desktop = getDesktopFeatures(planId);
  return desktop[feature];
}
