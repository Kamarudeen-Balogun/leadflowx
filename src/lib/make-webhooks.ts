const LEAD_CAPTURE_WEBHOOK = process.env.MAKE_LEAD_CAPTURE_WEBHOOK || '';
const ENRICHMENT_WEBHOOK = process.env.MAKE_ENRICHMENT_WEBHOOK || '';

interface MakeWebhookResult {
  success: boolean;
  status?: number;
  error?: string;
}

async function triggerWebhook(url: string, data: Record<string, any>): Promise<MakeWebhookResult> {
  if (!url) return { success: false, error: 'Webhook URL not configured' };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (!res.ok) {
      const text = await res.text();
      return { success: false, status: res.status, error: text };
    }

    return { success: true, status: res.status };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function triggerLeadCapture(leadData: {
  name: string;
  email: string;
  company?: string;
  phone?: string;
  title?: string;
  source?: string;
  linkedin?: string;
  location?: string;
}): Promise<MakeWebhookResult> {
  return triggerWebhook(LEAD_CAPTURE_WEBHOOK, leadData);
}

export async function triggerEnrichment(leadData: {
  leadId: string;
  name: string;
  company?: string;
  email: string;
  title?: string;
  linkedin?: string;
}): Promise<MakeWebhookResult> {
  return triggerWebhook(ENRICHMENT_WEBHOOK, leadData);
}
