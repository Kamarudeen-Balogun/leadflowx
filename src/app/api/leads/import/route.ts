import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { createNotification } from "@/lib/notifications";
import { enqueueLead, getAutoProcess, processQueue } from "@/lib/queue-processor";
import { triggerEnrichment } from "@/lib/make-webhooks";
import {
  sanitizeEmail,
  sanitizeName,
  sanitizePhone,
  sanitizeTitle,
  sanitizeLocation,
  sanitizeLinkedIn,
  sanitizeUrl,
  sanitizeBio,
  sanitizeNotes,
  sanitizeIndustry,
  sanitizeCompanySize,
  sanitizeInterests,
  sanitizeSource,
  checkRateLimit,
} from "@/lib/sanitize";
import { subscriptionEnded as subscriptionHasEnded } from "@/lib/subscription-status";

// Credit costs for import
const IMPORT_CREDIT_COST = 10; // Base cost for importing leads

// Define all mappable lead fields with their variations
const FIELD_MAPPINGS: Record<string, {
  dbField: string;
  required: boolean;
  variations: string[];
  type: 'string' | 'email' | 'url' | 'phone';
}> = {
  email: {
    dbField: 'email',
    required: true,
    variations: [
      'email', 'email address', 'e-mail', 'e-mail address',
      'email_address', 'emailaddress', 'emailaddress',
      'work email', 'work_email', 'business email', 'business_email',
      'contact email', 'contact_email', 'primary email', 'primary_email',
      'mail', 'correo', 'correo electronico', 'email_id'
    ],
    type: 'email'
  },
  name: {
    dbField: 'name',
    required: true,
    variations: [
      'name', 'full name', 'full_name', 'fullname',
      'contact name', 'contact_name', 'contactname',
      'contact', 'person', 'person name', 'person_name',
      'first last', 'first_last', 'lead name', 'lead_name',
      'customer name', 'customer_name', 'prospect name', 'prospect_name',
      'nombre', 'nombre completo'
    ],
    type: 'string'
  },
  phone: {
    dbField: 'phone',
    required: false,
    variations: [
      'phone', 'phone number', 'phone_number', 'phonenumber',
      'telephone', 'tel', 'tel number', 'tel_number',
      'mobile', 'mobile number', 'mobile_number', 'cell',
      'cell phone', 'cell_phone', 'cellphone',
      'work phone', 'work_phone', 'business phone', 'business_phone',
      'contact number', 'contact_number', 'contact phone', 'contact_phone',
      'telefono', 'telefono movil'
    ],
    type: 'phone'
  },
  title: {
    dbField: 'title',
    required: false,
    variations: [
      'title', 'job title', 'job_title', 'jobtitle',
      'position', 'position title', 'position_title',
      'role', 'job role', 'job_role', 'jobrole',
      'designation', 'job', 'work title', 'work_title',
      'professional title', 'professional_title',
      'cargo', 'puesto', 'titulo'
    ],
    type: 'string'
  },
  company: {
    dbField: 'company',
    required: false,
    variations: [
      'company', 'company name', 'company_name', 'companyname',
      'organization', 'organization name', 'organization_name',
      'org', 'org name', 'org_name',
      'business', 'business name', 'business_name',
      'employer', 'employer name', 'employer_name',
      'firm', 'firm name', 'firm_name',
      'account', 'account name', 'account_name',
      'empresa', 'compania', 'nombre empresa'
    ],
    type: 'string'
  },
  location: {
    dbField: 'location',
    required: false,
    variations: [
      'location', 'city', 'city location',
      'address', 'address location', 'full address',
      'region', 'state', 'country', 'country city',
      'geo', 'geography', 'geo location',
      'where', 'based', 'based in', 'based_at',
      'ubicacion', 'ciudad', 'pais'
    ],
    type: 'string'
  },
  linkedin: {
    dbField: 'linkedin',
    required: false,
    variations: [
      'linkedin', 'linkedin url', 'linkedin_url', 'linkedinurl',
      'linkedin profile', 'linkedin_profile', 'linkedin profile url',
      'li', 'li url', 'li_url',
      'linkedin handle', 'linkedin_handle',
      'linkedin.com', 'linkedin_com'
    ],
    type: 'url'
  },
  companyWebsite: {
    dbField: 'companyWebsite',
    required: false,
    variations: [
      'company website', 'company_website', 'companywebsite',
      'website', 'web', 'url', 'site',
      'business website', 'business_website',
      'org website', 'org_website', 'organization website',
      'homepage', 'home page', 'home_page',
      'domain', 'web address', 'web_address',
      'sitio web', 'pagina web', 'web empresa'
    ],
    type: 'url'
  },
  bio: {
    dbField: 'bio',
    required: false,
    variations: [
      'bio', 'biography', 'about', 'about me',
      'description', 'desc', 'summary', 'profile',
      'background', 'intro', 'introduction',
      'personal bio', 'personal_bio',
      'acerca de', 'biografia', 'descripcion'
    ],
    type: 'string'
  },
  notes: {
    dbField: 'notes',
    required: false,
    variations: [
      'notes', 'note', 'comments', 'comment',
      'remarks', 'additional notes', 'additional_notes',
      'extra notes', 'extra_notes', 'internal notes',
      'observations', 'details', 'additional info',
      'notas', 'comentarios', 'observaciones'
    ],
    type: 'string'
  },
  industry: {
    dbField: 'industry',
    required: false,
    variations: [
      'industry', 'industry sector', 'industry_sector',
      'sector', 'business industry', 'business_industry',
      'vertical', 'market', 'market sector',
      'industry type', 'industry_type',
      'industria', 'sector industrial'
    ],
    type: 'string'
  },
  companySize: {
    dbField: 'companySize',
    required: false,
    variations: [
      'company size', 'company_size', 'companysize',
      'size', 'org size', 'org_size', 'organization size',
      'employee count', 'employee_count', 'employeecount',
      'employees', 'number of employees', 'num_employees',
      'headcount', 'staff count', 'staff_count',
      'team size', 'team_size', 'workforce size',
      'tamano empresa', 'tamano', 'empleados'
    ],
    type: 'string'
  },
  interests: {
    dbField: 'interests',
    required: false,
    variations: [
      'interests', 'interest', 'hobbies',
      'preferences', 'likes', 'passions',
      'topics', 'focus areas', 'focus_areas',
      'intereses', 'preferencias'
    ],
    type: 'string'
  },
  source: {
    dbField: 'source',
    required: false,
    variations: [
      'source', 'lead source', 'lead_source', 'leadsource',
      'origin', 'origin source', 'origin_source',
      'acquisition', 'acquisition channel', 'acquisition_channel',
      'channel', 'lead channel', 'lead_channel',
      'fuente', 'origen', 'canal'
    ],
    type: 'string'
  }
};

