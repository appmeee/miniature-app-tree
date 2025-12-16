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
  title: "AppMeee - Unified Messaging Platform",
  description: "Sync all your messaging channels in one place",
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
