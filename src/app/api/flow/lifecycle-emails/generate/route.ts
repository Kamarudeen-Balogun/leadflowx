import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';

// ── Admin: AI-generate a lifecycle email variant ─────────────────────────────
// An admin describes what they want ("friendly nudge for users who went quiet
// after signing up") and the model returns a subject + HTML body fragment that
// slots straight into the lifecycle editor.
//
// POST { segment, prompt } -> { subject, body }
//
// The output uses the SAME {{token}} format the rest of the lifecycle system
// renders ({{name}}, {{leadsCreated}}, {{daysSinceSignup}}) — NOT the older
// {user_name} style — so generated copy renders correctly on send.

const SEGMENT_HINTS: Record<string, string> = {
  new_onboarding: 'brand-new users still setting up; help them get to first value',
  dormant: 'users who signed up but never really used the product; win them back',
  trial_expired: "users whose trial ended without converting; make the upgrade case",
  at_risk_churn: 'previously active users whose usage is declining; re-engage them',
  upgrade_candidate: 'active free users hitting limits; nudge them to upgrade',
  high_value_prospect: 'high-potential users worth a personal, high-touch note',
  re_engagement: 'inactive users worth winning back with something fresh',
  active_power_user: 'highly engaged paying users; appreciation + advanced tips',
};

const SYSTEM_PROMPT = `You are an expert lifecycle-email copywriter for LeadFlowX, an AI-powered B2B CRM.

Return ONLY a JSON object, no prose, with this exact shape:
{
  "subject": "concise, engaging subject line",
  "body": "HTML fragment for the email body"
}

Rules for "body":
1. Output an HTML FRAGMENT only — no <html>, <head>, or <body> tags. It is wrapped
   in the platform's branded dark layout automatically.
2. Use only these dynamic variables where useful (double-brace format, exactly):
   {{name}}, {{leadsCreated}}, {{daysSinceSignup}}. Never invent other tokens.
3. Keep inline styles minimal and email-safe (no external CSS, no <script>).
4. One clear call-to-action. Warm, concise, professional. No emojis in the subject.`;

export async function POST(request: NextRequest) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const body = await request.json().catch(() => ({}));
  const prompt = String(body.prompt || '').trim();
  const segment = String(body.segment || '').trim();

  if (!prompt) {
    return NextResponse.json({ error: 'Describe the email you want to generate' }, { status: 400 });
  }

  const baseUrl = process.env.AGENT_BASE_URL;
  const apiKey = process.env.AGENT_API_KEY;
  const model = process.env.AGENT_MODEL;
  if (!baseUrl || !apiKey || !model) {
    return NextResponse.json({ error: 'AI is not configured' }, { status: 503 });
  }

  const hint = SEGMENT_HINTS[segment] || 'general lifecycle communication';
  const userPrompt = `Segment: "${segment}" (${hint}).

Write a lifecycle email for this segment based on the following description:
"${prompt}"`;

  try {
    const res = await fetch(baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.7,
        max_tokens: 2000,
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      return NextResponse.json(
        { error: err.error?.message || 'AI request failed' },
        { status: 502 },
      );
    }

    const data = await res.json();
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      return NextResponse.json({ error: 'AI returned no content' }, { status: 502 });
    }

    let parsed: { subject?: string; body?: string };
    try {
      const match = content.match(/\{[\s\S]*\}/);
      parsed = JSON.parse(match ? match[0] : content);
    } catch {
      return NextResponse.json({ error: 'Could not parse AI response' }, { status: 502 });
    }

    if (!parsed.subject || !parsed.body) {
      return NextResponse.json({ error: 'AI response was incomplete' }, { status: 502 });
    }

    return NextResponse.json({ subject: parsed.subject, body: parsed.body });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Network error' }, { status: 502 });
  }
}