// Normalize a column name for comparison
function normalizeColumnName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[_\-\s]+/g, '_')
    .replace(/[^a-z0-9_]/g, '');
}

// Calculate similarity score between two strings (Levenshtein-based)
function calculateSimilarity(str1: string, str2: string): number {
  const s1 = normalizeColumnName(str1);
  const s2 = normalizeColumnName(str2);
  
  // Exact match after normalization
  if (s1 === s2) return 1;
  
  // Check if one contains the other
  if (s1.includes(s2) || s2.includes(s1)) return 0.9;
  
  // Levenshtein distance for fuzzy matching
  const matrix: number[][] = [];
  const len1 = s1.length;
  const len2 = s2.length;
  
  for (let i = 0; i <= len1; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= len2; j++) {
    matrix[0][j] = j;
  }
  
  for (let i = 1; i <= len1; i++) {
    for (let j = 1; j <= len2; j++) {
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }
  
  const maxLen = Math.max(len1, len2);
  if (maxLen === 0) return 1;
  
  return 1 - matrix[len1][len2] / maxLen;
}

// Smart column mapping algorithm
function mapColumns(headers: string[]): Record<string, string> {
  const mapping: Record<string, string> = {};
  const usedHeaders = new Set<string>();
  
  // First pass: exact matches with variations
  for (const [fieldKey, fieldConfig] of Object.entries(FIELD_MAPPINGS)) {
    for (const header of headers) {
      if (usedHeaders.has(header)) continue;
      
      const normalizedHeader = normalizeColumnName(header);
      for (const variation of fieldConfig.variations) {
        const normalizedVariation = normalizeColumnName(variation);
        if (normalizedHeader === normalizedVariation) {
          mapping[header] = fieldKey;
          usedHeaders.add(header);
          break;
        }
      }
    }
  }
  
  // Second pass: fuzzy matching for unmapped headers
  for (const [fieldKey, fieldConfig] of Object.entries(FIELD_MAPPINGS)) {
    if (Object.values(mapping).includes(fieldKey)) continue; // Already mapped
    
    let bestMatch = { header: '', score: 0 };
    
    for (const header of headers) {
      if (usedHeaders.has(header)) continue;
      
      // Check against all variations
      for (const variation of fieldConfig.variations) {
        const score = calculateSimilarity(header, variation);
        if (score > bestMatch.score && score >= 0.7) {
          bestMatch = { header, score };
        }
      }
    }
    
    if (bestMatch.header) {
      mapping[bestMatch.header] = fieldKey;
      usedHeaders.add(bestMatch.header);
    }
  }
  
  return mapping;
}

// Validate and clean data with sanitization
function validateAndCleanData(
  data: Record<string, any>[],
  mapping: Record<string, string>
): { valid: Record<string, any>[]; errors: { row: number; errors: string[] }[] } {
  const valid: Record<string, any>[] = [];
  const errors: { row: number; errors: string[] }[] = [];
  
  for (let i = 0; i < data.length; i++) {
    const row = data[i];
    const rowErrors: string[] = [];
    const cleanedRow: Record<string, any> = {};
    
    // Map and clean each field
    for (const [header, fieldKey] of Object.entries(mapping)) {
      const fieldConfig = FIELD_MAPPINGS[fieldKey];
      let value = row[header];
      
      // Skip if value is null, undefined, or empty string
      if (value === null || value === undefined || value === '') continue;
      
      // Convert to string and trim
      value = String(value).trim();
      
      // Validate and sanitize based on type
      switch (fieldConfig.type) {
        case 'email':
          // Sanitize and validate email
          const sanitizedEmail = sanitizeEmail(value);
          if (!sanitizedEmail) {
            rowErrors.push(`Invalid email: ${value}`);
          } else {
            cleanedRow[fieldConfig.dbField] = sanitizedEmail;
          }
          break;
          
        case 'url':
          // Sanitize URL based on field
          if (fieldConfig.dbField === 'linkedin') {
            const sanitizedLinkedIn = sanitizeLinkedIn(value);
            if (sanitizedLinkedIn) {
              cleanedRow[fieldConfig.dbField] = sanitizedLinkedIn;
            } else {
              rowErrors.push(`Invalid LinkedIn URL: ${value}`);
            }
          } else {
            const sanitizedUrl = sanitizeUrl(value);
            if (sanitizedUrl) {
              cleanedRow[fieldConfig.dbField] = sanitizedUrl;
            } else {
              rowErrors.push(`Invalid URL: ${value}`);
            }
          }
          break;
          
        case 'phone':
          // Sanitize phone number
          const sanitizedPhone = sanitizePhone(value);
          if (sanitizedPhone.length >= 7) {
            cleanedRow[fieldConfig.dbField] = sanitizedPhone;
          } else {
            rowErrors.push(`Invalid phone number: ${value}`);
          }
          break;
          
        default:
          // Sanitize string fields based on field type
          switch (fieldConfig.dbField) {
            case 'name':
              cleanedRow[fieldConfig.dbField] = sanitizeName(value);
              break;
            case 'title':
              cleanedRow[fieldConfig.dbField] = sanitizeTitle(value);
              break;
            case 'company':
              cleanedRow[fieldConfig.dbField] = sanitizeName(value);
              break;
            case 'location':
              cleanedRow[fieldConfig.dbField] = sanitizeLocation(value);
              break;
            case 'bio':
              cleanedRow[fieldConfig.dbField] = sanitizeBio(value);
              break;
            case 'notes':
              cleanedRow[fieldConfig.dbField] = sanitizeNotes(value);
              break;
            case 'industry':
              cleanedRow[fieldConfig.dbField] = sanitizeIndustry(value);
              break;
            case 'companySize':
              cleanedRow[fieldConfig.dbField] = sanitizeCompanySize(value);
              break;
            case 'interests':
              cleanedRow[fieldConfig.dbField] = sanitizeInterests(value);
              break;
            case 'source':
              cleanedRow[fieldConfig.dbField] = sanitizeSource(value);
              break;
            default:
              cleanedRow[fieldConfig.dbField] = sanitizeName(value);
          }
      }
    }
    
    // Check required fields - EMAIL IS MANDATORY
    if (!cleanedRow.email) {
      rowErrors.push('Email is required - lead discarded');
    }
    if (!cleanedRow.name) {
      rowErrors.push('Name is required - lead discarded');
    }
    
    if (rowErrors.length > 0) {
      errors.push({ row: i + 2, errors: rowErrors }); // +2 for 1-based index and header row
    } else {
      valid.push(cleanedRow);
    }
  }
  
  return { valid, errors };
}

// Normalize source value to match LeadSource enum
function normalizeSource(source: string): string {
  const sourceMap: Record<string, string> = {
    'web_form': 'WEB_FORM',
    'web form': 'WEB_FORM',
    'website': 'WEB_FORM',
    'linkedin': 'LINKEDIN',
    'linkedin organic': 'LINKEDIN_ORGANIC',
    'linkedin_organic': 'LINKEDIN_ORGANIC',
    'referral': 'REFERRAL',
    'conference': 'CONFERENCE',
    'event': 'CONFERENCE',
    'cold outreach': 'COLD_OUTREACH',
    'cold_outreach': 'COLD_OUTREACH',
    'cold': 'COLD_OUTREACH',
    'webhook': 'WEBHOOK',
    'make': 'MAKE_COM',
    'make.com': 'MAKE_COM',
    'make_com': 'MAKE_COM',
    'api': 'API',
    'facebook': 'FACEBOOK_ADS',
    'facebook ads': 'FACEBOOK_ADS',
    'facebook_ads': 'FACEBOOK_ADS',
    'instagram': 'INSTAGRAM_ADS',
    'instagram ads': 'INSTAGRAM_ADS',
    'instagram_ads': 'INSTAGRAM_ADS',
    'google': 'GOOGLE_ADS',
    'google ads': 'GOOGLE_ADS',
    'google_ads': 'GOOGLE_ADS',
    'linkedin ads': 'LINKEDIN_ADS',
    'linkedin_ads': 'LINKEDIN_ADS',
    'chat': 'CHAT_WIDGET',
    'chat widget': 'CHAT_WIDGET',
    'chat_widget': 'CHAT_WIDGET',
    'email': 'EMAIL_INBOUND',
    'email inbound': 'EMAIL_INBOUND',
    'email_inbound': 'EMAIL_INBOUND',
    'twitter': 'TWITTER',
    'twitter organic': 'TWITTER_ORGANIC',
    'twitter_organic': 'TWITTER_ORGANIC',
    'x': 'TWITTER',
    'campaign': 'CAMPAIGN',
    'other': 'OTHER',
  };
  
  const normalized = source.toLowerCase().trim().replace(/\s+/g, '_');
  return sourceMap[normalized] || 'OTHER';
}

async function checkSubscriptionEnded(organizationId: string): Promise<boolean> {
  const organization = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: {
      plan: true,
      trialEndsAt: true,
      subscriptionEndsAt: true,
    },
  });

  // Delegate the lapsed-decision to the single source of truth (SEC-006).
  return subscriptionHasEnded(organization);
}

