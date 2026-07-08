"use client";

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { LoginModal } from '@/components/ui/LoginModal';
import { SignupModal } from '@/components/ui/SignupModal';

const plans = [
  {
    name: 'Free Trial',
    price: '$0',
    period: '14 days',
    description: 'Explore all features with no commitment',
    features: ['50 leads/month', '1 email account', 'AI enrichment & scoring', 'Email sequences', 'No sub-accounts'],
    cta: 'Start Free Trial',
    href: '/auth/signup',
    action: 'signup' as const,
    highlight: false,
  },
  {
    name: 'Monthly',
    price: '$29',
    period: '/month',
    description: 'For growing sales teams',
    features: ['500 leads/month', '3 email accounts', '3 sub-accounts', 'Priority AI processing', 'Advanced analytics', 'Webhook integrations'],
    cta: 'Start Monthly Plan',
    href: '/auth/signup?plan=monthly',
    highlight: true,
  },
  {
    name: 'Yearly',
    price: '$249',
    period: '/year',
    description: 'Best value — save $99/year',
    features: ['Unlimited leads', '10 email accounts', '10 sub-accounts', 'Priority support', 'Custom integrations', 'Advanced analytics', 'API access'],
    cta: 'Start Yearly Plan',
    href: '/auth/signup?plan=yearly',
    highlight: false,
  },
];

const features = [
  { icon: 'auto_awesome', title: 'AI Enrichment', desc: 'Automatically enrich leads with company data, intent signals, and research.' },
  { icon: 'trending_up', title: 'Intent Scoring', desc: 'Score leads 0-100 based on buying signals. Focus on high-intent prospects.' },
  { icon: 'send', title: 'Smart Outreach', desc: 'AI-drafted personalized emails. 3-step sequences with auto-follow-up.' },
  { icon: 'view_kanban', title: 'Visual Pipeline', desc: 'Drag-and-drop Kanban board. Track leads from inbound to closed-won.' },
  { icon: 'mail', title: 'Reply Detection', desc: 'IMAP-powered reply tracking. AI sentiment analysis on every response.' },
  { icon: 'webhook', title: 'Webhook Ingestion', desc: 'Capture leads from ads, forms, Make.com, or any webhook source.' },
];

