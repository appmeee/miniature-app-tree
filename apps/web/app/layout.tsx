import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { BaseProviders } from "@/components/providers/base-providers";
import { Analytics } from "@vercel/analytics/react";
import { locales, type Locale } from "@/lib/i18n/config";
import { HomeStructuredData } from "@/components/seo/structured-data";

// Base URL from environment (set at build time)
const baseUrl = process.env.NEXTAUTH_URL || 'https://local.appmeee.com:3000';

// Only load Vercel Analytics in production on Vercel
const isVercel = process.env.VERCEL === '1';

const geistSans = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-sans",
  weight: '100 900',
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: '100 900',
});

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default: "AppMeee - All Your Messages in One Unified Inbox | Gmail, Slack, Discord, WhatsApp",
    template: "%s | AppMeee",
  },
  description: "Stop switching between apps. AppMeee combines Gmail, Slack, Discord, WhatsApp, and iMessage into one smart inbox with AI-powered prioritization. Free for Mac, Windows & Linux.",

  // Keywords targeting niches Apple doesn't own
  keywords: [
    'unified messaging app',
    'all messages one inbox',
    'gmail slack discord combined',
    'message aggregator',
    'cross-platform messaging',
    'unified inbox app',
    'combine messaging apps',
    'multi-platform chat',
    'business messaging hub',
    'ai message prioritization',
  ],

  // Authors and creator
  authors: [{ name: 'AppMeee Team', url: baseUrl }],
  creator: 'AppMeee',
  publisher: 'AppMeee',

  // Robots directive (Google-supported)
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },

  // Alternate languages
  alternates: {
    canonical: baseUrl,
    languages: {
      'en': `${baseUrl}/en`,
      'es': `${baseUrl}/es`,
      'fr': `${baseUrl}/fr`,
      'de': `${baseUrl}/de`,
      'ja': `${baseUrl}/ja`,
    },
  },

  // Open Graph (for social sharing)
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: baseUrl,
    siteName: 'AppMeee',
    title: 'AppMeee - All Your Messages in One Unified Inbox',
    description: 'Combine Gmail, Slack, Discord, WhatsApp & more into one smart inbox. AI-powered prioritization. Free for Mac, Windows & Linux.',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'AppMeee - Unified Messaging Platform for Gmail, Slack, Discord, WhatsApp' }],
  },

  // Twitter Cards
  twitter: {
    card: 'summary_large_image',
    title: 'AppMeee - All Your Messages in One Inbox',
    description: 'Combine Gmail, Slack, Discord, WhatsApp & more. AI-powered smart inbox.',
    images: ['/og-image.png'],
    creator: '@appmeee',
    site: '@appmeee',
  },

  // Icons - Next.js auto-detects icon.svg in app folder
  icons: {
    icon: '/icon.svg',
    apple: '/icon.svg',
  },

  // App-specific
  applicationName: 'AppMeee',
  category: 'Productivity',

};

// Generate static params for all supported locales
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function RootLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ locale?: Locale }>;
}>) {
  const { locale } = await params;
  const lang = locale || 'en';

  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <HomeStructuredData />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased`}>
        {/* Skip link for keyboard accessibility - Section 508 compliance */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[9999] focus:px-4 focus:py-2 focus:bg-background focus:text-foreground focus:ring-2 focus:ring-primary focus:rounded-md focus:shadow-lg"
        >
          Skip to main content
        </a>
        <BaseProviders>
          {children}
        </BaseProviders>
        {isVercel && <Analytics />}
      </body>
    </html>
  );
}
