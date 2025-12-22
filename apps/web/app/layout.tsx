import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { Providers } from "@/components/providers";
import { Analytics } from "@vercel/analytics/react";
import { locales, type Locale } from "@/lib/i18n/config";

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
  metadataBase: new URL('https://appmeee.com'),
  title: {
    default: "AppMeee - Unified Messaging Platform",
    template: "%s | AppMeee",
  },
  description: "Sync all your messaging channels in one place. Connect Gmail, SMS, WhatsApp, and more.",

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

  // Open Graph (for social sharing)
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://appmeee.com',
    siteName: 'AppMeee',
    title: 'AppMeee - Unified Messaging Platform',
    description: 'Sync all your messaging channels in one place',
    images: [{ url: '/og-image.png', width: 1200, height: 630, alt: 'AppMeee - Unified Messaging Platform' }],
  },

  // Twitter Cards
  twitter: {
    card: 'summary_large_image',
    title: 'AppMeee - Unified Messaging Platform',
    description: 'Sync all your messaging channels in one place',
    images: ['/og-image.png'],
  },

  // Icons
  icons: {
    icon: '/favicon.ico',
    shortcut: '/favicon-16x16.png',
    apple: '/apple-touch-icon.png',
  },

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
      <body className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased`}>
        <Providers>
          {children}
        </Providers>
        {isVercel && <Analytics />}
      </body>
    </html>
  );
}
