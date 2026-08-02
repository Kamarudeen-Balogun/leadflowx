"use client";

import { createClient } from '@/lib/supabase/client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { validatePassword } from '@/lib/password-strength';
import { PasswordStrengthBar } from '@/components/ui/PasswordStrengthBar';
import { AuthLoadingOverlay } from '@/components/ui/AuthLoadingOverlay';
import { toggleTheme, getThemePreference } from '@/components/ui/ThemeProvider';

function SignupContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [dark, setDark] = useState(true);

  // When arriving from a team invite link, we carry the invite token and
  // prefill the invited email. Joining an existing org means "Company" is not
  // required (it belongs to the inviter).
  const inviteToken = searchParams.get('invite');
  const isInvite = !!inviteToken;

  useEffect(() => {
    // Sync with the theme already set by the blocking script
    const isDark = getThemePreference();
    setDark(isDark);
  }, []);

  useEffect(() => {
    const invitedEmail = searchParams.get('email');
    if (invitedEmail) setEmail(invitedEmail);
  }, [searchParams]);

  const handleToggleTheme = () => {
    const next = !dark;
    setDark(next);
    toggleTheme(next);
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Validate password
    const pwCheck = validatePassword(password);
    if (!pwCheck.valid) {
      setError(pwCheck.error || 'Password does not meet requirements');
      return;
    }

    // Check if passwords match
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    // Check if terms are agreed
    if (!agreeTerms) {
      setError('You must agree to the Terms of Service and Privacy Policy');
      return;
    }

    setLoading(true);

    // Clear any stale browser session before creating the new account. Without
    // this, a previously logged-in account left in localStorage (e.g. the user
    // logged out without clearing cache, or another tab restored it) is still
    // "valid" and the app bounces to that old account's dashboard instead of
    // showing the verification-code page for the account being created.
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      await fetch('/api/auth/set-session', { method: 'DELETE' }).catch(() => {});
    } catch {
      // Best-effort — continue with signup regardless.
    }

    // Create user via our API (uses service role to bypass Supabase email confirmation)
    const res = await fetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        company,
        email,
        password,
        ...(inviteToken ? { invite: inviteToken } : {}),
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      setError(data.error || 'Failed to create account. Please try again.');
      setLoading(false);
      return;
    }

    if (data.success) {
      // Redirect to verify code page
      router.push(`/auth/verify-code?email=${encodeURIComponent(email)}&type=signup`);
    }
  };

  const handleGoogleSignUp = async () => {
    setError('');
    setGoogleLoading(true);
    
    try {
      const res = await fetch('/api/auth/google/signin?mode=signup');
      if (!res.ok) throw new Error('Failed to get auth URL');
      const data = await res.json();
      window.location.assign(data.authUrl);
    } catch (err: any) {
      setError(err.message || 'Failed to sign up with Google');
      setGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-bg-deep px-4">
      {/* Loading Overlay */}
      <AuthLoadingOverlay isLoading={loading || googleLoading} message={googleLoading ? "Connecting to Google" : "Creating account"} />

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
          <h1 className="text-2xl font-bold text-text-primary">
            {isInvite ? 'Accept your invite' : 'Create your account'}
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            {isInvite ? 'Create your account to join the team' : 'Start your 7-day free trial'}
          </p>
        </div>

        {/* Form */}
        <div className="glass-card p-6 space-y-4">
          {isInvite && (
            <div className="p-3 rounded-lg bg-primary/10 border border-primary/25 text-text-primary text-sm flex items-center gap-2">
              <span className="material-symbols-outlined text-base text-primary">group_add</span>
              You&apos;ve been invited to join a team. Finish signing up to accept.
            </div>
          )}
          {error && (
            <div className="p-3 rounded-lg bg-red-500/15 border border-red-500/30 text-red-400 text-sm">
              {error}
            </div>
          )}

          {/* Google Sign Up Button */}
          <button
            type="button"
            onClick={handleGoogleSignUp}
            disabled={googleLoading}
            className="w-full flex items-center justify-center gap-3 py-2.5 rounded-lg bg-white text-gray-700 text-sm font-medium hover:bg-gray-50 transition-colors disabled:opacity-50 border border-gray-200"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            {googleLoading ? 'Signing up...' : 'Continue with Google'}
          </button>

          {/* Divider */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border-subtle"></div>
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="px-2 bg-surface-container text-text-secondary">or sign up with email</span>
            </div>
          </div>

          <form onSubmit={handleSignup} className="space-y-4">
            <div>
              <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="John Doe"
                required
                className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:border-primary-container"
              />
            </div>

            {!isInvite && (
              <div>
                <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">Company</label>
                <input
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Acme Inc."
                  required={!isInvite}
                  className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:border-primary-container"
                />
              </div>
            )}

            <div>
              <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                required
                readOnly={isInvite}
                className={`w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:border-primary-container ${
                  isInvite ? 'opacity-70 cursor-not-allowed' : ''
                }`}
              />
              {isInvite && (
                <p className="text-xs text-text-secondary/70 mt-1">This is the email your invite was sent to.</p>
              )}
            </div>

             <div>
               <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">Password</label>
               <div className="relative">
                 <input
                   type={showPassword ? "text" : "password"}
                   value={password}
                   onChange={(e) => setPassword(e.target.value)}
                   placeholder="Min 8 characters"
                   required
                   minLength={8}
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
               <div className="mt-2">
                 <PasswordStrengthBar password={password} />
               </div>
             </div>

             <div>
               <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">Confirm Password</label>
               <div className="relative">
                 <input
                   type={showPassword ? "text" : "password"}
                   value={confirmPassword}
                   onChange={(e) => setConfirmPassword(e.target.value)}
                   placeholder="Re-enter your password"
                   required
                   className={`w-full bg-bg-deep border rounded-lg px-3 py-2.5 pr-10 text-sm text-text-primary focus:outline-none focus:border-primary-container focus:ring-1 focus:ring-primary-container/20 transition-all ${
                     confirmPassword && password !== confirmPassword ? 'border-red-500/50' : 'border-border-subtle'
                   }`}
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
               {confirmPassword && password !== confirmPassword && (
                 <p className="text-xs text-red-400 mt-1">Passwords do not match</p>
               )}
             </div>

            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={agreeTerms}
                onChange={(e) => setAgreeTerms(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-border-subtle bg-bg-deep text-primary focus:ring-primary-container"
              />
              <span className="text-xs text-text-secondary">
                I agree to the <Link href="/terms" target="_blank" className="text-primary hover:underline">Terms of Service</Link> and{' '}
                <Link href="/privacy" target="_blank" className="text-primary hover:underline">Privacy Policy</Link>
              </span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {loading ? 'Creating account...' : 'Create Account'}
            </button>
          </form>

          <div className="text-center text-sm text-text-secondary">
            Already have an account?{' '}
            <Link href="/auth/login" className="text-primary hover:text-primary-light font-medium">
              Sign in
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

export default function SignupPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-bg-deep" />}>
      <SignupContent />
    </Suspense>
  );
}
