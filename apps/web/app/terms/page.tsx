'use client';

import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { AppLogo } from '@/components/icons/app-logo';

export default function TermsPage() {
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
        <h1 className="text-4xl font-bold mb-2">Terms of Service</h1>
        <p className="text-slate-500 dark:text-gray-400 mb-12">Last updated: December 2025</p>

        <div className="prose prose-slate dark:prose-invert max-w-none space-y-8">
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">1. Acceptance of Terms</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              By accessing or using AppMeee (a service of VoxMatch), you agree to be bound by these Terms of Service. If you do not agree to these terms, please do not use our service.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">2. Description of Service</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              AppMeee is a unified messaging platform that aggregates messages from various communication services including Discord, Slack, Gmail, iMessage, WhatsApp, and Signal into a single inbox. The service includes AI-powered features such as smart replies and message prioritization.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">3. User Accounts</h2>
            <div className="space-y-4 text-slate-600 dark:text-gray-300">
              <p className="leading-relaxed">You are responsible for:</p>
              <ul className="list-disc list-inside space-y-2">
                <li>Maintaining the confidentiality of your account credentials</li>
                <li>All activities that occur under your account</li>
                <li>Notifying us immediately of any unauthorized use</li>
              </ul>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">4. Connected Services</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              When you connect third-party services (Discord, Slack, Gmail, etc.) to AppMeee:
            </p>
            <ul className="list-disc list-inside space-y-2 text-slate-600 dark:text-gray-300 mt-4">
              <li>You authorize us to access your data on those platforms</li>
              <li>You remain bound by those platforms&apos; terms of service</li>
              <li>You can disconnect any service at any time through settings</li>
              <li>We are not responsible for the availability of third-party services</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">5. Acceptable Use</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              You agree not to:
            </p>
            <ul className="list-disc list-inside space-y-2 text-slate-600 dark:text-gray-300 mt-4">
              <li>Use the service for any illegal purpose</li>
              <li>Attempt to gain unauthorized access to our systems</li>
              <li>Interfere with or disrupt the service</li>
              <li>Reverse engineer or decompile our software</li>
              <li>Use the service to send spam or malicious content</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">6. AI Features</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              Our AI-powered features (smart replies, summarization, prioritization) are provided as assistive tools. You acknowledge that:
            </p>
            <ul className="list-disc list-inside space-y-2 text-slate-600 dark:text-gray-300 mt-4">
              <li>AI-generated content may not always be accurate</li>
              <li>You are responsible for reviewing AI suggestions before sending</li>
              <li>AI features may be updated or modified at any time</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">7. Intellectual Property</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              The AppMeee service, including its design, features, and code, is owned by us and protected by intellectual property laws. Your content remains yours, and you grant us a license to use it solely to provide the service.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">8. Disclaimer of Warranties</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              THE SERVICE IS PROVIDED &quot;AS IS&quot; WITHOUT WARRANTIES OF ANY KIND. WE DO NOT GUARANTEE THAT THE SERVICE WILL BE UNINTERRUPTED, SECURE, OR ERROR-FREE.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">9. Limitation of Liability</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              TO THE MAXIMUM EXTENT PERMITTED BY LAW, WE SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, OR CONSEQUENTIAL DAMAGES ARISING FROM YOUR USE OF THE SERVICE.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">10. Changes to Terms</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              We may update these terms from time to time. We will notify you of significant changes by email or through the service. Continued use after changes constitutes acceptance.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">11. Contact</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              For questions about these Terms, please contact us at{' '}
              <a href="mailto:legal@voxmatch.org" className="text-teal-600 dark:text-teal-400 hover:text-teal-700 dark:hover:text-teal-300">
                legal@voxmatch.org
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
