import { MetadataRoute } from "next";
import { locales } from "@/lib/i18n/config";

const baseUrl = process.env.NEXTAUTH_URL || "https://local.appmeee.com:3000";

// Core pages that exist
const corePages = [
  { path: "", priority: 1, changeFrequency: "weekly" as const },
  { path: "/download", priority: 0.9, changeFrequency: "weekly" as const },
  { path: "/pricing", priority: 0.8, changeFrequency: "monthly" as const },
  { path: "/setup", priority: 0.8, changeFrequency: "monthly" as const },
  { path: "/contact", priority: 0.5, changeFrequency: "monthly" as const },
  { path: "/privacy", priority: 0.3, changeFrequency: "yearly" as const },
  { path: "/terms", priority: 0.3, changeFrequency: "yearly" as const },
  { path: "/status", priority: 0.4, changeFrequency: "daily" as const },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  // Generate entries for each locale
  const entries: MetadataRoute.Sitemap = [];

  // Add root URL
  entries.push({
    url: baseUrl,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 1,
  });

  // Add localized pages
  for (const page of corePages) {
    // Default (no locale prefix) version
    if (page.path) {
      entries.push({
        url: `${baseUrl}${page.path}`,
        lastModified: now,
        changeFrequency: page.changeFrequency,
        priority: page.priority,
      });
    }

    // Localized versions
    for (const locale of locales) {
      entries.push({
        url: `${baseUrl}/${locale}${page.path}`,
        lastModified: now,
        changeFrequency: page.changeFrequency,
        priority: page.priority * 0.9, // Slightly lower priority for localized versions
      });
    }
  }

  return entries;
}
