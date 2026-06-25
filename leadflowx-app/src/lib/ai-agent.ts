const AWS_MODEL = process.env.AWS_MODEL || "";
const AWS_API_KEY = process.env.AWS_API_KEY || "";
const AWS_BASE_URL = process.env.AWS_BASE_URL || "";

interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export async function callAI(messages: ChatMessage[]): Promise<string> {
  if (!AWS_BASE_URL || !AWS_API_KEY) {
    throw new Error("AI provider not configured. Set AWS_BASE_URL and AWS_API_KEY in .env");
  }

  const response = await fetch(AWS_BASE_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${AWS_API_KEY}`,
    },
    body: JSON.stringify({
      model: AWS_MODEL,
      messages,
      temperature: 0.7,
      max_tokens: 2048,
    }),
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`AI provider error (${response.status}): ${error}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content || data.message?.content?.[0]?.text || "";
}

export async function enrichLead(leadData: {
  name: string;
  company: string;
  email: string;
  title?: string;
  linkedin?: string;
}): Promise<{ contextSummary: string; signals: string[] }> {
  const result = await callAI([
    {
      role: "system",
      content: `You are a B2B sales intelligence analyst. Given lead information, generate:
1. A concise context summary (2-3 sentences) about the lead's likely needs, buying signals, and fit.
2. An array of 2-4 signal tags (short phrases like "Enterprise Buyer", "Tech Stack Match", "Funding Signal").

Respond in valid JSON format:
{"contextSummary": "...", "signals": ["...", "..."]}`,
    },
    {
      role: "user",
      content: `Analyze this B2B lead:
Name: ${leadData.name}
Title: ${leadData.title || "Unknown"}
Company: ${leadData.company || "Unknown"}
Email: ${leadData.email}
LinkedIn: ${leadData.linkedin || "Not available"}

Provide your analysis in the specified JSON format.`,
    },
  ]);

  try {
    const cleaned = result.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const parsed = JSON.parse(cleaned);
    return {
      contextSummary: parsed.contextSummary || "Analysis pending.",
      signals: parsed.signals || [],
    };
  } catch {
    return {
      contextSummary: result || "Analysis could not be parsed.",
      signals: [],
    };
  }
}

export async function scoreIntent(leadData: {
  name: string;
  company: string;
  title?: string;
  contextSummary?: string;
  signals?: string[];
}): Promise<{ score: number; reasoning: string }> {
  const result = await callAI([
    {
      role: "system",
      content: `You are a B2B lead intent scorer. Given lead data and AI context, assign an intent score from 0-100.

Scoring criteria:
- 90-100: Strong buying signals, direct engagement, budget authority
- 70-89: Good fit, some engagement signals, potential budget
- 50-69: Moderate fit, indirect signals
- 0-49: Weak fit or no clear signals

Respond in valid JSON format:
{"score": 85, "reasoning": "Brief explanation of the score"}`,
    },
    {
      role: "user",
      content: `Score this lead's purchase intent:
Name: ${leadData.name}
Title: ${leadData.title || "Unknown"}
Company: ${leadData.company || "Unknown"}
Context: ${leadData.contextSummary || "No context available"}
Signals: ${(leadData.signals || []).join(", ") || "None"}`,
    },
  ]);

  try {
    const cleaned = result.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const parsed = JSON.parse(cleaned);
    return {
      score: Math.min(100, Math.max(0, parsed.score || 50)),
      reasoning: parsed.reasoning || "",
    };
  } catch {
    return { score: 50, reasoning: "Score could not be parsed." };
  }
}

export async function draftOutreach(leadData: {
  name: string;
  company: string;
  title?: string;
  contextSummary?: string;
  signals?: string[];
}): Promise<{ subject: string; body: string; confidence: number }> {
  const result = await callAI([
    {
      role: "system",
      content: `You are an expert B2B sales outreach writer. Write a personalized, concise cold email for a lead.

Rules:
- Subject line: specific, relevant, under 50 chars
- Body: 3-4 short paragraphs, reference specific context about the lead
- Tone: professional but warm, not salesy
- Include a clear, low-pressure CTA
- Sign off as "Alex Mercer, Director of Sales at LeadFlowX"

Respond in valid JSON format:
{"subject": "...", "body": "...", "confidence": 85}`,
    },
    {
      role: "user",
      content: `Write outreach for this lead:
Name: ${leadData.name}
Title: ${leadData.title || "Unknown"}
Company: ${leadData.company || "Unknown"}
Context: ${leadData.contextSummary || "Limited context"}
Signals: ${(leadData.signals || []).join(", ") || "None"}`,
    },
  ]);

  try {
    const cleaned = result.replace(/```json\n?/g, "").replace(/```\n?/g, "").trim();
    const parsed = JSON.parse(cleaned);
    return {
      subject: parsed.subject || "Quick question",
      body: parsed.body || result,
      confidence: Math.min(100, Math.max(0, parsed.confidence || 70)),
    };
  } catch {
    return { subject: "Quick question", body: result, confidence: 50 };
  }
}
