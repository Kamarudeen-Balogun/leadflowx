import { NextRequest, NextResponse } from 'next/server';
import { getAuthContext } from '@/lib/auth';
import { callAI } from '@/lib/ai-agent';
import { friendlyAiError } from '@/lib/ai/errors';
import { consumeCredits } from '@/lib/credits';
import { CREDIT_COSTS } from '@/lib/credit-costs';
import { checkRateLimit } from '@/lib/sanitize';

// ── AI Email Template Generator API ──────────────────────────────────────────────
// Generates an email template from a prompt using the org's configured AI
// provider (Agents → AI Engine), with the platform provider as the configured
// fallback. Routed through callAI so it shares the provider-adapter layer, the
// SSRF guard for custom endpoints, and friendly error classification.
//
// Usage:
// POST /api/ai/generate-email-template
// Body: { "prompt": "Describe your email", "segment": "dormant" }

export async function POST(request: NextRequest) {
  // Paid AI call — authenticated users only (this endpoint calls out to the AI
  // provider on every request). Fixes anonymous cost-abuse.
  const auth = await getAuthContext();
  if (!auth) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  // Rate limit this paid AI call per org (SEC-A12) — throttles cost amplification.
  const rl = checkRateLimit(`ai_email_template_${auth.organizationId}`, 20, 60000);
  if (!rl.allowed) {
    return NextResponse.json(
      { success: false, error: 'Rate limit exceeded. Please try again shortly.', retryAfter: Math.ceil((rl.resetTime - Date.now()) / 1000) },
      { status: 429 },
    );
  }

  try {
    const body = await request.json();
    const { prompt, segment } = body;

    if (!prompt || !prompt.trim()) {
      return NextResponse.json({
        success: false,
        error: 'Please provide a description for your email template'
      }, { status: 400 });
    }

    if (!segment) {
      return NextResponse.json({
        success: false,
        error: 'Please select a target segment'
      }, { status: 400 });
    }

    // Meter the AI call (SEC-A12) — admin-exempt, subscription-gated, 402 when lapsed and out of credits.
    if (!auth.isPlatformAdmin) {
      const charged = await consumeCredits(auth.organizationId, 'USE_AI_DRAFT', CREDIT_COSTS.USE_AI_DRAFT, 'AI email template');
      if (!charged.success) {
        return NextResponse.json(
          { success: false, error: "Your free trial has ended and you're out of credits. Watch an ad or upgrade to keep using AI.", reason: 'insufficient_credits' },
          { status: 402 },
        );
      }
    }

    // Define system prompt for email template generation
    const systemPrompt = `You are an expert email copywriter specializing in B2B SaaS outreach and user engagement.

Your task is to generate professional email templates based on user descriptions.

Return a JSON object with this exact structure:
{
  "subject": "Your email subject line (concise, engaging)",
  "body": "Your HTML email body with proper structure"
}

Requirements for the email body:
1. Use professional HTML with inline styles
2. Include a clear call-to-action button
3. Make it mobile-responsive
4. Use the LeadFlowX brand colors (primary: #3B82F6, secondary: #8B5CF6)
5. Include placeholders for dynamic content like {user_name}, {leads_count}, {company_name}

Available segments:
- all: General emails for all users
- dormant: Users who haven't logged in recently
- trial_expired: Users whose trial has ended
- at_risk_churn: Users showing churn signals
- upgrade_candidate: Free users ready to upgrade
- high_value_prospect: High-potential leads

Return ONLY the JSON object, no other text.`;

    // Build user prompt
    const userPrompt = `Generate an email template for the "${segment}" segment.

Description: "${prompt}"

Please create a professional email that:
1. Addresses the specific needs of ${segment} users
2. Includes a compelling subject line
3. Has a clear value proposition
4. Includes a prominent call-to-action button
5. Uses professional HTML formatting`;

    // Route through the provider-agnostic layer using this org's AI config. Any
    // provider failure surfaces as a friendly, classified AiError (the raw
    // provider body is logged server-side inside callAI, never returned here).
    let content: string;
    try {
      content = await callAI(
        [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        { organizationId: auth.organizationId },
      );
    } catch (aiError) {
      return NextResponse.json({ success: false, error: friendlyAiError(aiError) }, { status: 502 });
    }

    // Extract the JSON object from the response (in case there's extra text).
    let templateData;
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      templateData = JSON.parse(jsonMatch ? jsonMatch[0] : content);
    } catch {
      return NextResponse.json({
        success: false,
        error: 'The AI response could not be read as a template. Please try again.'
      }, { status: 502 });
    }

    return NextResponse.json({
      success: true,
      subject: templateData.subject,
      body: templateData.body,
    });

  } catch (error: any) {
    console.error('[AI Email Template] Error:', error);
    return NextResponse.json({
      success: false,
      error: 'Internal server error'
    }, { status: 500 });
  }
}
