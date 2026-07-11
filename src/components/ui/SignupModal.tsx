"use client";

import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Link from 'next/link';
import { PasswordStrengthBar, validatePassword } from '@/lib/password-strength';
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
      const res = await fetch('/api/auth/gmail/connect');
      if (!res.ok) throw new Error('Failed to get auth URL');
      const data = await res.json();
      window.location.assign(data.authUrl);
    } catch (err: any) {
      setShowToast({ message: err.message || 'Failed to connect with Google', variant: "info", icon: "error" });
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

    const supabase = createClient();

    // Clear any existing session
    await supabase.auth.signOut();

    // Try to sign up
    let { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name, company } },
    });

    // If user already exists, try signing in instead
    if (authError && (authError.message.includes('already registered') || authError.message.includes('already been registered'))) {
      authError = null;
      const signInResult = await supabase.auth.signInWithPassword({ email, password });
      authError = signInResult.error;
      authData = signInResult.data;
    }

    if (authError) {
      setError(authError.message);
      setLoading(false);
      return;
    }

    if (authData.user) {
      const res = await fetch('/api/auth/onboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: authData.user.id, name, company, email }),
      });

      if (res.ok) {
        // Set session cookie via server endpoint (avoids browser crypto issues)
        await fetch('/api/auth/set-session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: authData.user.id, email }),
        });

        await new Promise(resolve => setTimeout(resolve, 200));
        router.push('/dashboard');
        router.refresh();
      } else {
        const errData = await res.json().catch(() => ({}));
        setError(errData.error || 'Failed to create account. Please try logging in instead.');
        setLoading(false);
      }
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

        <p className="text-sm text-text-secondary mb-4">Start your 14-day free trial</p>

        {error && (
          <div className="p-3 rounded-lg bg-red-500/15 border border-red-500/30 text-red-400 text-sm mb-4">
            {error}
          </div>
        )}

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
