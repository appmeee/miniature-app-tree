import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import path from "node:path";
import { locales } from "@/lib/i18n/config";
import sitemap from "./sitemap";

const localeDirectory = path.join(__dirname, "[locale]");

const sitemapPaths = (): string[] =>
  sitemap().map((entry) => new URL(entry.url).pathname.replace(/\/$/, ""));

const splitLocale = (pathname: string): { locale: string | null; page: string } => {
  const [, first = "", ...rest] = pathname.split("/");
  const isLocale = (locales as readonly string[]).includes(first);
  return isLocale
    ? { locale: first, page: rest.length ? `/${rest.join("/")}` : "" }
    : { locale: null, page: pathname };
};

describe("sitemap", () => {
  it("only lists pages that exist under app/[locale]", () => {
    for (const pathname of sitemapPaths()) {
      const { page } = splitLocale(pathname);
      expect(existsSync(path.join(localeDirectory, page, "page.tsx")), pathname).toBe(true);
    }
  });

  it("lists setup and contact and no longer lists features", () => {
    const pages = sitemapPaths().map((pathname) => splitLocale(pathname).page);
    expect(pages).toContain("/setup");
    expect(pages).toContain("/contact");
    expect(pages).not.toContain("/features");
  });

  it("lists every public page for every locale", () => {
    const pathnames = new Set(sitemapPaths());
    const publicPages = ["", "/pricing", "/setup", "/download", "/contact", "/privacy", "/terms", "/status"];
    for (const locale of locales) {
      for (const page of publicPages) {
        expect(pathnames.has(`/${locale}${page}`), `/${locale}${page}`).toBe(true);
      }
    }
  });
});
