"use client";

import Link from "next/link";
import { CuteExternalLinkIcon } from "@/components/icons/cute-icons";
import { AppLogo } from "@/components/icons/app-logo";
import { repositoryUrl } from "@/lib/site/links";
import { useTranslation } from "@/lib/i18n";
import { useDatabaseConfigured } from "@/hooks/use-database-configured";

const footerLinkClass =
  "block text-sm text-muted-foreground hover:text-foreground transition-colors";

const groupHeadingClass =
  "text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3";

export function PublicFooter() {
  const { t } = useTranslation();
  const databaseConfigured = useDatabaseConfigured();
  const copyrightLine = t("footer.copyright", {
    year: new Date().getFullYear(),
  });

  return (
    <footer className="bg-background border-t border-border py-12 px-4 transition-colors duration-300">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
        <div>
          <div className="flex items-center gap-2 mb-3">
            <AppLogo size="sm" />
            <span className="text-foreground font-semibold">AppMeee</span>
          </div>
          <p className="text-sm text-muted-foreground">
            One inbox for everything.
          </p>
        </div>

        <div>
          <h4 className={groupHeadingClass}>Product</h4>
          <div className="space-y-2">
            <Link href="/pricing" className={footerLinkClass}>
              Pricing
            </Link>
            <Link href="/download" className={footerLinkClass}>
              Download
            </Link>
            {databaseConfigured && (
              <Link href="/status" className={footerLinkClass}>
                Status
              </Link>
            )}
            <a href={repositoryUrl} className={footerLinkClass}>
              GitHub <CuteExternalLinkIcon className="w-3 h-3 inline" />
            </a>
          </div>
        </div>

        <div>
          <h4 className={groupHeadingClass}>Legal</h4>
          <div className="space-y-2">
            <Link href="/privacy" className={footerLinkClass}>
              {t("landing.footer.privacy")}
            </Link>
            <Link href="/terms" className={footerLinkClass}>
              {t("landing.footer.terms")}
            </Link>
          </div>
        </div>
      </div>
      <div className="max-w-7xl mx-auto mt-8 pt-8">
        <p className="text-xs text-muted-foreground">{copyrightLine}</p>
      </div>
    </footer>
  );
}
