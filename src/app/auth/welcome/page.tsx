"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export default function WelcomePage() {
  const router = useRouter();
  const [dark, setDark] = useState(true);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('theme');
    const isDark = saved ? saved === 'dark' : true;
    setDark(isDark);
    document.documentElement.classList.toggle('light', !isDark);
  }, []);

  const handleGoToDashboard = async () => {
    setLoading(true);
    
    try {
      // Get the current session to ensure user is logged in
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();
      
      if (session?.user) {
        // Set the app session cookie
        await fetch('/api/auth/set-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: session.user.id, email: session.user.email }),
        });
      }
      
      // New users pick a business type first (non-blocking; skippable there).
      // The onboarding page redirects existing profiles onward on its own.
      router.push('/onboarding/business-type');
      router.refresh();
    } catch (error) {
      console.error('Error navigating to dashboard:', error);
      router.push('/auth/login');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-bg-deep px-4">
      {/* Theme toggle */}
      <div className="flex justify-end pt-4 pr-4 sm:pr-8">
        <button
          onClick={() => {
            const next = !dark;
            setDark(next);
            localStorage.setItem('theme', next ? 'dark' : 'light');
            document.documentElement.classList.toggle('light', !next);
          }}
          className="p-2 rounded-lg hover:bg-surface-container-high transition-colors text-text-secondary"
          title="Toggle theme"
        >
          <span className="material-symbols-outlined text-lg">{dark ? 'light_mode' : 'dark_mode'}</span>
        </button>
      </div>

      <div className="flex-1 flex items-center justify-center">
        <div className="w-full max-w-md text-center">
          {/* Success Animation */}
          <div className="relative mb-8">
            <div className="w-24 h-24 mx-auto rounded-full bg-gradient-to-br from-tertiary/20 to-primary/20 flex items-center justify-center animate-pulse-soft">
              <span className="material-symbols-outlined text-5xl text-tertiary">check_circle</span>
            </div>
            {/* Confetti effect */}
            <div className="absolute inset-0 pointer-events-none">
              {[...Array(12)].map((_, i) => (
                <div
                  key={i}
                  className="absolute w-2 h-2 rounded-full animate-confetti"
                  style={{
                    left: `${50 + Math.cos(i * 30 * Math.PI / 180) * 40}%`,
                    top: `${50 + Math.sin(i * 30 * Math.PI / 180) * 40}%`,
                    backgroundColor: ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#EF4444'][i % 5],
                    animationDelay: `${i * 0.1}s`,
                  }}
                />
              ))}
            </div>
          </div>

          {/* Logo */}
          <img src="/logo.svg" alt="LeadFlowX" className="w-12 h-12 mx-auto mb-4" />
          
          <h1 className="text-3xl font-bold text-text-primary mb-2">
            Welcome to LeadFlowX! 🎉
          </h1>
          <p className="text-sm text-text-secondary mb-8">
            Your email has been verified. Let&apos;s start converting leads!
          </p>

          {/* Quick Start Card */}
          <div className="glass-card p-6 text-left mb-6">
            <h2 className="text-sm font-semibold text-text-primary mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">rocket_launch</span>
              Quick Start Guide
            </h2>
            
            <div className="space-y-3">
              <div className="flex items-start gap-3 p-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors">
                <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-xs font-bold text-primary">1</span>
                </div>
                <div>
                  <p className="text-sm font-medium text-text-primary">Connect your email</p>
                  <p className="text-xs text-text-secondary">Add your SMTP or Gmail account</p>
                </div>
              </div>
              
              <div className="flex items-start gap-3 p-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors">
                <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-xs font-bold text-primary">2</span>
                </div>
                <div>
                  <p className="text-sm font-medium text-text-primary">Import your leads</p>
                  <p className="text-xs text-text-secondary">CSV, web form, or API integration</p>
                </div>
              </div>
              
              <div className="flex items-start gap-3 p-3 rounded-lg bg-surface-container-low hover:bg-surface-container transition-colors">
                <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <span className="text-xs font-bold text-primary">3</span>
                </div>
                <div>
                  <p className="text-sm font-medium text-text-primary">Launch your first campaign</p>
                  <p className="text-xs text-text-secondary">AI will handle the rest</p>
                </div>
              </div>
            </div>
          </div>

          {/* Go to Dashboard Button */}
          <button
            onClick={handleGoToDashboard}
            disabled={loading}
            className="w-full py-3 rounded-lg bg-primary text-white font-semibold hover:bg-primary/90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {loading ? (
              <>
                <span className="material-symbols-outlined text-base animate-spin">progress_activity</span>
                Loading...
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-base">arrow_forward</span>
                Get Started
              </>
            )}
          </button>

          <p className="text-xs text-text-secondary/60 mt-4">
            Just a couple quick questions to set up your workspace
          </p>
        </div>
      </div>
    </div>
  );
}