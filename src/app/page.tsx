"use client";

import Link from 'next/link';
import Image from 'next/image';
import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { LoginModal } from '@/components/ui/LoginModal';
import { SignupModal } from '@/components/ui/SignupModal';
import { ThemeSwitcher } from '@/components/ui/ThemeSwitcher';

const features = [
  { 
    icon: 'enrichment', 
    color: 'var(--color-secondary)',
    title: 'AI Enrichment', 
    desc: 'LeadFlowX enriches every lead with firmographic, technographic, and intent data the moment it lands.' 
  },
  { 
    icon: 'scoring', 
    color: 'var(--color-tertiary)',
    title: 'Intent Scoring', 
    desc: 'Every lead gets a live intent score, so your team always knows exactly who to reach out to next.' 
  },
  { 
    icon: 'outreach', 
    color: 'var(--color-warning)',
    title: 'Smart Outreach', 
    desc: 'Generate personalized, on-brand email sequences from enriched lead data in a single click.' 
  },
  { 
    icon: 'pipeline', 
    color: 'var(--color-primary)',
    title: 'Visual Pipeline', 
    desc: 'Drag leads through a fully customizable kanban pipeline, from first touch to closed-won.' 
  },
  { 
    icon: 'reply', 
    color: 'var(--color-secondary)',
    title: 'Reply Detection', 
    desc: 'Replies, out-of-office notes, and bounces are automatically detected and routed to the right rep.' 
  },
  { 
    icon: 'webhook', 
    color: 'var(--color-tertiary-container)',
    title: 'Webhook Ingestion', 
    desc: 'Connect any source with production-ready webhooks — no engineering lift required.' 
  },
];

const individualPlans = [
  {
    name: 'Free Trial',
    price: '$0',
    period: '/ 7 days',
    features: ['50 leads/month', '1 email account', 'AI enrichment & scoring', 'Email sequences', 'Basic workflows'],
    cta: 'Start Free',
    highlight: false,
  },
  {
    name: 'Starter',
    price: '$15',
    period: '/mo',
    features: ['200 leads/month', '1 email account', 'Workflow automation', 'Email tracking', 'AI lead scoring', 'Relevance scoring'],
    cta: 'Get Started',
    highlight: true,
  },
  {
    name: 'Starter Annual',
    price: '$129',
    period: '/yr',
    features: ['Unlimited leads', '2 email accounts', 'Everything in Starter', 'Priority AI processing', 'Analytics dashboard'],
    cta: 'Get Started',
    highlight: false,
  },
];

const orgPlans = [
  {
    name: 'Free Trial',
    price: '$0',
    period: '/ 7 days',
    features: ['50 leads/month', '1 email account', 'AI enrichment & scoring', 'Email sequences', '3 sub-accounts', 'Team invites & roles'],
    cta: 'Start Free',
    highlight: false,
  },
  {
    name: 'Team Monthly',
    price: '$29',
    period: '/mo',
    features: ['500 leads/month', '3 email accounts', '5 sub-accounts', 'Team invites & roles', 'Priority AI processing', 'Advanced analytics', 'Webhook integrations'],
    cta: 'Get Started',
    highlight: true,
  },
  {
    name: 'Team Annual',
    price: '$249',
    period: '/yr',
    features: ['Unlimited leads', '10 email accounts', '12 sub-accounts', 'Team invites & roles', 'Priority support', 'Custom integrations', 'Advanced analytics', 'API access'],
    cta: 'Get Started',
    highlight: false,
  },
];

// Social links from environment variables
const TWITTER_URL = process.env.NEXT_PUBLIC_TWITTER_URL || '#';
const GITHUB_URL = process.env.NEXT_PUBLIC_GITHUB_URL || '#';
const LINKEDIN_URL = process.env.NEXT_PUBLIC_LINKEDIN_URL || '#';

// SVG Icons as components
const EnrichmentIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round">
    <path d="M12 2v4M12 18v4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M2 12h4M18 12h4M4.9 19.1l2.8-2.8M16.3 7.7l2.8-2.8"/>
  </svg>
);

const ScoringIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M3 17l6-6 4 4 8-8"/>
  </svg>
);

const OutreachIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/>
  </svg>
);

const PipelineIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
    <rect x="3" y="3" width="7" height="7" rx="1.5"/>
    <rect x="14" y="3" width="7" height="7" rx="1.5"/>
    <rect x="3" y="14" width="7" height="7" rx="1.5"/>
    <rect x="14" y="14" width="7" height="7" rx="1.5"/>
  </svg>
);

const ReplyIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 11.5a8.5 8.5 0 1 1-4-7.2L21 3l-1.2 4.9"/>
  </svg>
);

const WebhookIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round">
    <path d="M4 20V10M10 20V4M16 20v-7M22 20v-3"/>
  </svg>
);

const CheckIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12l5 5L20 7"/>
  </svg>
);

const getFeatureIcon = (icon: string) => {
  switch (icon) {
    case 'enrichment': return <EnrichmentIcon />;
    case 'scoring': return <ScoringIcon />;
    case 'outreach': return <OutreachIcon />;
    case 'pipeline': return <PipelineIcon />;
    case 'reply': return <ReplyIcon />;
    case 'webhook': return <WebhookIcon />;
    default: return <EnrichmentIcon />;
  }
};

export default function LandingPage() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [showSignup, setShowSignup] = useState(false);
  const [pricingTab, setPricingTab] = useState<'individual' | 'organization'>('individual');

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      setIsLoggedIn(!!user);
    });
  }, []);

  return (
    <div className="min-h-screen bg-bg-deep text-text-primary font-sans antialiased">
      {/* Navigation */}
      <nav className="sticky top-0 z-50 bg-bg-deep/90 backdrop-blur-md border-b border-border-subtle">
        <div className="max-w-[1240px] mx-auto px-5 sm:px-10 h-[68px] flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <Image src="/logo.svg" alt="LeadFlowX Logo" width={28} height={28} className="w-7 h-7" unoptimized />
            <span className="text-[17px] font-extrabold tracking-tight">LeadFlowX</span>
          </Link>
          
          <div className="hidden md:flex items-center gap-9">
            <a href="#features" className="text-[14.5px] font-semibold text-text-secondary hover:text-text-primary relative group transition-colors">
              Features
              <span className="absolute left-0 bottom-0 h-0.5 w-0 bg-primary group-hover:w-full transition-all duration-200"/>
            </a>
            <a href="#pricing" className="text-[14.5px] font-semibold text-text-secondary hover:text-text-primary relative group transition-colors">
              Pricing
              <span className="absolute left-0 bottom-0 h-0.5 w-0 bg-primary group-hover:w-full transition-all duration-200"/>
            </a>
          </div>
          
          <div className="flex items-center gap-4">
            <ThemeSwitcher />
            {isLoggedIn ? (
              <Link 
                href="/dashboard" 
                className="inline-flex items-center justify-center h-10 px-5 rounded-[9px] bg-primary text-white text-sm font-bold shadow-lg hover:bg-primary-light transition-all"
              >
                Go to App
              </Link>
            ) : (
              <>
                <button 
                  onClick={() => setShowLogin(true)} 
                  className="hidden sm:block text-[14.5px] font-semibold text-text-secondary hover:text-text-primary transition-colors"
                >
                  Sign In
                </button>
                <button 
                  onClick={() => setShowSignup(true)} 
                  className="h-10 px-5 rounded-[9px] bg-primary text-white text-sm font-bold shadow-lg hover:bg-primary-light transition-all"
                >
                  Start Free Trial
                </button>
              </>
            )}
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="py-16 sm:py-[84px] px-5 sm:px-10">
        <div className="max-w-[1240px] mx-auto grid lg:grid-cols-[1fr_1.15fr] gap-12 lg:gap-16 items-center">
          {/* Left Content */}
          <div>
            <h1 className="text-4xl sm:text-[48px] font-extrabold leading-[1.12] tracking-[-0.025em]">
              Capture, enrich, and close leads on <span className="text-primary">autopilot.</span>
            </h1>
            <p className="mt-5 text-[16.5px] leading-[1.65] text-text-secondary max-w-[460px]">
              LeadFlowX uses AI to enrich leads, score intent, draft outreach, and track replies — so you can focus on closing deals.
            </p>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3.5 mt-8">
              {isLoggedIn ? (
                <Link 
                  href="/dashboard" 
                  className="inline-flex items-center justify-center h-[52px] px-6 rounded-[11px] bg-primary text-white text-[15.5px] font-bold shadow-lg hover:bg-primary-light transition-all"
                >
                  Go to Dashboard
                </Link>
              ) : (
                <>
                  <button 
                    onClick={() => setShowSignup(true)} 
                    className="inline-flex items-center justify-center h-[52px] px-6 rounded-[11px] bg-primary text-white text-[15.5px] font-bold shadow-lg hover:bg-primary-light transition-all"
                  >
                    Start Free Trial
                  </button>
                  <a 
                    href="#pricing" 
                    className="inline-flex items-center justify-center h-[52px] px-6 rounded-[11px] bg-surface-container text-text-primary text-[15.5px] font-bold border-2 border-border-subtle hover:border-primary hover:text-primary transition-all"
                  >
                    View Pricing
                  </a>
                </>
              )}
            </div>
            <p className="mt-4 text-[13px] text-text-secondary">No credit card required · 7-day free trial</p>
          </div>

          {/* Right - Dashboard Mockup */}
          <div className="relative">
            {/* Main Dashboard Card */}
            <div className="relative rounded-[20px] border border-border-subtle bg-surface-card shadow-2xl overflow-visible">
              {/* Topbar */}
              <div className="flex items-center justify-between px-5 py-3.5 border-b border-border-subtle">
                <span className="text-[13px] font-bold text-text-secondary">Dashboard</span>
                <div className="flex gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-surface-container-highest"/>
                  <span className="w-2.5 h-2.5 rounded-full bg-surface-container-highest"/>
                  <span className="w-2.5 h-2.5 rounded-full bg-surface-container-highest"/>
                </div>
              </div>
              
              {/* Tabs */}
              <div className="flex gap-4 px-5 pt-2.5">
                <span className="text-xs font-bold text-primary pb-2 border-b-2 border-primary">Overview</span>
                <span className="text-xs font-bold text-text-secondary pb-2">Enrichment</span>
                <span className="text-xs font-bold text-text-secondary pb-2">Workflow</span>
              </div>
              
              {/* Dashboard Body */}
              <div className="flex gap-4 p-[18px_20px_22px] items-start">
                {/* Flow Nodes */}
                <div className="flex flex-col gap-2.5 pt-1.5">
                  <div className="w-9 h-9 rounded-[11px] bg-secondary flex items-center justify-center text-white hover:scale-108 transition-transform cursor-default">
                    <WebhookIcon />
                  </div>
                  <div className="w-9 h-9 rounded-[11px] bg-primary flex items-center justify-center text-white hover:scale-108 transition-transform cursor-default">
                    <EnrichmentIcon />
                  </div>
                  <div className="w-9 h-9 rounded-[11px] bg-tertiary flex items-center justify-center text-white hover:scale-108 transition-transform cursor-default">
                    <ScoringIcon />
                  </div>
                </div>
                
                {/* Stage Board */}
                <div className="flex-1 grid grid-cols-3 gap-3">
                  {/* Meeting Scheduled */}
                  <div className="bg-surface-container border border-border-subtle rounded-xl p-2.5 min-h-[190px]">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-text-secondary uppercase tracking-wider mb-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary"/>
                      Meeting Scheduled
                    </div>
                    <div className="space-y-2">
                      <div className="bg-surface-container-high border border-border-subtle rounded-lg p-2 hover:border-primary transition-colors">
                        <div className="text-[11.5px] font-bold">Sarah Lee</div>
                        <div className="text-[10.5px] text-text-secondary">Dorsine Corp.</div>
                      </div>
                      <div className="bg-surface-container-high border border-border-subtle rounded-lg p-2 hover:border-primary transition-colors">
                        <div className="text-[11.5px] font-bold">Marco Voss</div>
                        <div className="text-[10.5px] text-text-secondary">Trylera Inc.</div>
                      </div>
                    </div>
                  </div>
                  
                  {/* Qualified */}
                  <div className="bg-surface-container border border-border-subtle rounded-xl p-2.5 min-h-[190px]">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-text-secondary uppercase tracking-wider mb-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-warning"/>
                      Qualified
                    </div>
                    <div className="space-y-2">
                      <div className="bg-surface-container-high border border-border-subtle rounded-lg p-2 hover:border-primary transition-colors">
                        <div className="text-[11.5px] font-bold">Priya Anand</div>
                        <div className="text-[10.5px] text-text-secondary">Bexley Ltd.</div>
                      </div>
                      <div className="bg-surface-container-high border border-border-subtle rounded-lg p-2 hover:border-primary transition-colors">
                        <div className="text-[11.5px] font-bold">Owen Frost</div>
                        <div className="text-[10.5px] text-text-secondary">Nordal Co.</div>
                      </div>
                    </div>
                  </div>
                  
                  {/* Sequencing */}
                  <div className="bg-surface-container border border-border-subtle rounded-xl p-2.5 min-h-[190px]">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-text-secondary uppercase tracking-wider mb-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-tertiary"/>
                      Sequencing
                    </div>
                    <div className="space-y-2">
                      <div className="bg-surface-container-high border border-border-subtle rounded-lg p-2 hover:border-primary transition-colors">
                        <div className="text-[11.5px] font-bold">Elin Wren</div>
                        <div className="text-[10.5px] text-text-secondary">Ashfen Group</div>
                      </div>
                      <div className="bg-surface-container-high border border-border-subtle rounded-lg p-2 hover:border-primary transition-colors">
                        <div className="text-[11.5px] font-bold">David Kwan</div>
                        <div className="text-[10.5px] text-text-secondary">Halloway Co.</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Featured Lead Card */}
            <div className="hidden lg:block absolute top-[92px] left-[178px] w-[230px] bg-surface-container border border-border-subtle rounded-[14px] shadow-2xl p-3.5 z-5">
              <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-white text-xs font-bold">
                    SL
                  </div>
                  <div>
                    <div className="text-[13px] font-bold">Sarah Lee</div>
                    <div className="text-[10.5px] text-text-secondary">Dorsine Corp.</div>
                  </div>
                </div>
                <span className="bg-surface-container-high text-primary text-[10.5px] font-extrabold px-2 py-1 rounded-full">
                  Score 94
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-text-secondary py-1.5 border-t border-dashed border-border-subtle">
                <svg viewBox="0 0 24 24" fill="none" className="w-3 h-3 flex-shrink-0">
                  <rect x="4" y="4" width="16" height="16" rx="2" stroke="currentColor" strokeWidth="1.6"/>
                  <path d="M4 6l8 6 8-6" stroke="currentColor" strokeWidth="1.6"/>
                </svg>
                sarah@dorsine.com
              </div>
              <div className="flex items-center gap-1.5 text-[11px] text-text-secondary py-1.5 border-t border-dashed border-border-subtle">
                <svg viewBox="0 0 24 24" fill="none" className="w-3 h-3 flex-shrink-0">
                  <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.3 1.8.6 2.7a2 2 0 0 1-.5 2.1L8 9.7a16 16 0 0 0 6 6l1.2-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.5 2.7.6a2 2 0 0 1 1.7 2z" stroke="currentColor" strokeWidth="1.6"/>
                </svg>
                800-355-2155
              </div>
            </div>

            {/* Partners Float Card */}
            <div className="hidden lg:block absolute -right-6 -bottom-8 w-[290px] bg-surface-container border border-border-subtle rounded-[14px] shadow-2xl p-4 z-6">
              <div className="text-[12.5px] font-bold mb-3">Partners on Webhook ingestion</div>
              <div className="flex gap-2 mb-3">
                <div className="flex-1 h-8 border border-border-subtle rounded-lg bg-surface-container-high flex items-center justify-center text-[9.5px] font-extrabold text-text-secondary">
                  HubSpot
                </div>
                <div className="flex-1 h-8 border border-border-subtle rounded-lg bg-surface-container-high flex items-center justify-center text-[9.5px] font-extrabold text-text-secondary">
                  Salesforce
                </div>
                <div className="flex-1 h-8 border border-border-subtle rounded-lg bg-surface-container-high flex items-center justify-center text-[9.5px] font-extrabold text-text-secondary">
                  make.com
                </div>
              </div>
              <div className="h-14 flex items-end gap-1">
                {[35, 55, 40, 70, 50, 85, 65, 95].map((h, i) => (
                  <div 
                    key={i} 
                    className="flex-1 bg-gradient-to-t from-primary to-primary-light rounded-t opacity-85"
                    style={{ height: `${h}%` }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 sm:py-[110px] px-5 sm:px-10 bg-surface-dim">
        <div className="max-w-[1240px] mx-auto">
          <div className="text-center max-w-[560px] mx-auto mb-14">
            <span className="inline-block text-[12.5px] font-bold text-primary bg-surface-container px-3 py-1.5 rounded-full mb-4">
              Platform
            </span>
            <h2 className="text-3xl sm:text-[34px] font-extrabold tracking-[-0.02em]">
              Everything you need to close more deals.
            </h2>
            <p className="mt-3.5 text-[15.5px] leading-[1.6] text-text-secondary">
              From the moment a lead lands, LeadFlowX enriches, scores, and routes it — so your team spends time closing, not researching.
            </p>
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-0.5 bg-border-subtle border border-border-subtle rounded-[18px] overflow-hidden">
            {features.map((f) => (
              <div 
                key={f.title} 
                className="bg-surface-container p-8 sm:p-[34px_30px] hover:bg-surface-container-high transition-colors cursor-default group"
              >
                <div 
                  className="w-11 h-11 rounded-[13px] flex items-center justify-center text-white mb-4 group-hover:scale-105 transition-transform"
                  style={{ background: f.color }}
                >
                  <div className="w-5 h-5">
                    {getFeatureIcon(f.icon)}
                  </div>
                </div>
                <h3 className="text-[17px] font-bold mb-2">{f.title}</h3>
                <p className="text-[14px] text-text-secondary leading-[1.6]">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20 sm:py-[110px] px-5 sm:px-10 bg-bg-deep">
        <div className="max-w-[1240px] mx-auto">
          <div className="text-center max-w-[560px] mx-auto mb-14">
            <span className="inline-block text-[12.5px] font-bold text-primary bg-surface-container px-3 py-1.5 rounded-full mb-4">
              Pricing
            </span>
            <h2 className="text-3xl sm:text-[34px] font-extrabold tracking-[-0.02em]">
              Simple, transparent pricing.
            </h2>
              <p className="mt-3.5 text-[15.5px] leading-[1.6] text-text-secondary">
                Start free, upgrade when you&apos;re ready. No hidden fees, cancel anytime.
              </p>
            {/* Individual / Organization Toggle */}
            <div className="flex items-center justify-center gap-1 mt-6 bg-surface-container rounded-full p-1 max-w-[280px] mx-auto">
              <button
                onClick={() => setPricingTab('individual')}
                className={`flex-1 text-[13px] font-semibold py-2 rounded-full transition-all ${
                  pricingTab === 'individual'
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                Individual
              </button>
              <button
                onClick={() => setPricingTab('organization')}
                className={`flex-1 text-[13px] font-semibold py-2 rounded-full transition-all ${
                  pricingTab === 'organization'
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                Organization
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 max-w-[980px] mx-auto items-start">
            {(pricingTab === 'individual' ? individualPlans : orgPlans).map((plan) => (
              <div 
                key={plan.name}
                className={`relative bg-surface-container border rounded-[18px] p-6 transition-all ${
                  plan.highlight 
                    ? 'bg-gradient-to-br from-primary to-primary-light border-transparent scale-105 shadow-lg' 
                    : 'border-border-subtle hover:border-primary'
                }`}
              >
                {plan.highlight && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-surface-container text-primary text-[11px] font-extrabold px-3 py-1 rounded-full tracking-wider">
                    Most Popular
                  </span>
                )}
                <div className={`text-[13.5px] font-bold uppercase tracking-wider ${plan.highlight ? 'text-white/80' : 'text-text-secondary'}`}>
                  {plan.name}
                </div>
                <div className={`text-[38px] font-extrabold mt-2 tracking-[-0.02em] ${plan.highlight ? 'text-white' : ''}`}>
                  {plan.price} <span className={`text-[15px] font-semibold ${plan.highlight ? 'text-white/80' : 'text-text-secondary'}`}>{plan.period}</span>
                </div>
                <div className="mt-5 space-y-2.5">
                  {plan.features.map((f) => (
                    <div key={f} className={`flex items-center gap-2.5 text-[13.5px] ${plan.highlight ? 'text-white/90' : 'text-text-secondary'}`}>
                      <div className="w-4 h-4">
                        <CheckIcon />
                      </div>
                      {f}
                    </div>
                  ))}
                </div>
                <button 
                  onClick={() => !isLoggedIn && setShowSignup(true)}
                  className={`w-full h-11 rounded-[10px] font-bold text-sm mt-6 transition-all hover:scale-[0.97] ${
                    plan.highlight 
                      ? 'bg-surface-container text-primary hover:bg-surface-container-high' 
                      : 'bg-surface-container-high text-text-primary hover:bg-surface-container-highest'
                  }`}
                >
                  {isLoggedIn ? 'Upgrade' : plan.cta}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-surface-dim text-text-secondary py-16 px-5 sm:px-10 border-t border-border-subtle">
        <div className="max-w-[1240px] mx-auto">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 sm:gap-10 pb-11 border-b border-border-subtle">
            <div className="col-span-2 sm:col-span-1">
              <div className="flex items-center gap-2.5 text-text-primary mb-3.5">
                <Image src="/logo.svg" alt="LeadFlowX Logo" width={28} height={28} className="w-7 h-7" unoptimized />
                <span className="text-[17px] font-extrabold tracking-tight">LeadFlowX</span>
              </div>
              <p className="text-[13.5px] leading-[1.6] text-text-secondary max-w-[260px]">
                AI-powered lead enrichment, scoring, and outreach for modern sales teams.
              </p>
            </div>
            
            <div>
              <h4 className="text-text-primary text-[13.5px] font-bold mb-4 tracking-wide">Product</h4>
              <div className="space-y-1">
                <a href="#features" className="block text-[13.5px] py-1.5 hover:text-text-primary transition-colors">Features</a>
                <Link href="/how-it-works" className="block text-[13.5px] py-1.5 hover:text-text-primary transition-colors">How It Works</Link>
                <a href="#pricing" className="block text-[13.5px] py-1.5 hover:text-text-primary transition-colors">Pricing</a>
              </div>
            </div>
            
            <div>
              <h4 className="text-text-primary text-[13.5px] font-bold mb-4 tracking-wide">Company</h4>
              <div className="space-y-1">
                <Link href="/about" className="block text-[13.5px] py-1.5 hover:text-text-primary transition-colors">About</Link>
                <Link href="/docs/getting-started" className="block text-[13.5px] py-1.5 hover:text-text-primary transition-colors">Documentation</Link>
                <a href="#" className="block text-[13.5px] py-1.5 hover:text-text-primary transition-colors">Blog</a>
              </div>
            </div>
            
            <div>
              <h4 className="text-text-primary text-[13.5px] font-bold mb-4 tracking-wide">Legal</h4>
              <div className="space-y-1">
                <Link href="/privacy" className="block text-[13.5px] py-1.5 hover:text-text-primary transition-colors">Privacy Policy</Link>
                <Link href="/terms" className="block text-[13.5px] py-1.5 hover:text-text-primary transition-colors">Terms of Service</Link>
                <Link href="/cookies" className="block text-[13.5px] py-1.5 hover:text-text-primary transition-colors">Cookies</Link>
              </div>
            </div>
          </div>
          
          <div className="flex flex-col sm:flex-row items-center justify-between pt-6 gap-4">
            <p className="text-[12.5px] text-text-secondary">© 2026 LeadFlowX. All rights reserved. Built by <a href="https://codeflowx.dev" target="_blank" rel="noopener noreferrer" className="font-semibold text-text-primary hover:text-primary transition-colors">Balogun Kamarudeen</a> · <a href="https://github.com/Kamarudeen-Balogun" target="_blank" rel="noopener noreferrer" className="font-semibold text-text-primary hover:text-primary transition-colors">GitHub</a></p>
            <div className="flex gap-3">
              <a href={TWITTER_URL} target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center hover:bg-surface-container-high transition-colors">
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 text-text-secondary">
                  <path d="M22 5.9c-.7.3-1.5.5-2.3.6.8-.5 1.5-1.3 1.8-2.3-.8.5-1.7.8-2.6 1a4.1 4.1 0 0 0-7 3.7A11.6 11.6 0 0 1 3.4 4.6a4.1 4.1 0 0 0 1.3 5.5c-.6 0-1.3-.2-1.8-.5v.1c0 2 1.4 3.6 3.3 4a4.1 4.1 0 0 1-1.8.1c.5 1.6 2 2.8 3.8 2.8A8.2 8.2 0 0 1 2 18.4a11.6 11.6 0 0 0 6.3 1.8c7.5 0 11.7-6.3 11.7-11.7v-.5c.8-.6 1.5-1.3 2-2.1z"/>
                </svg>
              </a>
              <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center hover:bg-surface-container-high transition-colors">
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 text-text-secondary">
                  <path d="M12 0C5.37 0 0 5.37 0 12c0 5.3 3.44 9.8 8.21 11.39.6.11.79-.26.79-.58v-2.23c-3.34.73-4.03-1.42-4.03-1.42-.55-1.39-1.33-1.76-1.33-1.76-1.09-.74.08-.73.08-.73 1.2.08 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.5 1 .1-.78.42-1.3.76-1.6-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.14-.35-.6-1.76.13-3.68 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 016 0c2.29-1.55 3.3-1.23 3.3-1.23.73 1.92.27 3.33.13 3.68.77.84 1.24 1.91 1.24 3.22 0 4.61-2.8 5.63-5.48 5.92.43.37.82 1.1.82 2.22v3.29c0 .32.19.7.8.58A12 12 0 0024 12c0-6.63-5.37-12-12-12z"/>
                </svg>
              </a>
              <a href={LINKEDIN_URL} target="_blank" rel="noopener noreferrer" className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center hover:bg-surface-container-high transition-colors">
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-4 h-4 text-text-secondary">
                  <path d="M19 3a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h14zM8.3 9.3H5.6V18h2.7V9.3zM7 8.1a1.6 1.6 0 100-3.1 1.6 1.6 0 000 3.1zM18.4 18v-4.8c0-2.6-1.4-3.8-3.2-3.8-1.5 0-2.1.8-2.5 1.4V9.3h-2.7s.04.7 0 8.7h2.7v-4.9c0-.3 0-.5.1-.7.2-.5.7-1.1 1.6-1.1 1.1 0 1.6.9 1.6 2.1V18h2.4z"/>
                </svg>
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
