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
    'unified messaging platform',
    'all-in-one messaging app',
    'message aggregator',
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
      'business messaging inbox',
      'professional message aggregator',
      'team communication hub',
      'work messaging dashboard',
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
      'ai message prioritization',
      'smart reply messaging app',
      'ai inbox assistant',
      'automatic message sorting',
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
    title: 'AppMeee - All Your Messages in One Unified Inbox',
    description:
      'Stop switching between Gmail, Slack, Discord, and WhatsApp. AppMeee combines all your messaging apps into one smart inbox with AI-powered prioritization.',
    keywords: [
      'unified messaging app',
      'all messages one inbox',
      'gmail slack discord combined',
      'message aggregator',
      'cross-platform messaging',
      'smart inbox',
    ],
  },

  download: {
    title: 'Download AppMeee - Unified Messaging for Mac, Windows, Linux',
    description:
      'Download AppMeee for free. Available on macOS, Windows, and Linux. Combine Gmail, Slack, Discord, WhatsApp, and more in one beautiful inbox.',
    keywords: [
      'download unified messaging app',
      'messaging app mac windows linux',
      'cross-platform inbox app',
      'free message aggregator',
      'desktop messaging hub',
    ],
  },

  features: {
    title: 'Features - AI-Powered Unified Messaging | AppMeee',
    description:
      'Smart message prioritization, cross-platform sync, unified contacts, and AI-powered replies. See why professionals choose AppMeee over juggling multiple apps.',
    keywords: [
      'ai message prioritization',
      'smart inbox features',
      'unified contact management',
      'cross-platform message sync',
      'ai reply suggestions',
    ],
  },

  pricing: {
    title: 'Pricing - Free & Pro Plans | AppMeee',
    description:
      'Start free with up to 3 connected accounts. Upgrade to Pro for unlimited integrations, AI features, and priority support.',
    keywords: [
      'messaging app pricing',
      'unified inbox free plan',
      'message aggregator cost',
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
      'AppMeee is a unified messaging platform that combines Gmail, Slack, Discord, WhatsApp, and more into one smart inbox.',
    sameAs: [
      'https://twitter.com/appmeee',
      'https://github.com/appmeee',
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
      'Unified messaging platform that combines Gmail, Slack, Discord, WhatsApp, iMessage, and Matrix into one smart inbox with AI-powered prioritization.',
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
      ratingValue: '4.8',
      ratingCount: '150',
      bestRating: '5',
      worstRating: '1',
    },
    featureList: [
      'Unified inbox for all messaging platforms',
      'AI-powered message prioritization',
      'Smart reply suggestions',
      'Cross-platform sync (Mac, Windows, Linux)',
      'Gmail integration',
      'Slack integration',
      'Discord integration',
      'WhatsApp integration',
      'Matrix/Element integration',
      'End-to-end encryption support',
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
