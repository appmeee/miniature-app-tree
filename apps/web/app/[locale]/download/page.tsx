'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  MessageSquare,
  ArrowLeft,
  Apple,
  CheckCircle2,
  Loader2,
  Mail,
  Sparkles,
  Users,
  Bell
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';

const features = [
  'Native iMessage integration',
  'End-to-end encryption via Matrix',
  'Discord, Slack, Gmail bridges',
  'AI-powered smart replies',
  'Offline message sync',
  'System tray quick access'
];

export default function DownloadPage() {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [error, setError] = useState('');
  const [position, setPosition] = useState<number | null>(null);

  const handleWaitlistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, name: name || undefined, source: 'download_page' }),
      });

      const data = await res.json();

      if (res.ok) {
        setIsSubmitted(true);
        setPosition(data.position || null);
      } else {
        setError(data.error || 'Something went wrong. Please try again.');
      }
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-100 via-cyan-50 to-white dark:from-[#0a0a0f] dark:via-[#0a0a0f] dark:to-[#0a0a0f] text-slate-900 dark:text-white">
      {/* Header */}
      <header className="border-b border-slate-200 dark:border-white/5">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 text-slate-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white transition-colors">
            <ArrowLeft className="h-4 w-4" />
            <span className="text-sm">Back to AppMeee</span>
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          {/* Icon */}
          <div className="w-24 h-24 mx-auto mb-8 rounded-3xl bg-gradient-to-br from-teal-500 to-cyan-500 flex items-center justify-center shadow-2xl shadow-teal-500/20">
            <MessageSquare className="h-12 w-12 text-white" />
          </div>

          <h1 className="text-4xl sm:text-5xl font-bold mb-4">
            AppMeee for Mac
          </h1>
          <p className="text-xl text-slate-600 dark:text-gray-400 mb-4 max-w-xl mx-auto">
            The unified inbox you&apos;ve been waiting for. Native performance with iMessage integration.
          </p>

          {/* Coming Soon Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-700 dark:text-amber-400 text-sm font-medium mb-12">
            <Sparkles className="h-4 w-4" />
            Coming Soon
          </div>

          {/* Waitlist Form */}
          <div className="max-w-md mx-auto mb-16">
            {!isSubmitted ? (
              <div className="p-8 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-lg">
                <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-teal-100 dark:bg-teal-500/20 flex items-center justify-center">
                  <Bell className="h-8 w-8 text-teal-600 dark:text-teal-400" />
                </div>
                <h2 className="text-xl font-semibold mb-2 text-slate-800 dark:text-gray-200">
                  Join the Waitlist
                </h2>
                <p className="text-sm text-slate-500 dark:text-gray-500 mb-6">
                  Be the first to know when AppMeee for Mac is ready. Early access for waitlist members.
                </p>

                <form onSubmit={handleWaitlistSubmit} className="space-y-4">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="your@email.com"
                    required
                    className="w-full px-4 py-3 rounded-lg bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                  />
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name (optional)"
                    className="w-full px-4 py-3 rounded-lg bg-slate-50 dark:bg-black/30 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                  />
                  {error && (
                    <p className="text-sm text-red-500">{error}</p>
                  )}
                  <Button
                    type="submit"
                    disabled={isSubmitting || !email.trim()}
                    className="w-full bg-teal-600 hover:bg-teal-700 text-white py-3 disabled:opacity-50"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        Joining...
                      </>
                    ) : (
                      <>
                        <Mail className="h-4 w-4 mr-2" />
                        Join Waitlist
                      </>
                    )}
                  </Button>
                </form>

                <p className="mt-4 text-xs text-slate-400 dark:text-gray-600">
                  We&apos;ll only email you about AppMeee updates. No spam, ever.
                </p>
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-8 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-lg"
              >
                <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-emerald-100 dark:bg-emerald-500/20 flex items-center justify-center">
                  <CheckCircle2 className="h-8 w-8 text-emerald-600 dark:text-emerald-400" />
                </div>
                <h2 className="text-xl font-semibold mb-2 text-slate-800 dark:text-gray-200">
                  You&apos;re on the list!
                </h2>
                <p className="text-sm text-slate-500 dark:text-gray-500 mb-4">
                  Thanks for your interest in AppMeee. We&apos;ll notify you as soon as we&apos;re ready to launch.
                </p>
                {position && (
                  <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-teal-100 dark:bg-teal-500/20 text-teal-700 dark:text-teal-400 text-sm font-medium">
                    <Users className="h-4 w-4" />
                    #{position} on the waitlist
                  </div>
                )}
              </motion.div>
            )}
          </div>

          {/* Platform Badge */}
          <div className="flex items-center justify-center gap-4 text-sm text-slate-500 dark:text-gray-500 mb-12">
            <span className="flex items-center gap-2">
              <Apple className="h-5 w-5" />
              macOS 12+
            </span>
            <span>•</span>
            <span>Apple Silicon & Intel</span>
          </div>

          {/* Features */}
          <div className="max-w-md mx-auto">
            <h2 className="text-lg font-semibold mb-6 text-slate-700 dark:text-gray-300">What&apos;s coming</h2>
            <div className="grid gap-3 text-left">
              {features.map((feature, i) => (
                <motion.div
                  key={feature}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 + i * 0.05 }}
                  className="flex items-center gap-3 p-3 rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-transparent"
                >
                  <CheckCircle2 className="h-5 w-5 text-emerald-500 dark:text-emerald-400 flex-shrink-0" />
                  <span className="text-slate-700 dark:text-gray-300">{feature}</span>
                </motion.div>
              ))}
            </div>
          </div>

          {/* Web Version CTA */}
          <div className="mt-16 pt-8 border-t border-slate-200 dark:border-white/10">
            <p className="text-slate-500 dark:text-gray-500 mb-4">Can&apos;t wait?</p>
            <Link href="/auth/signup">
              <Button className="bg-white dark:bg-gray-800 border border-teal-500/50 text-teal-600 dark:text-teal-400 hover:bg-slate-50 dark:hover:bg-gray-700 hover:text-teal-700 dark:hover:text-teal-300 gap-2">
                Try the Web Version
              </Button>
            </Link>
          </div>
        </motion.div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-white/5 py-8 mt-12">
        <div className="max-w-4xl mx-auto px-4 text-center text-sm text-slate-500 dark:text-gray-600">
          <p>&copy; {new Date().getFullYear()} AppMeee. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
