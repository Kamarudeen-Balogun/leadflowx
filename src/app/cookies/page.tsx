"use client";

import Link from 'next/link';
import { useState, useEffect } from 'react';

export default function CookiePolicyPage() {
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
          <h1 className="text-[length:var(--text-headline-xl)] font-bold mb-2">Cookie Policy</h1>
          <p className="text-text-secondary text-sm mb-8">Last updated: July 12, 2026</p>

          <div className="space-y-8 text-text-secondary text-[length:var(--text-body-lg)] leading-relaxed">
            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">What Are Cookies?</h2>
              <p>
                Cookies are small text files stored on your device when you visit a website. They help the site remember your preferences, keep you signed in, and provide analytics data to improve the experience. LeadFlowX uses cookies and similar technologies (like localStorage) to operate our platform.
              </p>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">Types of Cookies We Use</h2>

              <div className="space-y-4 mt-4">
                <div className="glass-card p-4 sm:p-5">
                  <h3 className="text-text-primary font-semibold mb-2">Essential Cookies</h3>
                  <p>
                    These are required for the platform to function. They handle authentication, session management, and security. Without these cookies, you cannot sign in or use core features. These cannot be disabled while using LeadFlowX.
                  </p>
                </div>

                <div className="glass-card p-4 sm:p-5">
                  <h3 className="text-text-primary font-semibold mb-2">Analytics Cookies</h3>
                  <p>
                    We use analytics tools to understand how users interact with LeadFlowX — which pages are visited, how long sessions last, and where issues occur. This data helps us improve performance and prioritize features. Analytics data is aggregated and does not identify you personally.
                  </p>
                </div>

                <div className="glass-card p-4 sm:p-5">
                  <h3 className="text-text-primary font-semibold mb-2">Preference Cookies</h3>
                  <p>
                    These remember your settings, such as your theme preference (light or dark mode), UI layout choices, and notification settings. They provide a personalized experience and are stored locally in your browser.
                  </p>
                </div>

                <div className="glass-card p-4 sm:p-5">
                  <h3 className="text-text-primary font-semibold mb-2">Advertising Cookies</h3>
                  <p>
                    We use Google AdSense to display advertisements. Google and its partners use cookies to serve ads based on your prior visits to our website or other websites. These cookies allow Google and its partners to serve ads that are more relevant to your interests. You can opt out of personalized advertising by visiting <a href="https://www.google.com/settings/ads" className="text-primary hover:text-primary-light transition-colors underline" target="_blank" rel="noopener noreferrer">Google Ads Settings</a> or <a href="https://www.aboutads.info/choices/" className="text-primary hover:text-primary-light transition-colors underline" target="_blank" rel="noopener noreferrer">www.aboutads.info/choices</a>.
                  </p>
                </div>
              </div>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">How to Manage Cookies</h2>
              <p className="mb-2">
                You can control cookies through your browser settings:
              </p>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li><span className="text-text-primary font-medium">Block cookies</span> — prevent all or specific cookies from being set</li>
                <li><span className="text-text-primary font-medium">Delete cookies</span> — remove existing cookies from your browser</li>
                <li><span className="text-text-primary font-medium">Cookie preferences</span> — some browsers let you set per-site cookie rules</li>
              </ul>
              <p className="mt-3">
                Please note that disabling essential cookies will prevent you from signing in or using LeadFlowX. Disabling analytics cookies has no impact on functionality.
              </p>
              <p className="mt-2">
                For our own preference settings (like theme), you can also clear them via your browser&apos;s localStorage management.
              </p>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">Third-Party Cookies</h2>
              <p className="mb-2">
                LeadFlowX integrates with a limited number of third-party services that may set their own cookies:
              </p>
              <ul className="list-disc list-inside space-y-1 ml-2">
                <li><span className="text-text-primary font-medium">Stripe</span> — payment processing (only on billing pages)</li>
                <li><span className="text-text-primary font-medium">Supabase</span> — authentication and database</li>
                <li><span className="text-text-primary font-medium">Analytics providers</span> — usage tracking and error monitoring</li>
              </ul>
              <p className="mt-3">
                These third parties have their own privacy and cookie policies. We encourage you to review them. We do not allow third parties to use cookies for advertising or tracking purposes beyond operating the services we rely on.
              </p>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">Updates to This Policy</h2>
              <p>
                We may update this Cookie Policy as we add new features or integrations. Changes will be posted on this page with an updated revision date.
              </p>
            </section>

            <section>
              <h2 className="text-text-primary text-[length:var(--text-headline-md)] font-semibold mb-3">Contact Us</h2>
              <p>
                Questions about our use of cookies? Email us at <span className="text-primary">privacy@leadflowx.com</span>.
              </p>
            </section>
          </div>
        </div>

        {/* Footer */}
        <footer className="mt-12 text-center text-text-secondary text-sm">
          <div className="flex flex-wrap justify-center gap-4 mb-4">
            <Link href="/privacy" className="hover:text-text-primary transition-colors">Privacy Policy</Link>
            <Link href="/terms" className="hover:text-text-primary transition-colors">Terms of Service</Link>
            <Link href="/cookies" className="text-primary hover:text-primary-light transition-colors">Cookie Policy</Link>
          </div>
          <p>&copy; 2026 LeadFlowX. All rights reserved.</p>
        </footer>
      </main>
    </div>
  );
}
