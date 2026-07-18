"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { BreadcrumbSchema, WebPageSchema } from "@/components/seo/StructuredData";

const values = [
  {
    title: "AI-First",
    description: "We believe AI should handle the tedious work so humans can focus on building relationships.",
    icon: "psychology",
  },
  {
    title: "Simplicity",
    description: "Powerful doesn't have to mean complex. We build tools that anyone can use from day one.",
    icon: "touch_app",
  },
  {
    title: "Privacy",
    description: "Your data is yours. We never sell it and use industry-standard encryption to protect it.",
    icon: "lock",
  },
  {
    title: "Accessibility",
    description: "Enterprise-grade CRM shouldn't cost a fortune. We offer generous free tiers for small businesses.",
    icon: "diversity_3",
  },
];

const timeline = [
  { year: "2025", event: "LeadFlowX founded with a mission to democratize AI-powered CRM" },
  { year: "2025", event: "Launched AI enrichment and intent scoring features" },
  { year: "2026", event: "Introduced human-in-the-loop approval system" },
  { year: "2026", event: "Added QR code capture and landing page builder" },
  { year: "2026", event: "Expanded to serve 6+ industries with specialized templates" },
];

const stats = [
  { value: "10+", label: "Lead Sources" },
  { value: "6+", label: "Industries" },
  { value: "100%", label: "Free Tier" },
  { value: "24/7", label: "AI Processing" },
];

export default function AboutPage() {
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
      <WebPageSchema
        name="About LeadFlowX"
        description="LeadFlowX is on a mission to make enterprise-grade sales automation accessible to every business."
        url="/about"
      />
      <BreadcrumbSchema
        items={[
          { name: "Home", url: "/" },
          { name: "About", url: "/about" },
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
              <span className="material-symbols-outlined text-primary text-sm">info</span>
              <span className="text-sm font-medium text-primary">About Us</span>
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-text-primary mb-6">
              AI-Powered CRM for
              <span className="text-primary"> Everyone</span>
            </h1>
            <p className="text-lg text-text-secondary max-w-2xl mx-auto mb-8">
              We&apos;re on a mission to make enterprise-grade sales automation accessible to every business, regardless of size or budget.
            </p>
          </div>
        </div>
      </section>

      {/* Mission Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-2xl sm:text-3xl font-bold text-text-primary mb-6">Our Mission</h2>
          <p className="text-lg text-text-secondary leading-relaxed">
            LeadFlowX was born from a simple observation: small businesses deserve the same powerful tools as enterprises, but without the enterprise price tag. We&apos;re building the CRM we wished existed — one that uses AI to handle research, scoring, and outreach so sales teams can focus on what they do best: building relationships and closing deals.
          </p>
        </div>
      </section>

      {/* Values Section */}
      <section className="bg-surface-container/30 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-text-primary mb-4">Our Values</h2>
            <p className="text-text-secondary max-w-xl mx-auto">
              The principles that guide everything we build.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {values.map((value, index) => (
              <div
                key={index}
                className="bg-surface-container border border-border-subtle rounded-xl p-6 text-center hover:border-primary/30 transition-colors"
              >
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <span className="material-symbols-outlined text-primary text-2xl">{value.icon}</span>
                </div>
                <h3 className="text-lg font-semibold text-text-primary mb-2">{value.title}</h3>
                <p className="text-sm text-text-secondary">{value.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Timeline Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold text-text-primary mb-4">Our Journey</h2>
          <p className="text-text-secondary max-w-xl mx-auto">
            From idea to reality — how we got here.
          </p>
        </div>

        <div className="max-w-2xl mx-auto">
          {timeline.map((item, index) => (
            <div key={index} className="flex gap-4 mb-6 last:mb-0">
              <div className="flex flex-col items-center">
                <div className="w-3 h-3 rounded-full bg-primary" />
                {index < timeline.length - 1 && (
                  <div className="w-0.5 h-full bg-border-subtle mt-2" />
                )}
              </div>
              <div className="pb-6">
                <span className="text-sm font-bold text-primary">{item.year}</span>
                <p className="text-sm text-text-secondary mt-1">{item.event}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Stats Section */}
      <section className="bg-primary/10 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {stats.map((stat, index) => (
              <div key={index} className="text-center">
                <div className="text-3xl sm:text-4xl font-bold text-primary mb-2">{stat.value}</div>
                <div className="text-sm text-text-secondary">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Tech Stack Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="text-center mb-12">
          <h2 className="text-2xl sm:text-3xl font-bold text-text-primary mb-4">Built with Modern Tech</h2>
          <p className="text-text-secondary max-w-xl mx-auto">
            We use the best tools to deliver a fast, reliable, and secure platform.
          </p>
        </div>

        <div className="flex flex-wrap justify-center gap-4">
          {['Next.js', 'TypeScript', 'Supabase', 'Tailwind CSS', 'OpenAI', 'Vercel'].map((tech, index) => (
            <div
              key={index}
              className="px-4 py-2 rounded-lg bg-surface-container border border-border-subtle text-sm font-medium text-text-secondary"
            >
              {tech}
            </div>
          ))}
        </div>
      </section>

      {/* CTA Section */}
      <section className="bg-surface-container/30 py-16">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-2xl sm:text-3xl font-bold text-text-primary mb-4">
            Join the Journey
          </h2>
          <p className="text-text-secondary mb-8">
            Start your free trial today and see how AI can transform your sales process.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link href="/auth/signup" className="inline-flex items-center justify-center h-12 px-6 rounded-xl bg-primary text-white font-bold hover:bg-primary-light transition-colors">
              Start Free Trial
            </Link>
            <Link href="/how-it-works" className="inline-flex items-center justify-center h-12 px-6 rounded-xl bg-surface-container border border-border-subtle text-text-primary font-bold hover:border-primary transition-colors">
              Learn How It Works
            </Link>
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