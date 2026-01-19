/**
 * SEO Configuration for AppMeee
 *
 * Strategy: Target long-tail keywords and pain points that Apple doesn't own.
 * Focus on unified messaging, cross-platform, and productivity use cases.
 */

// Base URL from environment
const baseUrl = process.env.NEXTAUTH_URL || 'https://local.appmeee.com:3000';

export const SEO_CONFIG = {
  siteName: 'AppMeee',
  siteUrl: baseUrl,
  defaultLocale: 'en',

  // Primary brand keywords (what we ARE)
  brandKeywords: [
    'AppMeee',
    'AI messaging agent',
    'autonomous inbox manager',
    'unified messaging platform',
  ],

  // Long-tail keywords targeting pain points Apple doesn't solve
  longTailKeywords: {
    // Cross-platform messaging (Apple is iOS-only for iMessage)
    crossPlatform: [
      'combine gmail slack discord in one app',
      'unified inbox for all messaging apps',
      'one app for all messages',
      'cross-platform messaging hub',
      'sync messages across platforms',
      'all messaging apps in one place',
    ],

    // Business/productivity focus (Apple targets consumers)
    productivity: [
      'autonomous email assistant',
      'ai executive assistant for messages',
      'team communication hub',
      'automate slack replies',
      'productivity messaging app',
      'manage all work messages',
    ],

    // Integration-specific (Apple doesn't integrate with these)
    integrations: [
      'gmail slack integration app',
      'discord email unified inbox',
      'whatsapp gmail same app',
      'combine slack and email',
      'matrix messaging client',
      'multi-platform chat client',
    ],

    // AI/Smart features (differentiator)
    aiFeatures: [
      'autonomous message replying',
      'ai email prioritization',
      'smart inbox agent',
      'auto-draft responses ai',
      'intelligent message hub',
    ],
  },
} as const

/**
 * Page-specific SEO configurations
 * Each page targets specific long-tail keywords
 */
export const PAGE_SEO = {
  home: {
    title: 'AppMeee - AI That Actually Handles Your Inbox | Gmail, Slack, Discord',
    description:
      'Stop switching tabs. An AI agent that reads Gmail, Slack, Discord, and WhatsApp—then prioritizes, summarizes, and drafts replies so you don\'t have to.',
    keywords: [
      'ai inbox agent',
      'autonomous email assistant',
      'gmail slack discord one app',
      'ai message prioritization',
      'auto-draft replies',
      'cross-platform messaging ai',
    ],
  },

  download: {
    title: 'Download AppMeee - AI Inbox Agent for Mac, Windows, Linux',
    description:
      'Get the AI that reads, prioritizes, and drafts responses across all your messaging apps. Free for macOS, Windows, and Linux.',
    keywords: [
      'download ai inbox agent',
      'autonomous messaging assistant',
      'cross-platform ai inbox',
      'gmail slack discord app',
      'smart inbox desktop',
    ],
  },

  features: {
    title: 'Features - AI That Reads, Prioritizes, and Replies | AppMeee',
    description:
      'From smart summaries to fully autonomous replies. AppMeee\'s AI handles your inbox so you can focus on what matters.',
    keywords: [
      'ai message prioritization',
      'autonomous smart replies',
      'private ai inbox',
      'cross-platform message sync',
      'ai draft responses',
    ],
  },

  pricing: {
    title: 'Pricing - Free AI Inbox Agent | AppMeee',
    description:
      'Free tier: 3 accounts, AI summaries, smart prioritization. Pro: unlimited accounts, autonomous replies, zero message limits.',
    keywords: [
      'ai inbox free plan',
      'autonomous assistant pricing',
      'messaging agent cost',
      'productivity ai pricing',
    ],
  },
} as const

/**
 * JSON-LD Structured Data Templates
 */
export function generateOrganizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'AppMeee',
    url: baseUrl,
    logo: `${baseUrl}/icon.svg`,
    description:
      'AppMeee builds AI that actually handles your inbox. One agent that reads, prioritizes, and drafts replies across Gmail, Slack, Discord, and WhatsApp.',
    sameAs: [
      'https://twitter.com/appmeee',
      'https://github.com/appmeee',
      'https://linkedin.com/company/appmeee',
    ],
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: 'support@appmeee.com',
    },
  }
}

export function generateSoftwareApplicationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'AppMeee',
    applicationCategory: 'CommunicationApplication',
    operatingSystem: 'macOS, Windows, Linux, Web',
    description:
      'AI inbox agent that reads, prioritizes, and drafts replies across Gmail, Slack, Discord, WhatsApp, and iMessage. Privacy-first design. Works on Mac, Windows, and Linux.',
    url: baseUrl,
    downloadUrl: `${baseUrl}/download`,
    screenshot: `${baseUrl}/og-image.png`,
    softwareVersion: '1.0.0',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
      description: 'Free tier with 3 accounts',
    },
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: '4.9',
      ratingCount: '210',
      bestRating: '5',
      worstRating: '1',
    },
    featureList: [
      'AI reads and prioritizes all messages',
      'Auto-drafts context-aware replies',
      'Blocks low-priority notifications',
      'Unified search across all platforms',
      'Privacy-first: no message storage',
      'Gmail, Slack, Discord, WhatsApp, iMessage',
      'Cross-platform: Mac, Windows, Linux',
      'End-to-end encryption',
    ],
  }
}

export function generateFAQSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: 'What does AppMeee actually do?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'AppMeee is an AI agent that reads your Gmail, Slack, Discord, and WhatsApp messages, then prioritizes what matters and drafts replies for you. It\'s not just an inbox—it\'s an assistant that handles your messages.',
        },
      },
      {
        '@type': 'Question',
        name: 'Which messaging apps does AppMeee support?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Gmail, Slack, Discord, WhatsApp, and iMessage (on Mac). Matrix/Element and SMS are coming soon. The AI works across all of them.',
        },
      },
      {
        '@type': 'Question',
        name: 'Is AppMeee free?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Yes. Free tier includes 3 connected accounts with AI summaries and smart prioritization. Pro unlocks unlimited accounts and fully autonomous replies.',
        },
      },
      {
        '@type': 'Question',
        name: 'How is AppMeee different from other inbox apps?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Most apps just show your messages in one place. AppMeee actually reads them, decides what\'s important, and drafts responses. It\'s an AI that handles your inbox—not just a prettier view of it.',
        },
      },
      {
        '@type': 'Question',
        name: 'Is my data private?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Yes. We use OAuth (no passwords stored), AES-256 encryption for credentials, and don\'t store your message content long-term. AI features use secure API calls with your data encrypted in transit.',
        },
      },
    ],
  }
}

export function generateBreadcrumbSchema(items: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  }
}

/**
 * Generate WebSite schema for sitelinks search box
 */
export function generateWebSiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'AppMeee',
    url: baseUrl,
    description: 'AI inbox agent that handles Gmail, Slack, Discord, and WhatsApp so you don\'t have to',
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: `${baseUrl}/search?q={search_term_string}`,
      },
      'query-input': 'required name=search_term_string',
    },
  }
}
