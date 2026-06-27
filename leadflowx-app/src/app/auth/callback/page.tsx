"use client";

import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState('');

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN') {
        router.push('/dashboard');
      } else if (event === 'USER_UPDATED') {
        // Email confirmed
        router.push('/dashboard');
      }
    });

    // Handle hash params from email confirmation link
    const hashParams = new URLSearchParams(window.location.hash.substring(1));
    const type = hashParams.get('type');

    if (type === 'recovery') {
      router.push('/auth/reset-password');
    } else if (type === 'invite') {
      router.push('/dashboard');
    }
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg-deep">
      <div className="text-center">
        <span className="material-symbols-outlined text-4xl text-primary animate-spin-slow mb-4">progress_activity</span>
        <p className="text-text-secondary">Completing authentication...</p>
        {error && <p className="text-red-400 text-sm mt-2">{error}</p>}
      </div>
    </div>
  );
}
