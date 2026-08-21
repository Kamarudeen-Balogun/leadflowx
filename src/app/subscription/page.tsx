"use client";

import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import { GlassCard } from '@/components/ui/GlassCard';
import { Button } from '@/components/ui/Button';
import { AdModal, AdNotification } from '@/components/AdModal';
import { AlertModal } from '@/components/ui/ConfirmModal';
import { BaseModal } from '@/components/modals/BaseModal';
import { UpgradeToOrgButton } from '@/components/account/UpgradeToOrgButton';
import { CREDITS_PER_AD } from '@/lib/ad-credits';

const individualPlans = [
  {
    name: 'Free Trial',
    price: '$0',
    period: '7 days',
    features: ['50 leads/month', '1 email account', 'AI enrichment & scoring', 'Email sequences', 'Basic workflows'],
    plan: 'free',
  },
  {
    name: 'Starter',
    price: '$15',
    period: '/month',
    features: ['200 leads/month', '1 email account', 'AI enrichment & scoring', 'Email sequences', 'Workflow automation', 'Email tracking'],
    plan: 'monthly',
    highlight: true,
  },
  {
    name: 'Starter Annual',
    price: '$129',
    period: '/year',
    features: ['Unlimited leads', '2 email accounts', 'Everything in Starter', 'Priority AI processing', 'Analytics dashboard'],
    plan: 'yearly',
  },
];

const orgPlans = [
  {
    name: 'Free Trial',
    price: '$0',
    period: '7 days',
    features: ['50 leads/month', '1 email account', 'AI enrichment & scoring', 'Email sequences', '3 sub-accounts', 'Team invites & roles'],
    plan: 'free',
  },
  {
    name: 'Team Monthly',
    price: '$29',
    period: '/month',
    features: ['500 leads/month', '3 email accounts', '5 sub-accounts', 'Team invites & roles', 'Priority AI processing', 'Advanced analytics', 'Webhook integrations'],
    plan: 'monthly',
    highlight: true,
  },
  {
    name: 'Team Annual',
    price: '$249',
    period: '/year',
    features: ['Unlimited leads', '10 email accounts', '12 sub-accounts', 'Team invites & roles', 'Priority support', 'Custom integrations', 'Advanced analytics', 'API access'],
    plan: 'yearly',
  },
];

// Credit costs for different actions
const CREDIT_COSTS = {
  GET_LEADS: 1,
  ENRICH_LEAD: 5,
  SEND_EMAIL: 2,
  SEND_SEQUENCE: 3,
  CREATE_LEAD: 1,
  WEB_CRAWL: 10,
  AI_SCORING: 3,
  EMAIL_ANALYSIS: 2,
  WORKFLOW_RUN: 5,
  API_CALL: 1,
  BULK_ENRICH: 50,
  SEND_EMAIL_VIA_WORKFLOW: 2,
  ENRICH_LEAD_VIA_API: 5,
  BULK_SEND_EMAIL: 10,
  AI_RESEARCH: 15,
  EXPORT_LEADS: 3,
  DUPLICATE_CHECK: 1,
  LEAD_SCORING: 2,
  TAG_LEAD: 1,
  UPDATE_LEAD_STATUS: 1,
  CREATE_CAMPAIGN: 10,
  SEND_INVITE: 2,
  MANAGE_TEAM: 5,
  VIEW_ANALYTICS: 1,
  GENERATE_REPORT: 5,
  SCHEDULE_MEETING: 3,
  SCHEDULE_EMAIL: 1,
  CREATE_TEMPLATE: 2,
  USE_AI_DRAFT: 3,
  ANALYZE_SENTIMENT: 2,
  TRACK_ENGAGEMENT: 1,
  MANAGE_PIPELINE: 5,
  IMPORT_LEADS: 10,
  EXPORT_PIPELINE: 5,
  BULK_UPDATE_LEADS: 20,
  CREATE_SEQUENCE: 5,
  RUN_AUTOMATION: 3,
  INTEGRATION_WEBHOOK: 2,
  API_RATE_LIMIT_EXCEEDED: 100,
};

