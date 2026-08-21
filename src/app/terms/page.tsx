"use client";

import Link from 'next/link';
import { useState, useEffect } from 'react';

export default function TermsOfServicePage() {
  // Default to light mode (false) to match the rest of the platform
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('theme');
    // Default to light mode (false) if no saved preference
    const isDark = saved ? saved === 'dark' : false;
    setDark(isDark);
    document.documentElement.classList.toggle('light', !isDark);
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    localStorage.setItem('theme', next ? 'dark' : 'light');
    document.documentElement.classList.toggle('light', !next);
  };

  return (
    <div className="min-h-screen bg-bg-deep text-text-primary">
      {/* Navigation */}
      <nav className="bg-bg-deep/80 backdrop-blur-md border-b border-border-subtle sticky top-0 z-50">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/" className="flex items-center gap-2">
              <img src="/logo.svg" alt="LeadFlowX" className="w-8 h-8" />
              <span className="text-lg font-bold">LeadFlowX</span>
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={toggleTheme} className="p-2 rounded-lg hover:bg-surface-container-high transition-colors" title="Toggle theme">
              <span className="material-symbols-outlined text-lg">{dark ? 'light_mode' : 'dark_mode'}</span>
            </button>
          </div>
        </div>
      </nav>

      {/* Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-12">
        <Link href="/" className="inline-flex items-center gap-1 text-primary hover:text-primary-light text-sm font-medium mb-8 transition-colors">
          <span className="material-symbols-outlined text-base">arrow_back</span>
          Back to Home
        </Link>

        <div className="glass-card p-6 sm:p-10">
          <h1 className="text-[length:var(--text-headline-xl)] font-bold mb-2">Terms of Service</h1>
          <p className="text-text-secondary text-sm mb-8">Last updated: August 21, 2026</p>

          <div className="space-y-8 text-text-secondary text-[length:var(--text-body-lg)] leading-relaxed">
            <section>
              <p>
                Welcome to LeadFlowX. These Terms of Service (&quot;Terms&quot;) govern your access to and use of our CRM platform, website, and related services. By creating an account or using LeadFlowX, you agree to be bound by these Terms.
              </p>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">1. Acceptance of Terms</h2>
              <p>
                By registering for or using LeadFlowX, you confirm that you have read, understood, and agree to these Terms and our <Link href="/privacy" className="text-primary hover:text-primary-light transition-colors underline">Privacy Policy</Link>. If you are using LeadFlowX on behalf of a company, you represent that you have authority to bind that entity to these Terms.
              </p>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">2. Description of Service</h2>
              <p>
                LeadFlowX is a B2B sales CRM platform that provides lead capture and management, built-in AI enrichment and lead scoring, email outreach sequences with reply tracking, custom-branded email and public capture, QR, and booking pages, workflow automation, and team collaboration with roles and sub-accounts. We reserve the right to modify, suspend, or discontinue any part of the service with reasonable notice.
              </p>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">3. User Accounts</h2>
              <p className="mb-2">You are responsible for:</p>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li>Providing accurate registration information</li>
                <li>Maintaining the security of your account credentials</li>
                <li>All activity that occurs under your account</li>
                <li>Notifying us promptly of any unauthorized access</li>
              </ul>
              <p className="mt-3">
                We may suspend or terminate accounts that violate these Terms or remain inactive for an extended period.
              </p>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">4. Acceptable Use</h2>
              <p className="mb-2">You agree not to:</p>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li>Use the service to send spam or violate CAN-SPAM, GDPR, or other applicable laws</li>
                <li>Upload malicious code, or attempt to exploit or probe our infrastructure</li>
                <li>Scrape, reverse-engineer, or copy the platform or its features</li>
                <li>Use the service to collect data about individuals without a lawful basis</li>
                <li>Resell access to LeadFlowX without a written agreement</li>
                <li>Interfere with other users&apos; ability to use the service</li>
                <li>Upload logos, images, or other branding assets that you do not own or have the rights to use, or that infringe another party&apos;s trademark or copyright</li>
              </ul>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">5. Payment Terms</h2>
              <p className="mb-2">
                LeadFlowX offers a free plan and paid Individual and Organization plans:
              </p>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li><span className="text-text-primary font-medium">Free</span> — core CRM and AI features to get started, including a preview of branded outreach limited to 5 custom-styled email sends per workspace. Includes a 7-day full-access trial and requires no credit card.</li>
                <li><span className="text-text-primary font-medium">Individual</span> — $15/month, or $129/year (saving $51 versus monthly). Higher lead allowances, more connected email accounts, and unlimited branded and custom-styled email.</li>
                <li><span className="text-text-primary font-medium">Organization</span> — $29/month, or $249/year (saving $99 versus monthly). Everything in Individual, plus team members with roles, sub-accounts, and higher limits for growing teams.</li>
              </ul>
              <p className="mt-3">
                After your trial ends, you must subscribe to continue using paid features. Paid plans are billed in advance for the period you select. Fees are non-refundable except as required by law. We may change pricing with 30 days&apos; notice; existing plans are protected at their current rate until the end of the billing cycle.
              </p>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">6. Intellectual Property</h2>
              <p>
                LeadFlowX and its original content, features, and functionality are owned by LeadFlowX and are protected by copyright, trademark, and other intellectual property laws. You retain ownership of the data and branding assets (such as logos) you import or upload into the platform. By uploading a logo or other branding asset, you grant us a limited license to store, reproduce, and display it for the purpose of operating the service on your behalf — including showing it in the emails you send and on your public capture, QR, booking, and form pages. We grant you a limited, non-exclusive, non-transferable license to use the service for your internal business purposes during your subscription.
              </p>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">7. Limitation of Liability</h2>
              <p>
                To the maximum extent permitted by law, LeadFlowX shall not be liable for any indirect, incidental, special, consequential, or punitive damages, including loss of profits, data, or business opportunities, arising out of your use of or inability to use the service. Our total liability shall not exceed the amount you paid us in the 12 months preceding the claim.
              </p>
              <p className="mt-2">
                The service is provided &quot;as is&quot; without warranties of any kind, either express or implied.
              </p>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">8. Termination</h2>
              <p>
                You may cancel your subscription at any time from your account settings. We may terminate or suspend your access immediately if you violate these Terms. Upon termination, your right to use the service ceases. You can export your data for 30 days after termination; after that, data is deleted per our retention policy.
              </p>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">9. Advertising</h2>
              <p className="mb-2">
                LeadFlowX displays advertisements through Google AdSense and other advertising partners. By using our service, you acknowledge that:
              </p>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li>Advertisements may be shown on certain pages of the platform</li>
                <li>Google and its partners may use cookies to personalize ads based on your browsing history</li>
                <li>You can opt out of personalized ads through Google&apos;s Ad Settings</li>
                <li>We are not responsible for the content of third-party advertisements</li>
              </ul>
              <p className="mt-3">
                For more information about how advertising cookies are used, see our <Link href="/cookies" className="text-primary hover:text-primary-light transition-colors underline">Cookie Policy</Link>.
              </p>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">10. Governing Law</h2>
              <p>
                These Terms are governed by and construed in accordance with the laws of the State of Delaware, USA, without regard to conflict of law principles. Any disputes arising under these Terms shall be resolved in the state or federal courts located in Delaware. You consent to the personal jurisdiction of such courts.
              </p>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">Contact Us</h2>
              <p>
                Questions about these Terms? Email us at <span className="text-primary">contact@codeflowx.dev</span>.
              </p>
            </section>
          </div>
        </div>

        {/* Footer */}
        <footer className="mt-12 text-center text-text-secondary text-sm">
          <div className="flex flex-wrap justify-center gap-4 mb-4">
            <Link href="/privacy" className="hover:text-text-primary transition-colors">Privacy Policy</Link>
            <Link href="/terms" className="text-primary hover:text-primary-light transition-colors">Terms of Service</Link>
            <Link href="/cookies" className="hover:text-text-primary transition-colors">Cookie Policy</Link>
          </div>
          <p>&copy; 2026 LeadFlowX. All rights reserved.</p>
        </footer>
      </main>
    </div>
  );
}
