export interface PlanLimits {
  maxLeads: number;
  maxEmailAccounts: number;
  maxSubAccounts: number;
  features: string[];
}

const INDIVIDUAL_PLANS: Record<string, PlanLimits> = {
  free: {
    maxLeads: 50,
    maxEmailAccounts: 1,
    maxSubAccounts: 0,
    features: ["ai_enrichment", "ai_scoring", "email_sequences", "basic_workflows"],
  },
  monthly: {
    maxLeads: 200,
    maxEmailAccounts: 1,
    maxSubAccounts: 0,
    features: ["ai_enrichment", "ai_scoring", "email_sequences", "workflow_automation", "email_tracking", "relevance_scoring"],
  },
  yearly: {
    maxLeads: 999999,
    maxEmailAccounts: 2,
    maxSubAccounts: 0,
    features: ["ai_enrichment", "ai_scoring", "email_sequences", "workflow_automation", "email_tracking", "relevance_scoring", "priority_ai", "analytics_dashboard"],
  },
};

const ORG_PLANS: Record<string, PlanLimits> = {
  free: {
    maxLeads: 50,
    maxEmailAccounts: 1,
    maxSubAccounts: 3,
    features: ["ai_enrichment", "ai_scoring", "email_sequences", "team_invites"],
  },
  monthly: {
    maxLeads: 500,
    maxEmailAccounts: 3,
    maxSubAccounts: 5,
    features: ["ai_enrichment", "ai_scoring", "email_sequences", "workflow_automation", "email_tracking", "relevance_scoring", "team_invites", "priority_ai", "advanced_analytics", "webhook_integrations"],
  },
  yearly: {
    maxLeads: 999999,
    maxEmailAccounts: 10,
    maxSubAccounts: 12,
    features: ["ai_enrichment", "ai_scoring", "email_sequences", "workflow_automation", "email_tracking", "relevance_scoring", "team_invites", "priority_ai", "advanced_analytics", "webhook_integrations", "priority_support", "custom_integrations", "api_access"],
  },
};

export function getPlanLimits(plan: string, accountType: string): PlanLimits {
  const table = accountType === "individual" ? INDIVIDUAL_PLANS : ORG_PLANS;
  return table[plan] || table.free;
}

export function hasFeature(plan: string, accountType: string, feature: string): boolean {
  return getPlanLimits(plan, accountType).features.includes(feature);
}
