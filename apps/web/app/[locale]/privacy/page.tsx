'use client';

import Link from 'next/link';
import { CuteArrowLeftIcon } from '@/components/icons/cute-icons';
import { AppLogo } from '@/components/icons/app-logo';
import { useTranslation } from '@/lib/i18n';

export default function PrivacyPage() {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-gradient-to-br from-teal-100 via-cyan-50 to-white dark:from-[#0a1a1a] dark:via-[#0d1515] dark:to-[#0a1212] text-slate-900 dark:text-white">
      {/* Header */}
      <header className="border-b border-slate-200 dark:border-white/5">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 text-slate-600 dark:text-gray-400 hover:text-slate-900 dark:hover:text-white transition-colors">
            <CuteArrowLeftIcon className="h-4 w-4" />
            <span className="text-sm">{t('legal.backToApp')}</span>
          </Link>
          <AppLogo size="sm" />
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-16">
        <h1 className="text-4xl font-bold mb-2">{t('legal.privacy.title')}</h1>
        <p className="text-slate-500 dark:text-gray-400 mb-12">{t('legal.privacy.lastUpdated', { date: 'December 2025' })}</p>

        <div className="prose prose-slate dark:prose-invert max-w-none space-y-8">
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">1. Introduction</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              AppMeee, operated by VoxMatch (&quot;we&quot;, &quot;our&quot;, or &quot;us&quot;), is committed to protecting your privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our unified messaging platform. By using AppMeee, you consent to the data practices described in this policy.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">2. Information We Collect</h2>
            <div className="space-y-4 text-slate-600 dark:text-gray-300">
              <div>
                <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-2">Account Information</h3>
                <p className="leading-relaxed">When you create an account, we collect your email address and authentication credentials. If you sign in with Google or Discord, we receive basic profile information (name, email, profile picture) from those services.</p>
              </div>
              <div>
                <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-2">Connected Services Data</h3>
                <p className="leading-relaxed">To provide our unified inbox feature, we request access to your messaging platforms (Discord, Slack, Gmail, iMessage, etc.). We collect:</p>
                <ul className="list-disc list-inside space-y-1 mt-2 ml-4">
                  <li>OAuth tokens (encrypted at rest)</li>
                  <li>Contact information from connected services</li>
                  <li>Channel/conversation membership data</li>
                </ul>
                <p className="leading-relaxed mt-3 text-sm bg-green-50 dark:bg-green-950/30 p-3 rounded-lg border border-green-200 dark:border-green-800">
                  <strong>Important:</strong> We do NOT store your message content or email bodies on our servers. Messages and emails are fetched in real-time from your connected platforms and displayed locally on your device. Your conversations remain on the original platforms.
                </p>
              </div>
              <div>
                <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-2">Server Logs and Analytics</h3>
                <p className="leading-relaxed">Standard server logs may capture IP addresses and request metadata for security purposes. We use third-party analytics services (such as Google Analytics) for anonymized usage statistics to help improve the service.</p>
              </div>
              <div>
                <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-2">iMessage Data (Desktop App)</h3>
                <p className="leading-relaxed">If you use our desktop application with iMessage integration, we access your local Messages database with your explicit permission (Full Disk Access). This data is processed locally and synced via our secure Matrix bridge infrastructure.</p>
              </div>
            </div>
          </section>

          {/* Google API Limited Use Disclosure - Required for Google OAuth verification */}
          <section className="bg-blue-50 dark:bg-blue-950/30 p-6 rounded-xl border border-blue-200 dark:border-blue-800">
            <h2 className="text-2xl font-semibold mb-4 text-blue-700 dark:text-blue-400">3. Google API Services - Limited Use Disclosure</h2>
            <p className="text-slate-700 dark:text-gray-300 leading-relaxed mb-4">
              AppMeee&apos;s use and transfer of information received from Google APIs adheres to the{' '}
              <a href="https://developers.google.com/terms/api-services-user-data-policy" className="text-blue-600 hover:underline font-medium" target="_blank" rel="noopener noreferrer">
                Google API Services User Data Policy
              </a>, including the Limited Use requirements.
            </p>
            <div className="space-y-3 text-slate-700 dark:text-gray-300">
              <p className="font-medium text-slate-900 dark:text-white">Specifically, we:</p>
              <ul className="list-disc list-inside space-y-2 ml-4">
                <li><strong>Only use Google user data</strong> to provide and improve the unified inbox features you have requested</li>
                <li><strong>Do not transfer Google user data</strong> to third parties except as necessary to provide and improve user-facing features, with user consent, or for legal/security reasons</li>
                <li><strong>Do not use Google user data</strong> for serving advertisements</li>
                <li><strong>Do not allow humans to read</strong> your Google data unless you provide affirmative consent, it is necessary for security purposes, to comply with law, or the data is aggregated and anonymized for internal operations</li>
              </ul>
              <p className="mt-4 text-sm bg-blue-100 dark:bg-blue-900/50 p-3 rounded-lg">
                <strong>Gmail Access:</strong> We request access to read your Gmail messages and send emails on your behalf when you reply through AppMeee. <strong>Email content and bodies are NOT stored on our servers</strong> - they are fetched in real-time and displayed locally on your device. We do not modify or delete your existing emails.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">4. How We Use Your Information</h2>
            <ul className="list-disc list-inside space-y-2 text-slate-600 dark:text-gray-300">
              <li>To provide, maintain, and improve our unified messaging service</li>
              <li>To fetch and display messages in real-time from your connected platforms (messages are not stored on our servers)</li>
              <li>To generate AI-powered smart replies when you explicitly request them (content is processed transiently and not retained)</li>
              <li>To send service-related notifications and security alerts</li>
              <li>To detect, prevent, and address technical issues and security threats</li>
              <li>To comply with legal obligations and enforce our Terms of Service</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">5. Third-Party Data Processors</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed mb-4">
              We use the following categories of third-party service providers to process your data:
            </p>
            <div className="space-y-3 text-slate-600 dark:text-gray-300">
              <div className="bg-slate-50 dark:bg-white/5 p-4 rounded-lg">
                <h4 className="font-medium text-slate-900 dark:text-white">Cloud Infrastructure</h4>
                <p className="text-sm mt-1">Cloud hosting and database providers for data storage and processing</p>
              </div>
              <div className="bg-slate-50 dark:bg-white/5 p-4 rounded-lg">
                <h4 className="font-medium text-slate-900 dark:text-white">AI Services</h4>
                <p className="text-sm mt-1">When you explicitly use AI features, message content is sent to third-party AI providers for processing. This data is processed transiently and not stored by us or the AI provider beyond the request.</p>
              </div>
              <div className="bg-slate-50 dark:bg-white/5 p-4 rounded-lg">
                <h4 className="font-medium text-slate-900 dark:text-white">Matrix Protocol</h4>
                <p className="text-sm mt-1">Self-hosted Matrix Synapse server for secure message bridging with end-to-end encryption</p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">6. Data Security</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed mb-4">
              We implement comprehensive security measures to protect your data:
            </p>
            <ul className="list-disc list-inside space-y-2 text-slate-600 dark:text-gray-300">
              <li><strong>Encryption at Rest:</strong> All stored credentials are encrypted</li>
              <li><strong>Encryption in Transit:</strong> Secure connections for all network communications</li>
              <li><strong>End-to-End Encryption:</strong> Matrix protocol for secure message bridging</li>
              <li><strong>Access Controls:</strong> Role-based access with principle of least privilege</li>
              <li><strong>Regular Security Reviews:</strong> Periodic security assessments</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">7. Data Retention and Deletion</h2>
            <div className="space-y-4 text-slate-600 dark:text-gray-300">
              <p className="leading-relaxed">
                <strong>Active Accounts:</strong> We retain your account information (email, preferences, connected service tokens) for as long as your account is active.
              </p>
              <p className="leading-relaxed">
                <strong>Account Deletion:</strong> Upon account deletion request, we will delete your personal data within 30 days, except where we are required to retain it for legal or regulatory purposes.
              </p>
              <p className="leading-relaxed">
                <strong>Message Data:</strong> We do not store your message content. Messages are fetched in real-time from your connected platforms and displayed locally. When you disconnect a service, we revoke access tokens immediately.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">8. Data Sharing and Disclosure</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed mb-4">
              We do not sell, rent, or trade your personal information. We may share data only in these circumstances:
            </p>
            <ul className="list-disc list-inside space-y-2 text-slate-600 dark:text-gray-300">
              <li><strong>With Your Consent:</strong> When you explicitly authorize sharing</li>
              <li><strong>Service Providers:</strong> With processors who assist in operating our platform under strict data protection agreements</li>
              <li><strong>Legal Compliance:</strong> When required by law, court order, or government request</li>
              <li><strong>Safety:</strong> To protect the rights, safety, and property of VoxMatch, our users, or the public</li>
              <li><strong>Business Transfers:</strong> In connection with a merger, acquisition, or sale of assets (with notice to you)</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">9. International Data Transfers</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              Your information may be transferred to and processed in countries other than your country of residence, including the United States. These countries may have different data protection laws. When we transfer data internationally, we implement appropriate safeguards such as Standard Contractual Clauses approved by the European Commission.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">10. Your Privacy Rights</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed mb-4">
              Depending on your location, you may have the following rights:
            </p>
            <ul className="list-disc list-inside space-y-2 text-slate-600 dark:text-gray-300">
              <li><strong>Access:</strong> Request a copy of your personal data</li>
              <li><strong>Correction:</strong> Request correction of inaccurate data</li>
              <li><strong>Deletion:</strong> Request deletion of your data (&quot;right to be forgotten&quot;)</li>
              <li><strong>Portability:</strong> Receive your data in a structured, machine-readable format</li>
              <li><strong>Restriction:</strong> Request limitation of processing</li>
              <li><strong>Objection:</strong> Object to processing based on legitimate interests</li>
              <li><strong>Withdraw Consent:</strong> Withdraw consent at any time where processing is based on consent</li>
            </ul>
            <p className="text-slate-600 dark:text-gray-300 mt-4">
              To exercise these rights, contact us at{' '}
              <a href="mailto:privacy@voxmatch.org" className="text-teal-600 dark:text-teal-400 hover:underline">privacy@voxmatch.org</a>.
            </p>
          </section>

          <section className="bg-amber-50 dark:bg-amber-950/30 p-6 rounded-xl border border-amber-200 dark:border-amber-800">
            <h2 className="text-2xl font-semibold mb-4 text-amber-700 dark:text-amber-400">11. California Privacy Rights (CCPA)</h2>
            <p className="text-slate-700 dark:text-gray-300 leading-relaxed mb-4">
              California residents have additional rights under the California Consumer Privacy Act (CCPA):
            </p>
            <ul className="list-disc list-inside space-y-2 text-slate-700 dark:text-gray-300">
              <li><strong>Right to Know:</strong> What personal information we collect and how it is used</li>
              <li><strong>Right to Delete:</strong> Request deletion of your personal information</li>
              <li><strong>Right to Opt-Out:</strong> We do not sell personal information, but you can opt out of data sharing for advertising purposes</li>
              <li><strong>Right to Non-Discrimination:</strong> We will not discriminate against you for exercising your rights</li>
            </ul>
            <p className="text-slate-700 dark:text-gray-300 mt-4 text-sm">
              To submit a CCPA request, email <a href="mailto:privacy@voxmatch.org" className="text-amber-600 hover:underline">privacy@voxmatch.org</a> with &quot;CCPA Request&quot; in the subject line.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">12. Children&apos;s Privacy</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              AppMeee is not intended for children under 13 years of age (or 16 years of age in the European Economic Area), or below the minimum legal age in your jurisdiction. We do not knowingly collect personal information from children under these age thresholds. If you are a parent or guardian and believe your child has provided us with personal information, please contact us at{' '}
              <a href="mailto:privacy@voxmatch.org" className="text-teal-600 dark:text-teal-400 hover:underline">privacy@voxmatch.org</a>{' '}
              and we will delete such information.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">13. Security Incident Response</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              In the event of a data breach affecting your personal information, we will promptly notify affected users via email and through our service. We will also notify relevant supervisory authorities as required by applicable law.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">14. Changes to This Policy</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              We may update this Privacy Policy from time to time. We will notify you of material changes by posting the new policy on this page with an updated &quot;Last updated&quot; date and, where appropriate, via email. Your continued use of AppMeee after changes constitutes acceptance of the updated policy.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">15. Contact Us</h2>
            <div className="text-slate-600 dark:text-gray-300 space-y-2">
              <p className="leading-relaxed">
                If you have questions, concerns, or requests regarding this Privacy Policy or our data practices, please contact us:
              </p>
              <div className="bg-slate-50 dark:bg-white/5 p-4 rounded-lg mt-4">
                <p><strong>VoxMatch (DBA AppMeee)</strong></p>
                <p>Email: <a href="mailto:privacy@voxmatch.org" className="text-teal-600 dark:text-teal-400 hover:underline">privacy@voxmatch.org</a></p>
                <p>Data Protection Inquiries: <a href="mailto:dpo@voxmatch.org" className="text-teal-600 dark:text-teal-400 hover:underline">dpo@voxmatch.org</a></p>
              </div>
            </div>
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
