import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Inter_Tight } from "next/font/google";
import "./globals.css";
import { BaseProviders } from "@/components/providers/base-providers";
import { Analytics } from "@vercel/analytics/react";
import { locales, type Locale } from "@/lib/i18n/config";
import { HomeStructuredData } from "@/components/seo/structured-data";

// Base URL from environment (set at build time)
const baseUrl = process.env.NEXTAUTH_URL || "https://local.appmeee.com:3000";

// Only load Vercel Analytics in production on Vercel
const isVercel = process.env.VERCEL === "1";

const interTight = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-inter-tight",
  weight: ["100", "200", "300", "400", "500", "600", "700", "800", "900"],
});
const geistMono = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  metadataBase: new URL(baseUrl),
  title: {
    default:
      "AppMeee Inbox - Secure AI Inbox | iMessage, WhatsApp, Gmail, Slack, Discord in One Place",
    template: "%s | AppMeee",
  },
  description:
    "One inbox. Cross-platform context. Five security validation layers. AI works alongside you—not instead of you. Set trust levels: manual, semi-auto, or full-auto. You decide. Always. Launching Q1 2026.",

  // Keywords: security, user control, cross-platform context
  keywords: [
    "secure ai inbox agent",
    "unified inbox imessage whatsapp gmail",
    "cross platform relationship context",
    "user controlled ai assistant",
    "ai meeting detection calendar",
    "five validation layers security",
    "manual semi-auto full-auto inbox",
    "encrypted messaging hub",
    "ai that works alongside you",
    "unified inbox for professionals",
  ],

  // Authors and creator
  authors: [{ name: "AppMeee Team", url: baseUrl }],
  creator: "AppMeee",
  publisher: "AppMeee",

  // Robots directive (Google-supported)
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },

  // Alternate languages
  alternates: {
    canonical: baseUrl,
    languages: {
      en: `${baseUrl}/en`,
      es: `${baseUrl}/es`,
      fr: `${baseUrl}/fr`,
      de: `${baseUrl}/de`,
      ja: `${baseUrl}/ja`,
    },
  },

  // Open Graph (for social sharing)
  openGraph: {
    type: "website",
    locale: "en_US",
    url: baseUrl,
    siteName: "AppMeee",
    title: "AppMeee - Secure AI Inbox with Cross-Platform Context",
    description:
      "One inbox for iMessage, WhatsApp, Gmail, Slack, Discord. Same relationship across channels. Five security layers. AI suggests—you decide. Launching Q1 2026.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "AppMeee - Secure Unified Inbox with User-Controlled AI",
      },
    ],
  },

  // Twitter Cards
  twitter: {
    card: "summary_large_image",
    title: "AppMeee - Secure AI Inbox | Cross-Platform Context",
    description:
      "iMessage, WhatsApp, Gmail, Slack, Discord in one inbox. Same relationship across channels. AI works alongside you—you decide what it can do.",
    images: ["/og-image.png"],
    creator: "@appmeee",
    site: "@appmeee",
  },

  // Icons - Next.js auto-detects icon.svg in app folder
  icons: {
    icon: "/icon.svg",
    apple: "/apple-icon.png",
  },

  // App-specific
  applicationName: "AppMeee",
  category: "Productivity",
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
  const lang = locale || "en";

  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <HomeStructuredData />
      </head>
      <body
        className={`${interTight.variable} ${geistMono.variable} font-sans antialiased`}
      >
        {/* Skip link for keyboard accessibility - Section 508 compliance */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-[9999] focus:px-4 focus:py-2 focus:bg-background focus:text-foreground focus:ring-2 focus:ring-primary focus:rounded-md focus:shadow-lg"
        >
          Skip to main content
        </a>
        <BaseProviders>{children}</BaseProviders>
        {isVercel && <Analytics />}
      </body>
    </html>
  );
}
