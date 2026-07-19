"use client";

import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Link from 'next/link';
import { validatePassword } from '@/lib/password-strength';
import { PasswordStrengthBar } from '@/components/ui/PasswordStrengthBar';
import { Toast } from './Toast';
import { AuthLoadingOverlay } from './AuthLoadingOverlay';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitch: () => void;
}

export function SignupModal({ isOpen, onClose, onSwitch }: AuthModalProps) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showToast, setShowToast] = useState<{ message: string; variant: "success" | "info"; icon: string } | null>(null);

  if (!isOpen) return null;

  const handleGoogleSignup = async () => {
    try {
      const res = await fetch('/api/auth/google/signin?mode=signup');
      if (!res.ok) throw new Error('Failed to get auth URL');
      const data = await res.json();
      window.location.assign(data.authUrl);
    } catch (err: any) {
      setShowToast({ message: err.message || 'Failed to sign up with Google', variant: "info", icon: "error" });
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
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

    if (!agreeTerms) {
      setError('You must agree to the Terms of Service and Privacy Policy');
      return;
    }

    setLoading(true);

    // Create user via our API (uses service role to bypass Supabase email confirmation)
    const res = await fetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        company,
        email,
        password,
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      // If user already exists, try signing in instead
      if (data.error?.includes('already exists')) {
        const supabase = createClient();
        const signInResult = await supabase.auth.signInWithPassword({ email, password });
        if (signInResult.error) {
          setError('An account with this email already exists. Please sign in instead.');
          setLoading(false);
          return;
        }
        if (signInResult.data.user) {
          await fetch('/api/auth/set-session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ accessToken: signInResult.data.session?.access_token }),
          });
          router.push('/dashboard');
          router.refresh();
          return;
        }
      }
      setError(data.error || 'Failed to create account. Please try again.');
      setLoading(false);
      return;
    }

    if (data.success) {
      // Redirect to verify code page
      router.push(`/auth/verify-code?email=${encodeURIComponent(email)}&type=signup`);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      
      {/* Loading Overlay */}
      <AuthLoadingOverlay isLoading={loading} message="Creating account" />
      
      <div className={`relative w-full max-w-md glass-card p-6 border-border-subtle shadow-2xl animate-scale-in max-h-[90vh] overflow-y-auto transition-opacity ${loading ? 'opacity-50 pointer-events-none' : ''}`}>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold">Create your account</h2>
          <button onClick={onClose} className="text-text-secondary hover:text-text-primary">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        <p className="text-sm text-text-secondary mb-4">Start your 7-day free trial</p>

        {error && (
          <div className="p-3 rounded-lg bg-red-500/15 border border-red-500/30 text-red-400 text-sm mb-4">
            {error}
          </div>
        )}

        {/* Google Sign Up Button */}
        <button
          type="button"
          onClick={handleGoogleSignup}
          className="w-full flex items-center justify-center gap-3 py-2.5 rounded-lg bg-surface-container border border-border-subtle text-text-primary text-sm font-medium hover:bg-surface-container-high transition-colors mb-4"
        >
          <svg viewBox="0 0 24 24" className="w-5 h-5">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.23v2.84C4.03 20.98 7.77 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.23C1.24 8.97.76 10.93.76 12s.48 3.03 1.47 4.93l2.61-2.84z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.77 1 4.03 3.03 2.23 6.07l2.61 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          Continue with Google
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="flex-1 h-px bg-border-subtle" />
          <span className="text-xs text-text-secondary uppercase tracking-wider">or</span>
          <div className="flex-1 h-px bg-border-subtle" />
        </div>

        <form onSubmit={handleSignup} className="space-y-4">
          <div>
            <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">Full Name</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="John Doe" required
              className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:border-primary-container" />
          </div>
          <div>
            <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">Company</label>
            <input type="text" value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Acme Inc." required
              className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:border-primary-container" />
          </div>
          <div>
            <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">Email</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" required
              className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:border-primary-container" />
          </div>
           <div>
             <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">Password</label>
             <div className="relative">
               <input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Min 8 chars, upper, lower, number, special" required
                 className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2.5 pr-10 text-sm text-text-primary focus:outline-none focus:border-primary-container" />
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
               <input type={showPassword ? "text" : "password"} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Re-enter your password" required
                 className={`w-full bg-bg-deep border rounded-lg px-3 py-2.5 pr-10 text-sm text-text-primary focus:outline-none focus:border-primary-container ${
                   confirmPassword && password !== confirmPassword ? 'border-red-500/50' : 'border-border-subtle'
                 }`} />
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
            <input type="checkbox" checked={agreeTerms} onChange={(e) => setAgreeTerms(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-border-subtle bg-bg-deep text-primary focus:ring-primary-container" />
            <span className="text-xs text-text-secondary">
              I agree to the <Link href="/privacy" target="_blank" className="text-primary hover:underline">Terms of Service</Link> and{' '}
              <Link href="/privacy" target="_blank" className="text-primary hover:underline">Privacy Policy</Link>
            </span>
          </label>
          <button type="submit" disabled={loading}
            className="w-full py-2.5 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50">
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="text-center text-sm text-text-secondary mt-4">
          Already have an account?{' '}
          <button onClick={onSwitch} className="text-primary hover:text-primary-light font-medium">
            Sign in
          </button>
        </p>
      </div>
    </div>
  );
}
