'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  Download,
  ChevronRight,
  Menu,
  X,
  Shield,
  Zap,
  Smartphone,
  Monitor,
  Apple,
  ExternalLink
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  GmailIcon,
  SlackIcon,
  DiscordIcon,
  IMessageIcon,
  WhatsAppIcon,
  SignalIcon,
  AppMeeeIcon,
} from '@/components/icons/channel-icons';
import { AppLogo } from '@/components/icons/app-logo';

// Platform icons for the supported networks
const platforms = [
  { name: 'Discord', icon: DiscordIcon, color: 'text-indigo-500 dark:text-indigo-400' },
  { name: 'Slack', icon: SlackIcon, color: 'text-purple-500 dark:text-purple-400' },
  { name: 'Gmail', icon: GmailIcon, color: 'text-red-500 dark:text-red-400' },
  { name: 'iMessage', icon: IMessageIcon, color: 'text-green-500 dark:text-green-400' },
  { name: 'WhatsApp', icon: WhatsAppIcon, color: 'text-emerald-500 dark:text-emerald-400' },
  { name: 'Signal', icon: SignalIcon, color: 'text-blue-500 dark:text-blue-300' },
];

// Web Landing Page - Supports light and dark themes
function WebLandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-100 via-cyan-50 to-white dark:from-[#0a1a1a] dark:via-[#0d1515] dark:to-[#0a1212] text-slate-900 dark:text-white">
      {/* Navigation */}
      <nav className="fixed w-full z-50 bg-white/80 dark:bg-[#0a1a1a]/90 backdrop-blur-md border-b border-teal-100 dark:border-white/5">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <Link href="/" className="flex items-center gap-3">
                <AppMeeeIcon size={32} />
                <span className="font-bold text-xl">AppMeee</span>
              </Link>
            </div>

            {/* Desktop Nav */}
            <div className="hidden md:flex items-center gap-6">
              <Link href="/status" className="text-slate-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white transition-colors text-sm">
                Status
              </Link>
              <Link href="https://github.com/appmeee" className="text-slate-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white transition-colors text-sm">
                GitHub
              </Link>
              <Link href="/auth/signin">
                <Button size="sm" className="bg-transparent text-slate-600 dark:text-gray-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 border-0">
                  Sign In
                </Button>
              </Link>
              <Link href="/download">
                <Button size="sm" className="bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-600 hover:to-cyan-600 text-white border-0">
                  <Download className="h-4 w-4 mr-2" />
                  Download
                </Button>
              </Link>
            </div>

            {/* Mobile menu button */}
            <div className="md:hidden flex items-center">
              <button
                type="button"
                className="text-slate-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white p-2"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              >
                {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Nav */}
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="md:hidden bg-white dark:bg-[#0a1a1a] border-b border-slate-200 dark:border-white/5 px-4 py-4"
          >
            <div className="flex flex-col gap-3">
              <Link href="/status" className="text-slate-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white py-2">Status</Link>
              <Link href="/auth/signin" className="text-slate-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white py-2">Sign In</Link>
              <Link href="/download">
                <Button className="w-full bg-gradient-to-r from-teal-500 to-cyan-500 text-white">
                  <Download className="h-4 w-4 mr-2" />
                  Download
                </Button>
              </Link>
            </div>
          </motion.div>
        )}
      </nav>

      <main>
        {/* Hero Section */}
        <section className="min-h-screen flex items-center justify-center pt-16 pb-24 px-4 relative overflow-hidden">
          {/* Soft ambient glow */}
          <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[1000px] h-[600px] bg-teal-500/10 dark:bg-teal-500/8 rounded-full blur-[150px]" />

          <div className="max-w-4xl mx-auto text-center relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              <h1 className="text-5xl sm:text-7xl font-bold tracking-tight mb-6">
                One inbox for
                <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-500 to-cyan-500 dark:from-teal-400 dark:to-cyan-400">
                  all your chats
                </span>
              </h1>
              <p className="text-xl text-slate-600 dark:text-gray-400 max-w-2xl mx-auto mb-10">
                Connect Discord, Slack, Gmail, iMessage, and more. All your conversations
                in one beautiful, unified inbox.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16">
                <Link href="/download">
                  <Button size="lg" className="bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-600 hover:to-cyan-600 text-white border-0 text-lg px-8 py-6 gap-2">
                    <Download className="h-5 w-5" />
                    Download for macOS
                  </Button>
                </Link>
                <Link href="/auth/signup">
                  <Button size="lg" className="bg-white dark:bg-gray-900/80 border-2 border-teal-500/50 text-teal-600 dark:text-white hover:bg-slate-50 dark:hover:bg-gray-800 hover:border-teal-500 text-lg px-8 py-6 gap-2">
                    Try Web Version
                    <ChevronRight className="h-5 w-5" />
                  </Button>
                </Link>
              </div>

              {/* Platform icons */}
              <div className="flex flex-wrap items-center justify-center gap-6">
                {platforms.map((platform) => (
                  <motion.div
                    key={platform.name}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.3 + platforms.indexOf(platform) * 0.05 }}
                    className="flex flex-col items-center gap-2"
                  >
                    <div className="w-12 h-12 rounded-xl bg-slate-100 dark:bg-white/5 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-white/10 transition-colors">
                      <platform.icon className={`h-6 w-6 ${platform.color}`} />
                    </div>
                    <span className="text-xs text-slate-500 dark:text-gray-500">{platform.name}</span>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </div>
        </section>

        {/* Features Section */}
        <section className="py-24 px-4">
          <div className="max-w-6xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-center mb-16"
            >
              <h2 className="text-4xl font-bold mb-4">Stop App Switching. Start Living.</h2>
              <p className="text-slate-600 dark:text-gray-400 text-lg max-w-2xl mx-auto">
                Your team uses Slack. Your friends use Discord. Your family texts on iMessage.
                You shouldn&apos;t need 6 apps open to stay connected.
              </p>
            </motion.div>

            {/* Main Value Prop */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="mb-16 p-8 rounded-3xl bg-gradient-to-br from-teal-500/10 to-cyan-500/5 border border-teal-500/20"
            >
              <div className="grid md:grid-cols-2 gap-8 items-center">
                <div>
                  <h3 className="text-3xl font-bold mb-4">One Inbox. Every Platform.</h3>
                  <p className="text-slate-600 dark:text-gray-300 text-lg leading-relaxed mb-6">
                    AppMeee bridges your conversations from Discord, Slack, Gmail, iMessage, WhatsApp, and Signal
                    into a single, beautiful inbox. Reply from anywhere. Miss nothing.
                  </p>
                  <div className="flex flex-wrap gap-3">
                    {platforms.map((p) => (
                      <div key={p.name} className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-white/5 border border-slate-200 dark:border-white/10">
                        <p.icon className={`h-4 w-4 ${p.color}`} />
                        <span className="text-sm text-slate-700 dark:text-gray-300">{p.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="hidden md:flex items-center justify-center">
                  <div className="relative">
                    {/* Spinning border ring */}
                    <div className="absolute inset-0 w-52 h-52 -m-2 rounded-full animate-spin-slow">
                      <div className="w-full h-full rounded-full bg-gradient-to-r from-teal-500 via-transparent to-cyan-500 opacity-60" />
                    </div>
                    {/* Inner circle */}
                    <div className="relative w-48 h-48 rounded-full bg-slate-900 dark:bg-slate-900 flex items-center justify-center">
                      <div className="absolute inset-1 rounded-full bg-gradient-to-br from-teal-500/20 to-cyan-500/10" />
                      <div className="relative text-6xl font-bold text-teal-500 dark:text-teal-400">6→1</div>
                    </div>
                    <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 text-sm text-slate-500 dark:text-gray-500 whitespace-nowrap">apps consolidated</div>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Feature Grid */}
            <div className="grid md:grid-cols-3 gap-6">
              {[
                {
                  icon: Zap,
                  title: 'AI That Actually Helps',
                  description: 'Smart replies that match your tone. Priority inbox that surfaces what matters. Summaries for threads you missed.',
                  gradient: 'from-amber-500 to-orange-500'
                },
                {
                  icon: Shield,
                  title: 'Your Data, Your Control',
                  description: 'Built on Matrix protocol with end-to-end encryption. Your messages stay private. We never read them.',
                  gradient: 'from-emerald-500 to-teal-500'
                },
                {
                  icon: Smartphone,
                  title: 'iMessage on Mac',
                  description: 'Full iMessage integration with our desktop app. See and reply to all your texts alongside your other chats.',
                  gradient: 'from-teal-500 to-cyan-500'
                }
              ].map((feature, i) => (
                <motion.div
                  key={feature.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className="p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 hover:border-teal-500/30 transition-all hover:shadow-lg dark:hover:bg-white/[0.07]"
                >
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${feature.gradient} flex items-center justify-center mb-4`}>
                    <feature.icon className="h-6 w-6 text-white" />
                  </div>
                  <h3 className="text-xl font-semibold mb-2">{feature.title}</h3>
                  <p className="text-slate-600 dark:text-gray-400 leading-relaxed">{feature.description}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* Download Section */}
        <section className="py-24 px-4">
          <div className="max-w-4xl mx-auto text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
            >
              <h2 className="text-4xl font-bold mb-4">Available on macOS</h2>
              <p className="text-slate-600 dark:text-gray-400 text-lg mb-10">
                Download the desktop app for the best experience with native iMessage integration.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Link href="/download">
                  <Button size="lg" className="bg-slate-900 dark:bg-white text-white dark:text-black hover:bg-slate-800 dark:hover:bg-gray-100 text-lg px-8 py-6 gap-3">
                    <Apple className="h-6 w-6" />
                    Download for macOS
                  </Button>
                </Link>
              </div>

              <div className="mt-6 flex items-center justify-center gap-4 text-sm text-slate-500 dark:text-gray-500">
                <span className="flex items-center gap-1">
                  <Monitor className="h-4 w-4" />
                  macOS 12+
                </span>
                <span>|</span>
                <span>Apple Silicon & Intel</span>
              </div>
            </motion.div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-white/5 py-12 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-center gap-6">
            <div className="flex items-center gap-2">
              <AppMeeeIcon size={24} />
              <span className="font-semibold">AppMeee</span>
            </div>

            <div className="flex items-center gap-6 text-sm text-slate-500 dark:text-gray-500">
              <Link href="/status" className="hover:text-slate-900 dark:hover:text-white transition-colors">Status</Link>
              <Link href="/privacy" className="hover:text-slate-900 dark:hover:text-white transition-colors">Privacy</Link>
              <Link href="/terms" className="hover:text-slate-900 dark:hover:text-white transition-colors">Terms</Link>
              <a href="https://github.com/appmeee" className="hover:text-slate-900 dark:hover:text-white transition-colors flex items-center gap-1">
                GitHub <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <p className="text-sm text-slate-400 dark:text-gray-600">
              &copy; {new Date().getFullYear()} AppMeee
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

// Desktop/Electron Landing Page - Modern, sophisticated (keeps dark theme)
function DesktopLandingPage() {
  const [hoveredPlatform, setHoveredPlatform] = useState<string | null>(null);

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
          <Link href="/status" className="text-sm text-gray-400 hover:text-teal-400 transition-colors">
            Status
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
            Welcome to AppMeee
          </motion.h1>

          <motion.p
            className="text-gray-400 text-xl mb-12 leading-relaxed"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            Your unified messaging command center. Connect all your conversations in one beautiful, powerful inbox.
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
                Sign In
              </Button>
            </Link>
            <Link href="/auth/signup" className="block">
              <Button
                size="lg"
                variant="outline"
                className="w-full border-2 border-teal-400/50 bg-teal-500/10 hover:bg-teal-500/20 hover:border-teal-400/70 text-teal-100 text-lg py-6 backdrop-blur-sm"
              >
                Create Account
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
            <p className="text-sm text-gray-500 mb-6 uppercase tracking-wider">Connect your favorite platforms</p>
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
                    <platform.icon className={`h-7 w-7 ${hoveredPlatform === platform.name ? platform.color : 'text-gray-400'} transition-colors`} />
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
          &copy; {new Date().getFullYear()} AppMeee Desktop
        </p>
      </motion.footer>
    </div>
  );
}

// Main component that detects environment
export default function LandingPage() {
  const [isElectron, setIsElectron] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check if running in Electron
    const electronAPI = typeof window !== 'undefined' ? window.electronAPI : null;
    setIsElectron(electronAPI?.isElectron?.() ?? false);
    setIsLoading(false);
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-[#0a1a1a] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return isElectron ? <DesktopLandingPage /> : <WebLandingPage />;
}
