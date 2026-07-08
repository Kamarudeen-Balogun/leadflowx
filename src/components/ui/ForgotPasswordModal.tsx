"use client";

import { createClient } from '@/lib/supabase/client';
import { useState } from 'react';

interface ForgotPasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ForgotPasswordModal({ isOpen, onClose }: ForgotPasswordModalProps) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback`,
    });

    if (error) {
      setError(error.message);
      setLoading(false);
    } else {
      setSent(true);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-md glass-card p-6 border-border-subtle shadow-2xl animate-scale-in">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold">Reset password</h2>
          <button onClick={onClose} className="text-text-secondary hover:text-text-primary">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>

        {sent ? (
          <div className="text-center py-4">
            <span className="material-symbols-outlined text-5xl text-primary mb-3 block">mail</span>
            <p className="text-sm font-medium text-text-primary">Check your email</p>
            <p className="text-xs text-text-secondary mt-1">We&apos;ve sent a password reset link to {email}</p>
            <button onClick={onClose} className="mt-4 text-sm text-primary hover:text-primary-light font-medium">Close</button>
          </div>
        ) : (
          <>
            {error && (
              <div className="p-3 rounded-lg bg-red-500/15 border border-red-500/30 text-red-400 text-sm mb-4">{error}</div>
            )}
            <p className="text-sm text-text-secondary mb-4">Enter your email and we&apos;ll send you a link to reset your password.</p>
            <form onSubmit={handleSend} className="space-y-4">
              <div>
                <label className="block text-xs text-text-secondary uppercase tracking-wider font-semibold mb-1.5">Email</label>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" required
                  className="w-full bg-bg-deep border border-border-subtle rounded-lg px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:border-primary-container" />
              </div>
              <button type="submit" disabled={loading}
                className="w-full py-2.5 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50">
                {loading ? 'Sending...' : 'Send Reset Link'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
