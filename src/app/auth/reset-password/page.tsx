"use client";

import { useRouter, useSearchParams } from 'next/navigation';
import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { validatePassword } from '@/lib/password-strength';
import { PasswordStrengthBar } from '@/components/ui/PasswordStrengthBar';

function ResetPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get('email') || '';
  
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [dark, setDark] = useState(true);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [tokenReady, setTokenReady] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('theme');
    const isDark = saved ? saved === 'dark' : true;
    setDark(isDark);
    document.documentElement.classList.toggle('light', !isDark);
  }, []);

  // Pick up the single-use reset token the verify-code step stashed for us.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('pwReset');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed?.token) setResetToken(parsed.token);
      }
    } catch { /* ignore */ }
    setTokenReady(true);
  }, []);

  // Redirect if no email provided, or if we arrived without a reset token
  // (deep-link / expired session) — the server would reject it anyway.
  useEffect(() => {
    if (!email) {
      router.push('/auth/forgot-password');
      return;
    }
    if (tokenReady && !resetToken) {
      router.push('/auth/forgot-password?message=Your+reset+session+expired.+Please+start+again.');
    }
  }, [email, router, tokenReady, resetToken]);

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const pwCheck = validatePassword(password);
    if (!pwCheck.valid) {
      setError(pwCheck.error || 'Password does not meet requirements');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);

    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, verificationToken: resetToken }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Failed to update password');
        setLoading(false);
        return;
      }

      // Token is single-use and now spent — drop it so a back-nav can't retry.
      try { sessionStorage.removeItem('pwReset'); } catch { /* ignore */ }
      setSuccess(true);
      setTimeout(() => router.push('/auth/login?message=Password updated successfully'), 3000);
    } catch (err) {
      setError('An unexpected error occurred. Please try again.');
      setLoading(false);
    }
  };

  if (!email) {
    return null;
  }

  return (
    <div className="min-h-screen flex flex-col bg-bg-deep px-4">
      <div className="flex justify-end pt-4 pr-4 sm:pr-8">
        <button
          onClick={() => {
            const next = !dark;
            setDark(next);
            localStorage.setItem('theme', next ? 'dark' : 'light');
            document.documentElement.classList.toggle('light', !next);
          }}
          className="p-2 rounded-lg hover:bg-surface-container-high transition-colors text-text-secondary"
        >
          <span className="material-symbols-outlined text-lg">{dark ? 'light_mode' : 'dark_mode'}</span>
        </button>
      </div>

      <div className="flex-1 flex items-center justify-center">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <Link href="/"><img src="/logo.svg" alt="LeadFlowX" className="w-12 h-12 mx-auto mb-3" /></Link>
            <h1 className="text-2xl font-bold text-text-primary">Reset your password</h1>
            <p className="text-sm text-text-secondary mt-1">Enter your new password below</p>
          </div>

          <div className="glass-card p-6 space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-error/15 border border-error/30 text-error text-sm animate-shake">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-base">error</span>
                  {error}
                </div>
              </div>
            )}

            {success ? (
              <div className="text-center py-4">
                <span className="material-symbols-outlined text-5xl text-tertiary mb-3 block">check_circle</span>
                <p className="text-sm font-medium text-text-primary">Password updated!</p>
                <p className="text-xs text-text-secondary mt-1">Redirecting to login...</p>
              </div>
            ) : (
              <form onSubmit={handleReset} className="space-y-4">
                <div>
                  <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">New Password</label>
                  <div className="relative">
                    <input 
                      type={showPassword ? "text" : "password"} 
                      value={password} 
                      onChange={(e) => setPassword(e.target.value)} 
                      placeholder="Min 8 chars, upper, lower, number, special" 
                      required
                      className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2.5 pr-10 text-sm text-text-primary focus:outline-none focus:border-primary-container" 
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary transition-colors"
                      tabIndex={-1}
                    >
                      <span className="material-symbols-outlined text-lg">{showPassword ? 'visibility_off' : 'visibility'}</span>
                    </button>
                  </div>
                  <div className="mt-2"><PasswordStrengthBar password={password} /></div>
                </div>
                <div>
                  <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">Confirm New Password</label>
                  <div className="relative">
                    <input 
                      type={showConfirmPassword ? "text" : "password"} 
                      value={confirmPassword} 
                      onChange={(e) => setConfirmPassword(e.target.value)} 
                      placeholder="Re-enter your password" 
                      required
                      className={`w-full bg-bg-deep border rounded-lg px-3 py-2.5 pr-10 text-sm text-text-primary focus:outline-none focus:border-primary-container ${
                        confirmPassword && password !== confirmPassword ? 'border-red-500/50' : 'border-border-subtle'
                      }`} 
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary hover:text-text-primary transition-colors"
                      tabIndex={-1}
                    >
                      <span className="material-symbols-outlined text-lg">{showConfirmPassword ? 'visibility_off' : 'visibility'}</span>
                    </button>
                  </div>
                  {confirmPassword && password !== confirmPassword && <p className="text-xs text-red-400 mt-1">Passwords do not match</p>}
                </div>
                <button 
                  type="submit" 
                  disabled={loading}
                  className="w-full py-2.5 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {loading ? (
                    <>
                      <span className="material-symbols-outlined text-base animate-spin">progress_activity</span>
                      Updating...
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-base">lock_reset</span>
                      Update Password
                    </>
                  )}
                </button>
              </form>
            )}
          </div>

          <p className="text-center text-xs text-text-secondary/60 mt-6">
            <Link href="/" className="hover:text-text-secondary transition-colors">← Back to home</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

function ResetPasswordLoading() {
  return (
    <div className="min-h-screen flex flex-col bg-bg-deep px-4">
      <div className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <span className="material-symbols-outlined text-4xl text-primary animate-spin-slow">progress_activity</span>
          <p className="text-text-secondary">Loading...</p>
        </div>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<ResetPasswordLoading />}>
      <ResetPasswordContent />
    </Suspense>
  );
}