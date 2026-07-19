"use client";

import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ForgotPasswordModal } from './ForgotPasswordModal';
import { Toast } from './Toast';
import { AuthLoadingOverlay } from './AuthLoadingOverlay';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSwitch: () => void;
}

export function LoginModal({ isOpen, onClose, onSwitch }: AuthModalProps) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showForgot, setShowForgot] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showToast, setShowToast] = useState<{ message: string; variant: "success" | "info"; icon: string } | null>(null);

  if (!isOpen) return null;

  const handleGoogleLogin = async () => {
    try {
      const res = await fetch('/api/auth/google/signin');
      if (!res.ok) throw new Error('Failed to get auth URL');
      const data = await res.json();
      window.location.assign(data.authUrl);
    } catch (err: any) {
      setShowToast({ message: err.message || 'Failed to sign in with Google', variant: "info", icon: "error" });
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const supabase = createClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setError(error.message);
      setLoading(false);
    } else {
      // Set session cookie via server endpoint
      await fetch('/api/auth/set-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken: data.session?.access_token }),
      });

      await new Promise(resolve => setTimeout(resolve, 200));
      router.push('/dashboard');
      router.refresh();
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      
      {/* Loading Overlay */}
      <AuthLoadingOverlay isLoading={loading} message="Signing in" />
      
      <div className={`relative w-full max-w-md glass-card p-6 border-border-subtle shadow-2xl animate-scale-in transition-opacity ${loading ? 'opacity-50 pointer-events-none' : ''}`}>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold">Welcome back</h2>
          <button onClick={onClose} className="text-text-secondary hover:text-text-primary">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-500/15 border border-red-500/30 text-red-400 text-sm mb-4">
            {error}
          </div>
        )}

        {/* Google OAuth Button */}
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 py-2.5 rounded-lg border border-border-subtle bg-bg-deep hover:bg-surface-container/50 text-text-primary text-sm font-medium transition-colors disabled:opacity-50"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                fill="#EA4335"
              />
            </svg>
            <span>Continue with Google</span>
          </button>
        </div>

        <div className="relative my-4">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-border-subtle"></div>
          </div>
          <div className="relative flex justify-center text-xs">
            <span className="bg-bg-deep px-2 text-text-secondary">Or continue with</span>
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
             <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2.5 pr-10 text-sm text-text-primary focus:outline-none focus:border-primary-container"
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
          <div className="text-right">
            <button type="button" onClick={() => setShowForgot(true)} className="text-xs text-primary hover:text-primary-light font-medium">
              Forgot password?
            </button>
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <p className="text-center text-sm text-text-secondary mt-4">
          Don&apos;t have an account?{' '}
          <button onClick={onSwitch} className="text-primary hover:text-primary-light font-medium">
            Sign up
          </button>
        </p>
      </div>
      {showToast && (
        <Toast message={showToast.message} icon={showToast.icon} variant={showToast.variant} onClose={() => setShowToast(null)} />
      )}
      <ForgotPasswordModal isOpen={showForgot} onClose={() => setShowForgot(false)} />
    </div>
  );
}