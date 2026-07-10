"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [dark, setDark] = useState(true);

  useEffect(() => {
    const saved = localStorage.getItem('theme');
    const isDark = saved ? saved === 'dark' : true;
    setDark(isDark);
    document.documentElement.classList.toggle('light', !isDark);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Failed to send reset code');
        setLoading(false);
        return;
      }

      // Success - redirect to verify code page
      router.push(`/auth/verify-code?email=${encodeURIComponent(email)}&type=password_reset`);
    } catch (err) {
      setError('An unexpected error occurred. Please try again.');
      setLoading(false);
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
        <div className="w-full max-w-md">
          {/* Logo */}
          <div className="text-center mb-8">
            <Link href="/">
              <img src="/logo.svg" alt="LeadFlowX" className="w-12 h-12 mx-auto mb-3" />
            </Link>
            <h1 className="text-2xl font-bold text-text-primary">Forgot password?</h1>
              <p className="text-sm text-text-secondary mt-1">
                No worries, we will send you a reset code
              </p>
          </div>

          {/* Form */}
          <div className="glass-card p-6 space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-error/15 border border-error/30 text-error text-sm animate-shake">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-base">error</span>
                  {error}
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary">
                    mail
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    required
                    autoFocus
                    className="w-full bg-bg-deep border border-border-subtle rounded-lg pl-10 pr-3 py-2.5 text-sm text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container/30 transition-all"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || !email}
                className="w-full py-2.5 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <span className="material-symbols-outlined text-base animate-spin">progress_activity</span>
                    Sending...
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-base">send</span>
                    Send Reset Code
                  </>
                )}
              </button>
            </form>

            <div className="text-center text-sm text-text-secondary pt-2 border-t border-border-subtle">
              Remember your password?{' '}
              <Link href="/auth/login" className="text-primary hover:text-primary-light font-medium transition-colors">
                Sign in
              </Link>
            </div>
          </div>

          <p className="text-center text-xs text-text-secondary/60 mt-6">
            <Link href="/" className="hover:text-text-secondary transition-colors">← Back to home</Link>
          </p>
        </div>
      </div>
    </div>
  );
}