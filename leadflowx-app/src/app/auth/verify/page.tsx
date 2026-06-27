"use client";

import Link from 'next/link';

export default function VerifyPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-bg-deep px-4">
      <div className="w-full max-w-md text-center">
        <img src="/logo.svg" alt="LeadFlowX" className="w-12 h-12 mx-auto mb-3" />
        <h1 className="text-2xl font-bold text-text-primary mb-2">Check your email</h1>
        <p className="text-sm text-text-secondary mb-6">
          We&apos;ve sent a verification link to your email. Click it to activate your account.
        </p>

        <div className="glass-card p-6">
          <span className="material-symbols-outlined text-5xl text-primary mb-3 block">mail</span>
          <p className="text-sm text-text-secondary">
            Didn&apos;t receive the email? Check your spam folder or{' '}
            <button className="text-primary hover:text-primary-light font-medium">
              resend
            </button>
          </p>
        </div>

        <p className="text-center text-xs text-text-secondary/60 mt-6">
          <Link href="/" className="hover:text-text-secondary">← Back to home</Link>
        </p>
      </div>
    </div>
  );
}
