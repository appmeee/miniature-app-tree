'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  Download,
  Menu,
  X,
  Apple,
  ExternalLink,
  Sparkles,
  Settings2,
  Check,
  Bot,
  Brain,
} from 'lucide-react';
import {
  PrioritizationIcon,
  StyleMatchIcon,
  TimeReclaimedIcon,
  PrivacyShieldIcon,
  SummaryIcon,
  PlatformHubIcon,
} from '@/components/icons/landing-icons';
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

// AI Control levels
const controlLevels = [
  {
    level: 'Observe',
    description: 'AI reads and prioritizes',
    icon: Brain,
    features: ['Smart prioritization', 'Thread summaries', 'Sender insights'],
  },
  {
    level: 'Suggest',
    description: 'AI drafts, you approve',
    icon: Sparkles,
    features: ['Smart reply drafts', 'Tone matching', 'Context-aware responses'],
  },
  {
    level: 'Delegate',
    description: 'AI handles routine messages',
    icon: Bot,
    features: ['Auto-respond to routine', 'Schedule management', 'Follow-up automation'],
  },
];

// Web Landing Page - AI-first messaging
function WebLandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeControlLevel, setActiveControlLevel] = useState(1);

  // Cycle through control levels for demo
  useEffect(() => {
    const interval = setInterval(() => {
      setActiveControlLevel((prev) => (prev + 1) % 3);
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-100 via-cyan-50 to-white dark:from-[#0a1a1a] dark:via-[#0d1515] dark:to-[#0a1212] text-slate-900 dark:text-white">
      {/* Subtle grid pattern overlay */}
      <div
        className="fixed inset-0 pointer-events-none opacity-[0.015] dark:opacity-[0.03]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%2314b8a6' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
        }}
      />

      {/* Navigation */}
      <nav className="fixed w-full z-50 bg-white/80 dark:bg-[#0a0f0f]/90 backdrop-blur-md border-b border-slate-200/50 dark:border-white/5">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <Link href="/" className="flex items-center gap-3">
                <AppMeeeIcon size={32} />
                <span className="font-bold text-xl tracking-tight">AppMeee</span>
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
            className="md:hidden bg-white dark:bg-[#0a0f0f] border-b border-slate-200 dark:border-white/5 px-4 py-4"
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
        {/* Hero Section - AI First */}
        <section className="min-h-screen flex items-center justify-center pt-16 pb-24 px-4 relative overflow-hidden">
          {/* Animated neural network background */}
          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[800px] h-[800px] bg-gradient-to-r from-teal-500/10 via-cyan-500/5 to-emerald-500/10 rounded-full blur-[120px] animate-pulse" />
            <div className="absolute top-1/3 right-1/4 w-[300px] h-[300px] bg-teal-400/10 rounded-full blur-[80px] animate-pulse delay-1000" />
            <div className="absolute bottom-1/4 left-1/4 w-[400px] h-[400px] bg-cyan-400/8 rounded-full blur-[100px] animate-pulse delay-500" />
          </div>

          <div className="max-w-5xl mx-auto text-center relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
            >
              {/* AI Badge */}
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.2 }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-teal-500/10 dark:bg-teal-500/20 border border-teal-500/20 mb-8"
              >
                <Brain className="h-4 w-4 text-teal-500" />
                <span className="text-sm font-medium text-teal-700 dark:text-teal-300">AI-Powered Communication</span>
              </motion.div>

              <h1 className="text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight mb-6 leading-[1.1]">
                Your AI handles
                <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-500 via-cyan-500 to-emerald-500 dark:from-teal-400 dark:via-cyan-400 dark:to-emerald-400">
                  the messages
                </span>
                <br />
                <span className="text-slate-400 dark:text-gray-500 text-4xl sm:text-5xl lg:text-6xl">You handle what matters.</span>
              </h1>

              <p className="text-xl text-slate-600 dark:text-gray-400 max-w-2xl mx-auto mb-10 leading-relaxed">
                An AI assistant that reads, prioritizes, and responds to your messages across every platform.
                Take back hours of your day.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16">
                <Link href="/auth/signup">
                  <Button size="lg" className="bg-gradient-to-r from-teal-500 to-cyan-500 hover:from-teal-600 hover:to-cyan-600 text-white border-0 text-lg px-8 py-6 gap-2 shadow-lg shadow-teal-500/25 hover:shadow-xl hover:shadow-teal-500/30 transition-all">
                    <Sparkles className="h-5 w-5" />
                    Start Free Trial
                  </Button>
                </Link>
                <Link href="/download">
                  <Button size="lg" className="bg-white dark:bg-gray-900/80 border-2 border-slate-200 dark:border-gray-700 text-slate-700 dark:text-white hover:bg-slate-50 dark:hover:bg-gray-800 hover:border-slate-300 dark:hover:border-gray-600 text-lg px-8 py-6 gap-2">
                    <Download className="h-5 w-5" />
                    Download App
                  </Button>
                </Link>
              </div>

              {/* Stats Row */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="flex flex-wrap items-center justify-center gap-8 sm:gap-12 mb-12"
              >
                {[
                  { value: '3hrs', label: 'saved daily' },
                  { value: '6+', label: 'platforms unified' },
                  { value: '90%', label: 'messages auto-handled' },
                ].map((stat) => (
                  <div key={stat.label} className="text-center">
                    <div className="text-3xl sm:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-teal-500 to-cyan-500">
                      {stat.value}
                    </div>
                    <div className="text-sm text-slate-500 dark:text-gray-500">{stat.label}</div>
                  </div>
                ))}
              </motion.div>

              {/* Platform pills */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.6 }}
                className="flex flex-wrap items-center justify-center gap-3"
              >
                <span className="text-sm text-slate-500 dark:text-gray-500 mr-2">Works with:</span>
                {platforms.map((platform, i) => (
                  <motion.div
                    key={platform.name}
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.7 + i * 0.05 }}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 hover:border-teal-500/30 transition-colors"
                  >
                    <platform.icon className={`h-4 w-4 ${platform.color}`} />
                    <span className="text-sm text-slate-600 dark:text-gray-400">{platform.name}</span>
                  </motion.div>
                ))}
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* AI Control Levels Section */}
        <section className="py-24 px-4 relative">
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-teal-500/[0.02] to-transparent dark:via-teal-500/[0.03]" />

          <div className="max-w-6xl mx-auto relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-center mb-16"
            >
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-500/10 border border-teal-500/20 mb-4">
                <Settings2 className="h-4 w-4 text-teal-500" />
                <span className="text-sm font-medium text-teal-600 dark:text-teal-400">You&apos;re Always in Control</span>
              </div>
              <h2 className="text-4xl sm:text-5xl font-bold mb-4">Choose Your Level of AI Assistance</h2>
              <p className="text-slate-600 dark:text-gray-400 text-lg max-w-2xl mx-auto">
                From passive observer to active delegate. Dial up or down based on your comfort and needs.
              </p>
            </motion.div>

            {/* Control Level Cards */}
            <div className="grid md:grid-cols-3 gap-6 mb-12">
              {controlLevels.map((level, i) => (
                <motion.div
                  key={level.level}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.1 }}
                  className={`relative p-8 rounded-2xl border transition-all duration-500 cursor-pointer group
                    ${activeControlLevel === i
                      ? 'bg-gradient-to-br from-teal-500/10 to-cyan-500/5 border-teal-500/40 shadow-lg shadow-teal-500/10'
                      : 'bg-white dark:bg-white/5 border-slate-200 dark:border-white/10 hover:border-teal-500/30'
                    }`}
                  onClick={() => setActiveControlLevel(i)}
                >
                  {/* Active indicator */}
                  {activeControlLevel === i && (
                    <motion.div
                      layoutId="activeControl"
                      className="absolute inset-0 rounded-2xl border-2 border-teal-500/50"
                      transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                    />
                  )}

                  <div className={`w-14 h-14 rounded-xl flex items-center justify-center mb-6 transition-all
                    ${activeControlLevel === i
                      ? 'bg-gradient-to-br from-teal-500 to-cyan-500'
                      : 'bg-slate-100 dark:bg-white/10 group-hover:bg-teal-500/20'
                    }`}
                  >
                    <level.icon className={`h-7 w-7 ${activeControlLevel === i ? 'text-white' : 'text-slate-500 dark:text-gray-400'}`} />
                  </div>

                  <div className="flex items-center gap-3 mb-2">
                    <span className={`text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded
                      ${activeControlLevel === i
                        ? 'bg-teal-500/20 text-teal-600 dark:text-teal-400'
                        : 'bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-gray-500'
                      }`}
                    >
                      Level {i + 1}
                    </span>
                  </div>

                  <h3 className="text-2xl font-bold mb-2">{level.level}</h3>
                  <p className="text-slate-600 dark:text-gray-400 mb-6">{level.description}</p>

                  <ul className="space-y-2">
                    {level.features.map((feature) => (
                      <li key={feature} className="flex items-center gap-2 text-sm text-slate-600 dark:text-gray-400">
                        <Check className={`h-4 w-4 ${activeControlLevel === i ? 'text-teal-500' : 'text-slate-400 dark:text-gray-500'}`} />
                        {feature}
                      </li>
                    ))}
                  </ul>
                </motion.div>
              ))}
            </div>

            {/* Control slider visual */}
            <motion.div
              initial={{ opacity: 0 }}
              whileInView={{ opacity: 1 }}
              viewport={{ once: true }}
              className="max-w-md mx-auto"
            >
              <div className="flex items-center justify-between mb-2 text-sm">
                <span className="text-slate-500 dark:text-gray-500">Manual</span>
                <span className="text-slate-500 dark:text-gray-500">Autonomous</span>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-white/10 relative overflow-hidden">
                <motion.div
                  className="absolute inset-y-0 left-0 bg-gradient-to-r from-teal-500 to-cyan-500 rounded-full"
                  animate={{ width: `${(activeControlLevel + 1) * 33.33}%` }}
                  transition={{ type: "spring", bounce: 0.2 }}
                />
              </div>
            </motion.div>
          </div>
        </section>

        {/* How It Works */}
        <section className="py-24 px-4">
          <div className="max-w-6xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-center mb-16"
            >
              <h2 className="text-4xl sm:text-5xl font-bold mb-4">AI That Actually Works</h2>
              <p className="text-slate-600 dark:text-gray-400 text-lg max-w-2xl mx-auto">
                Not another chatbot. A genuine communication assistant that understands context,
                learns your style, and takes action.
              </p>
            </motion.div>

            {/* Feature Grid */}
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[
                {
                  icon: PrioritizationIcon,
                  title: 'Intelligent Prioritization',
                  description: 'AI understands urgency, importance, and your relationships. Critical messages surface instantly.',
                  gradient: 'from-violet-500 to-purple-500'
                },
                {
                  icon: StyleMatchIcon,
                  title: 'Style-Matched Replies',
                  description: 'Drafts that sound like you. Professional for work, casual for friends. Learns your voice.',
                  gradient: 'from-teal-500 to-cyan-500'
                },
                {
                  icon: TimeReclaimedIcon,
                  title: 'Time Reclaimed',
                  description: 'Auto-handle routine messages. Snooze what can wait. Focus on what truly needs you.',
                  gradient: 'from-amber-500 to-orange-500'
                },
                {
                  icon: PrivacyShieldIcon,
                  title: 'Privacy First',
                  description: 'End-to-end encryption on Matrix protocol. Your messages, your data. We never read them.',
                  gradient: 'from-emerald-500 to-teal-500'
                },
                {
                  icon: SummaryIcon,
                  title: 'Instant Summaries',
                  description: 'Missed a 200-message thread? Get the key points in seconds. Never scroll through noise.',
                  gradient: 'from-pink-500 to-rose-500'
                },
                {
                  icon: PlatformHubIcon,
                  title: 'Every Platform',
                  description: 'Discord, Slack, Gmail, iMessage, WhatsApp, Signal. One AI assistant across all of them.',
                  gradient: 'from-cyan-500 to-blue-500'
                }
              ].map((feature, i) => (
                <motion.div
                  key={feature.title}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.05 }}
                  className="group p-6 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/5 hover:border-teal-500/30 transition-all hover:shadow-lg dark:hover:bg-white/[0.07]"
                >
                  <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${feature.gradient} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                    <feature.icon className="h-6 w-6 text-white" />
                  </div>
                  <h3 className="text-xl font-semibold mb-2">{feature.title}</h3>
                  <p className="text-slate-600 dark:text-gray-400 leading-relaxed">{feature.description}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* Unified Inbox as Feature */}
        <section className="py-24 px-4 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-teal-500/5 to-cyan-500/5 dark:from-teal-500/10 dark:to-cyan-500/5" />

          <div className="max-w-6xl mx-auto relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="grid md:grid-cols-2 gap-12 items-center"
            >
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/50 dark:bg-white/10 border border-slate-200 dark:border-white/10 mb-4">
                  <span className="text-sm font-medium text-slate-600 dark:text-gray-400">The Foundation</span>
                </div>
                <h2 className="text-4xl font-bold mb-6">One Inbox. Six Platforms. Zero Switching.</h2>
                <p className="text-slate-600 dark:text-gray-300 text-lg leading-relaxed mb-8">
                  Before AI can help, it needs access. AppMeee bridges your conversations from Discord, Slack,
                  Gmail, iMessage, WhatsApp, and Signal into a single unified interface.
                </p>
                <div className="flex flex-wrap gap-3">
                  {platforms.map((p) => (
                    <div key={p.name} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10">
                      <p.icon className={`h-5 w-5 ${p.color}`} />
                      <span className="text-sm font-medium text-slate-700 dark:text-gray-300">{p.name}</span>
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
                  <div className="relative w-48 h-48 rounded-full bg-slate-50 dark:bg-slate-900 flex items-center justify-center shadow-xl">
                    <div className="absolute inset-1 rounded-full bg-gradient-to-br from-teal-500/20 to-cyan-500/10" />
                    <div className="relative text-6xl font-bold text-teal-500 dark:text-teal-400">6→1</div>
                  </div>
                  <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 text-sm text-slate-500 dark:text-gray-500 whitespace-nowrap">apps consolidated</div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* CTA Section */}
        <section className="py-24 px-4">
          <div className="max-w-4xl mx-auto">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              className="text-center p-12 rounded-3xl bg-gradient-to-br from-teal-500 to-cyan-600 relative overflow-hidden"
            >
              {/* Background pattern */}
              <div className="absolute inset-0 opacity-10">
                <div className="absolute top-0 left-0 w-40 h-40 bg-white rounded-full blur-3xl" />
                <div className="absolute bottom-0 right-0 w-60 h-60 bg-white rounded-full blur-3xl" />
              </div>

              <div className="relative z-10">
                <h2 className="text-4xl sm:text-5xl font-bold text-white mb-4">
                  Delegate Your Inbox
                </h2>
                <p className="text-teal-100 text-lg mb-8 max-w-xl mx-auto">
                  Stop drowning in messages. Let AI handle the noise so you can focus on what matters.
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                  <Link href="/auth/signup">
                    <Button size="lg" className="bg-white text-teal-600 hover:bg-teal-50 text-lg px-8 py-6 gap-2 shadow-lg">
                      <Sparkles className="h-5 w-5" />
                      Get Started Free
                    </Button>
                  </Link>
                  <Link href="/download">
                    <Button size="lg" className="bg-transparent border-2 border-white/50 text-white hover:bg-white/10 hover:border-white text-lg px-8 py-6 gap-2">
                      <Apple className="h-5 w-5" />
                      Download for macOS
                    </Button>
                  </Link>
                </div>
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
              <span className="text-xs text-slate-400 dark:text-gray-600 ml-2">AI Communication Assistant</span>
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

// Desktop/Electron Landing Page - AI-focused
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
          {/* AI Badge */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.2 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-teal-500/20 border border-teal-500/30 mb-8"
          >
            <Brain className="h-4 w-4 text-teal-400" />
            <span className="text-sm font-medium text-teal-300">AI Communication Assistant</span>
          </motion.div>

          <motion.h1
            className="text-5xl md:text-6xl font-bold mb-6 bg-gradient-to-r from-teal-300 via-cyan-300 to-emerald-300 bg-clip-text text-transparent"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            Your AI Handles
            <br />
            The Messages
          </motion.h1>

          <motion.p
            className="text-gray-400 text-xl mb-12 leading-relaxed"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.5 }}
          >
            An intelligent assistant that reads, prioritizes, and responds across all your platforms.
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
            <p className="text-sm text-gray-500 mb-6 uppercase tracking-wider">Connect your platforms</p>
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
      <div className="min-h-screen bg-slate-50 dark:bg-[#0a0f0f] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return isElectron ? <DesktopLandingPage /> : <WebLandingPage />;
}
