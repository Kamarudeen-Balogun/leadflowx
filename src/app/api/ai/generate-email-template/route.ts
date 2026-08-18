import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthContext } from '@/lib/auth';

// ── AI Email Template Generator API ──────────────────────────────────────────────
// This endpoint uses the AI provider to generate email templates based on user prompts
// 
// Usage:
// POST /api/ai/generate-email-template
// Headers: Content-Type: application/json
// Body: { "prompt": "Describe your email", "segment": "dormant" }

export async function POST(request: NextRequest) {
  // Paid AI call — authenticated users only (this endpoint calls out to the AI
  // provider on every request). Fixes anonymous cost-abuse.
  const auth = await getAuthContext();
  if (!auth) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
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

    // Get AI configuration from environment
    const agentBaseUrl = process.env.AGENT_BASE_URL;
    const agentApiKey = process.env.AGENT_API_KEY;
    const agentModel = process.env.AGENT_MODEL;

    if (!agentBaseUrl || !agentApiKey || !agentModel) {
      return NextResponse.json({ 
        success: false, 
        error: 'AI configuration not set. Please contact support.' 
      }, { status: 500 });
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

    try {
      const response = await fetch(agentBaseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${agentApiKey}`,
        },
        body: JSON.stringify({
          model: agentModel,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.7,
          max_tokens: 2000,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        return NextResponse.json({ 
          success: false, 
          error: errorData.error?.message || 'Failed to generate email template' 
        }, { status: 500 });
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;

      if (!content) {
        return NextResponse.json({ 
          success: false, 
          error: 'No content received from AI' 
        }, { status: 500 });
      }

      // Try to parse the JSON from the response
      let templateData;
      try {
        // Try to extract JSON from the response (in case there's extra text)
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          templateData = JSON.parse(jsonMatch[0]);
        } else {
          templateData = JSON.parse(content);
        }
      } catch (parseError) {
        return NextResponse.json({ 
          success: false, 
          error: 'Failed to parse AI response as JSON',
          rawResponse: content 
        }, { status: 500 });
      }

      return NextResponse.json({
        success: true,
        subject: templateData.subject,
        body: templateData.body,
      });

    } catch (fetchError: any) {
      return NextResponse.json({ 
        success: false, 
        error: fetchError.message || 'Network error' 
      }, { status: 500 });
    }

  } catch (error: any) {
    console.error('[AI Email Template] Error:', error);
    return NextResponse.json({ 
      success: false, 
      error: 'Internal server error' 
    }, { status: 500 });
  }
}