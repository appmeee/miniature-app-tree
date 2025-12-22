import type { Metadata } from 'next'
import { DownloadStructuredData } from '@/components/seo/structured-data'

export const metadata: Metadata = {
  title: 'Download AppMeee - Unified Messaging for Mac, Windows, Linux',
  description:
    'Download AppMeee for free. Available on macOS, Windows, and Linux. Combine Gmail, Slack, Discord, WhatsApp, and more in one beautiful unified inbox with AI-powered prioritization.',
  keywords: [
    'download unified messaging app',
    'messaging app mac windows linux',
    'cross-platform inbox app',
    'free message aggregator download',
    'desktop messaging hub',
    'gmail slack discord app download',
    'unified inbox desktop app',
  ],
  openGraph: {
    title: 'Download AppMeee - Free for Mac, Windows & Linux',
    description:
      'Get the free AppMeee desktop app. Combine all your messages in one inbox.',
    url: 'https://appmeee.com/download',
  },
  alternates: {
    canonical: 'https://appmeee.com/download',
  },
}

export default function DownloadLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <>
      <DownloadStructuredData />
      {children}
    </>
  )
}
