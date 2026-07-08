// ─── Multi-Source Lead Ingestion: Normalization & Merging ───────────────────
//
// Maps field names from external lead sources (Facebook Ads, Google Ads,
// LinkedIn Ads, chat widgets, email, etc.) to the canonical LeadFlowX format.
// Handles deduplication and intelligent field merging when the same lead
// arrives from multiple sources.

export type LeadSourceId =
  | 'FACEBOOK_ADS'
  | 'INSTAGRAM_ADS'
  | 'GOOGLE_ADS'
  | 'LINKEDIN_ADS'
  | 'CHAT_WIDGET'
  | 'EMAIL_INBOUND'
  | 'LINKEDIN_ORGANIC'
  | 'WEB_FORM'
  | 'MAKE_COM'
  | 'API';

interface SourceConfig {
  id: LeadSourceId;
  label: string;
  fieldMap: Record<string, string>;
  priority: number;
}

// ─── Source Registry ────────────────────────────────────────────────────────
// Priority: higher wins on field conflicts during merge.
// WEB_FORM/API = 10 (most trusted) > Ads = 7 > Chat = 5 > Email = 3

export const SOURCE_REGISTRY: Record<LeadSourceId, SourceConfig> = {
  FACEBOOK_ADS: {
    id: 'FACEBOOK_ADS',
    label: 'Facebook Ads',
    priority: 7,
    fieldMap: {
      full_name: 'name',
      name: 'name',
      email: 'email',
      phone: 'phone',
      company: 'company',
      job_title: 'title',
      title: 'title',
      city: 'location',
      state: 'location',
      country: 'location',
      location: 'location',
      website: 'companyWebsite',
      company_website: 'companyWebsite',
      linkedin_url: 'linkedin',
      linkedin_profile: 'linkedin',
    },
  },

  INSTAGRAM_ADS: {
    id: 'INSTAGRAM_ADS',
    label: 'Instagram Ads',
    priority: 7,
    fieldMap: {
      full_name: 'name',
      name: 'name',
      email: 'email',
      phone_number: 'phone',
      phone: 'phone',
      company: 'company',
      job_title: 'title',
      title: 'title',
      city: 'location',
      location: 'location',
      website: 'companyWebsite',
      company_website: 'companyWebsite',
      linkedin_url: 'linkedin',
    },
  },

  GOOGLE_ADS: {
    id: 'GOOGLE_ADS',
    label: 'Google Ads',
    priority: 7,
    fieldMap: {
      full_name: 'name',
      First_Name: '_first_name',
      Last_Name: '_last_name',
      first_name: '_first_name',
      last_name: '_last_name',
      email: 'email',
      Email: 'email',
      phone: 'phone',
      Phone: 'phone',
      company: 'company',
      Company: 'company',
      job_title: 'title',
      title: 'title',
      city: 'location',
      location: 'location',
      website: 'companyWebsite',
      company_website: 'companyWebsite',
      linkedin_url: 'linkedin',
    },
  },

  LINKEDIN_ADS: {
    id: 'LINKEDIN_ADS',
    label: 'LinkedIn Ads',
    priority: 7,
    fieldMap: {
      first_name: '_first_name',
      last_name: '_last_name',
      name: 'name',
      email: 'email',
      phone: 'phone',
      company: 'company',
      Company: 'company',
      job_title: 'title',
      title: 'title',
      city: 'location',
      location: 'location',
      website: 'companyWebsite',
      company_website: 'companyWebsite',
      linkedin_url: 'linkedin',
      LinkedInProfile: 'linkedin',
    },
  },

  CHAT_WIDGET: {
    id: 'CHAT_WIDGET',
    label: 'Chat Widget',
    priority: 5,
    fieldMap: {
      visitor_name: 'name',
      name: 'name',
      email: 'email',
      phone: 'phone',
      company: 'company',
      company_name: 'company',
      message: 'notes',
      text: 'notes',
      page_url: '_page_url',
      url: '_page_url',
      referrer: '_referrer',
    },
  },

  EMAIL_INBOUND: {
    id: 'EMAIL_INBOUND',
    label: 'Email (Inbound)',
    priority: 3,
    fieldMap: {
      sender_name: 'name',
      from_name: 'name',
      name: 'name',
      sender_email: 'email',
      from_email: 'email',
      email: 'email',
      reply_to: 'email',
      subject: '_subject',
      body: 'notes',
      content: 'notes',
    },
  },

  LINKEDIN_ORGANIC: {
    id: 'LINKEDIN_ORGANIC',
    label: 'LinkedIn (Organic)',
    priority: 5,
    fieldMap: {
      name: 'name',
      first_name: '_first_name',
      last_name: '_last_name',
      email: 'email',
      phone: 'phone',
      headline: 'title',
      title: 'title',
      company: 'company',
      location: 'location',
      profile_url: 'linkedin',
      linkedin_url: 'linkedin',
    },
  },

  WEB_FORM: {
    id: 'WEB_FORM',
    label: 'Web Form',
    priority: 10,
    fieldMap: {
      name: 'name',
      email: 'email',
      phone: 'phone',
      company: 'company',
      title: 'title',
      linkedin: 'linkedin',
      location: 'location',
      companyWebsite: 'companyWebsite',
      company_website: 'companyWebsite',
      bio: 'bio',
      notes: 'notes',
      industry: 'industry',
      companySize: 'companySize',
      interests: 'interests',
      campaignId: 'campaignId',
      source: 'source',
    },
  },

  MAKE_COM: {
    id: 'MAKE_COM',
    label: 'Make.com',
    priority: 8,
    fieldMap: {
      name: 'name',
      email: 'email',
      phone: 'phone',
      company: 'company',
      title: 'title',
      linkedin: 'linkedin',
      location: 'location',
      companyWebsite: 'companyWebsite',
      company_website: 'companyWebsite',
      bio: 'bio',
      notes: 'notes',
      industry: 'industry',
      companySize: 'companySize',
      interests: 'interests',
      campaignId: 'campaignId',
      source: 'source',
    },
  },

  API: {
    id: 'API',
    label: 'API',
    priority: 10,
    fieldMap: {
      name: 'name',
      email: 'email',
      phone: 'phone',
      company: 'company',
      title: 'title',
      linkedin: 'linkedin',
      location: 'location',
      companyWebsite: 'companyWebsite',
      company_website: 'companyWebsite',
      bio: 'bio',
      notes: 'notes',
      industry: 'industry',
      companySize: 'companySize',
      interests: 'interests',
      campaignId: 'campaignId',
      source: 'source',
    },
  },
};

