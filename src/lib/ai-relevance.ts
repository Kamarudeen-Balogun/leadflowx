/**
 * AI Lead Relevance Scoring
 *
 * Scores how relevant a lead is to the user's business type.
 * E.g. a "web designer" business gets a high relevance score for a lead
 * who runs a small business needing a website, but low for a tailor
 * looking for fabric suppliers.
 *
 * Uses the same OpenAI-compatible LLM provider as ai-agent.ts.
 */

import { prisma } from "./prisma";
import { callAI } from "./ai-agent";

interface RelevanceResult {
  score: number; // 0-100
  reason: string;
}

/**
 * Score a lead's relevance to the organization's business profile.
 * Fire-and-forget — errors are logged but never thrown to callers.
 */
export async function scoreLeadRelevance(leadId: string, organizationId: string): Promise<void> {
  try {
    const [lead, profile] = await Promise.all([
      prisma.lead.findUnique({
        where: { id: leadId },
        select: {
          id: true,
          name: true,
          email: true,
          title: true,
          company: true,
          industry: true,
          companySize: true,
          bio: true,
          interests: true,
          aiBio: true,
          aiContextSummary: true,
        },
      }),
      prisma.businessProfile.findUnique({
        where: { organizationId },
        select: {
          businessType: true,
          businessName: true,
          tagline: true,
        },
      }),
    ]);

    if (!lead || !profile) return;

    // Build context about the lead
    const leadContext = [
      lead.title && `Title: ${lead.title}`,
      lead.company && `Company: ${lead.company}`,
      lead.industry && `Industry: ${lead.industry}`,
      lead.companySize && `Company size: ${lead.companySize}`,
      lead.bio && `Bio: ${lead.bio}`,
      lead.aiBio && `AI Bio: ${lead.aiBio}`,
      lead.interests && `Interests: ${lead.interests}`,
      lead.aiContextSummary && `Context: ${lead.aiContextSummary}`,
    ].filter(Boolean).join("\n");

    // Build context about the business
    const bizContext = [
      `Business type: ${profile.businessType}`,
      profile.businessName && `Business name: ${profile.businessName}`,
      profile.tagline && `Tagline: ${profile.tagline}`,
    ].filter(Boolean).join("\n");

    const result = await callAI([
      {
        role: "system",
        content: `You are a lead relevance scorer. Given a business profile and a lead's information, score how relevant/valuable this lead is as a potential customer or partner for this business.

Return ONLY a JSON object with exactly two fields:
- "score": integer 0-100 (0 = completely irrelevant, 100 = perfect match)
- "reason": one sentence explaining why

Scoring guide:
- 80-100: Lead's industry/role directly needs this business's services
- 60-79: Lead could plausibly need these services
- 40-59: Some indirect connection but not a strong fit
- 20-39: Weak connection, unlikely to convert
- 0-19: No relevant connection at all`,
      },
      {
        role: "user",
        content: `## Our Business
${bizContext}

## Lead Information
Name: ${lead.name}
${leadContext || "No additional info available."}

Score this lead's relevance to our business. Return JSON only.`,
      },
    ], { organizationId });

    const parsed = parseRelevanceResponse(result);

    await prisma.lead.update({
      where: { id: leadId },
      data: { relevanceScore: parsed.score },
    });
  } catch (err) {
    console.error(`[ai-relevance] Failed to score lead ${leadId}:`, err);
  }
}

function parseRelevanceResponse(raw: string): RelevanceResult {
  // Strip markdown code fences if present
  const cleaned = raw.replace(/```json?\s*/g, "").replace(/```/g, "").trim();

  try {
    const parsed = JSON.parse(cleaned);
    const score = Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 0)));
    return { score, reason: parsed.reason || "" };
  } catch {
    // Fallback: try to extract a number from the response
    const match = raw.match(/(\d{1,3})/);
    return { score: match ? Math.min(100, parseInt(match[1])) : 0, reason: "Parse error" };
  }
}
