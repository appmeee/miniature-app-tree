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
    <div className="min-h-screen bg-gradient-to-br from-teal-100 via-cyan-50 to-white dark:from-slate-950 dark:via-slate-950 dark:to-slate-950 text-slate-900 dark:text-white">
      {/* Header */}
      <header className="border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link
            href="/"
            className="flex items-center gap-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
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
            className="w-24 h-24 mx-auto mb-8 rounded-3xl shadow-2xl shadow-teal-500/20"
          />

          <h1 className="text-4xl sm:text-5xl font-bold mb-4">
            {t("download.page.title")}
          </h1>
          <p className="text-xl text-slate-600 dark:text-slate-400 mb-4 max-w-xl mx-auto">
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
              <div className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl">
                <h2 className="text-xl font-semibold mb-2 text-slate-900 dark:text-white">
                  {t("download.page.earlyAccess.title")}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
                  {t("download.page.earlyAccess.description")}
                </p>

                <form onSubmit={handleWaitlistSubmit} className="space-y-4">
                  <div>
                    <label
                      htmlFor="download-email"
                      className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2"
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
                      className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="download-name"
                      className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2"
                    >
                      Name{" "}
                      <span className="text-slate-400 font-normal">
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
                      className="w-full px-4 py-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent transition-all"
                    />
                  </div>
                  {error && <p className="text-sm text-red-500">{error}</p>}
                  <Button
                    type="submit"
                    disabled={isSubmitting || !email.trim()}
                    className="w-full h-12 bg-teal-600 hover:bg-teal-500 text-white font-semibold disabled:opacity-50 transition-colors"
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

                <p className="mt-4 text-xs text-slate-400 dark:text-slate-500 text-center">
                  {t("download.page.earlyAccess.privacyNote")}
                </p>
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl text-center"
              >
                <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-emerald-100 dark:bg-emerald-500/20 flex items-center justify-center">
                  <CuteCheckCircleIcon className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
                </div>
                <h2 className="text-xl font-semibold mb-2 text-slate-900 dark:text-white">
                  {t("download.page.success.title")}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                  {t("download.page.success.description")}
                </p>
                {position && (
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-teal-100 dark:bg-teal-500/20 text-teal-700 dark:text-teal-400 text-sm font-medium">
                    <CuteUsersIcon className="h-4 w-4" />
                    {t("download.page.success.position", { position })}
                  </div>
                )}
              </motion.div>
            )}
          </div>

          {/* Platform Badge */}
          <div className="flex items-center justify-center gap-4 text-sm text-slate-500 dark:text-slate-500 mb-12">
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
            <h2 className="text-lg font-semibold mb-6 text-slate-700 dark:text-slate-300">
              {t("download.page.whatsComingTitle")}
            </h2>
            <div className="grid gap-3 text-left">
              {featureKeys.map((featureKey, i) => (
                <motion.div
                  key={featureKey}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 + i * 0.05 }}
                  className="flex items-center gap-3 p-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                >
                  <CuteCheckCircleIcon className="h-5 w-5 text-emerald-500 dark:text-emerald-400 flex-shrink-0" />
                  <span className="text-slate-700 dark:text-slate-300">
                    {t(`download.page.whatsComingFeatures.${featureKey}`)}
                  </span>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Web Version CTA */}
          <div className="mt-16 pt-8 border-t border-slate-200 dark:border-slate-800">
            <p className="text-slate-500 dark:text-slate-500 mb-4">
              {t("download.page.cantWait")}
            </p>
            <Link href="/auth/signup">
              <Button className="bg-white dark:bg-slate-800 border border-teal-500/50 text-teal-600 dark:text-teal-400 hover:bg-slate-50 dark:hover:bg-slate-700 hover:text-teal-700 dark:hover:text-teal-300 gap-2">
                {t("download.page.tryWebVersion")}
              </Button>
            </Link>
          </div>
        </motion.div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 py-8 mt-12">
        <div className="max-w-4xl mx-auto px-4 text-center text-sm text-slate-500 dark:text-slate-600">
          <p>{t("footer.copyright", { year: new Date().getFullYear() })}</p>
        </div>
      </footer>
    </div>
  );
}
