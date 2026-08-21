"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { HowToSchema, BreadcrumbSchema } from "@/components/seo/StructuredData";

const steps = [
  {
    number: "01",
    icon: "person_add",
    title: "Import Your Leads",
    description: "Upload a CSV, connect your email, or share a QR code or capture form. You can also bring leads in through webhooks and integrations like Make.com and Zapier.",
    color: "text-primary",
    bgColor: "bg-primary/10",
  },
  {
    number: "02",
    icon: "psychology",
    title: "AI Enriches & Scores",
    description: "Our AI automatically researches each lead, pulling together company details and relevant public signals. Then it scores them 0–100 based on buying intent.",
    color: "text-success",
    bgColor: "bg-success/10",
  },
  {
    number: "03",
    icon: "auto_awesome",
    title: "Review AI Suggestions",
    description: "Stay in control with our human-in-the-loop system. Review AI-suggested emails, stage changes, and actions before they happen.",
    color: "text-purple-400",
    bgColor: "bg-purple-400/10",
  },
  {
    number: "04",
    icon: "mail",
    title: "Automated Outreach",
    description: "Send personalized emails without the busywork. AI drafts messages tailored to each lead, or you can write your own templates and reuse them.",
    color: "text-blue-400",
    bgColor: "bg-blue-400/10",
  },
  {
    number: "05",
    icon: "account_tree",
    title: "Track in Pipeline",
    description: "Watch leads move through your Kanban pipeline. Drag and drop to change stages, add notes, and track all interactions.",
    color: "text-orange-400",
    bgColor: "bg-orange-400/10",
  },
  {
    number: "06",
    icon: "trending_up",
    title: "Close More Deals",
    description: "With AI handling research and outreach, you focus on what matters most—building relationships and closing deals.",
    color: "text-pink-400",
    bgColor: "bg-pink-400/10",
  },
];

const useCases = [
  {
    title: "Sales Teams",
    description: "Focus on selling, not research. AI enriches your leads and drafts personalized outreach.",
    icon: "groups",
  },
  {
    title: "Marketing Agencies",
    description: "Manage multiple client pipelines with automated workflows and reporting.",
    icon: "business_center",
  },
  {
    title: "Real Estate",
    description: "Capture leads from property listings, automate follow-ups, and track viewings.",
    icon: "home",
  },
  {
    title: "Consultants",
    description: "Build relationships with prospects while AI handles the initial outreach.",
    icon: "psychology",
  },
  {
    title: "E-commerce",
    description: "Recover abandoned carts, request reviews, and nurture customers post-purchase.",
    icon: "shopping_cart",
  },
  {
    title: "SaaS Companies",
    description: "Onboard trial users, drive feature adoption, and keep customers engaged with automated follow-ups.",
    icon: "cloud",
  },
];

