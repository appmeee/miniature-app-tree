'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Menu, X, Download, ExternalLink } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { AppLogo as AppMeeeIcon } from '@/components/icons/app-logo';

// New Starlight Components
import { StarLightHero } from '@/components/landing/hero-section';
import { StarLightBento } from '@/components/landing/bento-grid';
import { StarLightTrust } from '@/components/landing/trust-section';

// Reusing Desktop Logic
import { useEffect } from 'react';

// Desktop/Electron Landing Page - AI-focused (Keep existing logic, just cleaner import if needed)
// For this full replacement, we'll inline the Desktop check logic wrapper at the bottom.

function WebLandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
                AppMeee
              </span>
            </Link>

            {/* Desktop Nav */}
            <div className="hidden md:flex items-center gap-8">
              <Link href="/status" className="text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors">
                Status
              </Link>
              <Link href="https://github.com/appmeee" className="text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors">
                GitHub
              </Link>
              <div className="h-4 w-px bg-slate-200 dark:bg-white/10" />
              <Link href="/auth/signin">
                <Button variant="ghost" className="text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 hover:text-slate-900 dark:hover:text-white">
                  Sign In
                </Button>
              </Link>
              <Link href="/download">
                <Button className="bg-slate-900 dark:bg-white text-white dark:text-slate-950 hover:bg-slate-800 dark:hover:bg-slate-200 font-semibold border-0">
                  <Download className="w-4 h-4 mr-2" />
                  Download
                </Button>
              </Link>
            </div>

            {/* Mobile Menu Button */}
            <div className="md:hidden">
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="p-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
              >
                {mobileMenuOpen ? <X /> : <Menu />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Nav Dropdown */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="md:hidden bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-white/5 overflow-hidden"
            >
              <div className="px-4 py-6 space-y-4">
                <Link href="/status" className="block text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white py-2">Status</Link>
                <Link href="/auth/signin" className="block text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white py-2">Sign In</Link>
                <Link href="/download">
                  <Button className="w-full bg-teal-600 dark:bg-teal-500 text-white dark:text-slate-950 hover:bg-teal-500 dark:hover:bg-teal-400 mt-4">
                    Download App
                  </Button>
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>

      <main>
        <StarLightHero />
        <StarLightBento />
        <StarLightTrust />
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-white/5 bg-slate-50 dark:bg-slate-950 py-12 px-4 transition-colors duration-300">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="flex items-center gap-2">
            <AppMeeeIcon size="sm" className="text-slate-600" />
            <span className="text-sm text-slate-500">
              &copy; {new Date().getFullYear()} AppMeee Inc.
            </span>
          </div>

          <div className="flex gap-6 text-sm text-slate-500">
            <Link href="/privacy" className="hover:text-slate-900 dark:hover:text-white transition-colors">Privacy</Link>
            <Link href="/terms" className="hover:text-slate-900 dark:hover:text-white transition-colors">Terms</Link>
            <a href="https://github.com/appmeee" className="hover:text-slate-900 dark:hover:text-white transition-colors flex items-center gap-1">
              GitHub <ExternalLink className="w-3 h-3" />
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
  // Simple pass-through or specific desktop layout if different
  // For now, re-using the new Starlight layout as it's superior
  return <WebLandingPage />;
}

export default function LandingPage() {
  const [isElectron, setIsElectron] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check if running in Electron
    const electronAPI = typeof window !== 'undefined' ? (window as any).electronAPI : null;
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
