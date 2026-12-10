/**
 * SEO Configuration for AppMeee
 *
 * Strategy: Differentiate through SECURITY + USER CONTROL + CROSS-PLATFORM CONTEXT.
 * AI agents are getting hacked. Unified inboxes have useless AI. We're different.
 * Core message: AI works alongside you, not instead of you. You decide. Always.
 */

import { repositoryUrl } from "@/lib/site/links";

// Base URL from environment
const baseUrl = process.env.NEXTAUTH_URL || "https://local.appmeee.com:3000";

export const SEO_CONFIG = {
  siteName: "AppMeee Inbox",
  siteUrl: baseUrl,
  defaultLocale: "en",
  launchDate: "Q2 2026",

  // Primary brand keywords (what we ARE)
  brandKeywords: [
    "AppMeee",
    "secure AI inbox agent",
    "user-controlled AI messaging",
    "unified inbox with context",
    "cross-platform relationship tracking",
  ],

  // Long-tail keywords targeting pain points others don't solve
  longTailKeywords: {
    // Security-first (AI agents are getting hacked)
    security: [
      "secure ai inbox agent",
      "private ai messaging assistant",
      "encrypted unified inbox",
      "security-focused messaging app",
      "ai agent with validation layers",
      "safe ai email assistant",
    ],

    // User control (You decide, not the agent)
    userControl: [
      "user controlled ai assistant",
      "adjustable ai trust levels",
      "manual semi-auto full-auto inbox",
      "ai that asks permission",
      "customizable ai agent threshold",
      "you decide ai assistant",
    ],

    // Cross-platform context (Same relationship across channels)
    crossPlatformContext: [
      "cross platform relationship tracking",
      "unified context across messaging apps",
      "same conversation different platforms",
      "ai remembers across channels",
      "email slack discord same context",
      "meeting detection across apps",
    ],

    // One inbox (iMessage, WhatsApp, Gmail, Slack, Discord)
    unifiedInbox: [
      "imessage whatsapp gmail one inbox",
      "slack discord email combined",
      "all messages one app",
      "unified inbox for professionals",
      "combine messaging apps",
      "one inbox for everything",
    ],

    // Actionable AI (creates calendar invites, reminders)
    actionableAI: [
      "ai creates calendar invites",
      "auto meeting scheduler",
      "ai missed message reminders",
      "ai follow up assistant",
      "autonomous meeting detection",
      "ai calendar integration",
    ],

    // Human-centered (tools amplify, don't replace)
    humanCentered: [
      "ai that amplifies not replaces",
      "human first ai assistant",
      "ai alongside you not instead",
      "communication is human",
      "ai message assistant not replacement",
    ],
  },
} as const;

/**
 * Page-specific SEO configurations
 * Each page targets specific long-tail keywords
 */
export const PAGE_SEO = {
  home: {
    title:
      "AppMeee Inbox - Secure AI Inbox Agent | iMessage, WhatsApp, Gmail, Slack, Discord",
    description:
      "One inbox. Cross-platform context. Five security validation layers. AI works alongside you—suggests, or acts with your permission. Manual, semi-auto, or full-auto. You decide. Always.",
    keywords: [
      "secure ai inbox agent",
      "unified inbox imessage whatsapp gmail",
      "cross platform relationship context",
      "user controlled ai assistant",
      "ai meeting detection calendar",
      "five validation layers security",
      "manual semi-auto full-auto inbox",
    ],
  },

  download: {
    title: "Download AppMeee - Secure Unified Inbox for Mac, Windows, Linux",
    description:
      "All your messages in one secure inbox. iMessage, WhatsApp, Gmail, Slack, Discord—with AI that knows your relationships across channels. Free for macOS, Windows, and Linux.",
    keywords: [
      "download unified inbox",
      "secure messaging app desktop",
      "imessage whatsapp gmail one app",
      "cross-platform inbox mac windows linux",
      "encrypted messaging hub",
    ],
  },

  features: {
    title: "Features - Cross-Platform Context & User-Controlled AI | AppMeee",
    description:
      "Same relationship across channels. AI detects meetings and creates invites. Missed message reminders. Set your trust level, confidence threshold, and auto-approval. The AI suggests—you decide.",
    keywords: [
      "cross platform relationship tracking",
      "ai meeting detection",
      "auto calendar invite creation",
      "adjustable ai trust levels",
      "missed message reminders",
      "context aware ai inbox",
    ],
  },

  pricing: {
    title: "Pricing - Free Secure Unified Inbox | AppMeee",
    description:
      "Free tier: 3 accounts, AI prioritization, cross-platform context. Pro: unlimited accounts, autonomous actions, full calendar integration. Launching Q1 2026.",
    keywords: [
      "secure unified inbox free",
      "ai inbox pricing",
      "cross platform messaging free plan",
      "ai assistant pricing",
    ],
  },

  privacy: {
    title:
      "Privacy Policy - Five Validation Layers & Zero Trust Architecture | AppMeee",
    description:
      "We take security seriously. Five validation layers, AES-256 encryption, OAuth authentication, no credential storage. Your messages, your control.",
    keywords: [
      "secure messaging privacy policy",
      "ai inbox data protection",
      "encrypted unified inbox privacy",
      "zero trust messaging security",
    ],
  },

  terms: {
    title: "Terms of Service - User-Controlled AI Agreement | AppMeee",
    description:
      "Terms governing use of AppMeee unified inbox. User-controlled AI with adjustable trust levels. You decide what the AI can do.",
    keywords: [
      "ai inbox terms of service",
      "unified messaging terms",
      "user controlled ai agreement",
    ],
  },
} as const;