async function consumeCredits(organizationId: string, actionType: string, details?: string): Promise<{ success: boolean; creditsConsumed: number; message?: string }> {
  const subscriptionEnded = await checkSubscriptionEnded(organizationId);
  
  if (!subscriptionEnded) {
    return { success: true, creditsConsumed: 0, message: "Subscription is active - no credits required" };
  }

  const credit = await prisma.credit.findFirst({
    where: { organizationId },
  });

  if (!credit) {
    return { success: false, creditsConsumed: 0, message: "No credits available" };
  }

  const creditsToConsume = IMPORT_CREDIT_COST;

  if (credit.credits < creditsToConsume) {
    return { success: false, creditsConsumed: 0, message: "Insufficient credits" };
  }

  // Atomic decrement guarded on balance (SEC-A14) — prevents the check-then-decrement
  // race from driving credits negative under concurrent imports.
  const applied = await prisma.credit.updateMany({
    where: { id: credit.id, credits: { gte: creditsToConsume } },
    data: { credits: { decrement: creditsToConsume } },
  });
  if (applied.count === 0) {
    return { success: false, creditsConsumed: 0, message: "Insufficient credits" };
  }

  await prisma.creditConsumption.create({
    data: {
      organizationId,
      creditId: credit.id,
      actionType,
      creditsConsumed: creditsToConsume,
      details: details || null,
    },
  });

  return { success: true, creditsConsumed: creditsToConsume };
}

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Rate limiting
  const rateLimitKey = `import_${auth.organizationId}`;
  const rateLimit = checkRateLimit(rateLimitKey, 10, 60000); // 10 imports per minute
  if (!rateLimit.allowed) {
    return NextResponse.json({ 
      error: "Too many import requests. Please wait before trying again.",
      retryAfter: Math.ceil((rateLimit.resetTime - Date.now()) / 1000)
    }, { status: 429 });
  }

  try {
    const body = await request.json();
    const { leads: importedLeads, mapping: providedMapping } = body;

    if (!Array.isArray(importedLeads) || importedLeads.length === 0) {
      return NextResponse.json({ error: "No leads data provided" }, { status: 400 });
    }

    // Get headers from the first row
    const headers = Object.keys(importedLeads[0]);
    
    // Use provided mapping or generate smart mapping
    const mapping = providedMapping || mapColumns(headers);
    
    // Validate and clean data
    const { valid, errors } = validateAndCleanData(importedLeads, mapping);

    if (valid.length === 0) {
      return NextResponse.json({
        error: "No valid leads to import",
        validationErrors: errors,
        mapping,
      }, { status: 400 });
    }

    // Importing is a WRITE. Once the trial/subscription has lapsed and the org
    // is out of credits, block it with 402 (admins are exempt). Only a genuine
    // consumption error (not "insufficient") falls through and allows the import.
    if (!auth.isPlatformAdmin) {
      try {
        const result = await consumeCredits(auth.organizationId, 'IMPORT_LEADS', `Imported ${valid.length} leads`);
        if (!result.success) {
          return NextResponse.json(
            {
              error: "Your free trial has ended. Watch an ad to earn credits or upgrade to keep importing leads.",
              reason: "insufficient_credits",
            },
            { status: 402 },
          );
        }
      } catch (creditError) {
        console.warn('Credit consumption error, allowing import:', creditError);
      }
    }

    // Monthly lead-cap enforcement (SEC-A27). Every other lead-creation path
    // (lead-ingest, manual create in /api/leads) blocks once the org hits its
    // plan's monthly maxLeads — bulk import did NOT, so a free-tier org could
    // create unlimited leads via CSV and drive unbounded AI/enrichment/webhook
    // cost. Fill up to the remaining monthly allowance (matching the ingest
    // window: leads created since the 1st) and report the rest as capped rather
    // than failing the whole import. Admins are exempt.
    let remainingLeadBudget = Infinity;
    if (!auth.isPlatformAdmin) {
      const org = await prisma.organization.findUnique({
        where: { id: auth.organizationId },
        select: { maxLeads: true },
      });
      if (org) {
        const monthStart = new Date();
        monthStart.setDate(1);
        monthStart.setHours(0, 0, 0, 0);
        const leadsThisMonth = await prisma.lead.count({
          where: { organizationId: auth.organizationId, createdAt: { gte: monthStart } },
        });
        remainingLeadBudget = Math.max(0, org.maxLeads - leadsThisMonth);
      }
    }

    // EFFICIENT DUPLICATE CHECK: Batch query all emails at once
    const emailsToCheck = valid.map(l => l.email.toLowerCase());
    
    // Single query to find all existing leads with these emails
    const existingLeads = await prisma.lead.findMany({
      where: {
        email: { in: emailsToCheck },
        organizationId: auth.organizationId,
      },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        title: true,
        company: true,
        location: true,
        linkedin: true,
        companyWebsite: true,
        bio: true,
        notes: true,
        industry: true,
        companySize: true,
        interests: true,
        source: true,
      },
    });
    
    // Create a Map for O(1) lookup
    const existingLeadsMap = new Map(
      existingLeads.map(lead => [lead.email.toLowerCase(), lead])
    );

    const created: any[] = [];
    const duplicates: any[] = [];
    const updated: any[] = [];
    const failed: any[] = [];
    const capped: any[] = []; // would-be new leads skipped: monthly cap reached

    // Fields that can be merged (only update if existing is null/empty)
    const MERGEABLE_FIELDS = [
      'phone', 'title', 'company', 'location', 'linkedin', 
      'companyWebsite', 'bio', 'notes', 'industry', 'companySize', 'interests'
    ];

    for (const leadData of valid) {
      try {
        const existingLead = existingLeadsMap.get(leadData.email.toLowerCase());

        if (existingLead) {
          // SMART MERGE: Check if there's new information to add
          const updateData: Record<string, any> = {};
          let hasNewInfo = false;

          for (const field of MERGEABLE_FIELDS) {
            const newValue = leadData[field];
            const existingValue = existingLead[field as keyof typeof existingLead];
            
            // Only update if:
            // 1. New value exists and is not empty
            // 2. Existing value is null or empty
            // 3. New value is different from existing
            if (newValue && newValue !== '' && 
                (!existingValue || existingValue === '') && 
                newValue !== existingValue) {
              updateData[field] = newValue;
              hasNewInfo = true;
            }
          }

          if (hasNewInfo) {
            // Update the existing lead with new information
            const updatedLead = await prisma.lead.update({
              where: { id: existingLead.id },
              data: updateData,
            });

            // Create event for the update
            await prisma.event.create({
              data: {
                type: "LEAD_UPDATED",
                title: `Lead enriched: ${existingLead.name}`,
                data: JSON.stringify({ 
                  source: 'import_merge',
                  fieldsUpdated: Object.keys(updateData),
                  updatedFrom: 'CSV/Excel import' 
                }),
                leadId: existingLead.id,
              },
            });

            updated.push({
              id: existingLead.id,
              name: existingLead.name,
              email: existingLead.email,
              fieldsUpdated: Object.keys(updateData),
            });
          } else {
            // No new information - true duplicate
            duplicates.push({
              email: leadData.email,
              name: leadData.name,
              existingId: existingLead.id,
            });
          }
          continue;
        }

        // Monthly lead-cap enforcement (SEC-A27): only NEW leads consume the
        // budget (merges/duplicates above don't grow the count). Once exhausted,
        // skip the rest so the import can't exceed the plan limit.
        if (remainingLeadBudget <= 0) {
          capped.push({ email: leadData.email, name: leadData.name });
          continue;
        }

        // Normalize source
        const source = leadData.source ? normalizeSource(leadData.source) : 'WEB_FORM';

        // Create new lead
        const lead = await prisma.lead.create({
          data: {
            name: leadData.name,
            email: leadData.email,
            phone: leadData.phone || null,
            title: leadData.title || null,
            company: leadData.company || null,
            location: leadData.location || null,
            linkedin: leadData.linkedin || null,
            companyWebsite: leadData.companyWebsite || null,
            bio: leadData.bio || null,
            notes: leadData.notes || null,
            industry: leadData.industry || null,
            companySize: leadData.companySize || null,
            interests: leadData.interests || null,
            source: source as any,
            pipelineStage: 'INBOUND',
            aiProcessing: true, // Mark as processing for AI queue
            organizationId: auth.organizationId,
          },
        });

        // Create event
        await prisma.event.create({
          data: {
            type: "LEAD_CREATED",
            title: `Lead imported: ${lead.name}`,
            leadId: lead.id,
          },
        });

        // Create AgentAction for tracking
        await prisma.agentAction.create({
          data: {
            agentType: "WEB_SCRAPER",
            action: "ENRICHMENT_TRIGGERED",
            status: "PENDING",
            leadId: lead.id,
          },
        });

        created.push(lead);
        remainingLeadBudget -= 1; // consume one slot per new lead so the cap holds mid-import
      } catch (err) {
        failed.push({
          email: leadData.email,
          name: leadData.name,
          error: err instanceof Error ? err.message : 'Unknown error',
        });
      }
    }

    // Create notification for import result
    const totalProcessed = created.length + updated.length + duplicates.length + failed.length + capped.length;
    
    if (created.length > 0 || updated.length > 0) {
      const messageParts = [];
      if (created.length > 0) {
        messageParts.push(`${created.length} new lead${created.length > 1 ? 's' : ''} imported`);
      }
      if (updated.length > 0) {
        messageParts.push(`${updated.length} existing lead${updated.length > 1 ? 's' : ''} enriched with new data`);
      }
      
      await createNotification({
        type: "lead_imported",
        title: "Leads Import Complete",
        message: messageParts.join(', ') + ' from CSV/Excel file.',
        organizationId: auth.organizationId,
        data: {
          imported: created.length,
          updated: updated.length,
          duplicates: duplicates.length,
          failed: failed.length,
          total: totalProcessed,
          updatedLeads: updated.slice(0, 5).map(u => ({ 
            id: u.id, 
            name: u.name, 
            email: u.email, 
            fieldsUpdated: u.fieldsUpdated 
          })),
        },
        sendTelegram: true,
      });
    }
    
    // Create notification for enriched leads if any
    if (updated.length > 0) {
      await createNotification({
        type: "lead_enriched",
        title: "Leads Enriched",
        message: `${updated.length} existing lead${updated.length > 1 ? 's' : ''} were updated with new information from your import.`,
        organizationId: auth.organizationId,
        data: {
          count: updated.length,
          updated: updated.map(u => ({ 
            id: u.id, 
            name: u.name, 
            email: u.email, 
            fieldsUpdated: u.fieldsUpdated 
          })),
        },
        sendTelegram: false, // Already sent in main notification
      });
    }
    
    // Create notification for duplicates if any (skipped, no new info)
    if (duplicates.length > 0) {
      await createNotification({
        type: "duplicate_detected",
        title: "Duplicate Leads Skipped",
        message: `${duplicates.length} lead${duplicates.length > 1 ? 's' : ''} already existed with all the same information and were skipped.`,
        organizationId: auth.organizationId,
        data: {
          count: duplicates.length,
          duplicates: duplicates.slice(0, 10).map(d => ({ email: d.email, name: d.name })),
        },
        sendTelegram: false, // Don't spam Telegram for duplicates
      });
    }
    
    // Create notification for failed imports if any
    if (failed.length > 0 || errors.length > 0) {
      await createNotification({
        type: "import_warning",
        title: "Import Completed with Warnings",
        message: `${failed.length + errors.length} row${failed.length + errors.length > 1 ? 's' : ''} had issues during import.`,
        organizationId: auth.organizationId,
        data: {
          failed: failed.length,
          validationErrors: errors.length,
        },
        sendTelegram: false,
      });
    }

    // Create notification for leads skipped by the monthly cap (SEC-A27)
    if (capped.length > 0) {
      await createNotification({
        type: "import_warning",
        title: "Some Leads Skipped — Monthly Limit Reached",
        message: `${capped.length} lead${capped.length > 1 ? 's were' : ' was'} skipped because you've reached your plan's monthly lead limit. Upgrade your plan to import more.`,
        organizationId: auth.organizationId,
        data: {
          capped: capped.length,
          skipped: capped.slice(0, 10).map(c => ({ email: c.email, name: c.name })),
        },
        sendTelegram: false,
      });
    }

    // ── AI Processing Queue Integration ─────────────────────────────────────────
    // Enqueue newly created leads for AI processing (enrichment, scoring, outreach)
    if (created.length > 0) {
      // Enqueue each new lead for AI processing
      for (const lead of created) {
        try {
          await enqueueLead(lead.id, 5); // Default priority for imported leads
        } catch (enqueueError) {
          console.error(`[Import] Failed to enqueue lead ${lead.id}:`, enqueueError);
        }
      }

      // Trigger queue processing if auto-process is enabled
      getAutoProcess().then((autoOn) => {
        if (autoOn) {
          processQueue(auth.organizationId).catch((err) =>
            console.error(`[Import] Auto-process failed:`, err.message),
          );
        }
      }).catch(() => {});

      // Trigger Make.com enrichment for each new lead (external fallback)
      for (const lead of created) {
        triggerEnrichment({
          leadId: lead.id,
          name: lead.name,
          company: lead.company || undefined,
          email: lead.email,
          title: lead.title || undefined,
          linkedin: lead.linkedin || undefined,
        }).catch((err) =>
          console.error(`[Import] Make.com enrichment trigger failed for ${lead.id}:`, err),
        );
      }
    }

    // Re-enqueue updated leads in case new data triggers re-processing
    if (updated.length > 0) {
      for (const u of updated) {
        try {
          await enqueueLead(u.id, 5);
        } catch (enqueueError) {
          console.error(`[Import] Failed to re-enqueue updated lead ${u.id}:`, enqueueError);
        }
      }
    }

    return NextResponse.json({
      success: true,
      imported: created.length,
      updated: updated.length,
      duplicates: duplicates.length,
      failed: failed.length,
      capped: capped.length,
      validationErrors: errors.length,
      details: {
        created: created.map(l => ({ id: l.id, name: l.name, email: l.email })),
        updated,
        duplicates,
        failed,
        capped,
        validationErrors: errors,
      },
      mapping,
    }, { status: 201 });
  } catch (error) {
    console.error("Import error:", error);
    return NextResponse.json({
      error: "Failed to import leads",
      details: error instanceof Error ? error.message : 'Unknown error',
    }, { status: 500 });
  }
}

// GET endpoint to return field mapping info for preview
export async function GET(request: NextRequest) {
  return NextResponse.json({
    fields: Object.entries(FIELD_MAPPINGS).map(([key, config]) => ({
      key,
      dbField: config.dbField,
      required: config.required,
      type: config.type,
      variations: config.variations.slice(0, 5), // Return top 5 variations for preview
    })),
    supportedFormats: ['csv', 'xlsx', 'xls'],
    maxFileSize: 10 * 1024 * 1024, // 10MB
  });
}