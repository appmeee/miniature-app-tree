"use client";

import { useState, useEffect, lazy, Suspense } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";
import { AppLogo } from "@/components/icons/app-logo";
import {
  DiscordIcon,
  SlackIcon,
  GmailIcon,
  IMessageIcon,
  WhatsAppIcon,
  SignalIcon,
  TelegramIcon,
  OutlookIcon,
  TeamsIcon,
  FacebookMessengerIcon,
  InstagramIcon,
  LinkedInIcon,
} from "@/components/icons/channel-icons";
import { useTranslation } from "@/lib/i18n";

import { StarLightHero } from "@/components/landing/hero-section";
import { AtmosphericBackground } from "@/components/ui/atmospheric-background";
import { PublicNav } from "@/components/public/public-nav";
import { PublicFooter } from "@/components/public/public-footer";
import { displayHeadingClass } from "@/components/public/display-heading";

const ProblemSection = lazy(() => import("@/components/landing/problem-section").then(m => ({ default: m.ProblemSection })));
const StarLightBento = lazy(() => import("@/components/landing/bento-grid").then(m => ({ default: m.StarLightBento })));
const AnimatedInboxDemo = lazy(() => import("@/components/landing/animated-inbox-demo").then(m => ({ default: m.AnimatedInboxDemo })));
const StarLightTrust = lazy(() => import("@/components/landing/trust-section").then(m => ({ default: m.StarLightTrust })));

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
  {
    name: "Telegram",
    icon: TelegramIcon,
    color: "text-sky-500 dark:text-sky-400",
  },
  {
    name: "Outlook",
    icon: OutlookIcon,
    color: "text-blue-500 dark:text-blue-400",
  },
  {
    name: "Teams",
    icon: TeamsIcon,
    color: "text-violet-500 dark:text-violet-400",
  },
  {
    name: "Messenger",
    icon: FacebookMessengerIcon,
    color: "text-violet-500 dark:text-violet-400",
  },
  {
    name: "Instagram",
    icon: InstagramIcon,
    color: "text-pink-500 dark:text-pink-400",
  },
  {
    name: "LinkedIn",
    icon: LinkedInIcon,
    color: "text-blue-600 dark:text-blue-400",
  },
];

function WebLandingPage() {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-background font-sans text-foreground selection:bg-brand-500/30 transition-colors duration-300 relative">
      <AtmosphericBackground />
      <PublicNav />

      <main id="main-content">
        <StarLightHero />
        <Suspense>
          <ProblemSection />
          <StarLightBento />
          {/* Animated Demo Section */}
          <section
            id="how-it-works"
            className="py-24 px-4 bg-background relative overflow-hidden scroll-mt-16"
          >
            <div className="max-w-6xl mx-auto relative z-10">
              <div className="text-center mb-12">
                <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white dark:bg-white/5 border border-black/10 dark:border-white/10 mb-6">
                  <span className="text-sm font-medium text-muted-foreground">
                    {t("landing.demo.badge")}
                  </span>
                </div>
                <h2 className={`${displayHeadingClass} text-foreground mb-4`}>
                  {t("landing.demo.title")}{" "}
                  <span className="text-brand-600 dark:text-brand-400">
                    {t("landing.demo.titleHighlight")}
                  </span>
                </h2>
                <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
                  {t("landing.demo.description")}
                </p>
              </div>
              <AnimatedInboxDemo />
            </div>
          </section>
          <StarLightTrust />
        </Suspense>
      </main>

      <PublicFooter />
    </div>
  );
}

function DesktopLandingPage() {
  const [hoveredPlatform, setHoveredPlatform] = useState<string | null>(null);
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-[#121210] text-white flex flex-col overflow-hidden">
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
            className="text-sm text-white/40 hover:text-white transition-colors"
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
          <motion.div
            className="mx-auto mb-12 relative"
            whileHover={{ scale: 1.05 }}
            transition={{ type: "spring", stiffness: 300 }}
          >
            <AppLogo size="xl" className="relative z-10" />
          </motion.div>

          <motion.h1
            className="text-5xl md:text-6xl font-bold mb-6 text-white"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            {t("landing.desktop.welcome")}
          </motion.h1>

          <motion.p
            className="text-white/40 text-xl mb-12 leading-relaxed"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            {t("landing.desktop.tagline")}
          </motion.p>

          <motion.div
            className="space-y-4 mb-16"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.7, type: "spring" }}
          >
            <Link href="/auth/signin" className="block">
              <Button
                size="lg"
                className="w-full bg-white text-black hover:bg-white/90 border-0 text-lg py-6 rounded-full font-semibold"
              >
                {t("landing.nav.signIn")}
              </Button>
            </Link>
            <Link href="/auth/signup" className="block">
              <Button
                size="lg"
                variant="outline"
                className="w-full border-2 border-white/20 bg-transparent hover:bg-white/5 text-white text-lg py-6 rounded-full"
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
            <p className="text-sm text-white/30 mb-6 uppercase tracking-wider">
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
                  <div className="w-14 h-14 rounded-2xl bg-white/5 flex items-center justify-center cursor-pointer transform transition-all hover:scale-110 border border-white/10 hover:border-white/20">
                    <platform.icon
                      className={`h-7 w-7 ${hoveredPlatform === platform.name ? platform.color : "text-white/40"} transition-colors`}
                    />
                  </div>
                  <AnimatePresence>
                    {hoveredPlatform === platform.name && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 10 }}
                        className="absolute -top-10 left-1/2 -translate-x-1/2 bg-white/[0.06] px-3 py-1 rounded-lg text-xs whitespace-nowrap border border-white/10"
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

      <motion.footer
        className="relative z-10 p-6 text-center"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.5 }}
      >
        <p className="text-sm text-white/30">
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

  useEffect(() => {
    const electronAPI =
      typeof window !== "undefined" ? (window as any).electronAPI : null;
    if (electronAPI?.isElectron?.()) {
      setIsElectron(true);
    }
  }, []);

  return isElectron ? <DesktopLandingPage /> : <WebLandingPage />;
}
