export type PlanId = "free" | "pro" | "business" | "enterprise";

export interface PlanLimits {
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
  // -1 means unlimited
  accountsPerIntegration: {
    discord: number; // Discord accounts (bot connections)
    slack: number; // Slack workspaces
    gmail: number; // Gmail accounts
    outlook: number; // Outlook/Microsoft accounts
    teams: number; // Microsoft Teams accounts
    googlemessages: number; // Google Messages accounts (via Matrix bridge)
    googlevoice: number; // Google Voice accounts (via Matrix bridge)
    linkedin: number; // LinkedIn accounts (via Matrix bridge)
    whatsapp: number; // WhatsApp accounts (via Matrix bridge)
    imessage: number; // iMessage accounts (requires macOS)
    signal: number; // Signal accounts (via Matrix bridge)
    matrix: number; // Matrix accounts
    googlecalendar: number; // Google Calendar accounts
    calcom: number; // Cal.com accounts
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

  desktop: {
    customThemes: boolean;
    customAccentColor: boolean; // Pick custom accent color
    focusMode: boolean; // Distraction-free mode
    messageScheduling: boolean; // Schedule messages for later
    messageTemplates: number; // Number of saved templates (-1 = unlimited)
    quickCompose: boolean; // Global hotkey to compose
    multiWindow: boolean; // Multiple chat windows
    prioritySync: boolean; // Faster sync polling
    enhancedNotifications: boolean; // Quick-reply from notification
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
  highlighted?: boolean;
  badge?: string;
}

export const PLANS: Readonly<Record<"free", Plan>> = {
  free: {
    id: "free",
    name: "Free",
    description: "Everything in the repository, on your own devices",
    priceMonthly: 0,
    priceYearly: 0,
    limits: {
      aiAnalysesPerHour: -1,
      aiAnalysesPerDay: -1,
      conversationThrottleMinutes: 1,

      emailAiAnalysesPerHour: -1,
      emailAiAnalysesPerDay: -1,
      emailSummarizationEnabled: true,

      messageAiAnalysesPerHour: -1,
      messageAiAnalysesPerDay: -1,
      messagePrioritizationEnabled: true,
      messageSummarizationEnabled: true,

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
      discordGuildsAllowed: -1,

      slackSyncDays: 365,
      slackMessagesPerChannel: 1000,
      slackWorkspacesAllowed: -1,

      totalIntegrationsAllowed: -1,
      smartRepliesPerDay: -1,
      messageHistoryDays: -1,

      autoReplyEnabled: true,
      prioritizationEnabled: true,
      summarizationEnabled: true,
      webhooksEnabled: true,
      apiAccessEnabled: true,
      customRulesEnabled: true,
      teamMembersAllowed: -1,

      desktop: {
        customThemes: true,
        customAccentColor: true,
        focusMode: true,
        messageScheduling: true,
        messageTemplates: -1,
        quickCompose: true,
        multiWindow: true,
        prioritySync: true,
        enhancedNotifications: true,
      },
    },
    features: [
      "Every integration",
      "Unlimited accounts per platform",
      "AI prioritization and summaries",
      "Full message history",
      "Every desktop feature",
    ],
  },
};

/**
 * Check if a limit is unlimited (-1)
 */
export function isUnlimited(limit: number): boolean {
  return limit === -1;
}

/**
 * Calculate savings for yearly plan
 */
export function calculateYearlySavings(plan: Plan): {
  savings: number;
  percentage: number;
} {
  if (plan.priceMonthly <= 0 || plan.priceYearly <= 0) {
    return { savings: 0, percentage: 0 };
  }
  const monthlyTotal = plan.priceMonthly * 12;
  const savings = monthlyTotal - plan.priceYearly;
  const percentage = Math.round((savings / monthlyTotal) * 100);
  return { savings, percentage };
}
