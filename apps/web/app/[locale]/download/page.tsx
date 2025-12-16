'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  MessageSquare,
  ArrowLeft,
  Apple,
  Monitor,
  CheckCircle2,
  Download,
  X,
  Clock
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion, AnimatePresence } from 'framer-motion';

const features = [
  'Native iMessage integration',
  'End-to-end encryption via Matrix',
  'Discord, Slack, Gmail bridges',
  'AI-powered smart replies',
  'Offline message sync',
  'System tray quick access'
];

export default function DownloadPage() {
  const [showComingSoon, setShowComingSoon] = useState(false);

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
            Download AppMeee
          </h1>
          <p className="text-xl text-slate-600 dark:text-gray-400 mb-12 max-w-xl mx-auto">
            The best way to use AppMeee. Native performance with iMessage integration.
          </p>

          {/* Download Button */}
          <div className="mb-12">
            <Button
              size="lg"
              onClick={() => setShowComingSoon(true)}
              className="bg-slate-900 dark:bg-white text-white dark:text-black hover:bg-slate-800 dark:hover:bg-gray-100 text-lg px-10 py-7 gap-3 shadow-xl"
            >
              <Apple className="h-7 w-7" />
              Download for macOS
            </Button>

            <div className="mt-4 flex items-center justify-center gap-4 text-sm text-slate-500 dark:text-gray-500">
              <span className="flex items-center gap-1">
                <Monitor className="h-4 w-4" />
                macOS 12+
              </span>
              <span>|</span>
              <span>Apple Silicon</span>
              <span>|</span>
              <span>v0.1.0-alpha</span>
            </div>
          </div>

          {/* Coming Soon Modal */}
          <AnimatePresence>
            {showComingSoon && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
                onClick={() => setShowComingSoon(false)}
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 20 }}
                  onClick={(e) => e.stopPropagation()}
                  className="relative bg-white dark:bg-gray-900 rounded-2xl p-8 max-w-md w-full shadow-2xl border border-slate-200 dark:border-gray-800"
                >
                  <button
                    onClick={() => setShowComingSoon(false)}
                    className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 dark:hover:text-gray-300"
                  >
                    <X className="h-5 w-5" />
                  </button>

                  <div className="text-center">
                    <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-amber-100 dark:bg-amber-900/30 flex items-center justify-center">
                      <Clock className="h-8 w-8 text-amber-600 dark:text-amber-400" />
                    </div>

                    <h3 className="text-2xl font-bold mb-3 text-slate-900 dark:text-white">
                      Coming Soon
                    </h3>

                    <p className="text-slate-600 dark:text-gray-400 mb-6">
                      The desktop app is ready, but we&apos;re still setting up the server infrastructure. Check back soon!
                    </p>

                    <div className="space-y-3">
                      <Link href="/auth/signup" className="block">
                        <Button className="w-full bg-teal-600 hover:bg-teal-700 text-white">
                          Try Web Version Instead
                        </Button>
                      </Link>

                      <Button
                        variant="outline"
                        onClick={() => setShowComingSoon(false)}
                        className="w-full"
                      >
                        Close
                      </Button>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Features */}
          <div className="max-w-md mx-auto">
            <h2 className="text-lg font-semibold mb-6 text-slate-700 dark:text-gray-300">What&apos;s included</h2>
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

          {/* Alternative */}
          <div className="mt-16 pt-8 border-t border-slate-200 dark:border-white/10">
            <p className="text-slate-500 dark:text-gray-500 mb-4">Don&apos;t want to download?</p>
            <Link href="/auth/signup">
              <Button className="bg-white dark:bg-gray-800 border border-teal-500/50 text-teal-600 dark:text-teal-400 hover:bg-slate-50 dark:hover:bg-gray-700 hover:text-teal-700 dark:hover:text-teal-300 gap-2">
                <Download className="h-4 w-4" />
                Try Web Version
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
