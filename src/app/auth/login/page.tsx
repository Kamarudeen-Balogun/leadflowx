"use client";

import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { AuthLoadingOverlay } from '@/components/ui/AuthLoadingOverlay';
import { toggleTheme, getThemePreference } from '@/components/ui/ThemeProvider';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [dark, setDark] = useState(true);
  // When a login fails because the email isn't confirmed yet, we surface a
  // "resend verification" path so the user can finish their signup.
  const [needsVerification, setNeedsVerification] = useState(false);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    // Sync with the theme already set by the blocking script
    const isDark = getThemePreference();
    setDark(isDark);
  }, []);

  const handleToggleTheme = () => {
    const next = !dark;
    setDark(next);
    toggleTheme(next);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNeedsVerification(false);
    setLoading(true);

    const supabase = createClient();
    const { error, data } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      // Supabase returns "Email not confirmed" for accounts that signed up but
      // never verified. Offer a resend path instead of a dead-end error.
      if (/not confirmed|not verified|confirm your email/i.test(error.message)) {
        setNeedsVerification(true);
        setError('Your email isn\'t verified yet. Resend the code to finish signing up.');
      } else {
        setError(error.message);
      }
      setLoading(false);
    } else if (data.user) {
      // Set the app session cookie so getAuthContext() works. This is also the
      // point where an UNVERIFIED account is caught: password sign-in succeeds
      // in Supabase, but set-session refuses to mint a session until the email
      // is verified, returning 403 { needsVerification }. Route that to the
      // re-verify flow instead of letting the user into the app.
      try {
        const sessRes = await fetch('/api/auth/set-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ accessToken: data.session?.access_token }),
        });
        if (!sessRes.ok) {
          const sessData = await sessRes.json().catch(() => ({}));
          if (sessRes.status === 403 && sessData.needsVerification) {
            // Sign back out so no half-authenticated Supabase session lingers.
            await supabase.auth.signOut().catch(() => {});
            setNeedsVerification(true);
            setError("Your email isn't verified yet. Resend the code to finish signing up.");
            setLoading(false);
            return;
          }
          throw new Error(sessData.error || 'Could not start your session.');
        }
      } catch (sessErr: any) {
        setError(sessErr?.message || 'Could not start your session. Please try again.');
        setLoading(false);
        return;
      }
      // If the user arrived from a team invite link, hand back to the invite
      // accept endpoint now that a real session exists. It will join + switch to
      // the inviter's workspace and land them on the team page with a toast.
      const inviteToken = new URLSearchParams(window.location.search).get('invite');
      if (inviteToken) {
        window.location.href = `/api/team/invite/${inviteToken}/accept`;
        return;
      }

      // Route to onboarding if it hasn't been completed yet, otherwise the
      // dashboard (or wherever the middleware bounced them from). Hard
      // navigation (window.location) rather than router.push so the incoming
      // session renders against a fresh App Router cache — a soft push can
      // reuse a previous account's cached segments (see logout fix).
      let dest = '/dashboard';
      const nextParam = new URLSearchParams(window.location.search).get('next');
      if (nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//')) {
        dest = nextParam;
      }
      try {
        const onbRes = await fetch('/api/onboarding');
        const onb = onbRes.ok ? await onbRes.json() : null;
        if (onb && onb.completed === false) dest = '/onboarding';
      } catch {
        // Default to the dashboard if the onboarding check fails.
      }
      window.location.href = dest;
    } else {
      setError('Login failed — no user returned');
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!email) {
      setError('Enter your email above first, then resend.');
      return;
    }
    setResending(true);
    setError('');
    try {
      await fetch('/api/auth/send-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      // Take the user to the code entry page to complete verification.
      router.push(`/auth/verify-code?email=${encodeURIComponent(email)}&type=signup`);
    } catch {
      setError('Failed to resend the verification code. Please try again.');
      setResending(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    setGoogleLoading(true);

    try {
      const res = await fetch('/api/auth/google/signin');
      if (!res.ok) throw new Error('Failed to get auth URL');
      const data = await res.json();
      window.location.assign(data.authUrl);
    } catch (err: any) {
      setError(err.message || 'Failed to sign in with Google');
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-bg-deep px-4">
      {/* Loading Overlay */}
      <AuthLoadingOverlay isLoading={loading || googleLoading} message={googleLoading ? "Connecting to Google" : "Signing in"} />

      {/* Theme toggle */}
      <div className="flex justify-end pt-4 pr-4 sm:pr-8">
        <button onClick={handleToggleTheme} className="p-2 rounded-lg hover:bg-surface-container-high transition-colors text-text-secondary" title="Toggle theme">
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
          <h1 className="text-2xl font-bold text-text-primary">Welcome back</h1>
          <p className="text-sm text-text-secondary mt-1">Sign in to your LeadFlowX account</p>
        </div>

        {/* Form */}
        <div className="glass-card p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-500/15 border border-red-500/30 text-red-400 text-sm">
              {error}
              {needsVerification && (
                <button
                  type="button"
                  onClick={handleResendVerification}
                  disabled={resending}
                  className="mt-2 w-full py-2 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {resending ? (
                    <>
                      <span className="material-symbols-outlined text-base animate-spin">progress_activity</span>
                      Sending...
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-base">mark_email_read</span>
                      Resend verification code
                    </>
                  )}
                </button>
              )}
            </div>
          )}

          {/* Google Sign In Button */}
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={googleLoading}
            className="w-full flex items-center justify-center gap-3 py-2.5 rounded-lg bg-white text-gray-700 text-sm font-medium hover:bg-gray-50 transition-colors disabled:opacity-50 border border-gray-200"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            {googleLoading ? 'Signing in...' : 'Continue with Google'}
          </button>

          {/* Divider */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border-subtle"></div>
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="px-2 bg-surface-container text-text-secondary">or sign in with email</span>
            </div>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                required
                className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:border-primary-container"
              />
            </div>

             <div>
               <div className="flex justify-between items-center mb-1.5">
                 <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold">Password</label>
                 <Link href="/auth/forgot-password" className="text-xs text-primary hover:text-primary-light transition-colors">
                   Forgot password?
                 </Link>
               </div>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2.5 pr-10 text-sm text-text-primary focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container/20 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 inset-y-0 my-auto h-6 w-6 flex items-center justify-center text-text-secondary hover:text-text-primary transition-colors rounded"
                    tabIndex={-1}
                  >
                    <span className="material-symbols-outlined text-lg">{showPassword ? 'visibility_off' : 'visibility'}</span>
                  </button>
                </div>
             </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="text-center text-sm text-text-secondary">
            Don&apos;t have an account?{' '}
            <Link href="/auth/signup" className="text-primary hover:text-primary-light font-medium">
              Sign up
            </Link>
          </div>
        </div>

        <p className="text-center text-xs text-text-secondary/60 mt-6">
          <Link href="/" className="hover:text-text-secondary">← Back to home</Link>
        </p>
      </div>
      </div>
    </div>
  );
}