export default function LandingPage() {
  const [dark, setDark] = useState(true);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [showSignup, setShowSignup] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('theme');
    const isDark = saved ? saved === 'dark' : true;
    setDark(isDark);
    document.documentElement.classList.toggle('light', !isDark);

    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      setIsLoggedIn(!!user);
    });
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
      <nav className="bg-bg-deep/80 backdrop-blur-md border-b border-border-subtle">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <img src="/logo.svg" alt="LeadFlowX" className="w-8 h-8" />
            <span className="text-lg font-bold">LeadFlowX</span>
          </div>
          <div className="hidden sm:flex items-center gap-4 text-sm text-text-secondary">
            <a href="#features" className="hover:text-text-primary transition-colors">Features</a>
            <a href="#pricing" className="hover:text-text-primary transition-colors">Pricing</a>
            <button onClick={toggleTheme} className="p-2 rounded-lg hover:bg-surface-container-high transition-colors" title="Toggle theme">
              <span className="material-symbols-outlined text-lg">{dark ? 'light_mode' : 'dark_mode'}</span>
            </button>
            {isLoggedIn ? (
              <Link href="/dashboard" className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors">
                Go to App
              </Link>
            ) : (
              <>
                <button onClick={() => setShowLogin(true)} className="hover:text-text-primary transition-colors font-medium">Sign In</button>
                <button onClick={() => setShowSignup(true)} className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors">
                  Get Started
                </button>
              </>
            )}
          </div>
          <div className="flex sm:hidden items-center gap-2">
            <button onClick={toggleTheme} className="p-2 rounded-lg hover:bg-surface-container-high transition-colors">
              <span className="material-symbols-outlined text-lg">{dark ? 'light_mode' : 'dark_mode'}</span>
            </button>
            {isLoggedIn ? (
              <Link href="/dashboard" className="px-3 py-1.5 rounded-lg bg-primary text-white text-sm font-semibold">
                App
              </Link>
            ) : (
              <>
                <button onClick={() => setShowLogin(true)} className="text-sm text-text-secondary px-2 font-medium">Sign In</button>
                <button onClick={() => setShowSignup(true)} className="px-3 py-1.5 rounded-lg bg-primary text-white text-sm font-semibold">
                  Get Started
                </button>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="py-20 sm:py-32 px-4 text-center">
        <div className="max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-semibold mb-6">
            <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
            AI-Powered B2B CRM
          </div>
          <h1 className="text-4xl sm:text-6xl font-bold tracking-tight mb-6">
            Capture, enrich, and close leads
            <span className="text-primary"> on autopilot</span>
          </h1>
          <p className="text-lg sm:text-xl text-text-secondary max-w-2xl mx-auto mb-8">
            LeadFlowX uses AI to enrich leads, score intent, draft outreach, and track replies — so you can focus on closing deals.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            {isLoggedIn ? (
              <Link href="/dashboard" className="w-full sm:w-auto px-8 py-3 rounded-lg bg-primary text-white font-semibold hover:bg-primary/90 transition-colors">
                Go to Dashboard
              </Link>
            ) : (
              <>
                <button onClick={() => setShowSignup(true)} className="w-full sm:w-auto px-8 py-3 rounded-lg bg-primary text-white font-semibold hover:bg-primary/90 transition-colors">
                  Start Free Trial
                </button>
                <a href="#pricing" className="w-full sm:w-auto px-8 py-3 rounded-lg border border-border-subtle text-text-primary font-semibold hover:bg-surface-container-high transition-colors">
                  View Pricing
                </a>
              </>
            )}
          </div>
          <p className="text-xs text-text-secondary/60 mt-4">No credit card required • 14-day free trial</p>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">Everything you need to close more deals</h2>
            <p className="text-text-secondary max-w-xl mx-auto">From lead capture to closed-won, LeadFlowX automates your entire sales pipeline.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f) => (
              <div key={f.title} className="glass-card p-6 hover:border-primary/20 transition-all">
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                  <span className="material-symbols-outlined text-primary">{f.icon}</span>
                </div>
                <h3 className="text-lg font-semibold mb-2">{f.title}</h3>
                <p className="text-sm text-text-secondary">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold mb-4">Simple, transparent pricing</h2>
            <p className="text-text-secondary max-w-xl mx-auto">Start free. Upgrade when you&apos;re ready. No hidden fees.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {plans.map((plan) => (
              <div
                key={plan.name}
                className={`glass-card p-6 flex flex-col ${plan.highlight ? 'border-primary/40 ring-1 ring-primary/20' : ''}`}
              >
                {plan.highlight && (
                  <span className="text-xs font-bold text-primary uppercase tracking-wider mb-2">Most Popular</span>
                )}
                <h3 className="text-xl font-bold">{plan.name}</h3>
                <div className="mt-2 mb-1">
                  <span className="text-4xl font-bold">{plan.price}</span>
                  <span className="text-text-secondary text-sm">{plan.period}</span>
                </div>
                <p className="text-sm text-text-secondary mb-6">{plan.description}</p>
                <ul className="space-y-3 mb-8 flex-1">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2 text-sm">
                      <span className="material-symbols-outlined text-tertiary text-lg mt-0.5">check_circle</span>
                      {f}
                    </li>
                  ))}
                </ul>
                <button
                  onClick={() => isLoggedIn ? window.location.href = plan.href : setShowSignup(true)}
                  className={`w-full py-2.5 rounded-lg font-semibold transition-colors ${
                    plan.highlight
                      ? 'bg-primary text-white hover:bg-primary/90'
                      : 'border border-border-subtle text-text-primary hover:bg-surface-container-high'
                  }`}
                >
                  {isLoggedIn ? 'Upgrade' : plan.cta}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-4">
        <div className="max-w-3xl mx-auto text-center glass-card p-10 sm:p-16">
          <h2 className="text-3xl font-bold mb-4">Ready to automate your sales pipeline?</h2>
          <p className="text-text-secondary mb-8">Join teams using LeadFlowX to capture, enrich, and close leads faster.</p>
          {isLoggedIn ? (
            <Link href="/dashboard" className="inline-block px-8 py-3 rounded-lg bg-primary text-white font-semibold hover:bg-primary/90 transition-colors">
              Go to Dashboard
            </Link>
          ) : (
            <button onClick={() => setShowSignup(true)} className="inline-block px-8 py-3 rounded-lg bg-primary text-white font-semibold hover:bg-primary/90 transition-colors">
              Start Your Free Trial
            </button>
          )}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border-subtle py-12 px-4">
        <div className="max-w-6xl mx-auto">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 mb-8">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <img src="/logo.svg" alt="LeadFlowX" className="w-6 h-6" />
                <span className="font-bold">LeadFlowX</span>
              </div>
              <p className="text-xs text-text-secondary">AI-powered B2B CRM for modern sales teams.</p>
            </div>
            <div>
              <h4 className="text-sm font-semibold mb-3">Product</h4>
              <ul className="space-y-2 text-xs text-text-secondary">
                <li><a href="#features" className="hover:text-text-primary">Features</a></li>
                <li><a href="#pricing" className="hover:text-text-primary">Pricing</a></li>
                <li><a href="#" className="hover:text-text-primary">Changelog</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-sm font-semibold mb-3">Resources</h4>
              <ul className="space-y-2 text-xs text-text-secondary">
                <li><Link href="/docs/getting-started" target="_blank" rel="noopener noreferrer" className="hover:text-text-primary">Documentation</Link></li>
                <li><Link href="/docs/api-reference" target="_blank" rel="noopener noreferrer" className="hover:text-text-primary">API Reference</Link></li>
                <li><a href="#" className="hover:text-text-primary">Blog</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-sm font-semibold mb-3">Legal</h4>
              <ul className="space-y-2 text-xs text-text-secondary">
                <li><Link href="/privacy" className="hover:text-text-primary">Privacy Policy</Link></li>
                <li><Link href="/terms" className="hover:text-text-primary">Terms of Service</Link></li>
                <li><Link href="/cookies" className="hover:text-text-primary">Cookie Policy</Link></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-border-subtle pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-xs text-text-secondary">&copy; 2026 LeadFlowX. All rights reserved.</p>
            <div className="flex items-center gap-4">
              <a href="#" className="text-text-secondary hover:text-text-primary">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M24 4.557c-.883.392-1.832.656-2.828.775 1.017-.609 1.798-1.574 2.165-2.724-.951.564-2.005.974-3.127 1.195-.897-.957-2.178-1.555-3.594-1.555-3.179 0-5.515 2.966-4.797 6.045-4.091-.205-7.719-2.165-10.148-5.144-1.29 2.213-.669 5.108 1.523 6.574-.806-.026-1.566-.247-2.229-.616-.054 2.281 1.581 4.415 3.949 4.89-.693.188-1.452.232-2.224.084.626 1.956 2.444 3.379 4.6 3.419-2.07 1.623-4.678 2.348-7.29 2.04 2.179 1.397 4.768 2.212 7.548 2.212 9.142 0 14.307-7.721 13.995-14.646.962-.695 1.797-1.562 2.457-2.549z"/></svg>
              </a>
              <a href="#" className="text-text-secondary hover:text-text-primary">
                <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24"><path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/></svg>
              </a>
            </div>
          </div>
        </div>
      </footer>

      {/* Auth Modals */}
      <LoginModal isOpen={showLogin} onClose={() => setShowLogin(false)} onSwitch={() => { setShowLogin(false); setShowSignup(true); }} />
      <SignupModal isOpen={showSignup} onClose={() => setShowSignup(false)} onSwitch={() => { setShowSignup(false); setShowLogin(true); }} />
    </div>
  );
}
