'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { AppLogo } from '@/components/icons/app-logo';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-blue-50/30 to-slate-100 dark:from-[#0a1a1a] dark:via-[#0d1515] dark:to-[#0a1212] text-slate-900 dark:text-white">
      {/* Header */}
      <header className="border-b border-slate-200 dark:border-white/5">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 text-slate-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white transition-colors">
            <ArrowLeft className="h-4 w-4" />
            <span className="text-sm">Back to AppMeee</span>
          </Link>
          <AppLogo size="sm" />
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-16">
        <h1 className="text-4xl font-bold mb-2">Privacy Policy</h1>
        <p className="text-slate-500 dark:text-gray-400 mb-12">Last updated: December 2025</p>

        <div className="prose prose-slate dark:prose-invert max-w-none space-y-8">
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">1. Introduction</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              VoxMatch, operating as AppMeee (&quot;we&quot;, &quot;our&quot;, or &quot;us&quot;) is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our unified messaging platform.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">2. Information We Collect</h2>
            <div className="space-y-4 text-slate-600 dark:text-gray-300">
              <div>
                <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-2">Account Information</h3>
                <p className="leading-relaxed">When you create an account, we collect your email address and authentication credentials. If you sign in with Google or Discord, we receive basic profile information from those services.</p>
              </div>
              <div>
                <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-2">Connected Services</h3>
                <p className="leading-relaxed">To provide our unified inbox feature, we request access to your messaging platforms (Discord, Slack, Gmail, etc.). We store OAuth tokens securely using AES-256-GCM encryption.</p>
              </div>
              <div>
                <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-2">Message Data</h3>
                <p className="leading-relaxed">Messages are synced to provide a unified view. We do not read, analyze, or share your message content except as necessary to provide the service.</p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">3. How We Use Your Information</h2>
            <ul className="list-disc list-inside space-y-2 text-slate-600 dark:text-gray-300">
              <li>To provide and maintain our service</li>
              <li>To sync messages across your connected platforms</li>
              <li>To generate AI-powered smart replies (processed securely)</li>
              <li>To send service-related notifications</li>
              <li>To improve and optimize our platform</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">4. Data Security</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              We implement industry-standard security measures including:
            </p>
            <ul className="list-disc list-inside space-y-2 text-slate-600 dark:text-gray-300 mt-4">
              <li>End-to-end encryption via Matrix protocol</li>
              <li>AES-256-GCM encryption for stored credentials</li>
              <li>Secure HTTPS connections</li>
              <li>Regular security audits</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">5. Data Sharing</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              We do not sell your personal information. We may share data only:
            </p>
            <ul className="list-disc list-inside space-y-2 text-slate-600 dark:text-gray-300 mt-4">
              <li>With your consent</li>
              <li>To comply with legal obligations</li>
              <li>With service providers who assist in operating our platform</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">6. Your Rights</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              You have the right to:
            </p>
            <ul className="list-disc list-inside space-y-2 text-slate-600 dark:text-gray-300 mt-4">
              <li>Access your personal data</li>
              <li>Request deletion of your data</li>
              <li>Disconnect any integrated service at any time</li>
              <li>Export your data</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">7. Contact Us</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              If you have questions about this Privacy Policy, please contact us at{' '}
              <a href="mailto:privacy@voxmatch.org" className="text-teal-600 dark:text-teal-400 hover:text-teal-700 dark:hover:text-teal-300">
                privacy@voxmatch.org
              </a>
            </p>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-white/5 py-8 mt-12">
        <div className="max-w-4xl mx-auto px-4 text-center text-sm text-slate-500 dark:text-gray-600">
          <p>&copy; {new Date().getFullYear()} VoxMatch (DBA AppMeee). All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}
