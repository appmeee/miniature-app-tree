/**
 * SEO Configuration for AppMeee
 *
 * Strategy: Target long-tail keywords and pain points that Apple doesn't own.
 * Focus on unified messaging, cross-platform, and productivity use cases.
 */

export const SEO_CONFIG = {
  siteName: 'AppMeee',
  siteUrl: 'https://appmeee.com',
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
    title: 'AppMeee - The AI Agent for Your Inbox | Gmail, Slack, Discord',
    description:
      'Turn message chaos into order. An autonomous AI agent that reads, prioritizes, and drafts responses across Gmail, Slack, Discord, and WhatsApp.',
    keywords: [
      'ai messaging agent',
      'unified inbox ai',
      'autonomous email assistant',
      'gmail slack discord combined',
      'message aggregator',
      'cross-platform messaging',
    ],
  },

  download: {
    title: 'Download AppMeee - AI Messaging Agent for Mac, Windows, Linux',
    description:
      'Get the AI assistant that handles your inbox. Available on macOS, Windows, and Linux. Unified messaging for Gmail, Slack, Discord, and more.',
    keywords: [
      'download ai messaging app',
      'messaging agent desktop',
      'cross-platform inbox app',
      'free message aggregator',
      'desktop messaging hub',
    ],
  },

  features: {
    title: 'Features - Autonomous Prioritization & Replies | AppMeee',
    description:
      'From simple summaries to fully autonomous replies. See how AppMeee uses local AI to reclaim hours of your day.',
    keywords: [
      'ai message prioritization',
      'autonomous smart replies',
      'unified contact management',
      'cross-platform message sync',
      'local ai privacy',
    ],
  },

  pricing: {
    title: 'Pricing - Free & Pro Plans | AppMeee',
    description:
      'Start free with up to 3 connected accounts. Upgrade to Pro for unlimited AI autonomy and priority support.',
    keywords: [
      'messaging app pricing',
      'unified inbox free plan',
      'ai assistant cost',
      'productivity app pricing',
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
    url: 'https://appmeee.com',
    logo: 'https://appmeee.com/icon.svg',
    description:
      'AppMeee is an AI-powered unified messaging platform that combines Gmail, Slack, Discord, WhatsApp, and more into one smart inbox.',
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
      'Autonomous AI agent that unifies Gmail, Slack, Discord, WhatsApp, iMessage, and Matrix. Features smart prioritization, auto-drafting, and end-to-end encryption.',
    url: 'https://appmeee.com',
    downloadUrl: 'https://appmeee.com/download',
    screenshot: 'https://appmeee.com/og-image.png',
    softwareVersion: '1.0.0',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
      description: 'Free tier available',
    },
    aggregateRating: {
      '@type': 'AggregateRating',
      ratingValue: '4.9',
      ratingCount: '210',
      bestRating: '5',
      worstRating: '1',
    },
    featureList: [
      'Autonomous AI Agent for blocking/replying',
      'Unified inbox/search for all platforms',
      'AI-powered message prioritization',
      'Smart reply suggestions (Context-aware)',
      'Cross-platform sync (Mac, Windows, Linux)',
      'Gmail integration',
      'Slack integration',
      'Discord integration',
      'WhatsApp integration',
      'Matrix/Element integration',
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
        name: 'What messaging apps does AppMeee support?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'AppMeee supports Gmail, Slack, Discord, WhatsApp, iMessage (on Mac), Matrix/Element(soon), and SMS(soon). We are constantly adding new integrations.',
        },
      },
      {
        '@type': 'Question',
        name: 'Is AppMeee free to use?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Yes! AppMeee offers a free tier with up to 3 connected messaging accounts. Our Pro plan offers unlimited connections and advanced AI features.',
        },
      },
      {
        '@type': 'Question',
        name: 'Does AppMeee work on Windows and Linux?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Yes, AppMeee is fully cross-platform. We have native apps for macOS, Windows, and Linux, plus a web version that works in any browser.',
        },
      },
      {
        '@type': 'Question',
        name: 'How is AppMeee different from Apple Messages?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Unlike Apple Messages which only works with iMessage and SMS on Apple devices, AppMeee combines ALL your messaging platforms (Gmail, Slack, Discord, WhatsApp, and more) into one unified inbox that works on Mac, Windows, and Linux.',
        },
      },
      {
        '@type': 'Question',
        name: 'Is my data secure with AppMeee?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Absolutely. AppMeee uses end-to-end encryption, OAuth for secure platform connections, and never stores your message content on our servers. Your credentials are encrypted with AES-256.',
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
    url: 'https://appmeee.com',
    description: 'Unified messaging platform for busy professionals',
    potentialAction: {
      '@type': 'SearchAction',
      target: {
        '@type': 'EntryPoint',
        urlTemplate: 'https://appmeee.com/search?q={search_term_string}',
      },
      'query-input': 'required name=search_term_string',
    },
  }
}
