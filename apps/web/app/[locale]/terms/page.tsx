'use client';

import Link from 'next/link';
import { CuteArrowLeftIcon } from '@/components/icons/cute-icons';
import { AppLogo } from '@/components/icons/app-logo';
import { useTranslation } from '@/lib/i18n';

export default function TermsPage() {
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
        <h1 className="text-4xl font-bold mb-2">{t('legal.terms.title')}</h1>
        <p className="text-slate-500 dark:text-gray-400 mb-12">{t('legal.terms.lastUpdated', { date: 'December 2025' })}</p>

        <div className="prose prose-slate dark:prose-invert max-w-none space-y-8">
          {/* Important Notice Banner */}
          <div className="bg-red-50 dark:bg-red-950/30 p-6 rounded-xl border border-red-200 dark:border-red-800">
            <p className="text-red-800 dark:text-red-300 font-medium text-sm">
              PLEASE READ THESE TERMS CAREFULLY. BY USING APPMEEE, YOU AGREE TO BE BOUND BY THESE TERMS OF SERVICE. THESE TERMS CONTAIN A BINDING ARBITRATION CLAUSE AND CLASS ACTION WAIVER (SECTION 15) THAT AFFECT YOUR LEGAL RIGHTS.
            </p>
          </div>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">1. Acceptance of Terms</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              By accessing or using AppMeee (a service of VoxMatch, &quot;Company,&quot; &quot;we,&quot; &quot;us,&quot; or &quot;our&quot;), you (&quot;User,&quot; &quot;you,&quot; or &quot;your&quot;) agree to be bound by these Terms of Service (&quot;Terms&quot;), our Privacy Policy, and all applicable laws and regulations. If you do not agree to these Terms, you must not use our service. We reserve the right to modify these Terms at any time, and your continued use constitutes acceptance of any modifications.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">2. Description of Service</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              AppMeee is a unified messaging platform that aggregates messages from various communication services including but not limited to Discord, Slack, Gmail, iMessage, WhatsApp, Signal, and Matrix into a single inbox. The service includes AI-powered features such as smart replies, message prioritization, and automated summaries. The service is provided on an &quot;as available&quot; basis and features may change without notice.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">3. Eligibility</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              You must be at least 13 years old, or the minimum legal age in your country or jurisdiction, to use AppMeee. If you are located in the European Economic Area (EEA), you must be at least 16 years old to use AppMeee. If you are between the minimum age and 18 years old, you must have parental or guardian consent to use this service. By using AppMeee, you represent and warrant that you meet these eligibility requirements and have the legal capacity to enter into these Terms.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">4. User Accounts</h2>
            <div className="space-y-4 text-slate-600 dark:text-gray-300">
              <p className="leading-relaxed">You are solely responsible for:</p>
              <ul className="list-disc list-inside space-y-2">
                <li>Maintaining the confidentiality of your account credentials</li>
                <li>All activities that occur under your account, whether authorized or not</li>
                <li>Notifying us immediately of any unauthorized access or security breach</li>
                <li>Ensuring the accuracy of information provided during registration</li>
              </ul>
              <p className="leading-relaxed mt-4">
                We reserve the right to suspend or terminate accounts that violate these Terms, are inactive for extended periods, or pose security risks.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">5. Connected Third-Party Services</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed mb-4">
              When you connect third-party services (Discord, Slack, Gmail, iMessage, etc.) to AppMeee:
            </p>
            <ul className="list-disc list-inside space-y-2 text-slate-600 dark:text-gray-300">
              <li>You authorize us to access your data on those platforms as necessary to provide the service</li>
              <li>You remain bound by those platforms&apos; terms of service and privacy policies</li>
              <li>You can disconnect any service at any time through your account settings</li>
              <li><strong>We are not responsible for</strong> the availability, accuracy, or functionality of third-party services</li>
              <li><strong>We are not liable for</strong> any data loss, corruption, or issues arising from third-party service integrations</li>
              <li>Data obtained from Google APIs will be used in accordance with the Google API Services User Data Policy</li>
            </ul>
            <div className="bg-slate-50 dark:bg-white/5 p-4 rounded-lg mt-4 text-sm">
              <p><strong>Apple/iMessage Disclaimer:</strong> AppMeee is not affiliated with, endorsed by, or sponsored by Apple Inc. iMessage integration requires macOS and Full Disk Access permission. We are not responsible for any issues arising from Apple&apos;s software updates or policy changes affecting iMessage functionality.</p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">6. Acceptable Use Policy</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed mb-4">
              You agree NOT to use AppMeee to:
            </p>
            <ul className="list-disc list-inside space-y-2 text-slate-600 dark:text-gray-300">
              <li>Violate any applicable laws, regulations, or third-party rights</li>
              <li>Send spam, phishing attempts, or malicious content</li>
              <li>Attempt to gain unauthorized access to our systems or other users&apos; accounts</li>
              <li>Interfere with, disrupt, or overload our infrastructure</li>
              <li>Reverse engineer, decompile, or disassemble our software</li>
              <li>Use automated systems (bots, scrapers) without our written consent</li>
              <li>Harass, abuse, or harm other users</li>
              <li>Transmit viruses, malware, or other harmful code</li>
              <li>Circumvent security features or access controls</li>
              <li>Use the service for any purpose that is fraudulent or deceptive</li>
            </ul>
            <p className="text-slate-600 dark:text-gray-300 mt-4">
              Violation of this policy may result in immediate account termination without notice or refund.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">7. AI Features and Generated Content</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed mb-4">
              Our AI-powered features (smart replies, summarization, prioritization, dashboard generation) are provided as assistive tools only. You acknowledge and agree that:
            </p>
            <ul className="list-disc list-inside space-y-2 text-slate-600 dark:text-gray-300">
              <li>AI-generated content may contain errors, inaccuracies, or inappropriate suggestions</li>
              <li><strong>You are solely responsible</strong> for reviewing and approving any AI-generated content before sending</li>
              <li>AI features may be modified, suspended, or discontinued at any time</li>
              <li>When you explicitly use AI features, message content is sent to third-party AI providers (e.g., OpenAI) for processing and is not stored by us</li>
              <li>We do not guarantee the accuracy, completeness, or appropriateness of AI outputs</li>
              <li><strong>We are not liable</strong> for any consequences resulting from reliance on AI-generated content</li>
            </ul>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">8. Intellectual Property</h2>
            <div className="space-y-4 text-slate-600 dark:text-gray-300">
              <p className="leading-relaxed">
                <strong>Our Property:</strong> The AppMeee service, including its design, code, features, logos, trademarks, and documentation, is owned by VoxMatch and protected by intellectual property laws. You may not copy, modify, distribute, or create derivative works without our written permission.
              </p>
              <p className="leading-relaxed">
                <strong>Your Content:</strong> You retain full ownership of your messages and content. <strong>We do not store your message content on our servers.</strong> Messages are accessed in real-time from your connected platforms and displayed locally. When you use AI features, content is processed transiently and not retained. This privacy-first approach means your data remains under your control.
              </p>
              <p className="leading-relaxed">
                <strong>Feedback:</strong> Any feedback, suggestions, or ideas you provide about AppMeee become our property without obligation to you.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">9. Beta/Pre-Release Software</h2>
            <div className="bg-amber-50 dark:bg-amber-950/30 p-4 rounded-lg border border-amber-200 dark:border-amber-800">
              <p className="text-slate-700 dark:text-gray-300 leading-relaxed">
                Portions of AppMeee may be designated as &quot;alpha,&quot; &quot;beta,&quot; or &quot;pre-release.&quot; Such features are provided AS-IS for testing purposes and may contain bugs, errors, or incomplete functionality. <strong>We make no warranties regarding beta features</strong> and reserve the right to modify or discontinue them without notice. Your use of beta features is at your own risk.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">10. Account Termination</h2>
            <div className="space-y-4 text-slate-600 dark:text-gray-300">
              <p className="leading-relaxed">
                <strong>By You:</strong> You may terminate your account at any time through your account settings or by contacting us. Upon termination, we will delete your data in accordance with our Privacy Policy.
              </p>
              <p className="leading-relaxed">
                <strong>By Us:</strong> We may suspend or terminate your account immediately, without prior notice or liability, for any reason, including but not limited to:
              </p>
              <ul className="list-disc list-inside space-y-1 ml-4">
                <li>Violation of these Terms or applicable laws</li>
                <li>Suspected fraudulent, abusive, or illegal activity</li>
                <li>Extended inactivity</li>
                <li>Discontinuation of the service</li>
              </ul>
              <p className="leading-relaxed mt-4">
                Upon termination, your right to use the service ceases immediately. Sections of these Terms that by their nature should survive termination shall survive.
              </p>
            </div>
          </section>

          {/* DISCLAIMER OF WARRANTIES - Important legal section */}
          <section className="bg-slate-100 dark:bg-slate-900/50 p-6 rounded-xl border border-slate-300 dark:border-slate-700">
            <h2 className="text-2xl font-semibold mb-4 text-slate-800 dark:text-slate-200">11. DISCLAIMER OF WARRANTIES</h2>
            <p className="text-slate-700 dark:text-gray-300 leading-relaxed uppercase text-sm">
              THE SERVICE IS PROVIDED &quot;AS IS&quot; AND &quot;AS AVAILABLE&quot; WITHOUT WARRANTIES OF ANY KIND, EITHER EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, TITLE, AND NON-INFRINGEMENT. WE DO NOT WARRANT THAT THE SERVICE WILL BE UNINTERRUPTED, SECURE, ERROR-FREE, OR FREE OF VIRUSES OR OTHER HARMFUL COMPONENTS. WE MAKE NO WARRANTIES REGARDING THE ACCURACY, RELIABILITY, OR COMPLETENESS OF ANY CONTENT, INCLUDING AI-GENERATED CONTENT. YOUR USE OF THE SERVICE IS AT YOUR SOLE RISK. SOME JURISDICTIONS DO NOT ALLOW THE EXCLUSION OF IMPLIED WARRANTIES, SO SOME OF THE ABOVE EXCLUSIONS MAY NOT APPLY TO YOU.
            </p>
          </section>

          {/* LIMITATION OF LIABILITY - Critical legal section */}
          <section className="bg-slate-100 dark:bg-slate-900/50 p-6 rounded-xl border border-slate-300 dark:border-slate-700">
            <h2 className="text-2xl font-semibold mb-4 text-slate-800 dark:text-slate-200">12. LIMITATION OF LIABILITY</h2>
            <p className="text-slate-700 dark:text-gray-300 leading-relaxed uppercase text-sm mb-4">
              TO THE MAXIMUM EXTENT PERMITTED BY APPLICABLE LAW, IN NO EVENT SHALL VOXMATCH, ITS DIRECTORS, EMPLOYEES, PARTNERS, AGENTS, SUPPLIERS, OR AFFILIATES BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, PUNITIVE, OR EXEMPLARY DAMAGES, INCLUDING BUT NOT LIMITED TO DAMAGES FOR LOSS OF PROFITS, GOODWILL, USE, DATA, OR OTHER INTANGIBLE LOSSES (EVEN IF WE HAVE BEEN ADVISED OF THE POSSIBILITY OF SUCH DAMAGES), RESULTING FROM:
            </p>
            <ul className="list-disc list-inside space-y-2 text-slate-700 dark:text-gray-300 text-sm uppercase">
              <li>YOUR ACCESS TO OR USE OF OR INABILITY TO ACCESS OR USE THE SERVICE</li>
              <li>ANY CONDUCT OR CONTENT OF ANY THIRD PARTY ON THE SERVICE</li>
              <li>ANY CONTENT OBTAINED FROM THE SERVICE, INCLUDING AI-GENERATED CONTENT</li>
              <li>UNAUTHORIZED ACCESS, USE, OR ALTERATION OF YOUR TRANSMISSIONS OR CONTENT</li>
              <li>ERRORS, MISTAKES, OR INACCURACIES IN THE SERVICE</li>
              <li>PERSONAL INJURY OR PROPERTY DAMAGE RESULTING FROM YOUR USE OF THE SERVICE</li>
              <li>ANY INTERRUPTION OR CESSATION OF THE SERVICE</li>
              <li>ANY BUGS, VIRUSES, OR OTHER HARMFUL CODE TRANSMITTED THROUGH THE SERVICE</li>
              <li>THIRD-PARTY SERVICE INTEGRATIONS OR THEIR FAILURES</li>
            </ul>
            <p className="text-slate-700 dark:text-gray-300 leading-relaxed uppercase text-sm mt-4">
              IN NO EVENT SHALL OUR TOTAL LIABILITY TO YOU FOR ALL CLAIMS EXCEED THE TOTAL AMOUNT PAID BY YOU TO US FOR THE SERVICE DURING THE TWELVE (12) MONTHS PRECEDING THE CLAIM.
            </p>
            <p className="text-slate-700 dark:text-gray-300 leading-relaxed text-sm mt-4 normal-case">
              Some jurisdictions do not allow the limitation or exclusion of liability for incidental or consequential damages, so the above limitations may not apply to you. In such jurisdictions, our liability will be limited to the greatest extent permitted by law.
            </p>
          </section>

          {/* INDEMNIFICATION */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">13. Indemnification</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              You agree to defend, indemnify, and hold harmless VoxMatch, its officers, directors, employees, agents, licensors, and suppliers from and against any claims, actions, demands, liabilities, damages, losses, costs, and expenses (including reasonable attorneys&apos; fees) arising out of or related to: (a) your use of the service; (b) your violation of these Terms; (c) your violation of any third-party rights, including intellectual property or privacy rights; (d) your content or data transmitted through the service; or (e) your negligent or wrongful conduct.
            </p>
          </section>

          {/* Force Majeure */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">14. Force Majeure</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              We shall not be liable for any failure or delay in performing our obligations under these Terms due to circumstances beyond our reasonable control, including but not limited to: acts of God, natural disasters, war, terrorism, riots, embargoes, acts of civil or military authorities, fire, floods, epidemics, pandemics, strikes, power outages, telecommunications failures, internet service provider failures, third-party service outages, or cyberattacks.
            </p>
          </section>

          {/* Arbitration and Class Action Waiver */}
          <section className="bg-red-50 dark:bg-red-950/30 p-6 rounded-xl border border-red-200 dark:border-red-800">
            <h2 className="text-2xl font-semibold mb-4 text-red-700 dark:text-red-400">15. Dispute Resolution and Arbitration</h2>
            <div className="space-y-4 text-slate-700 dark:text-gray-300">
              <p className="leading-relaxed">
                <strong>Informal Resolution:</strong> Before filing any formal dispute, you agree to contact us at <a href="mailto:legal@voxmatch.org" className="text-red-600 hover:underline">legal@voxmatch.org</a> to attempt to resolve the dispute informally for at least 30 days.
              </p>
              <p className="leading-relaxed">
                <strong>Binding Arbitration:</strong> Any dispute, controversy, or claim arising out of or relating to these Terms or the service that cannot be resolved informally shall be resolved by binding arbitration administered by the American Arbitration Association (&quot;AAA&quot;) under its Commercial Arbitration Rules. The arbitration shall take place in Delaware, USA, unless mutually agreed otherwise. The arbitrator&apos;s decision shall be final and binding.
              </p>
              <p className="leading-relaxed font-bold text-red-800 dark:text-red-300">
                CLASS ACTION WAIVER: YOU AND VOXMATCH AGREE THAT EACH MAY BRING CLAIMS AGAINST THE OTHER ONLY IN YOUR OR ITS INDIVIDUAL CAPACITY AND NOT AS A PLAINTIFF OR CLASS MEMBER IN ANY PURPORTED CLASS, COLLECTIVE, OR REPRESENTATIVE ACTION. Unless both parties agree, no arbitrator or judge may consolidate more than one person&apos;s claims or otherwise preside over any form of representative or class proceeding.
              </p>
              <p className="leading-relaxed text-sm">
                <strong>Exceptions:</strong> Either party may bring claims in small claims court if eligible. Either party may seek injunctive or other equitable relief in any court of competent jurisdiction to prevent actual or threatened infringement of intellectual property rights.
              </p>
              <p className="leading-relaxed text-sm">
                <strong>Opt-Out:</strong> You may opt out of this arbitration agreement by sending written notice to <a href="mailto:legal@voxmatch.org" className="text-red-600 hover:underline">legal@voxmatch.org</a> within 30 days of first accepting these Terms. If you opt out, you and we agree to resolve disputes exclusively in the state or federal courts located in Delaware.
              </p>
            </div>
          </section>

          {/* Governing Law */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">16. Governing Law and Jurisdiction</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              These Terms shall be governed by and construed in accordance with the laws of the State of Delaware, United States, without regard to its conflict of law provisions. Subject to the arbitration agreement above, any legal action or proceeding relating to these Terms shall be brought exclusively in the state or federal courts located in Delaware, and you consent to the personal jurisdiction of such courts.
            </p>
          </section>

          {/* Export Compliance */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">17. Export Compliance</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              You agree to comply with all applicable export and import laws and regulations, including U.S. Export Administration Regulations and sanctions programs administered by the U.S. Treasury Department&apos;s Office of Foreign Assets Control (OFAC). You represent that you are not located in, or a resident or national of, any country subject to U.S. trade sanctions, and are not on any U.S. government restricted parties list.
            </p>
          </section>

          {/* General Provisions */}
          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">18. General Provisions</h2>
            <div className="space-y-4 text-slate-600 dark:text-gray-300">
              <p className="leading-relaxed">
                <strong>Entire Agreement:</strong> These Terms, together with our Privacy Policy, constitute the entire agreement between you and VoxMatch regarding the service and supersede all prior agreements and understandings.
              </p>
              <p className="leading-relaxed">
                <strong>Severability:</strong> If any provision of these Terms is found to be invalid, illegal, or unenforceable, the remaining provisions shall continue in full force and effect.
              </p>
              <p className="leading-relaxed">
                <strong>Waiver:</strong> Our failure to enforce any right or provision of these Terms shall not constitute a waiver of such right or provision.
              </p>
              <p className="leading-relaxed">
                <strong>Assignment:</strong> You may not assign or transfer these Terms or your rights hereunder without our prior written consent. We may assign these Terms without restriction.
              </p>
              <p className="leading-relaxed">
                <strong>Notices:</strong> We may provide notices to you via email, posting on the service, or other reasonable means. You may provide notices to us at the contact information below.
              </p>
              <p className="leading-relaxed">
                <strong>No Third-Party Beneficiaries:</strong> These Terms do not create any third-party beneficiary rights.
              </p>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">19. Changes to Terms</h2>
            <p className="text-slate-600 dark:text-gray-300 leading-relaxed">
              We reserve the right to modify these Terms at any time. We will notify you of material changes by email or through prominent notice on the service at least 30 days before changes take effect. Your continued use of AppMeee after the effective date constitutes acceptance of the modified Terms. If you do not agree to the modified Terms, you must stop using the service.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold mb-4 text-teal-600 dark:text-teal-400">20. Contact Information</h2>
            <div className="text-slate-600 dark:text-gray-300 space-y-2">
              <p className="leading-relaxed">
                For questions, concerns, or notices regarding these Terms, please contact us:
              </p>
              <div className="bg-slate-50 dark:bg-white/5 p-4 rounded-lg mt-4">
                <p><strong>VoxMatch (DBA AppMeee)</strong></p>
                <p>Legal Department</p>
                <p>Email: <a href="mailto:legal@voxmatch.org" className="text-teal-600 dark:text-teal-400 hover:underline">legal@voxmatch.org</a></p>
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
