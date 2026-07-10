"use client";

import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [status, setStatus] = useState('Completing authentication...');

  useEffect(() => {
    const handleAuth = async () => {
      const supabase = createClient();
      
      // Get the session from the URL hash
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      
      if (sessionError) {
        setError(sessionError.message);
        return;
      }

      if (session?.user) {
        setStatus('Setting up your account...');
        
        // Check if user already exists in our database
        const checkRes = await fetch(`/api/auth/check-user?userId=${session.user.id}`);
        const { exists } = await checkRes.json();
        
        if (!exists) {
          // New user - create organization and user record
          setStatus('Creating your workspace...');
          
          const name = session.user.user_metadata?.full_name || 
                       session.user.user_metadata?.name || 
                       session.user.email?.split('@')[0] || 'User';
          const company = session.user.user_metadata?.company || 'My Company';
          
          const res = await fetch('/api/auth/onboard', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              userId: session.user.id,
              name,
              company,
              email: session.user.email,
            }),
          });
          
          if (!res.ok) {
            setError('Failed to create account. Please try again.');
            return;
          }
        }
        
        // Set the app session cookie
        setStatus('Finalizing...');
        try {
          await fetch('/api/auth/set-session', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: session.user.id, email: session.user.email }),
          });
        } catch {
          // Cookie set may fail in some contexts
        }
        
        router.push('/dashboard');
      }
    };

    handleAuth();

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
        <p className="text-text-secondary">{status}</p>
        {error && <p className="text-red-400 text-sm mt-2">{error}</p>}
      </div>
    </div>
  );
}
