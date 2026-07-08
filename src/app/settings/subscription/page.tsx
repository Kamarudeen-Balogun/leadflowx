"use client";

import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';

const plans = [
  {
    name: 'Free Trial',
    price: '$0',
    period: '14 days',
    features: ['50 leads/month', '1 email account', 'AI enrichment & scoring', 'Email sequences', 'No sub-accounts'],
    plan: 'free',
  },
  {
    name: 'Monthly',
    price: '$29',
    period: '/month',
    features: ['500 leads/month', '3 email accounts', '3 sub-accounts', 'Priority AI processing', 'Advanced analytics', 'Webhook integrations'],
    plan: 'monthly',
    highlight: true,
  },
  {
    name: 'Yearly',
    price: '$249',
    period: '/year',
    features: ['Unlimited leads', '10 email accounts', '10 sub-accounts', 'Priority support', 'Custom integrations', 'Advanced analytics', 'API access'],
    plan: 'yearly',
  },
];

export default function SubscriptionPage() {
  const router = useRouter();
  const [currentPlan, setCurrentPlan] = useState('free');
  const [trialEndsAt, setTrialEndsAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) {
        router.push('/auth/login');
        return;
      }

      supabase.from('users').select('*, organizations!inner(plan, trialEndsAt)').eq('id', user.id).single()
        .then(({ data }) => {
          if (data) {
            setCurrentPlan((data as any).organizations?.plan || 'free');
            setTrialEndsAt((data as any).organizations?.trialEndsAt || null);
          }
          setLoading(false);
        });
    });
  }, [router]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <span className="material-symbols-outlined text-4xl text-secondary animate-spin-slow">progress_activity</span>
      </div>
    );
  }

  const trialDaysLeft = trialEndsAt ? Math.max(0, Math.ceil((new Date(trialEndsAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24))) : 0;

  return (
    <div className="max-w-4xl mx-auto animate-fade-in">
      <div className="mb-6">
        <h1 className="text-headline-xl font-bold tracking-tight">Subscription</h1>
        <p className="text-text-secondary text-sm mt-1">Manage your plan and billing</p>
      </div>

      {/* Current Plan */}
      <GlassCard className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-text-secondary uppercase tracking-wider font-semibold">Current Plan</p>
            <p className="text-2xl font-bold mt-1 capitalize">{currentPlan === 'free' ? 'Free Trial' : currentPlan}</p>
            {currentPlan === 'free' && trialDaysLeft > 0 && (
              <p className="text-sm text-text-secondary mt-1">{trialDaysLeft} days remaining in your free trial</p>
            )}
            {currentPlan === 'free' && trialDaysLeft === 0 && (
              <p className="text-sm text-red-400 mt-1">Trial expired — upgrade to continue</p>
            )}
          </div>
          <div className="text-right">
            {currentPlan !== 'free' && (
              <Button variant="secondary" size="sm">Manage Billing</Button>
            )}
          </div>
        </div>
      </GlassCard>

      {/* Plans */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {plans.map((plan) => {
          const isCurrent = plan.plan === currentPlan;
          return (
            <GlassCard key={plan.plan} className={`flex flex-col ${plan.highlight ? 'border-primary/40 ring-1 ring-primary/20' : ''} ${isCurrent ? 'opacity-60' : ''}`}>
              {plan.highlight && <span className="text-xs font-bold text-primary uppercase tracking-wider mb-2">Most Popular</span>}
              <h3 className="text-xl font-bold">{plan.name}</h3>
              <div className="mt-2 mb-1">
                <span className="text-4xl font-bold">{plan.price}</span>
                <span className="text-text-secondary text-sm">{plan.period}</span>
              </div>
              <ul className="space-y-2 my-6 flex-1">
                {plan.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm">
                    <span className="material-symbols-outlined text-tertiary text-lg mt-0.5">check_circle</span>
                    {f}
                  </li>
                ))}
              </ul>
              <Button
                variant={plan.highlight ? 'primary' : 'secondary'}
                className="w-full justify-center"
                disabled={isCurrent}
              >
                {isCurrent ? 'Current Plan' : plan.plan === 'free' ? 'Downgrade' : 'Upgrade'}
              </Button>
            </GlassCard>
          );
        })}
      </div>

      <p className="text-xs text-text-secondary text-center mt-6">
        Payment processing coming soon. Contact us to upgrade manually.
      </p>
    </div>
  );
}
