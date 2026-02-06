import type { Metadata } from "next";
import { DownloadStructuredData } from "@/components/seo/structured-data";

const baseUrl = process.env.NEXTAUTH_URL || "https://local.appmeee.com:3000";

export const metadata: Metadata = {
  title: "Download AppMeee - AI Inbox Agent for Mac, Windows, Linux",
  description:
    "Get the AI assistant that reads, prioritizes, and drafts responses across Gmail, Slack, Discord, and WhatsApp. Free for macOS, Windows, and Linux.",
  keywords: [
    "download ai messaging agent",
    "autonomous inbox assistant desktop",
    "cross-platform ai email app",
    "gmail slack discord unified app",
    "smart inbox mac windows linux",
    "ai message prioritization app",
    "auto-draft replies desktop",
  ],
  openGraph: {
    title: "Download AppMeee - Your AI Inbox Agent",
    description:
      "Stop managing messages. Let AI handle your inbox across Gmail, Slack, Discord, and more.",
    url: `${baseUrl}/download`,
  },
  alternates: {
    canonical: `${baseUrl}/download`,
  },
};

export default function DownloadLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <DownloadStructuredData />
      {children}
    </>
  );
}
