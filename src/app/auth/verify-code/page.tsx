"use client";

import { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { toggleTheme, getThemePreference } from '@/components/ui/ThemeProvider';

function VerifyCodeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get('email') || '';
  const type = searchParams.get('type') as 'signup' | 'password_reset' | 'email_change' || 'signup';

  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [dark, setDark] = useState(true);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    // Sync with the theme already applied by the blocking script in layout.tsx
    // (explicit saved choice > OS preference > light), same as login/signup.
    setDark(getThemePreference());
  }, []);

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  // Focus first input on mount
  useEffect(() => {
    if (inputRefs.current[0]) {
      inputRefs.current[0].focus();
    }
  }, []);

  const handleCodeChange = (index: number, value: string) => {
    // Only allow digits
    const digit = value.replace(/\D/g, '').slice(-1);
    
    const newCode = [...code];
    newCode[index] = digit;
    setCode(newCode);
    setError('');

    // Auto-focus next input
    if (digit && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }

    // Auto-submit when all digits entered
    if (digit && index === 5) {
      handleSubmit(newCode.join(''));
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    // Handle backspace
    if (e.key === 'Backspace' && !code[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    
    // Handle left/right arrow keys
    if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
    if (e.key === 'ArrowRight' && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pastedData = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    
    if (pastedData) {
      const newCode = [...code];
      for (let i = 0; i < pastedData.length; i++) {
        newCode[i] = pastedData[i];
      }
      setCode(newCode);
      
      // Focus the next empty input or the last one
      const nextIndex = Math.min(pastedData.length, 5);
      inputRefs.current[nextIndex]?.focus();
      
      // Auto-submit if 6 digits pasted
      if (pastedData.length === 6) {
        handleSubmit(pastedData);
      }
    }
  };

  const handleSubmit = async (codeToSubmit?: string) => {
    const fullCode = codeToSubmit || code.join('');
    
    if (fullCode.length !== 6) {
      setError('Please enter all 6 digits');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await fetch('/api/auth/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code: fullCode, type }),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Invalid verification code');
        setCode(['', '', '', '', '', '']);
        inputRefs.current[0]?.focus();
        setLoading(false);
        return;
      }

      // Success - redirect based on type
      if (type === 'password_reset') {
        // Carry the single-use reset token to the reset page via sessionStorage
        // (NOT the URL — a bearer token in the query string leaks into browser
        // history and server access logs). Same-tab navigation preserves it.
        try {
          sessionStorage.setItem(
            'pwReset',
            JSON.stringify({ email: data.email || email, token: data.resetToken || '' }),
          );
        } catch { /* private mode / storage disabled — server still fails closed */ }
        router.push(`/auth/reset-password?email=${encodeURIComponent(data.email || email)}`);
      } else if (type === 'email_change') {
        router.push('/settings?emailChanged=true');
      } else {
        // Signup — establish the session directly with the OTP token hash.
        // We do NOT rely on the magic-link redirect to /auth/callback: the
        // browser client uses the PKCE flow, but the link is minted
        // server-side (no code_verifier here), so that redirect can't complete
        // the exchange and times out. verifyOtp with the token hash logs the
        // user in immediately, then we send them to the welcome page.
        let sessionEstablished = false;
        try {
          if (data.tokenHash) {
            const supabase = createClient();
            const { data: otpData, error: otpError } = await supabase.auth.verifyOtp({
              token_hash: data.tokenHash,
              type: (data.verificationType || 'magiclink') as any,
            });
            if (!otpError && otpData?.session) {
              // Set the app session cookie so server-side auth works.
              await fetch('/api/auth/set-session', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ accessToken: otpData.session.access_token }),
              }).catch(() => {});
              sessionEstablished = true;
            }
          }
        } catch {
          // fall through to fallbacks below
        }

        if (sessionEstablished) {
          router.push('/auth/welcome');
          router.refresh();
        } else {
          // Verified, but verifyOtp couldn't establish a session (e.g. no
          // token hash returned). We deliberately do NOT fall back to the
          // magic-link redirect here: that route relies on the PKCE flow
          // completing in /auth/callback, which can't happen for a
          // server-minted link and just times out. Send the user to sign in
          // manually instead — their email is already verified.
          router.push('/auth/login?message=Email+verified.+Please+sign+in.');
        }
      }
    } catch (err) {
      setError('An unexpected error occurred. Please try again.');
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0) return;

    setResendCooldown(60);
    setError('');

    try {
      const endpoint = type === 'password_reset' ? '/api/auth/forgot-password' : '/api/auth/send-verification';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || 'Failed to resend code');
        setResendCooldown(0);
      }
    } catch (err) {
      setError('Failed to resend code. Please try again.');
      setResendCooldown(0);
    }
  };

  const getTitle = () => {
    switch (type) {
      case 'password_reset':
        return 'Reset your password';
      case 'email_change':
        return 'Confirm new email';
      default:
        return 'Verify your email';
    }
  };

  const getSubtitle = () => {
    switch (type) {
      case 'password_reset':
        return 'Enter the code sent to your email to reset your password';
      case 'email_change':
        return 'Enter the code sent to confirm your new email address';
      default:
        return 'Enter the 6-digit code sent to your email';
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
            toggleTheme(next);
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
            <h1 className="text-2xl font-bold text-text-primary">{getTitle()}</h1>
            <p className="text-sm text-text-secondary mt-1">{getSubtitle()}</p>
          </div>

          {/* Code Input */}
          <div className="glass-card p-6 space-y-6">
            {error && (
              <div className="p-3 rounded-lg bg-error/15 border border-error/30 text-error text-sm animate-shake">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-base">error</span>
                  {error}
                </div>
              </div>
            )}

            <div className="flex justify-center gap-3">
              {code.map((digit, index) => (
                <div key={index} className="relative">
                  <input
                    ref={(el) => { inputRefs.current[index] = el; }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleCodeChange(index, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(index, e)}
                    onPaste={index === 0 ? handlePaste : undefined}
                    disabled={loading}
                    className={`w-12 h-14 text-center text-xl font-bold rounded-lg border-2 bg-bg-deep text-text-primary
                      transition-all duration-200 focus:outline-none
                      ${digit ? 'border-primary text-primary' : 'border-border-subtle'}
                      ${loading ? 'opacity-50 cursor-not-allowed' : 'hover:border-primary/50 focus:border-primary focus:ring-2 focus:ring-primary/20'}
                    `}
                  />
                  {/* Animated underline */}
                  <div className={`absolute bottom-0 left-1/2 -translate-x-1/2 h-0.5 bg-primary rounded-full transition-all duration-300 ${digit ? 'w-8' : 'w-0'}`} />
                </div>
              ))}
            </div>

            <button
              onClick={() => handleSubmit()}
              disabled={loading || code.some(d => !d)}
              className="w-full py-2.5 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <span className="material-symbols-outlined text-base animate-spin">progress_activity</span>
                  Verifying...
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-base">verified</span>
                  Verify Code
                </>
              )}
            </button>

            <div className="text-center text-sm text-text-secondary pt-2 border-t border-border-subtle">
              Did not receive the code?{' '}
              <button
                onClick={handleResend}
                disabled={resendCooldown > 0}
                className={`font-medium transition-colors ${
                  resendCooldown > 0
                    ? 'text-text-secondary/50 cursor-not-allowed'
                    : 'text-primary hover:text-primary-light'
                }`}
              >
                {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : 'Resend code'}
              </button>
            </div>

            {/* For password reset we never confirm whether the email is
                registered (to avoid leaking which accounts exist). This note
                explains why a code may not arrive so the user isn't left
                waiting on an email that was never sent. */}
            {type === 'password_reset' && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-surface-container-low text-xs text-text-secondary">
                <span className="material-symbols-outlined text-sm text-text-secondary/70 mt-0.5">info</span>
                <span>
                  If no code arrives in a few minutes, this email may not be
                  registered yet.{' '}
                  <Link href="/auth/signup" className="text-primary hover:text-primary-light font-medium">
                    Create an account
                  </Link>{' '}
                  instead.
                </span>
              </div>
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

function VerifyCodeLoading() {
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

export default function VerifyCodePage() {
  return (
    <Suspense fallback={<VerifyCodeLoading />}>
      <VerifyCodeContent />
    </Suspense>
  );
}