// Ad credit rates
export default function SubscriptionPage() {
  const router = useRouter();
  const [currentPlan, setCurrentPlan] = useState('free');
  const [accountType, setAccountType] = useState<'individual' | 'organization'>('organization');
  const [trialEndsAt, setTrialEndsAt] = useState<string | null>(null);
  const [subscriptionEndsAt, setSubscriptionEndsAt] = useState<string | null>(null);
  const [pendingPlan, setPendingPlan] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [credits, setCredits] = useState(0);
  const [watchingAd, setWatchingAd] = useState(false);
  const [showAdModal, setShowAdModal] = useState(false);
  const [showLowCreditsNotification, setShowLowCreditsNotification] = useState(false);
  const [creditsNeeded, setCreditsNeeded] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);
  const [userRole, setUserRole] = useState<string>('owner');
  const [adResultModal, setAdResultModal] = useState<{ success: boolean; message: string } | null>(null);
  const [changingPlan, setChangingPlan] = useState<string | null>(null);
  // When an owner with paid runway requests a switch, the server returns the
  // finish-vs-forfeit trade-off instead of applying it; this holds that prompt.
  const [upgradeChoice, setUpgradeChoice] = useState<{ plan: string; daysLeft: number; effectiveDate: string } | null>(null);

  // Only the account owner can change the plan (server enforces owner-only PATCH).
  // Viewers/admins see the plans read-only rather than a button that would 403.
  const canManageBilling = userRole === 'owner';

  useEffect(() => {
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) {
        router.push('/auth/login');
        return;
      }

      // Read plan/trial/role from the server API (Prisma) rather than a direct
      // anon-key table read, so RLS/locked-down grants don't block it.
      fetch('/api/subscription')
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data) {
            setCurrentPlan(data.plan || 'free');
            setTrialEndsAt(data.trialEndsAt || null);
            setSubscriptionEndsAt(data.subscriptionEndsAt || null);
            setPendingPlan(data.pendingPlan || null);
            setAccountType(data.accountType || 'organization');
            setIsAdmin(data.isAdmin === true);
            setUserRole(data.userRole || 'owner');
          }
          setLoading(false);
        })
        .catch(() => setLoading(false));
    });
  }, [router]);

  // Fetch credits on mount
  useEffect(() => {
    const fetchCredits = async () => {
      try {
        const res = await fetch('/api/credits');
        if (res.ok) {
          const data = await res.json();
          setCredits(data.credits || 0);
          
          // Check if we should show low credits notification
          if (data.credits < 10 && currentPlan === 'free') {
            setCreditsNeeded(10 - data.credits);
            setShowLowCreditsNotification(true);
          }
        }
      } catch (err) {
        console.error('Failed to fetch credits:', err);
      }
    };
    fetchCredits();
  }, [currentPlan]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <span className="material-symbols-outlined text-4xl text-secondary animate-spin-slow">progress_activity</span>
      </div>
    );
  }

  // Whole days until a date (0 when null or already past) — shared by the trial
  // countdown and the paid-plan runway.
  const daysUntil = (d: string | null) =>
    d ? Math.max(0, Math.ceil((new Date(d).getTime() - Date.now()) / (1000 * 60 * 60 * 24))) : 0;
  const trialDaysLeft = trialEndsAt ? daysUntil(trialEndsAt) : 0;
  const runwayDaysLeft = currentPlan !== 'free' ? daysUntil(subscriptionEndsAt) : 0;

  const activePlans = accountType === 'individual' ? individualPlans : orgPlans;
  const planLabel = (key: string | null) =>
    (key && activePlans.find((p) => p.plan === key)?.name) || (key ?? '');
  const formatDate = (d: string | null) =>
    d ? new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '';

  // Submit a plan change. With no applyMode the server may answer `requiresChoice`
  // (owner has paid runway) — we then open the finish-vs-forfeit dialog rather
  // than changing anything. at_period_end schedules; immediate switches now.
  const submitPlanChange = async (plan: string, applyMode?: 'immediate' | 'at_period_end') => {
    setChangingPlan(plan);
    try {
      const res = await fetch('/api/subscription', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(applyMode ? { plan, applyMode } : { plan }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return;

      if (data.requiresChoice) {
        setUpgradeChoice({ plan, daysLeft: data.daysLeft, effectiveDate: data.effectiveDate });
        return;
      }
      if (data.scheduled) {
        // Current plan keeps running; the switch is queued for period end.
        setPendingPlan(data.pendingPlan ?? plan);
      } else if (data.success) {
        setCurrentPlan(data.plan ?? plan);
        setSubscriptionEndsAt(data.subscriptionEndsAt ?? null);
        setPendingPlan(null);
      }
      setUpgradeChoice(null);
    } catch {
      /* transient; the button re-enables in finally */
    } finally {
      setChangingPlan(null);
    }
  };

  // Cancel a queued at-period-end switch; the current plan runs to its expiry.
  const cancelScheduledChange = async () => {
    try {
      const res = await fetch('/api/subscription', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cancelPending: true }),
      });
      if (res.ok) setPendingPlan(null);
    } catch {
      /* no-op */
    }
  };

  const handleWatchAd = async () => {
    setWatchingAd(true);
    try {
      // 1. Ask the server to mint a single-use ad session (also enforces the
      //    daily cap). Credits are only granted when we claim it back.
      const beginRes = await fetch('/api/ads/begin', { method: 'POST' });
      if (!beginRes.ok) {
        const err = await beginRes.json().catch(() => ({}));
        setAdResultModal({ success: false, message: err.error || 'Ads are unavailable right now. Please try again later.' });
        return;
      }
      const { sessionId, minWatchSeconds = 15 } = await beginRes.json();

      // 2. Show the ad. Until a rewarded-ad network is live for this account,
      //    this is a timed placeholder; the server still enforces the wait.
      setShowAdModal(true);
      await new Promise((r) => setTimeout(r, (minWatchSeconds + 1) * 1000));
      setShowAdModal(false);

      // 3. Claim the session — server verifies watch time + single use.
      const res = await fetch('/api/ads/watch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setCredits(data.credits || 0);
        setShowLowCreditsNotification(false);
        setAdResultModal({ success: true, message: data.message || 'Thanks for watching the ad! Credits added to your account.' });
      } else {
        setAdResultModal({ success: false, message: data.error || 'Failed to process ad view. Please try again.' });
      }
    } catch (err) {
      console.error('Failed to watch ad:', err);
      setAdResultModal({ success: false, message: 'Failed to process ad view. Please try again.' });
    } finally {
      setShowAdModal(false);
      setWatchingAd(false);
    }
  };

  const handleAdComplete = async (rewardAmount: number) => {
    // Update credits after ad is watched
    setCredits((prev) => prev + rewardAmount);
    setShowLowCreditsNotification(false);
    setShowAdModal(false);
  };

  // Admin view - unlimited access
  if (isAdmin) {
    return (
      <div className="max-w-4xl mx-auto animate-fade-in">
        <div className="mb-6">
          <h1 className="text-headline-xl font-bold tracking-tight">Subscription</h1>
          <p className="text-text-secondary text-sm mt-1">Manage your plan and billing</p>
        </div>

        {/* Admin Unlimited Access Card */}
        <GlassCard className="mb-6 bg-gradient-to-br from-tertiary/20 to-tertiary/10 border-tertiary/30">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-tertiary/20 flex items-center justify-center flex-shrink-0">
              <span className="material-symbols-outlined text-tertiary text-3xl">admin_panel_settings</span>
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <p className="text-xs text-tertiary uppercase tracking-wider font-semibold">Admin Account</p>
                <span className="inline-flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-tertiary/20 text-tertiary">
                  <span className="material-symbols-outlined text-xs">verified</span>
                  Unlimited Access
                </span>
              </div>
              <p className="text-2xl font-bold mt-1">Unlimited Plan</p>
              <p className="text-sm text-text-secondary mt-1">
                As an admin, you have full access to all features without any limits or subscription requirements.
              </p>
            </div>
          </div>
        </GlassCard>

        {/* Admin Features */}
        <GlassCard className="mb-6">
          <h3 className="text-sm font-semibold mb-4 flex items-center gap-2">
            <span className="material-symbols-outlined text-tertiary text-lg">stars</span>
            Admin Benefits
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { icon: 'all_inclusive', title: 'Unlimited Credits', desc: 'No credit consumption for any action' },
              { icon: 'bolt', title: 'Priority Processing', desc: 'Faster AI enrichment and scoring' },
              { icon: 'lock_open', title: 'Full Access', desc: 'All features unlocked' },
              { icon: 'payments', title: 'No Payment Required', desc: 'Free forever for admin users' },
            ].map((benefit) => (
              <div key={benefit.title} className="flex items-start gap-3 p-3 rounded-lg bg-surface-container/50 border border-border-subtle">
                <div className="w-10 h-10 rounded-lg bg-tertiary/10 flex items-center justify-center flex-shrink-0">
                  <span className="material-symbols-outlined text-tertiary">{benefit.icon}</span>
                </div>
                <div>
                  <p className="text-sm font-semibold">{benefit.title}</p>
                  <p className="text-xs text-text-secondary">{benefit.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </GlassCard>

        <p className="text-xs text-text-secondary text-center mt-6">
          Admin accounts are for platform administrators only. Contact support if you need to change your role.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto animate-fade-in">
      <AdModal
        isOpen={showAdModal}
        onClose={() => setShowAdModal(false)}
        onAdComplete={handleAdComplete}
        rewardAmount={0.5}
      />
      
      <AdNotification
        isOpen={showLowCreditsNotification}
        onClose={() => setShowLowCreditsNotification(false)}
        creditsNeeded={creditsNeeded}
        onWatchAd={() => setShowAdModal(true)}
      />

      {/* Ad Result Modal */}
      <AlertModal
        isOpen={!!adResultModal}
        title={adResultModal?.success ? 'Credits Added!' : 'Ad Error'}
        message={adResultModal?.message || ''}
        buttonLabel="OK"
        variant={adResultModal?.success ? 'success' : 'error'}
        onClose={() => setAdResultModal(null)}
      />

      {/* Finish-vs-forfeit upgrade dialog (SEC-006). When the owner still has paid
          runway, the server returns the trade-off instead of switching silently.
          We never forfeit remaining days without an explicit choice: let the
          current plan finish (recommended — the switch fires automatically at
          expiry) or forfeit the remaining days and switch now. */}
      {upgradeChoice && (
        <BaseModal
          isOpen
          onClose={() => setUpgradeChoice(null)}
          title="You still have time on your current plan"
          icon={<span className="material-symbols-outlined text-primary">schedule</span>}
          footer={
            <div className="flex flex-wrap justify-end gap-2 w-full">
              <button
                onClick={() => setUpgradeChoice(null)}
                disabled={!!changingPlan}
                className="px-3 py-2 text-sm text-text-secondary hover:text-text-primary disabled:opacity-40"
              >
                Cancel
              </button>
              <Button
                variant="secondary"
                onClick={() => submitPlanChange(upgradeChoice.plan, 'immediate')}
                disabled={!!changingPlan}
              >
                Switch now
              </Button>
              <Button
                variant="primary"
                onClick={() => submitPlanChange(upgradeChoice.plan, 'at_period_end')}
                disabled={!!changingPlan}
              >
                Let plan finish
              </Button>
            </div>
          }
        >
          <div className="space-y-4">
            <p className="text-sm text-text-secondary">
              Your{' '}
              <span className="font-semibold text-text-primary">{planLabel(currentPlan)}</span> plan is
              still active for{' '}
              <span className="font-semibold text-text-primary">
                {upgradeChoice.daysLeft} {upgradeChoice.daysLeft === 1 ? 'day' : 'days'}
              </span>{' '}
              (until {formatDate(upgradeChoice.effectiveDate)}). Choose how to move to{' '}
              <span className="font-semibold text-text-primary">{planLabel(upgradeChoice.plan)}</span>:
            </p>

            <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-lg">check_circle</span>
                <p className="text-sm font-semibold text-text-primary">Let plan finish</p>
                <span className="ml-auto text-[10px] font-medium px-2 py-0.5 rounded-full bg-primary/15 text-primary">
                  Recommended
                </span>
              </div>
              <p className="text-xs text-text-secondary mt-1.5">
                Keep {planLabel(currentPlan)} until {formatDate(upgradeChoice.effectiveDate)}, then switch
                to {planLabel(upgradeChoice.plan)} automatically. You keep all{' '}
                {upgradeChoice.daysLeft} {upgradeChoice.daysLeft === 1 ? 'day' : 'days'} you already have.
              </p>
            </div>

            <div className="rounded-lg border border-border-subtle p-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-text-secondary text-lg">bolt</span>
                <p className="text-sm font-semibold text-text-primary">Switch now</p>
              </div>
              <p className="text-xs text-text-secondary mt-1.5">
                Start {planLabel(upgradeChoice.plan)} immediately and forfeit the remaining{' '}
                {upgradeChoice.daysLeft} {upgradeChoice.daysLeft === 1 ? 'day' : 'days'} on your current
                plan.
              </p>
            </div>
          </div>
        </BaseModal>
      )}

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
            {currentPlan !== 'free' && runwayDaysLeft > 0 && (
              <p className="text-sm text-text-secondary mt-1">
                {runwayDaysLeft} {runwayDaysLeft === 1 ? 'day' : 'days'} left
                {subscriptionEndsAt ? ` — expires ${formatDate(subscriptionEndsAt)}` : ''}
              </p>
            )}
            {currentPlan !== 'free' && runwayDaysLeft === 0 && (
              <p className="text-sm text-red-400 mt-1">Your plan has lapsed — renew to stop credit charges</p>
            )}
            {pendingPlan && (
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-primary/15 text-primary">
                  <span className="material-symbols-outlined text-sm">schedule</span>
                  Switching to {planLabel(pendingPlan)} on {formatDate(subscriptionEndsAt)}
                </span>
                {canManageBilling && (
                  <button
                    onClick={cancelScheduledChange}
                    className="text-xs text-text-secondary underline hover:text-text-primary"
                  >
                    Cancel scheduled change
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="text-right">
            {currentPlan !== 'free' && (
              <Button variant="secondary" size="sm">Manage Billing</Button>
            )}
          </div>
        </div>
      </GlassCard>

      {/* Credit Balance Card */}
      <GlassCard className="mb-6 bg-gradient-to-br from-primary/10 to-primary/5 border-primary/20" data-tour="subscription-credits">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs text-text-secondary uppercase tracking-wider font-semibold">Credit Balance</p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl font-bold text-text-primary">{credits.toFixed(2)}</span>
              <span className="text-sm text-text-secondary">credits</span>
            </div>
            <p className="text-xs text-text-secondary mt-2">
              {currentPlan === 'free' && trialDaysLeft === 0 
                ? 'Watch ads to earn credits for continued use' 
                : 'Credits are used for various actions in your account'}
            </p>
          </div>
          <div className="text-right" data-tour="subscription-watch-ad">
            <Button
              onClick={handleWatchAd}
              disabled={watchingAd || currentPlan !== 'free'}
              className="w-full"
            >
              {watchingAd ? (
                <><span className="material-symbols-outlined text-sm animate-spin">progress_activity</span> Watching...</>
              ) : (
                <><span className="material-symbols-outlined text-sm">play_circle</span> Watch Ad</>
              )}
            </Button>
            <p className="text-[10px] text-text-secondary mt-2">
              Earn {CREDITS_PER_AD} credits per ad watched
            </p>
          </div>
        </div>
      </GlassCard>

      {/* Credit Costs Info - Collapsible */}
      <GlassCard className="mb-6">
        <details className="group">
          <summary className="list-none cursor-pointer">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-lg">account_balance_wallet</span>
                Credit Costs
              </h3>
              <span className="material-symbols-outlined text-text-secondary transition-transform duration-200 group-open:rotate-180">
                expand_more
              </span>
            </div>
          </summary>
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
            {Object.entries(CREDIT_COSTS).map(([action, cost]) => (
              <div key={action} className="p-3 rounded-lg bg-surface-container/50 border border-border-subtle">
                <p className="text-[10px] text-text-secondary uppercase font-semibold">{action.replace(/_/g, ' ')}</p>
                <p className="text-sm font-bold text-text-primary mt-1">{cost} credits</p>
              </div>
            ))}
          </div>
          <p className="text-[10px] text-text-secondary mt-3">
            * Credits are consumed based on your actions. Big/important actions consume more credits.
          </p>
        </details>
      </GlassCard>

      {/* Upgrade to Organization — shown only for individual accounts */}
      {accountType === 'individual' && (
        <GlassCard className="mb-6 border-primary/30 bg-gradient-to-r from-primary/5 to-transparent">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-primary/15 flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-primary text-2xl">groups</span>
            </div>
            <div className="flex-1">
              <h3 className="text-sm font-bold text-text-primary">Need team features?</h3>
              <p className="text-xs text-text-secondary mt-0.5">
                Upgrade to an Organization account for team invites, roles, sub-accounts, and higher limits.
              </p>
            </div>
            {canManageBilling ? (
              <UpgradeToOrgButton
                size="sm"
                label="Upgrade"
                onUpgraded={() => setAccountType('organization')}
              />
            ) : (
              <span className="text-xs text-text-secondary shrink-0">Owner only</span>
            )}
          </div>
        </GlassCard>
      )}

      {/* Plans */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4" data-tour="subscription-plans">
        {(accountType === 'individual' ? individualPlans : orgPlans).map((plan) => {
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
                disabled={isCurrent || changingPlan === plan.plan || !canManageBilling}
                onClick={() => {
                  if (isCurrent || !canManageBilling) return;
                  submitPlanChange(plan.plan);
                }}
              >
                {changingPlan === plan.plan ? (
                  <><span className="material-symbols-outlined text-sm animate-spin">progress_activity</span> Updating...</>
                ) : isCurrent ? 'Current Plan' : !canManageBilling ? 'Owner only' : plan.plan === 'free' ? 'Downgrade' : 'Upgrade'}
              </Button>
            </GlassCard>
          );
        })}
      </div>

      <p className="text-xs text-text-secondary text-center mt-6">
        {canManageBilling
          ? 'Payment processing coming soon. Contact us to upgrade manually.'
          : 'Only the account owner can change this workspace’s plan. Your personal workspace keeps its own subscription.'}
      </p>
    </div>
  );
}