export default function HowItWorksPage() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('theme');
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
      <HowToSchema steps={steps.map((s) => ({ name: s.title, text: s.description }))} />
      <BreadcrumbSchema
        items={[
          { name: "Home", url: "/" },
          { name: "How It Works", url: "/how-it-works" },
        ]}
      />
      {/* Navigation */}
      <nav className="bg-bg-deep/80 backdrop-blur-md border-b border-border-subtle sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <img src="/logo.svg" alt="LeadFlowX" className="w-8 h-8" />
            <span className="text-lg font-bold">LeadFlowX</span>
          </Link>
          <div className="flex items-center gap-3">
            <button onClick={toggleTheme} className="p-2 rounded-lg hover:bg-surface-container-high transition-colors" title="Toggle theme">
              <span className="material-symbols-outlined text-lg">{dark ? 'light_mode' : 'dark_mode'}</span>
            </button>
            <Link href="/auth/login" className="text-sm font-medium text-text-secondary hover:text-text-primary transition-colors">
              Sign In
            </Link>
            <Link href="/auth/signup" className="h-9 px-4 rounded-lg bg-primary text-white text-sm font-bold hover:bg-primary-light transition-colors">
              Start Free
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/20 via-transparent to-success/10" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
          <div className="text-center">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20 mb-6">
              <span className="material-symbols-outlined text-primary text-sm">route</span>
              <span className="text-sm font-medium text-primary">Simple 6-Step Process</span>
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-text-primary mb-6">
              How LeadFlowX
              <span className="text-primary"> Works</span>
            </h1>
            <p className="text-lg text-text-secondary max-w-2xl mx-auto mb-8">
              From lead capture to deal closure, see how our AI-powered platform transforms your sales process in 6 simple steps.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link href="/auth/signup" className="inline-flex items-center justify-center h-12 px-6 rounded-xl bg-primary text-white font-bold hover:bg-primary-light transition-colors">
                Get Started Free
              </Link>
              <a href="/#features" className="inline-flex items-center justify-center h-12 px-6 rounded-xl bg-surface-container border border-border-subtle text-text-primary font-bold hover:border-primary transition-colors">
                View All Features
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* Steps Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold text-text-primary mb-4">
            Your Sales Process, Supercharged
          </h2>
          <p className="text-text-secondary max-w-xl mx-auto">
            Six steps to transform how you manage and close leads.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {steps.map((step, index) => (
            <div key={index} className="relative">
              <div className="bg-surface-container border border-border-subtle rounded-xl p-6 h-full hover:border-primary/30 transition-colors">
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0">
                    <div className={`w-12 h-12 rounded-xl ${step.bgColor} flex items-center justify-center`}>
                      <span className={`material-symbols-outlined text-2xl ${step.color}`}>
                        {step.icon}
                      </span>
                    </div>
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xs font-bold text-primary">{step.number}</span>
                      <h3 className="text-lg font-semibold text-text-primary">{step.title}</h3>
                    </div>
                    <p className="text-sm text-text-secondary">{step.description}</p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Use Cases Section */}
      <section className="bg-surface-container/30 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-text-primary mb-4">
              Built for Every Industry
            </h2>
            <p className="text-text-secondary max-w-xl mx-auto">
              LeadFlowX adapts to your business, whatever you do.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {useCases.map((useCase, index) => (
              <div
                key={index}
                className="flex items-center gap-4 p-4 rounded-xl bg-surface-container border border-border-subtle hover:border-primary/30 transition-colors"
              >
                <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-primary">{useCase.icon}</span>
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-text-primary">{useCase.title}</h3>
                  <p className="text-xs text-text-secondary">{useCase.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Timeline Comparison */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold text-text-primary mb-4">
            Save Hours Every Week
          </h2>
          <p className="text-text-secondary max-w-xl mx-auto">
            See how much time you save with AI automation.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
          <div className="bg-surface-container border border-border-subtle rounded-xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <span className="material-symbols-outlined text-error">schedule</span>
              <h3 className="text-lg font-semibold text-text-primary">Without LeadFlowX</h3>
            </div>
            <ul className="space-y-3">
              <li className="flex items-center gap-3 text-sm text-text-secondary">
                <span className="w-2 h-2 rounded-full bg-error" />
                2+ hours/day on manual research
              </li>
              <li className="flex items-center gap-3 text-sm text-text-secondary">
                <span className="w-2 h-2 rounded-full bg-error" />
                Generic copy-paste emails
              </li>
              <li className="flex items-center gap-3 text-sm text-text-secondary">
                <span className="w-2 h-2 rounded-full bg-error" />
                Leads fall through cracks
              </li>
              <li className="flex items-center gap-3 text-sm text-text-secondary">
                <span className="w-2 h-2 rounded-full bg-error" />
                No visibility into pipeline
              </li>
              <li className="flex items-center gap-3 text-sm text-text-secondary">
                <span className="w-2 h-2 rounded-full bg-error" />
                Inconsistent follow-ups
              </li>
            </ul>
          </div>

          <div className="bg-surface-container border border-success/30 rounded-xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <span className="material-symbols-outlined text-success">check_circle</span>
              <h3 className="text-lg font-semibold text-text-primary">With LeadFlowX</h3>
            </div>
            <ul className="space-y-3">
              <li className="flex items-center gap-3 text-sm text-text-secondary">
                <span className="w-2 h-2 rounded-full bg-success" />
                AI researches in seconds
              </li>
              <li className="flex items-center gap-3 text-sm text-text-secondary">
                <span className="w-2 h-2 rounded-full bg-success" />
                Personalized emails for each lead
              </li>
              <li className="flex items-center gap-3 text-sm text-text-secondary">
                <span className="w-2 h-2 rounded-full bg-success" />
                Every lead tracked & scored
              </li>
              <li className="flex items-center gap-3 text-sm text-text-secondary">
                <span className="w-2 h-2 rounded-full bg-success" />
                Visual pipeline dashboard
              </li>
              <li className="flex items-center gap-3 text-sm text-text-secondary">
                <span className="w-2 h-2 rounded-full bg-success" />
                Automated follow-up sequences
              </li>
            </ul>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="bg-primary/10 py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-2xl sm:text-3xl font-bold text-text-primary mb-4">
            Ready to Get Started?
          </h2>
          <p className="text-text-secondary mb-8">
            Start your free trial today. No credit card required.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link href="/auth/signup" className="inline-flex items-center justify-center h-12 px-6 rounded-xl bg-primary text-white font-bold hover:bg-primary-light transition-colors">
              Start Free Trial
            </Link>
            <a href="/#pricing" className="inline-flex items-center justify-center h-12 px-6 rounded-xl bg-surface-container border border-border-subtle text-text-primary font-bold hover:border-primary transition-colors">
              View Pricing
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-surface-dim text-text-secondary py-12 px-4 sm:px-10 border-t border-border-subtle">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <img src="/logo.svg" alt="LeadFlowX" className="w-6 h-6" />
              <span className="text-sm font-bold text-text-primary">LeadFlowX</span>
            </div>
            <div className="flex flex-wrap justify-center gap-4 text-sm">
              <Link href="/privacy" className="hover:text-text-primary transition-colors">Privacy</Link>
              <Link href="/terms" className="hover:text-text-primary transition-colors">Terms</Link>
              <Link href="/cookies" className="hover:text-text-primary transition-colors">Cookies</Link>
            </div>
            <p className="text-xs">© 2026 LeadFlowX. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}