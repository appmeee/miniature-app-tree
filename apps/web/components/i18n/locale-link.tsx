"use client";

import Link from "next/link";
import { useLocale } from "@/lib/i18n";
import type { ComponentProps } from "react";

type LocaleLinkProps = ComponentProps<typeof Link>;

/**
 * Locale-aware Link component that automatically prefixes href with current locale.
 * Use this for internal navigation to maintain locale consistency.
 *
 * @example
 * // In /en/app, renders link to /en/settings
 * <LocaleLink href="/settings">Settings</LocaleLink>
 */
export function LocaleLink({ href, ...props }: LocaleLinkProps) {
  const locale = useLocale();

  // Convert href to string if needed
  const hrefString = typeof href === "string" ? href : href.pathname || "";

  // Don't modify external links or already locale-prefixed links
  if (hrefString.startsWith("http") || hrefString.startsWith(`/${locale}`)) {
    return <Link href={href} {...props} />;
  }

  // Prefix internal links with locale
  const localizedHref = `/${locale}${hrefString.startsWith("/") ? "" : "/"}${hrefString}`;

  return <Link href={localizedHref} {...props} />;
}