/**
 * JSON-LD Structured Data Templates
 */
export function generateOrganizationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "AppMeee",
    url: baseUrl,
    logo: `${baseUrl}/icon.svg`,
    description:
      "AppMeee builds secure, user-controlled AI that works alongside you—not instead of you. One inbox for iMessage, WhatsApp, Gmail, Slack, Discord with cross-platform context and five validation layers.",
    sameAs: [
      "https://twitter.com/appmeee",
      repositoryUrl,
      "https://linkedin.com/company/appmeee",
    ],
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: "support@appmeee.com",
    },
    slogan:
      "Communication is human. The tools should amplify your capabilities, not replace you.",
  };
}

export function generateSoftwareApplicationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "AppMeee",
    applicationCategory: "CommunicationApplication",
    operatingSystem: "macOS, Windows, Linux, Web",
    description:
      "Secure unified inbox with user-controlled AI. iMessage, WhatsApp, Gmail, Slack, Discord—same relationship context across channels. AI detects meetings, creates invites, sends reminders. You set trust level: manual, semi-auto, or full-auto. Five validation layers. Launching Q1 2026.",
    url: baseUrl,
    downloadUrl: `${baseUrl}/download`,
    screenshot: `${baseUrl}/og-image.png`,
    softwareVersion: "0.9.0-beta",
    releaseNotes: "Beta access available. Full launch Q1 2026.",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
      description: "Free tier with 3 accounts. Pro tier coming at launch.",
      availability: "https://schema.org/PreOrder",
    },
    featureList: [
      "One inbox: iMessage, WhatsApp, Gmail, Slack, Discord",
      "Cross-platform context: same relationship across channels",
      "AI meeting detection with automatic calendar invites",
      "Missed message reminders",
      "Adjustable trust levels: manual, semi-auto, full-auto",
      "Five security validation layers",
      "AES-256 encryption for credentials",
      "OAuth authentication (no password storage)",
      "Privacy-first: AI works with you, not instead of you",
      "Mac, Windows, Linux desktop apps",
    ],
    securityFeatures: [
      "Five validation layers",
      "AES-256-GCM credential encryption",
      "OAuth 2.0 authentication",
      "Zero password storage",
      "Audit logging",
    ],
  };
}

export function generateFAQSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "What makes AppMeee different from other unified inboxes?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Most unified inboxes just show messages in one place. AppMeee provides cross-platform context: someone emails you, texts you, Slacks you? Same relationship. Same context. AI knows you promised them a report on Friday across channels. Plus, you control the AI—set trust level, confidence threshold, and auto-approval. Manual, semi-auto, or full-auto. You decide. Always.",
        },
      },
      {
        "@type": "Question",
        name: "Which messaging apps does AppMeee support?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "iMessage, WhatsApp, Gmail, Slack, and Discord—with more coming. The AI maintains context across all platforms, so a conversation that starts in Slack and continues in email stays connected.",
        },
      },
      {
        "@type": "Question",
        name: "How does the AI agent actually help?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Someone mentions a meeting in Slack, WhatsApp, or iMessage? Our agent creates a calendar invite. Missed a message? The agent reminds you. AI prioritizes, drafts replies, and takes autonomous actions—but only with the trust level you set. The AI suggests. You approve. Or you let it run fully autonomous. Your choice.",
        },
      },
      {
        "@type": "Question",
        name: "Is AppMeee secure?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Security is foundational, not an afterthought. We provide five validation layers. No bypass configs you can accidentally enable. AES-256-GCM encryption for credentials. OAuth authentication (no passwords stored). End-to-end encrypted where platforms support it. Audit logging for all agent actions.",
        },
      },
      {
        "@type": "Question",
        name: "What are the trust levels?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "You set the trust level: Manual (AI suggests, you approve everything), Semi-auto (AI acts on low-risk items, asks for high-risk), Full-auto (AI handles everything within your configured thresholds). Plus minimum confidence and auto-approval thresholds. The core idea: you decide what the AI can do, not the other way around.",
        },
      },
      {
        "@type": "Question",
        name: "When does AppMeee launch?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Launching Q1 2026. Join the waitlist at appmeee.com to get early access.",
        },
      },
    ],
  };
}

export function generateBreadcrumbSchema(
  items: { name: string; url: string }[],
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

/**
 * Generate WebSite schema for sitelinks search box
 */
export function generateWebSiteSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "AppMeee",
    url: baseUrl,
    description:
      "Secure unified inbox with user-controlled AI. iMessage, WhatsApp, Gmail, Slack, Discord—cross-platform context, five validation layers. AI works alongside you, not instead of you.",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${baseUrl}/search?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}
