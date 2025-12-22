'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import {
  MessageSquare,
  ArrowLeft,
  Apple,
  Monitor,
  CheckCircle2,
  Download,
  Shield,
  Loader2,
  Lock
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';

// Download configuration
const DOWNLOAD_BASE_URL = 'https://downloads.appmeee.com';
const CURRENT_VERSION = '0.1.1-alpha';

interface VersionInfo {
  version: string;
  updated: string;
  files: {
    macos: {
      dmg: string;
      size: number;
      sha256?: string;
    };
    extension?: {
      zip: string;
      size: number;
      sha256?: string;
    };
  };
}

const features = [
  'Native iMessage integration',
  'End-to-end encryption via Matrix',
  'Discord, Slack, Gmail bridges',
  'AI-powered smart replies',
  'Offline message sync',
  'System tray quick access'
];

function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

export default function DownloadPage() {
  const [isDownloading, setIsDownloading] = useState<'desktop' | 'extension' | null>(null);
  const [versionInfo, setVersionInfo] = useState<VersionInfo | null>(null);
  const [accessCode, setAccessCode] = useState('');
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [codeError, setCodeError] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  // Check if already unlocked from stored token
  useEffect(() => {
    const token = localStorage.getItem('download-token');
    if (token) {
      // Verify token is still valid
      fetch(`/api/download/verify?token=${encodeURIComponent(token)}`)
        .then(res => res.ok && setIsUnlocked(true))
        .catch(() => localStorage.removeItem('download-token'));
    }
  }, []);

  // Fetch latest version info
  useEffect(() => {
    fetch(`${DOWNLOAD_BASE_URL}/desktop/version.json`)
      .then(res => res.ok ? res.json() : null)
      .then(data => data && setVersionInfo(data))
      .catch(() => {}); // Silently fail, use defaults
  }, []);

  const handleUnlock = async () => {
    setIsVerifying(true);
    setCodeError(false);

    try {
      const res = await fetch('/api/download/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: accessCode }),
      });

      if (res.ok) {
        const { token } = await res.json();
        localStorage.setItem('download-token', token);
        setIsUnlocked(true);
      } else {
        setCodeError(true);
      }
    } catch {
      setCodeError(true);
    } finally {
      setIsVerifying(false);
    }
  };

  const version = versionInfo?.version || CURRENT_VERSION;
  const desktopSize = versionInfo?.files?.macos?.size;
  const desktopSha256 = versionInfo?.files?.macos?.sha256;
  const extensionSize = versionInfo?.files?.extension?.size;
  const extensionSha256 = versionInfo?.files?.extension?.sha256;

  const handleDesktopDownload = () => {
    setIsDownloading('desktop');
    window.location.href = `${DOWNLOAD_BASE_URL}/desktop/AppMeee-latest.dmg`;
    setTimeout(() => setIsDownloading(null), 3000);
  };

  const handleExtensionDownload = () => {
    setIsDownloading('extension');
    window.location.href = `${DOWNLOAD_BASE_URL}/extension/AppMeee-Extension-latest.zip`;
    setTimeout(() => setIsDownloading(null), 3000);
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
            Download AppMeee
          </h1>
          <p className="text-xl text-slate-600 dark:text-gray-400 mb-12 max-w-xl mx-auto">
            The best way to use AppMeee. Native performance with iMessage integration.
          </p>

          {/* Access Gate */}
          {!isUnlocked ? (
            <div className="max-w-md mx-auto">
              <div className="p-8 rounded-2xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 shadow-lg">
                <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center">
                  <Lock className="h-8 w-8 text-slate-500 dark:text-gray-400" />
                </div>
                <h2 className="text-xl font-semibold mb-2 text-slate-800 dark:text-gray-200">
                  Alpha Access Required
                </h2>
                <p className="text-sm text-slate-500 dark:text-gray-500 mb-6">
                  AppMeee is currently in private alpha. Enter your access code to download.
                </p>
                <div className="space-y-4">
                  <input
                    type="text"
                    value={accessCode}
                    onChange={(e) => {
                      setAccessCode(e.target.value);
                      setCodeError(false);
                    }}
                    onKeyDown={(e) => e.key === 'Enter' && handleUnlock()}
                    placeholder="Enter access code"
                    className={`w-full px-4 py-3 rounded-lg bg-slate-50 dark:bg-black/30 border ${
                      codeError
                        ? 'border-red-500 dark:border-red-500'
                        : 'border-slate-200 dark:border-white/10'
                    } text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-gray-600 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent`}
                  />
                  {codeError && (
                    <p className="text-sm text-red-500">Invalid access code. Please try again.</p>
                  )}
                  <Button
                    onClick={handleUnlock}
                    disabled={isVerifying || !accessCode.trim()}
                    className="w-full bg-teal-600 hover:bg-teal-700 text-white py-3 disabled:opacity-50"
                  >
                    {isVerifying ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        Verifying...
                      </>
                    ) : (
                      'Unlock Downloads'
                    )}
                  </Button>
                </div>
                <p className="mt-6 text-xs text-slate-400 dark:text-gray-600">
                  Don&apos;t have a code? <a href="mailto:contact@appmeee.com" className="text-teal-600 dark:text-teal-400 hover:underline">Request access</a>
                </p>
              </div>
            </div>
          ) : (
            <>

          {/* Desktop Download */}
          <div className="mb-8">
            <h2 className="text-lg font-semibold mb-4 text-slate-700 dark:text-gray-300">Desktop App</h2>
            <Button
              size="lg"
              onClick={handleDesktopDownload}
              disabled={isDownloading === 'desktop'}
              className="bg-slate-900 dark:bg-white text-white dark:text-black hover:bg-slate-800 dark:hover:bg-gray-100 text-lg px-10 py-7 gap-3 shadow-xl disabled:opacity-70"
            >
              {isDownloading === 'desktop' ? (
                <>
                  <Loader2 className="h-7 w-7 animate-spin" />
                  Downloading...
                </>
              ) : (
                <>
                  <Apple className="h-7 w-7" />
                  Download for macOS
                </>
              )}
            </Button>

            <div className="mt-4 flex items-center justify-center gap-4 text-sm text-slate-500 dark:text-gray-500">
              <span className="flex items-center gap-1">
                <Monitor className="h-4 w-4" />
                macOS 12+
              </span>
              <span>|</span>
              <span>Apple Silicon</span>
              <span>|</span>
              <span>v{version}</span>
              {desktopSize && (
                <>
                  <span>|</span>
                  <span>{formatBytes(desktopSize)}</span>
                </>
              )}
            </div>
          </div>

          {/* Browser Extension Download */}
          <div className="mb-12">
            <h2 className="text-lg font-semibold mb-4 text-slate-700 dark:text-gray-300">Browser Extension</h2>
            <p className="text-sm text-slate-500 dark:text-gray-500 mb-4">
              Required for Slack &amp; Discord integration on web
            </p>
            <Button
              size="lg"
              variant="outline"
              onClick={handleExtensionDownload}
              disabled={isDownloading === 'extension'}
              className="text-lg px-8 py-6 gap-3"
            >
              {isDownloading === 'extension' ? (
                <>
                  <Loader2 className="h-6 w-6 animate-spin" />
                  Downloading...
                </>
              ) : (
                <>
                  <Download className="h-6 w-6" />
                  Download Chrome Extension
                </>
              )}
            </Button>

            <div className="mt-4 flex items-center justify-center gap-4 text-sm text-slate-500 dark:text-gray-500">
              <span>Chrome / Edge / Brave</span>
              <span>|</span>
              <span>v{version}</span>
              {extensionSize && (
                <>
                  <span>|</span>
                  <span>{formatBytes(extensionSize)}</span>
                </>
              )}
            </div>
          </div>

          {/* Installation Instructions */}
          <div className="grid md:grid-cols-2 gap-6 max-w-2xl mx-auto mb-12">
            {/* Desktop Instructions */}
            <div className="p-6 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10">
              <h3 className="font-semibold mb-4 text-slate-800 dark:text-gray-200">Desktop Installation</h3>
              <ol className="text-left text-sm text-slate-600 dark:text-gray-400 space-y-2">
                <li className="flex gap-2">
                  <span className="text-teal-600 dark:text-teal-400 font-medium">1.</span>
                  Open the downloaded DMG file
                </li>
                <li className="flex gap-2">
                  <span className="text-teal-600 dark:text-teal-400 font-medium">2.</span>
                  Drag AppMeee to Applications
                </li>
                <li className="flex gap-2">
                  <span className="text-teal-600 dark:text-teal-400 font-medium">3.</span>
                  Launch and sign in
                </li>
                <li className="flex gap-2">
                  <span className="text-teal-600 dark:text-teal-400 font-medium">4.</span>
                  Grant Full Disk Access
                </li>
              </ol>
            </div>

            {/* Extension Instructions */}
            <div className="p-6 rounded-xl bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10">
              <h3 className="font-semibold mb-4 text-slate-800 dark:text-gray-200">Extension Installation</h3>
              <ol className="text-left text-sm text-slate-600 dark:text-gray-400 space-y-2">
                <li className="flex gap-2">
                  <span className="text-teal-600 dark:text-teal-400 font-medium">1.</span>
                  Extract the downloaded ZIP
                </li>
                <li className="flex gap-2">
                  <span className="text-teal-600 dark:text-teal-400 font-medium">2.</span>
                  Open chrome://extensions
                </li>
                <li className="flex gap-2">
                  <span className="text-teal-600 dark:text-teal-400 font-medium">3.</span>
                  Enable &quot;Developer mode&quot;
                </li>
                <li className="flex gap-2">
                  <span className="text-teal-600 dark:text-teal-400 font-medium">4.</span>
                  Click &quot;Load unpacked&quot; → select folder
                </li>
              </ol>
              <div className="mt-4 pt-4 border-t border-slate-200 dark:border-white/10">
                <p className="text-xs text-slate-500 dark:text-gray-500 flex items-center gap-1">
                  <Shield className="h-3 w-3" />
                  Works on any Chromium browser
                </p>
              </div>
            </div>
          </div>

          {/* Security - SHA-256 Checksums */}
          {(desktopSha256 || extensionSha256) && (
            <div className="max-w-2xl mx-auto mb-12 p-6 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10">
              <h3 className="font-semibold mb-4 text-slate-800 dark:text-gray-200 flex items-center gap-2">
                <Shield className="h-4 w-4 text-emerald-500" />
                Verify Download Integrity (SHA-256)
              </h3>
              <p className="text-xs text-slate-500 dark:text-gray-500 mb-4">
                Compare these checksums with your downloaded files to ensure they haven&apos;t been tampered with.
              </p>
              <div className="space-y-3">
                {desktopSha256 && (
                  <div>
                    <p className="text-xs font-medium text-slate-600 dark:text-gray-400 mb-1">Desktop App (DMG)</p>
                    <code className="block text-xs bg-white dark:bg-black/30 p-2 rounded border border-slate-200 dark:border-white/10 font-mono text-slate-700 dark:text-gray-300 break-all select-all">
                      {desktopSha256}
                    </code>
                  </div>
                )}
                {extensionSha256 && (
                  <div>
                    <p className="text-xs font-medium text-slate-600 dark:text-gray-400 mb-1">Browser Extension (ZIP)</p>
                    <code className="block text-xs bg-white dark:bg-black/30 p-2 rounded border border-slate-200 dark:border-white/10 font-mono text-slate-700 dark:text-gray-300 break-all select-all">
                      {extensionSha256}
                    </code>
                  </div>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-gray-500 mt-4">
                Verify on macOS: <code className="bg-white dark:bg-black/30 px-1 rounded">shasum -a 256 filename</code>
              </p>
            </div>
          )}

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
            </>
          )}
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
