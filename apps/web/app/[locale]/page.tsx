"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  CuteMenuIcon,
  CuteXIcon,
  CuteDownloadIcon,
  CuteExternalLinkIcon,
} from "@/components/icons/cute-icons";
import { motion, AnimatePresence } from "framer-motion";
import { AppLogo as AppMeeeIcon, AppLogo } from "@/components/icons/app-logo";
import {
  DiscordIcon,
  SlackIcon,
  GmailIcon,
  IMessageIcon,
  WhatsAppIcon,
  SignalIcon,
} from "@/components/icons/channel-icons";
import { useTranslation } from "@/lib/i18n";

// New Starlight Components
import { StarLightHero } from "@/components/landing/hero-section";
import { AnimatedInboxDemo } from "@/components/landing/animated-inbox-demo";
import { StarLightTrust } from "@/components/landing/trust-section";
import { ProblemSection } from "@/components/landing/problem-section";
import { PositioningSection } from "@/components/landing/positioning-section";
import { StarLightBento } from "@/components/landing/bento-grid";

// Platforms for desktop landing page
const platforms = [
  {
    name: "Discord",
    icon: DiscordIcon,
    color: "text-indigo-500 dark:text-indigo-400",
  },
  {
    name: "Slack",
    icon: SlackIcon,
    color: "text-purple-500 dark:text-purple-400",
  },
  { name: "Gmail", icon: GmailIcon, color: "text-red-500 dark:text-red-400" },
  {
    name: "iMessage",
    icon: IMessageIcon,
    color: "text-green-500 dark:text-green-400",
  },
  {
    name: "WhatsApp",
    icon: WhatsAppIcon,
    color: "text-emerald-500 dark:text-emerald-400",
  },
  {
    name: "Signal",
    icon: SignalIcon,
    color: "text-blue-500 dark:text-blue-300",
  },
];

function WebLandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 font-sans text-slate-900 dark:text-slate-100 selection:bg-teal-500/30 transition-colors duration-300">
      {/* Navigation */}
      <nav className="fixed w-full z-50 bg-white/80 dark:bg-slate-950/80 backdrop-blur-md border-b border-slate-200 dark:border-white/5 transition-colors duration-300">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            {/* Logo */}
            <Link href="/" className="flex items-center gap-3 group">
              <div className="relative">
                <div className="absolute inset-0 bg-teal-500/20 blur-lg rounded-full opacity-0 group-hover:opacity-100 transition-opacity" />
                <AppMeeeIcon size="md" className="relative z-10" />
              </div>
              <span className="font-bold text-xl tracking-tight text-slate-900 dark:text-white group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors">
                AppMeee Inbox
              </span>
            </Link>

            {/* Desktop Nav */}
            <div className="hidden md:flex items-center gap-8">
              <Link
                href="/pricing"
                className="text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                {t("landing.nav.pricing")}
              </Link>
              <Link
                href="/status"
                className="text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                {t("landing.nav.status")}
              </Link>
              <Link
                href="https://github.com/appmeee"
                className="text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                {t("landing.nav.github")}
              </Link>
              <div className="h-4 w-px bg-slate-200 dark:bg-white/10" />
              <Link href="/auth/signin">
                <Button
                  variant="ghost"
                  className="text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white"
                >
                  {t("landing.nav.signIn")}
                </Button>
              </Link>
              <Link href="/download">
                <Button className="bg-slate-900 dark:bg-white text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-slate-200 font-semibold border-0">
                  <CuteDownloadIcon className="w-4 h-4 mr-2" />
                  {t("landing.nav.download")}
                </Button>
              </Link>
            </div>

            {/* Mobile Menu Button */}
            <div className="md:hidden">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                {mobileMenuOpen ? <CuteXIcon /> : <CuteMenuIcon />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Nav Dropdown */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="md:hidden bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-white/5 overflow-hidden"
            >
              <div className="px-4 py-6 space-y-4">
                <Link
                  href="/pricing"
                  className="block text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white py-2"
                >
                  {t("landing.nav.pricing")}
                </Link>
                <Link
                  href="/status"
                  className="block text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white py-2"
                >
                  {t("landing.nav.status")}
                </Link>
                <Link
                  href="/auth/signin"
                  className="block text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white py-2"
                >
                  {t("landing.nav.signIn")}
                </Link>
                <Link href="/download">
                  <Button className="w-full bg-teal-600 dark:bg-teal-500 text-white dark:text-slate-950 hover:bg-teal-500 dark:hover:bg-teal-400 mt-4">
                    {t("landing.nav.downloadApp")}
                  </Button>
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      <main>
        <StarLightHero />
        <ProblemSection />
        <PositioningSection />
        <StarLightBento />
        {/* Animated Demo Section */}
        <section
          id="how-it-works"
          className="py-24 px-4 bg-gradient-to-b from-slate-50 via-white to-slate-50 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 relative overflow-hidden scroll-mt-16"
        >
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-teal-500/5 rounded-full blur-3xl" />
            <div className="absolute bottom-1/4 right-1/4 w-[500px] h-[500px] bg-indigo-500/5 rounded-full blur-[100px]" />
          </div>
          <div className="max-w-6xl mx-auto relative z-10">
            <div className="text-center mb-12">
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 mb-6 shadow-sm">
                <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                  {t("landing.demo.badge")}
                </span>
              </div>
              <h2 className="text-4xl md:text-5xl font-bold text-slate-900 dark:text-white mb-4">
                {t("landing.demo.title")}{" "}
                <span className="text-teal-600 dark:text-teal-400">
                  {t("landing.demo.titleHighlight")}
                </span>
              </h2>
              <p className="text-xl text-slate-600 dark:text-slate-400 max-w-2xl mx-auto">
                {t("landing.demo.description")}
              </p>
            </div>
            <AnimatedInboxDemo />
          </div>
        </section>
        <StarLightTrust />
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-slate-950 py-12 px-4 transition-colors duration-300">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2">
            <AppMeeeIcon size="sm" className="text-slate-600" />
            <span className="text-sm text-slate-500">
              &copy;{" "}
              {t("landing.footer.copyright", {
                year: new Date().getFullYear(),
              })}
            </span>
          </div>

          <div className="flex gap-4 text-sm text-slate-500">
            <Link
              href="/privacy"
              className="min-h-[44px] px-2 flex items-center hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              {t("landing.footer.privacy")}
            </Link>
            <Link
              href="/terms"
              className="min-h-[44px] px-2 flex items-center hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              {t("landing.footer.terms")}
            </Link>
            <a
              href="https://github.com/appmeee"
              className="min-h-[44px] px-2 flex items-center gap-1 hover:text-slate-900 dark:hover:text-white transition-colors"
            >
              {t("landing.nav.github")}{" "}
              <CuteExternalLinkIcon className="w-3 h-3" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

// ----------------------------------------------------------------------
// Retaining Desktop/Electron Logic placeholders for compatibility
// ----------------------------------------------------------------------

function DesktopLandingPage() {
  const [hoveredPlatform, setHoveredPlatform] = useState<string | null>(null);
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-teal-950 text-white flex flex-col overflow-hidden">
      {/* Animated background elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-72 h-72 bg-teal-500/10 rounded-full blur-3xl animate-pulse" />
        <div className="absolute bottom-20 right-10 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl animate-pulse delay-1000" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-emerald-500/5 rounded-full blur-3xl animate-pulse delay-500" />
      </div>

      {/* Header */}
      <header className="relative z-10 p-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <motion.div
            initial={{ rotate: -180, opacity: 0 }}
            animate={{ rotate: 0, opacity: 1 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
          >
            <AppLogo size="md" />
          </motion.div>
          <motion.span
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="font-bold text-xl"
          >
            AppMeee
          </motion.span>
        </div>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          <Link
            href="/status"
            className="text-sm text-gray-400 hover:text-teal-400 transition-colors"
          >
            {t("landing.nav.status")}
          </Link>
        </motion.div>
      </header>

      {/* Main content */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-8">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="text-center max-w-2xl"
        >
          {/* Large animated logo */}
          <motion.div
            className="mx-auto mb-12 relative"
            whileHover={{ scale: 1.05 }}
            transition={{ type: "spring", stiffness: 300 }}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-teal-500 to-cyan-500 rounded-full blur-2xl opacity-20 animate-pulse" />
            <AppLogo size="xl" className="relative z-10" />
          </motion.div>

          <motion.h1
            className="text-5xl md:text-6xl font-bold mb-6 bg-gradient-to-r from-teal-300 via-cyan-300 to-emerald-300 bg-clip-text text-transparent"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            {t("landing.desktop.welcome")}
          </motion.h1>

          <motion.p
            className="text-gray-400 text-xl mb-12 leading-relaxed"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            {t("landing.desktop.tagline")}
          </motion.p>

          {/* Action buttons */}
          <motion.div
            className="space-y-4 mb-16"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.7, type: "spring" }}
          >
            <Link href="/auth/signin" className="block">
              <Button
                size="lg"
                className="w-full bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-600 hover:to-cyan-600 text-white border-0 text-lg py-6 shadow-lg shadow-teal-500/25 transition-all hover:shadow-xl hover:shadow-teal-500/30"
              >
                {t("landing.nav.signIn")}
              </Button>
            </Link>
            <Link href="/auth/signup" className="block">
              <Button
                size="lg"
                variant="outline"
                className="w-full border-2 border-teal-400/50 bg-teal-500/10 hover:bg-teal-500/20 hover:border-teal-400/70 text-teal-100 text-lg py-6 backdrop-blur-sm"
              >
                {t("landing.desktop.createAccount")}
              </Button>
            </Link>
          </motion.div>

          {/* Platform showcase */}
          <motion.div
            className="mt-16"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.9 }}
          >
            <p className="text-sm text-gray-500 mb-6 uppercase tracking-wider">
              {t("landing.sections.platforms")}
            </p>
            <div className="flex items-center justify-center gap-6">
              {platforms.map((platform, index) => (
                <motion.div
                  key={platform.name}
                  initial={{ opacity: 0, scale: 0 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 1.1 + index * 0.1, type: "spring" }}
                  onHoverStart={() => setHoveredPlatform(platform.name)}
                  onHoverEnd={() => setHoveredPlatform(null)}
                  className="relative"
                >
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-gray-800 to-gray-900 flex items-center justify-center cursor-pointer transform transition-all hover:scale-110 hover:rotate-3 border border-gray-700 hover:border-teal-500/50">
                    <platform.icon
                      className={`h-7 w-7 ${hoveredPlatform === platform.name ? platform.color : "text-gray-400"} transition-colors`}
                    />
                  </div>
                  <AnimatePresence>
                    {hoveredPlatform === platform.name && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        className="absolute -top-10 left-1/2 -translate-x-1/2 bg-gray-800 px-3 py-1 rounded-lg text-xs whitespace-nowrap border border-gray-700"
                      >
                        {platform.name}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      </main>

      {/* Animated footer */}
      <motion.footer
        className="relative z-10 p-6 text-center"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.5 }}
      >
        <p className="text-sm text-gray-600">
          &copy;{" "}
          {t("landing.footer.copyrightDesktop", {
            year: new Date().getFullYear(),
          })}
        </p>
      </motion.footer>
    </div>
  );
}

export default function LandingPage() {
  const [isElectron, setIsElectron] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check if running in Electron
    const electronAPI =
      typeof window !== "undefined" ? (window as any).electronAPI : null;
    setIsElectron(electronAPI?.isElectron?.() ?? false);
    setIsLoading(false);
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return isElectron ? <DesktopLandingPage /> : <WebLandingPage />;
}