// ─── Canonical lead fields (matches Prisma Lead model) ──────────────────────

const CANONICAL_FIELDS = [
  'name', 'email', 'phone', 'company', 'title', 'linkedin',
  'location', 'companyWebsite', 'bio', 'notes', 'industry',
  'companySize', 'interests', 'campaignId',
] as const;

// ─── Normalize ──────────────────────────────────────────────────────────────
// Takes raw payload from any source + source identifier → canonical lead data

export function normalizeLeadData(
  raw: Record<string, any>,
  sourceId: LeadSourceId | string,
): Record<string, any> {
  const config = SOURCE_REGISTRY[sourceId as LeadSourceId] || SOURCE_REGISTRY.WEB_FORM;
  const mapped: Record<string, any> = {};

  // Apply field mappings
  for (const [rawField, canonicalField] of Object.entries(config.fieldMap)) {
    const value = raw[rawField];
    if (value == null || value === '') continue;

    if (canonicalField.startsWith('_')) {
      // Intermediate field — handle below
      mapped[canonicalField] = value;
    } else {
      // Only set if not already set (first mapping wins for same canonical field)
      if (!mapped[canonicalField]) {
        mapped[canonicalField] = value;
      }
    }
  }

  // Compose name from first + last if name wasn't mapped directly
  if (!mapped.name && (mapped._first_name || mapped._last_name)) {
    mapped.name = [mapped._first_name, mapped._last_name].filter(Boolean).join(' ');
  }

  // Extract domain from page URL for chat widget
  if (sourceId === 'CHAT_WIDGET' && mapped._page_url && !mapped.companyWebsite) {
    try {
      const url = new URL(mapped._page_url);
      mapped.companyWebsite = url.hostname.startsWith('www.') ? url.hostname : `www.${url.hostname}`;
    } catch { /* invalid URL, skip */ }
  }

  // Extract sender info from email headers
  if (sourceId === 'EMAIL_INBOUND' && raw.from) {
    const fromMatch = raw.from.match(/^"?([^"<]*)"?\s*<([^>]+)>/);
    if (fromMatch) {
      if (!mapped.name) mapped.name = fromMatch[1].trim();
      if (!mapped.email) mapped.email = fromMatch[2].trim();
    }
  }

  // Clean up intermediate fields
  for (const key of Object.keys(mapped)) {
    if (key.startsWith('_')) delete mapped[key];
  }

  // Ensure email is present (required field)
  if (!mapped.email) return { ...mapped, _missingEmail: true };

  return mapped;
}

// ─── Merge leads from multiple sources ──────────────────────────────────────
// When the same lead (by email) arrives from different sources, merge fields
// intelligently: higher-priority source wins on conflicts, empty fields fill in.

export function mergeLeadData(
  existing: Record<string, any>,
  incoming: Record<string, any>,
  incomingSourceId: LeadSourceId | string,
  existingSourceId?: string,
): Record<string, any> {
  const incomingPriority = SOURCE_REGISTRY[incomingSourceId as LeadSourceId]?.priority ?? 5;
  const existingPriority = SOURCE_REGISTRY[(existingSourceId || 'WEB_FORM') as LeadSourceId]?.priority ?? 5;

  const merged: Record<string, any> = { ...existing };

  for (const field of CANONICAL_FIELDS) {
    if (field === 'email') continue; // never overwrite the key

    const existingVal = existing[field];
    const incomingVal = incoming[field];

    if (!existingVal && incomingVal) {
      // Fill empty fields
      merged[field] = incomingVal;
    } else if (existingVal && incomingVal && incomingPriority > existingPriority) {
      // Higher-priority source wins on conflict
      merged[field] = incomingVal;
    }
  }

  return merged;
}

// ─── Track all sources for a lead ───────────────────────────────────────────

export function addSourceToList(existingSources: string | null, newSource: string): string {
  const list: string[] = existingSources ? JSON.parse(existingSources) : [];
  if (!list.includes(newSource)) {
    list.push(newSource);
  }
  return JSON.stringify(list);
}

// ─── Get source label for display ───────────────────────────────────────────

export function getSourceLabel(sourceId: string): string {
  return SOURCE_REGISTRY[sourceId as LeadSourceId]?.label ?? sourceId;
}

// ─── List all available sources ─────────────────────────────────────────────

export function listSources(): { id: string; label: string; priority: number }[] {
  return Object.values(SOURCE_REGISTRY).map(({ id, label, priority }) => ({
    id, label, priority,
  }));
}
