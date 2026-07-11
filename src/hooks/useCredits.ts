"use client";

import { useState, useEffect, useCallback } from 'react';

interface CreditData {
  credits: number;
  costs: {
    GET_LEADS: number;
    ENRICH_LEAD: number;
    SEND_EMAIL: number;
    SEND_SEQUENCE: number;
    CREATE_LEAD: number;
    WEB_CRAWL: number;
    AI_SCORING: number;
    EMAIL_ANALYSIS: number;
    WORKFLOW_RUN: number;
    API_CALL: number;
    BULK_ENRICH: number;
    SEND_EMAIL_VIA_WORKFLOW: number;
    ENRICH_LEAD_VIA_API: number;
    BULK_SEND_EMAIL: number;
    AI_RESEARCH: number;
    EXPORT_LEADS: number;
    DUPLICATE_CHECK: number;
    LEAD_SCORING: number;
    TAG_LEAD: number;
    UPDATE_LEAD_STATUS: number;
    CREATE_CAMPAIGN: number;
    SEND_INVITE: number;
    MANAGE_TEAM: number;
    VIEW_ANALYTICS: number;
    GENERATE_REPORT: number;
    SCHEDULE_EMAIL: number;
    CREATE_TEMPLATE: number;
    USE_AI_DRAFT: number;
    ANALYZE_SENTIMENT: number;
    TRACK_ENGAGEMENT: number;
    MANAGE_PIPELINE: number;
    IMPORT_LEADS: number;
    EXPORT_PIPELINE: number;
    BULK_UPDATE_LEADS: number;
    CREATE_SEQUENCE: number;
    RUN_AUTOMATION: number;
    INTEGRATION_WEBHOOK: number;
    API_RATE_LIMIT_EXCEEDED: number;
  };
  subscription: {
    plan: string;
    trialEndsAt: string | null;
    subscriptionEndsAt: string | null;
    subscriptionEnded: boolean;
  };
}

interface AdPlatform {
  name: string;
  rate: number;
  creditsPerView: number;
  description: string;
}

export function useCredits() {
  const [creditData, setCreditData] = useState<CreditData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch credit balance
  const fetchCredits = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/credits');
      if (!res.ok) throw new Error('Failed to fetch credits');
      const data = await res.json();
      setCreditData(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCredits();
  }, [fetchCredits]);

  // Watch an ad and earn credits
  const watchAd = async (platform: 'ADSENSE' | 'PROPELLER' | 'APPOLOVIN' = 'ADSENSE'): Promise<{ success: boolean; credits: number; creditsEarned: number }> => {
    try {
      const res = await fetch('/api/ads/watch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ adPlatform: platform }),
      });
      if (!res.ok) throw new Error('Failed to watch ad');
      const data = await res.json();
      await fetchCredits(); // Refresh credits
      return data;
    } catch (err: any) {
      setError(err.message);
      return { success: false, credits: creditData?.credits || 0, creditsEarned: 0 };
    }
  };

  // Consume credits for an action
  const consumeCredits = async (
    actionType: string,
    credits?: number,
    details?: string
  ): Promise<{ success: boolean; credits: number; creditsConsumed: number; message?: string }> => {
    try {
      const res = await fetch('/api/credits', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ actionType, credits, details }),
      });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to consume credits');
      }
      const data = await res.json();
      await fetchCredits(); // Refresh credits
      return data;
    } catch (err: any) {
      setError(err.message);
      return { success: false, credits: creditData?.credits || 0, creditsConsumed: 0 };
    }
  };

  // Check if user has enough credits for an action
  const canAfford = (actionType: string, credits?: number): boolean => {
    if (!creditData) return false;
    const cost = credits || creditData.costs[actionType as keyof typeof creditData.costs] || 0;
    return creditData.credits >= cost;
  };

  // Check if subscription is active (no credits required)
  const isSubscriptionActive = (): boolean => {
    return creditData?.subscription.subscriptionEnded === false;
  };

  return {
    creditData,
    loading,
    error,
    fetchCredits,
    watchAd,
    consumeCredits,
    canAfford,
    isSubscriptionActive,
  };
}