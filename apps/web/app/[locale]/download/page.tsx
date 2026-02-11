"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CuteArrowLeftIcon,
  CuteAppleIcon,
  CuteCheckCircleIcon,
  CuteLoaderIcon,
  CuteMailIcon,
  CuteSparklesIcon,
  CuteUsersIcon,
} from "@/components/icons/cute-icons";
import { Button } from "@/components/ui/button";
import { motion } from "framer-motion";
import { useTranslation } from "@/lib/i18n";
import { AtmosphericBackground } from "@/components/ui/atmospheric-background";

type FeatureKey =
  | "aiHandles"
  | "smartPrioritization"
  | "unifiedPlatforms"
  | "encryption"
  | "styleMatched"
  | "fullControl";

const featureKeys: FeatureKey[] = [
  "aiHandles",
  "smartPrioritization",
  "unifiedPlatforms",
  "encryption",
  "styleMatched",
  "fullControl",
];

export default function DownloadPage() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [position, setPosition] = useState<number | null>(null);

  const handleWaitlistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError("");

    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          name: name || undefined,
          source: "download_page",
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setIsSubmitted(true);
        setPosition(data.position || null);
      } else {
        setError(data.error || t("errors.generic"));
      }
    } catch {
      setError(t("errors.generic"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-100 via-cyan-50 to-white dark:bg-none dark:bg-background text-foreground">
      <AtmosphericBackground />
      {/* Header */}
      <header className="border-b border-black/5 dark:border-white/5">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
          >
            <CuteArrowLeftIcon className="h-4 w-4" />
            <span className="text-sm">{t("download.page.backToApp")}</span>
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          {/* Logo */}
          <img
            src="/apple-icon.png"
            alt={t("common.appName")}
            className="w-24 h-24 mx-auto mb-8 rounded-3xl shadow-2xl shadow-brand-500/20"
          />

          <h1 className="text-4xl sm:text-5xl font-bold mb-4">
            {t("download.page.title")}
          </h1>
          <p className="text-xl text-muted-foreground mb-4 max-w-xl mx-auto">
            {t("download.page.subtitle")}
          </p>

          {/* Coming Soon Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400 text-sm font-medium mb-12">
            <CuteSparklesIcon className="h-4 w-4" />
            {t("download.page.comingSoon")}
          </div>

          {/* Waitlist Form */}
          <div className="max-w-md mx-auto mb-16">
            {!isSubmitted ? (
              <div className="p-8 rounded-2xl bg-white dark:bg-white/[0.03] border border-black/5 dark:border-white/5 shadow-xl">
                <h2 className="text-xl font-semibold mb-2 text-foreground">
                  {t("download.page.earlyAccess.title")}
                </h2>
                <p className="text-sm text-muted-foreground mb-6">
                  {t("download.page.earlyAccess.description")}
                </p>

                <form onSubmit={handleWaitlistSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="download-email"
                      className="block text-sm font-medium text-foreground/80 dark:text-foreground/80 mb-2"
                    >
                      Email
                    </label>
                    <input
                      id="download-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder={t(
                        "download.page.earlyAccess.emailPlaceholder",
                      )}
                      required
                      className="w-full px-4 py-3 rounded-xl bg-black/[0.02] dark:bg-white/[0.06] border border-black/10 dark:border-white/10 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="download-name"
                      className="block text-sm font-medium text-foreground/80 dark:text-foreground/80 mb-2"
                    >
                      Name{" "}
                      <span className="text-muted-foreground font-normal">
                        (optional)
                      </span>
                    </label>
                    <input
                      id="download-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={t(
                        "download.page.earlyAccess.namePlaceholder",
                      )}
                      className="w-full px-4 py-3 rounded-xl bg-black/[0.02] dark:bg-white/[0.06] border border-black/10 dark:border-white/10 text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent transition-all"
                    />
                  </div>
                  {error && <p className="text-sm text-red-500">{error}</p>}
                  <Button
                    type="submit"
                    disabled={isSubmitting || !email.trim()}
                    className="w-full h-12 bg-brand-600 hover:bg-brand-500 text-white font-semibold disabled:opacity-50 transition-colors"
                  >
                    {isSubmitting ? (
                      <>
                        <CuteLoaderIcon className="h-4 w-4 animate-spin mr-2" />
                        {t("download.page.earlyAccess.joiningButton")}
                      </>
                    ) : (
                      <>
                        <CuteMailIcon className="h-4 w-4 mr-2" />
                        {t("download.page.earlyAccess.joinButton")}
                      </>
                    )}
                  </Button>
                </form>

                <p className="mt-4 text-xs text-muted-foreground text-center">
                  {t("download.page.earlyAccess.privacyNote")}
                </p>
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-8 rounded-2xl bg-white dark:bg-white/[0.03] border border-black/5 dark:border-white/5 shadow-xl text-center"
              >
                <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-emerald-100 dark:bg-emerald-500/20 flex items-center justify-center">
                  <CuteCheckCircleIcon className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
                </div>
                <h2 className="text-xl font-semibold mb-2 text-foreground">
                  {t("download.page.success.title")}
                </h2>
                <p className="text-sm text-muted-foreground mb-4">
                  {t("download.page.success.description")}
                </p>
                {position && (
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-brand-100 dark:bg-brand-500/20 text-brand-700 dark:text-brand-400 text-sm font-medium">
                    <CuteUsersIcon className="h-4 w-4" />
                    {t("download.page.success.position", { position })}
                  </div>
                )}
              </motion.div>
            )}
          </div>

          {/* Platform Badge */}
          <div className="flex items-center justify-center gap-4 text-sm text-muted-foreground mb-12">
            <span className="flex items-center gap-2">
              <CuteAppleIcon className="h-5 w-5" />
              {t("download.page.platforms.macos")}
            </span>
            <span>•</span>
            <span>{t("download.page.platforms.windows")}</span>
            <span>•</span>
            <span>{t("download.page.platforms.linux")}</span>
          </div>

          {/* Features */}
          <div className="max-w-md mx-auto">
            <h2 className="text-lg font-semibold mb-6 text-foreground/80 dark:text-foreground/80">
              {t("download.page.whatsComingTitle")}
            </h2>
            <div className="grid gap-3 text-left">
              {featureKeys.map((featureKey, i) => (
                <motion.div
                  key={featureKey}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 + i * 0.05 }}
                  className="flex items-center gap-3 p-3 rounded-lg bg-white dark:bg-white/[0.03] border border-black/5 dark:border-white/5"
                >
                  <CuteCheckCircleIcon className="h-5 w-5 text-emerald-500 dark:text-emerald-400 flex-shrink-0" />
                  <span className="text-foreground/80 dark:text-foreground/80">
                    {t(`download.page.whatsComingFeatures.${featureKey}`)}
                  </span>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Web Version CTA */}
          <div className="mt-16 pt-8 border-t border-black/5 dark:border-white/5">
            <p className="text-muted-foreground mb-4">
              {t("download.page.cantWait")}
            </p>
            <Link href="/auth/signup">
              <Button className="bg-white dark:bg-white/[0.06] border border-brand-500/50 text-brand-600 dark:text-brand-400 hover:bg-black/[0.04] dark:hover:bg-white/[0.10] hover:text-brand-700 dark:hover:text-brand-300 gap-2">
                {t("download.page.tryWebVersion")}
              </Button>
            </Link>
          </div>
        </motion.div>
      </main>

      {/* Footer */}
      <footer className="border-t border-black/5 dark:border-white/5 py-8 mt-12">
        <div className="max-w-4xl mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>{t("footer.copyright", { year: new Date().getFullYear() })}</p>
        </div>
      </footer>
    </div>
  );
}
