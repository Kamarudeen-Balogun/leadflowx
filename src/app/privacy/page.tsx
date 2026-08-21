"use client";

import Link from 'next/link';
import { useState, useEffect } from 'react';

export default function PrivacyPolicyPage() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('theme');
    const isDark = saved ? saved === 'dark' : false; // Default to light theme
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
          <h1 className="text-[length:var(--text-headline-xl)] font-bold mb-2">Privacy Policy</h1>
          <p className="text-text-secondary text-sm mb-8">Last updated: August 21, 2026</p>

          <div className="space-y-8 text-text-secondary text-[length:var(--text-body-lg)] leading-relaxed">
            <section>
              <p>
                LeadFlowX (&quot;we&quot;, &quot;us&quot;, or &quot;our&quot;) respects your privacy. This Privacy Policy explains how we collect, use, and protect your personal data when you use our CRM platform and related services.
              </p>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">1. Data We Collect</h2>
              <p className="mb-2">We collect information you provide directly, including:</p>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li>Account details (name, email, company name)</li>
                <li>Lead and contact data you import or create within the platform</li>
                <li>Billing information (processed securely via our payment provider)</li>
                <li>Communications you send through the platform</li>
                <li>Branding assets you upload (such as your company logo) and brand settings (colors, headline, and email template styles)</li>
              </ul>
              <p className="mt-3 mb-2">We also automatically collect:</p>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li>Usage data (features accessed, actions taken, session duration)</li>
                <li>Device and browser information (IP address, browser type, screen size)</li>
                <li>Cookies and similar tracking technologies (see our Cookie Policy)</li>
              </ul>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">2. How We Use Your Data</h2>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li>Provide and maintain the LeadFlowX service</li>
                <li>Enrich and score lead data using our built-in AI</li>
                <li>Send transactional emails (account alerts, sequence sends on your behalf)</li>
                <li>Display your branding — a logo you upload is stored and served from a public web address so it can be shown in the emails you send and on your public capture, QR, booking, and form pages. Do not upload a logo you do not have the rights to use or that you consider confidential.</li>
                <li>Improve product features and user experience</li>
                <li>Detect and prevent abuse, fraud, or security issues</li>
                <li>Communicate product updates and support responses</li>
              </ul>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">3. Data Sharing</h2>
              <p>
                We do not sell your data. We share information only with trusted service providers who help us operate the platform (hosting, email delivery, payment processing, and AI processing). All providers are contractually bound to handle data securely and only for the purposes we specify.
              </p>
              <p className="mt-2">
                We may also disclose data when required by law or to protect our legal rights.
              </p>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">4. Data Retention</h2>
              <p>
                We retain your account data for as long as your account is active. If you delete your account or cancel your subscription, we remove your data within 30 days. Aggregated, anonymized usage data may be retained indefinitely for analytics purposes.
              </p>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">5. Your Rights</h2>
              <p className="mb-2">Depending on your jurisdiction, you may have the right to:</p>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li>Access the personal data we hold about you</li>
                <li>Request correction or deletion of your data</li>
                <li>Object to or restrict certain processing activities</li>
                <li>Export your data in a portable format</li>
                <li>Withdraw consent where processing is based on consent</li>
              </ul>
              <p className="mt-3">
                To exercise any of these rights, email us at <span className="text-primary">contact@codeflowx.dev</span>.
              </p>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">6. Cookies</h2>
              <p>
                We use cookies to keep you signed in, remember your preferences, and analyze usage patterns. See our <Link href="/cookies" className="text-primary hover:text-primary-light transition-colors underline">Cookie Policy</Link> for details on the types of cookies we use and how to manage them.
              </p>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">7. Security</h2>
              <p>
                We encrypt data in transit using TLS. Sensitive credentials you connect — such as email account passwords and integration keys — are additionally encrypted at the application layer using authenticated AES-256-GCM. We also apply role-based access controls and run regular security reviews. No system is perfectly secure, so we encourage strong passwords and two-factor authentication on your account.
              </p>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">8. Children&apos;s Privacy</h2>
              <p>
                LeadFlowX is a B2B sales tool and is not intended for use by individuals under 16. We do not knowingly collect data from children. If you believe a child has provided us with personal data, please contact us and we will delete it.
              </p>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">9. Advertising</h2>
              <p className="mb-2">
                We use Google AdSense to display advertisements on LeadFlowX. Google AdSense uses cookies to serve ads based on your prior visits to our website or other websites. You can opt out of personalized advertising by visiting:
              </p>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li><a href="https://www.google.com/settings/ads" className="text-primary hover:text-primary-light transition-colors underline" target="_blank" rel="noopener noreferrer">Google Ads Settings</a></li>
                <li><a href="https://www.aboutads.info/choices/" className="text-primary hover:text-primary-light transition-colors underline" target="_blank" rel="noopener noreferrer">www.aboutads.info/choices</a></li>
              </ul>
              <p className="mt-3">
                Third-party vendors, including Google, use cookies to serve ads based on your prior visits to this website or other websites. You may opt out of personalized advertising by visiting the links above. This does not opt you out of being served ads, but the ads will be less relevant to you.
              </p>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">10. Changes to This Policy</h2>
              <p>
                We may update this Privacy Policy from time to time. Material changes will be communicated via email or an in-app notice at least 14 days before they take effect. Continued use of the service after changes are effective constitutes acceptance of the updated policy.
              </p>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">Contact Us</h2>
              <p>
                Questions about this Privacy Policy? Reach out at <span className="text-primary">contact@codeflowx.dev</span>.
              </p>
            </section>
          </div>
        </div>

        {/* Footer */}
        <footer className="mt-12 text-center text-text-secondary text-sm">
          <div className="flex flex-wrap justify-center gap-4 mb-4">
            <Link href="/privacy" className="text-primary hover:text-primary-light transition-colors">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-text-primary transition-colors">Terms of Service</Link>
            <Link href="/cookies" className="hover:text-text-primary transition-colors">Cookie Policy</Link>
          </div>
          <p>&copy; 2026 LeadFlowX. All rights reserved.</p>
        </footer>
      </main>
    </div>
  );
}
