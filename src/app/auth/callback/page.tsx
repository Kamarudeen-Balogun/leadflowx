"use client";

import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [status, setStatus] = useState('Completing authentication...');

  useEffect(() => {
    const supabase = createClient();
    let handled = false;

    // Once Supabase processes the hash fragment (magic-link tokens) or detects
    // an existing session, this fires with event === "SIGNED_IN".  Using the
    // listener avoids the race where `getSession()` runs before the SDK has
    // had a chance to parse the URL hash.
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        // Recovery links (password-reset magic links) set type=recovery in the
        // hash.  Detect and redirect before doing anything else.
        if (event === 'PASSWORD_RECOVERY') {
          handled = true;
          router.push('/auth/reset-password');
          return;
        }

        if (handled) return;
        if (!session?.user) return;
        handled = true;

        try {
          setStatus('Setting up your account...');

          // Check if user already exists in our database
          const checkRes = await fetch(`/api/auth/check-user?userId=${session.user.id}`);
          const { exists } = await checkRes.json();

          let isNewUser = false;

          if (!exists) {
            // New user — create organization and user record
            isNewUser = true;
            setStatus('Creating your workspace...');

            const name = session.user.user_metadata?.full_name ||
                         session.user.user_metadata?.name ||
                         session.user.email?.split('@')[0] || 'User';
            const company = session.user.user_metadata?.company || 'My Company';

            const res = await fetch('/api/auth/onboard', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                name,
                company,
                // Identity is derived server-side from this verified token —
                // onboard no longer trusts a client-supplied userId/email.
                accessToken: session.access_token,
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
              body: JSON.stringify({ accessToken: session.access_token }),
            });
          } catch {
            // Cookie set may fail in some contexts
          }

          // Anyone who just verified (new email signup or new Google user) or
          // hasn't finished onboarding gets the short welcome page first, which
          // introduces the product and then leads into the onboarding flow.
          // Fully-onboarded returning users go straight to the dashboard.
          //
          // Note: for email signups the DB record is created *before* this
          // callback runs, so `isNewUser` is false — we rely on the onboarding
          // status, not just isNewUser, to decide whether to show welcome.
          if (isNewUser) {
            router.push('/auth/welcome');
            return;
          }

          try {
            const onbRes = await fetch('/api/onboarding');
            const onb = onbRes.ok ? await onbRes.json() : null;
            router.push(onb && onb.completed === false ? '/auth/welcome' : '/dashboard');
          } catch {
            router.push('/dashboard');
          }
        } catch (err) {
          setError('Something went wrong. Please try again.');
        }
      },
    );

    // Timeout fallback — if nothing happens within 10 seconds, redirect to
    // login so the user isn't stuck on a spinner forever.
    const timeout = setTimeout(() => {
      if (!handled) {
        handled = true;
        setError('Authentication timed out. Redirecting to login...');
        setTimeout(() => router.push('/auth/login'), 1500);
      }
    }, 10_000);

    return () => {
      subscription.unsubscribe();
      clearTimeout(timeout);
    };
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
