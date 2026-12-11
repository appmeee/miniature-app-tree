"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  CuteMenuIcon,
  CuteXIcon,
  CuteDownloadIcon,
} from "@/components/icons/cute-icons";
import { AppLogo } from "@/components/icons/app-logo";
import { repositoryUrl } from "@/lib/site/links";
import { useTranslation } from "@/lib/i18n";
import { useDatabaseConfigured } from "@/hooks/use-database-configured";
import { ThemeSwitch } from "@/components/public/theme-switch";

const desktopLinkClass =
  "text-sm font-medium text-muted-foreground hover:text-foreground transition-colors";

const mobileLinkClass = "block text-muted-foreground hover:text-foreground py-2";

export function PublicNav() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { t } = useTranslation();
  const databaseConfigured = useDatabaseConfigured();

  return (
    <nav
      role="navigation"
      aria-label="Site navigation"
      className="fixed top-4 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-5xl z-50 bg-background/80 backdrop-blur-xl border border-border rounded-2xl md:rounded-full shadow-lg shadow-black/5 transition-colors duration-300"
    >
      <div className="px-5 md:px-6">
        <div className="flex justify-between h-14 items-center">
          <Link href="/" className="flex items-center gap-3">
            <AppLogo size="md" />
            <span className="font-bold text-xl tracking-tight text-foreground">
              AppMeee Inbox
            </span>
          </Link>

          <div className="hidden md:flex items-center gap-8">
            <Link href="/pricing" className={desktopLinkClass}>
              {t("landing.nav.pricing")}
            </Link>
            {databaseConfigured && (
              <Link href="/status" className={desktopLinkClass}>
                {t("landing.nav.status")}
              </Link>
            )}
            <Link href={repositoryUrl} className={desktopLinkClass}>
              {t("landing.nav.github")}
            </Link>
            <div className="h-4 w-px bg-border" />
            <div className="flex items-center gap-3">
              <ThemeSwitch />
              <Link href="/auth/signin">
                <Button variant="outline">{t("landing.nav.signIn")}</Button>
              </Link>
              <Link href="/download">
                <Button>
                  <CuteDownloadIcon className="w-4 h-4 mr-2" />
                  {t("landing.nav.download")}
                </Button>
              </Link>
            </div>
          </div>

          <div className="md:hidden">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="text-muted-foreground hover:text-foreground"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <CuteXIcon /> : <CuteMenuIcon />}
            </Button>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden border-t border-border overflow-hidden rounded-b-2xl"
          >
            <div className="px-4 py-6 space-y-4">
              <Link href="/pricing" className={mobileLinkClass}>
                {t("landing.nav.pricing")}
              </Link>
              {databaseConfigured && (
                <Link href="/status" className={mobileLinkClass}>
                  {t("landing.nav.status")}
                </Link>
              )}
              <Link href="/auth/signin" className={mobileLinkClass}>
                {t("landing.nav.signIn")}
              </Link>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">
                  {t("settings.theme.title")}
                </span>
                <ThemeSwitch />
              </div>
              <Link href="/download" className="block">
                <Button className="w-full mt-4">
                  {t("landing.nav.downloadApp")}
                </Button>
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
