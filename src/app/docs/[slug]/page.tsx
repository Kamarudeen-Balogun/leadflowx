import { notFound } from "next/navigation";
import { getAllSlugs, getNavForSlug, docsNav } from "@/lib/docs-nav";
import Link from "next/link";
import { use } from "react";
import type { Metadata } from "next";

export function generateStaticParams() {
  return getAllSlugs().map((slug) => ({ slug }));
}

const metaDescriptions: Record<string, string> = {
  "getting-started": "Set up LeadFlowX and start capturing, enriching, and following up with leads in minutes.",
  "lead-capture": "Collect leads with a shareable link, a QR code, an embedded form, or a spreadsheet import — all feeding straight into your pipeline.",
  "webhooks": "Send leads into LeadFlowX from any source using your unique webhook URL.",
  "workflows": "Automate lead follow-up with trigger-and-action workflows — no code required.",
  "make-com": "Connect Make.com to capture leads from any source into LeadFlowX.",
  "zapier": "Connect Zapier to send leads from thousands of apps into LeadFlowX.",
  "twitter": "Import followers, capture prospects from search, send direct messages, and monitor X (Twitter) for new leads.",
  "email-setup": "Connect your email to send outreach and detect replies, and brand it with your own logo and colors.",
  "ai-agents": "How LeadFlowX automatically enriches, scores, and drafts outreach for your leads.",
  "ai-providers": "Use the built-in AI, or connect your own provider and API key — OpenAI, Anthropic, Gemini, and more — for full control over the models that power your AI.",
  "pipeline": "Manage your leads through the sales pipeline with a visual Kanban board.",
  "booking": "Let prospects book time with you on a public page — every booking becomes a lead and can sync to your calendar.",
  "credits": "How credits work — what uses them, when they're charged (only after your plan or free trial ends), and how to top up.",
  "team": "Invite people to your workspace, set their roles, and manage seats — available on Organization accounts.",
  "team-chat": "Chat with your whole organization in real time — messages, reactions, replies, read receipts, and file sharing.",
  "api-reference": "Reference for every LeadFlowX API endpoint.",
  "api-leads": "Create, read, update, and delete leads through the LeadFlowX API.",
  "api-webhooks": "Ingest leads from external sources through the LeadFlowX API.",
  "api-email": "Manage email accounts and verify connections through the LeadFlowX API.",
  "api-agents": "Configure and run the AI agents through the LeadFlowX API.",
  "api-queue": "Manage the AI processing queue through the LeadFlowX API.",
  "api-settings": "Manage settings, authentication, and notifications through the LeadFlowX API.",
  "faq": "Answers to common questions and troubleshooting for LeadFlowX.",
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const navItem = getNavForSlug(slug);
  if (!navItem) return { title: "Documentation — LeadFlowX" };
  const title = `${navItem.title} — LeadFlowX Docs`;
  const description = metaDescriptions[slug] ?? `${navItem.title} — LeadFlowX documentation.`;
  return {
    title,
    description,
    openGraph: { title, description, type: "article" },
  };
}

function CodeBlock({ children, title }: { children: string; title?: string }) {
  return (
    <div className="rounded-lg border border-border-subtle overflow-hidden my-3">
      {title && (
        <div className="bg-bg-deep px-3 py-1.5 border-b border-border-subtle text-[11px] font-semibold text-text-secondary uppercase tracking-wider">
          {title}
        </div>
      )}
      <pre className="bg-bg-deep p-3 overflow-x-auto text-[12px] leading-relaxed font-mono text-text-secondary">
        {children}
      </pre>
    </div>
  );
}

function Callout({ type = "info", children }: { type?: "info" | "warning" | "tip"; children: React.ReactNode }) {
  const styles = {
    info: "bg-primary/5 border-primary/20 text-primary-light",
    warning: "bg-amber-500/5 border-amber-500/20 text-amber-400",
    tip: "bg-tertiary/5 border-tertiary/20 text-tertiary",
  };
  const icons = { info: "info", warning: "warning", tip: "lightbulb" };
  return (
    <div className={`flex gap-2.5 p-3 rounded-lg border text-sm my-4 ${styles[type]}`}>
      <span className="material-symbols-outlined text-base mt-0.5 shrink-0">{icons[type]}</span>
      <div>{children}</div>
    </div>
  );
}

function ParamTable({ params }: { params: { name: string; type: string; required?: boolean; desc: string }[] }) {
  return (
    <div className="rounded-lg border border-border-subtle overflow-hidden my-3">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="bg-bg-deep">
            <th className="px-3 py-2 font-semibold text-text-primary text-xs">Parameter</th>
            <th className="px-3 py-2 font-semibold text-text-primary text-xs">Type</th>
            <th className="px-3 py-2 font-semibold text-text-primary text-xs">Description</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border-subtle">
          {params.map((p) => (
            <tr key={p.name} className="bg-surface-container/30">
              <td className="px-3 py-2 font-mono text-primary-light text-xs">{p.name}</td>
              <td className="px-3 py-2 text-text-secondary text-xs">{p.type}</td>
              <td className="px-3 py-2 text-text-secondary text-xs">
                {p.desc}{p.required && <span className="text-amber-400 font-semibold ml-1">(required)</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Endpoint({ method, path, auth, desc }: { method: string; path: string; auth: string; desc: string }) {
  const methodColors: Record<string, string> = {
    GET: "bg-emerald-500/15 text-emerald-400",
    POST: "bg-primary/15 text-primary-light",
    PUT: "bg-amber-500/15 text-amber-400",
    DELETE: "bg-red-500/15 text-red-400",
  };
  return (
    <div className="flex items-start gap-3 p-3 rounded-lg bg-surface-container/30 border border-border-subtle my-2">
      <span className={`text-[10px] font-bold px-2 py-0.5 rounded shrink-0 ${methodColors[method] || "bg-bg-deep text-text-secondary"}`}>{method}</span>
      <div className="min-w-0">
        <code className="text-xs font-mono text-text-primary">{path}</code>
        <p className="text-xs text-text-secondary mt-0.5">{desc}</p>
        <p className="text-[10px] text-text-secondary/60 mt-0.5">Auth: {auth}</p>
      </div>
    </div>
  );
}

// ─── Page Content ──────────────────────────────────────────────────────────────

function GettingStarted() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-2">Quick Start Guide</h1>
      <p className="text-text-secondary mb-6">Get up and running with LeadFlowX in under 5 minutes.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">1. Create Your Account</h2>
      <p className="text-sm text-text-secondary mb-2">Sign up at the landing page with your email, name, company, and password. You&apos;ll receive a confirmation email — click the link to verify.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">2. Add Your First Lead</h2>
      <p className="text-sm text-text-secondary mb-2">Click the <strong>+ New Lead</strong> button in the top nav, or send a POST request to your webhook URL:</p>
      <CodeBlock title="cURL">{`curl -X POST https://leadflowx-neon.vercel.app/api/webhook/YOUR_TOKEN \\
  -H "Content-Type: application/json" \\
  -d '{"email": "jane@acme.com", "name": "Jane Doe", "company": "Acme Corp"}'`}</CodeBlock>

      <h2 className="text-lg font-semibold mt-8 mb-3">3. Configure Email (Optional)</h2>
      <p className="text-sm text-text-secondary mb-2">Go to <strong>Email Setup</strong> in the sidebar to connect your SMTP account. This enables AI-drafted outreach emails and reply detection.</p>
      <Callout type="tip">Use the <strong>Test Connection</strong> button after adding your email account to verify everything works before sending real emails.</Callout>

      <h2 className="text-lg font-semibold mt-8 mb-3">4. Run AI Agents</h2>
      <p className="text-sm text-text-secondary mb-2">Navigate to <strong>AI Agents</strong> and enable the agents you want:</p>
      <ul className="text-sm text-text-secondary space-y-1.5 ml-4 list-disc">
        <li><strong>Web Scraper</strong> — Enriches leads with AI research</li>
        <li><strong>Intent Scorer</strong> — Scores leads 0-100 based on buying signals</li>
        <li><strong>Outreach Drafter</strong> — Generates personalized email drafts for high-intent leads</li>
      </ul>
      <p className="text-sm text-text-secondary mt-2">Click <strong>Run Now</strong> on each agent, or enable <strong>Auto-Process</strong> in the queue to have leads processed automatically.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">5. Monitor the Pipeline</h2>
      <p className="text-sm text-text-secondary mb-2">The <strong>Pipeline</strong> page shows your leads in a Kanban board. Leads move through stages automatically as AI agents process them:</p>
      <p className="text-sm text-text-secondary ml-4">
        <code className="bg-bg-deep px-1.5 py-0.5 rounded text-xs">Inbound</code> → <code className="bg-bg-deep px-1.5 py-0.5 rounded text-xs">AI Qualifying</code> → <code className="bg-bg-deep px-1.5 py-0.5 rounded text-xs">High Intent</code> → <code className="bg-bg-deep px-1.5 py-0.5 rounded text-xs">Ready for Human</code> → <code className="bg-bg-deep px-1.5 py-0.5 rounded text-xs">Closed</code>
      </p>

      <Callout type="info">
        <p className="font-semibold mb-1">What&apos;s next?</p>
        <ul className="space-y-1">
          <li>Collect leads with a link, QR code, or embed → <Link href="/docs/lead-capture" className="text-primary-light underline">Lead Capture</Link></li>
          <li>Connect a webhook from Make.com, Zapier, or your website → <Link href="/docs/webhooks" className="text-primary-light underline">Webhooks Guide</Link></li>
          <li>Set up email for outreach → <Link href="/docs/email-setup" className="text-primary-light underline">Email Setup</Link></li>
          <li>Explore the API → <Link href="/docs/api-reference" className="text-primary-light underline">API Reference</Link></li>
        </ul>
      </Callout>
    </>
  );
}

function Webhooks() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-2">Webhooks & Integrations</h1>
      <p className="text-text-secondary mb-6">Capture leads from any source using your unique webhook URL.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Your Webhook URL</h2>
      <p className="text-sm text-text-secondary mb-2">Find your webhook URL in <strong>Settings → Webhook URL</strong>. It looks like:</p>
      <CodeBlock>https://leadflowx-neon.vercel.app/api/webhook/your-secret-token</CodeBlock>

      <h2 className="text-lg font-semibold mt-8 mb-3">Sending Leads</h2>
      <p className="text-sm text-text-secondary mb-2">Send a <code className="bg-bg-deep px-1 rounded">POST</code> request with <code className="bg-bg-deep px-1 rounded">Content-Type: application/json</code>. Only <code className="bg-bg-deep px-1 rounded">email</code> is required.</p>

      <h3 className="text-sm font-semibold mt-6 mb-2">Accepted Fields</h3>
      <ParamTable params={[
        { name: "email", type: "string", required: true, desc: "Lead email address (must be unique)" },
        { name: "name", type: "string", desc: "Full name" },
        { name: "phone", type: "string", desc: "Phone number" },
        { name: "company", type: "string", desc: "Company name" },
        { name: "title", type: "string", desc: "Job title" },
        { name: "linkedin", type: "string", desc: "LinkedIn profile URL" },
        { name: "location", type: "string", desc: "City, state, or country" },
        { name: "companyWebsite", type: "string", desc: "Company website URL" },
        { name: "company_website", type: "string", desc: "Alias for companyWebsite" },
        { name: "bio", type: "string", desc: "Short bio or description" },
        { name: "notes", type: "string", desc: "Free-form notes" },
        { name: "industry", type: "string", desc: "Industry sector" },
        { name: "companySize", type: "string", desc: "Company size (e.g. '50-200')" },
        { name: "interests", type: "string", desc: "Areas of interest" },
        { name: "campaignId", type: "string", desc: "Campaign ID to associate" },
        { name: "source", type: "string", desc: "Source label (see below)" },
      ]} />

      <h3 className="text-sm font-semibold mt-6 mb-2">Source Values</h3>
      <p className="text-sm text-text-secondary mb-2">Set <code className="bg-bg-deep px-1 rounded">source</code> to categorize the lead. Defaults to <code className="bg-bg-deep px-1 rounded">WEBHOOK</code>.</p>
      <div className="flex flex-wrap gap-1.5 my-2">
        {["WEB_FORM", "CAMPAIGN", "LINKEDIN", "REFERRAL", "CONFERENCE", "COLD_OUTREACH", "WEBHOOK", "MAKE_COM", "API", "FACEBOOK_ADS", "INSTAGRAM_ADS", "GOOGLE_ADS", "LINKEDIN_ADS", "CHAT_WIDGET", "EMAIL_INBOUND", "LINKEDIN_ORGANIC"].map((s) => (
          <code key={s} className="px-2 py-0.5 rounded bg-bg-deep text-text-secondary font-mono text-xs">{s}</code>
        ))}
      </div>

      <h2 className="text-lg font-semibold mt-8 mb-3">Example Payloads</h2>
      <CodeBlock title="Minimal">{`{ "email": "jane@acme.com" }`}</CodeBlock>
      <CodeBlock title="Full payload">{`{
  "email": "jane@acme.com",
  "name": "Jane Doe",
  "company": "Acme Corp",
  "title": "VP of Marketing",
  "phone": "+1234567890",
  "linkedin": "https://linkedin.com/in/janedoe",
  "location": "San Francisco, CA",
  "companyWebsite": "https://acme.com",
  "industry": "SaaS",
  "source": "WEBHOOK"
}`}</CodeBlock>

      <h2 className="text-lg font-semibold mt-8 mb-3">Response Format</h2>
      <CodeBlock title="New lead (201)">{`{ "status": "created", "leadId": "clx...", "source": "WEBHOOK" }`}</CodeBlock>
      <CodeBlock title="Duplicate merged (200)">{`{ "status": "merged", "leadId": "clx...", "updatedFields": ["title", "company"] }`}</CodeBlock>
      <CodeBlock title="Duplicate rejected (200)">{`{ "status": "duplicate_rejected", "matchedLeadId": "clx..." }`}</CodeBlock>

      <h2 className="text-lg font-semibold mt-8 mb-3">Integration Guides</h2>

      <h3 className="text-sm font-semibold mt-4 mb-2">Make.com</h3>
      <p className="text-sm text-text-secondary mb-2">Use the HTTP module to send a POST request to your webhook URL. Map your form fields to the accepted field names above.</p>

      <h3 className="text-sm font-semibold mt-4 mb-2">Zapier</h3>
      <p className="text-sm text-text-secondary mb-2">Create a Zap with &quot;Webhooks by Zapier&quot; as the action. Choose POST, set your webhook URL, and map fields.</p>

      <h3 className="text-sm font-semibold mt-4 mb-2">Custom Website Form</h3>
      <CodeBlock title="HTML Form Handler">{`<form action="https://leadflowx-neon.vercel.app/api/webhook/YOUR_TOKEN" method="POST">
  <input name="email" type="email" required />
  <input name="name" type="text" />
  <input name="company" type="text" />
  <input name="source" type="hidden" value="WEB_FORM" />
  <button type="submit">Submit</button>
</form>`}</CodeBlock>

      <Callout type="info">
        <p className="font-semibold">Deduplication</p>
        <p className="mt-1">If a lead with the same email already exists, LeadFlowX will either merge the new data (if the existing lead is in an early stage) or reject it (if the lead is already in High Intent or Ready for Human stage).</p>
      </Callout>
    </>
  );
}

function EmailSetup() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-2">Email Setup</h1>
      <p className="text-text-secondary mb-6">Configure SMTP and IMAP to send outreach emails and detect replies.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">SMTP Configuration</h2>
      <p className="text-sm text-text-secondary mb-3">SMTP is used to send outreach emails. Go to <strong>Email Setup</strong> in the sidebar and click <strong>Add Email Account</strong>.</p>

      <h3 className="text-sm font-semibold mt-4 mb-2">Gmail</h3>
      <ul className="text-sm text-text-secondary space-y-1 ml-4 list-disc">
        <li>SMTP Host: <code className="bg-bg-deep px-1 rounded">smtp.gmail.com</code></li>
        <li>SMTP Port: <code className="bg-bg-deep px-1 rounded">587</code></li>
        <li>SMTP User: your full Gmail address</li>
        <li>SMTP Password: <strong>App Password</strong> (not your regular password)</li>
      </ul>
      <Callout type="warning">You must enable 2FA on your Google account, then generate an App Password at: Google Account → Security → 2-Step Verification → App Passwords.</Callout>

      <h3 className="text-sm font-semibold mt-4 mb-2">Outlook / Hotmail</h3>
      <ul className="text-sm text-text-secondary space-y-1 ml-4 list-disc">
        <li>SMTP Host: <code className="bg-bg-deep px-1 rounded">smtp-mail.outlook.com</code></li>
        <li>SMTP Port: <code className="bg-bg-deep px-1 rounded">587</code></li>
        <li>SMTP User: your full Outlook email</li>
        <li>SMTP Password: your account password or App Password</li>
      </ul>

      <h3 className="text-sm font-semibold mt-4 mb-2">Yahoo</h3>
      <ul className="text-sm text-text-secondary space-y-1 ml-4 list-disc">
        <li>SMTP Host: <code className="bg-bg-deep px-1 rounded">smtp.mail.yahoo.com</code></li>
        <li>SMTP Port: <code className="bg-bg-deep px-1 rounded">587</code></li>
        <li>SMTP User: your full Yahoo email</li>
        <li>SMTP Password: <strong>App Password</strong> (Account Security → Generate app password)</li>
      </ul>

      <h2 className="text-lg font-semibold mt-8 mb-3">IMAP Configuration (Reply Detection)</h2>
      <p className="text-sm text-text-secondary mb-2">IMAP lets LeadFlowX detect replies to your outreach emails automatically. Click <strong>Auto-detect</strong> to find IMAP settings, or use <strong>Copy from SMTP</strong> to copy credentials and auto-detect the IMAP host.</p>

      <h3 className="text-sm font-semibold mt-4 mb-2">Common IMAP Settings</h3>
      <ParamTable params={[
        { name: "imap.gmail.com", type: "993", desc: "Gmail / Google Workspace" },
        { name: "outlook.office365.com", type: "993", desc: "Outlook / Hotmail / Office 365" },
        { name: "imap.mail.yahoo.com", type: "993", desc: "Yahoo Mail" },
        { name: "imap.mail.me.com", type: "993", desc: "iCloud / Me.com" },
        { name: "imap.zoho.com", type: "993", desc: "Zoho Mail" },
        { name: "imap.fastmail.com", type: "993", desc: "Fastmail" },
      ]} />

      <h2 className="text-lg font-semibold mt-8 mb-3">Testing Your Connection</h2>
      <p className="text-sm text-text-secondary mb-2">After adding your email account, click the <strong>Test Connection</strong> button in the Email Accounts card. Select the account and enter a destination email to receive a test message.</p>
      <Callout type="tip">If the test fails, double-check your App Password and ensure your provider allows less-secure app access or SMTP connections.</Callout>

      <h2 className="text-lg font-semibold mt-8 mb-3">Personalizing with Variables</h2>
      <p className="text-sm text-text-secondary mb-2">When you write an email or save a custom template, you can drop in personalization tokens that are replaced with each lead&apos;s real details as the email sends:</p>
      <ParamTable params={[
        { name: "{{firstName}}", type: "text", desc: "The lead's first name" },
        { name: "{{name}}", type: "text", desc: "The lead's full name" },
        { name: "{{company}}", type: "text", desc: "The lead's company" },
        { name: "{{title}}", type: "text", desc: "The lead's job title" },
        { name: "{{senderName}}", type: "text", desc: "Your sender name" },
        { name: "{{senderCompany}}", type: "text", desc: "Your company name" },
      ]} />
      <p className="text-sm text-text-secondary mb-2">Create and manage reusable templates under <strong>Settings → Templates</strong>. The editor lists every available variable and includes a worked example you can load with one click.</p>
      <Callout type="info">A token that doesn&apos;t match a known variable is left untouched, so a typo stays visible instead of leaving a blank in your email.</Callout>

      <h2 className="text-lg font-semibold mt-8 mb-3">Branding &amp; Custom Email Styles</h2>
      <p className="text-sm text-text-secondary mb-2">Make every outreach email look like it came from your company, not a generic tool. Branding is configured under <strong>Settings → Branding</strong> and <strong>Settings → Templates</strong>.</p>

      <h3 className="text-sm font-semibold mt-4 mb-2">Upload your company logo</h3>
      <p className="text-sm text-text-secondary mb-2">In <strong>Settings → Branding</strong>, upload your logo directly (PNG, JPG, SVG, or WebP, up to 512&nbsp;KB) — no need to host it elsewhere or paste a URL. Once uploaded, the logo appears in the header of your outreach emails and is reused across your public surfaces: capture pages, QR landing, booking pages, and embedded forms.</p>

      <h3 className="text-sm font-semibold mt-4 mb-2">Create a custom style</h3>
      <p className="text-sm text-text-secondary mb-2">Instead of picking from fixed presets, you can design a style that matches your brand. In the template editor, choose the <strong>Custom</strong> style and set your own color set:</p>
      <ParamTable params={[
        { name: "Header", type: "color / gradient", desc: "The top band behind your logo and headline" },
        { name: "Accent", type: "color", desc: "Links and highlighted elements" },
        { name: "Background", type: "color", desc: "The email's outer background" },
        { name: "Text", type: "color", desc: "Body text color" },
        { name: "Button", type: "color", desc: "The call-to-action button" },
      ]} />
      <Callout type="info">Styles are a curated color set rather than raw CSS, because email clients like Gmail and Outlook strip most custom CSS. The color-set approach renders reliably everywhere.</Callout>

      <h3 className="text-sm font-semibold mt-4 mb-2">Set a default template</h3>
      <p className="text-sm text-text-secondary mb-2">Mark any template as your <strong>default</strong> and it is applied automatically when you compose outreach on a lead&apos;s detail page — including its custom colors. You can still switch templates per email from the &quot;Use template…&quot; picker, and change your default at any time from the Email tab in Settings.</p>

      <h3 className="text-sm font-semibold mt-4 mb-2">Free plan: a full-potential preview</h3>
      <p className="text-sm text-text-secondary mb-2">Free accounts can create custom styles and send up to <strong>5 custom-styled emails</strong> total, so you can see exactly what branded outreach looks like before subscribing. This is a lifetime allowance per workspace — deleting and recreating templates does not reset it. After the 5 sends, emails fall back to the standard platform style until you upgrade.</p>
      <Callout type="tip">Paid plans (Monthly and Yearly) send unlimited custom-styled, fully branded emails with your logo, colors, and a subtle platform mark for compliance.</Callout>
    </>
  );
}

function AIAgents() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-2">AI Agents</h1>
      <p className="text-text-secondary mb-6">LeadFlowX uses three AI agents to automatically process and qualify leads.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">The Pipeline</h2>
      <p className="text-sm text-text-secondary mb-3">Agents run in sequence, each building on the previous step:</p>
      <div className="flex flex-wrap items-center gap-2 my-4">
        {[
          { label: "Web Scraper", sub: "Enrich", icon: "travel_explore" },
          { label: "Intent Scorer", sub: "Score 0-100", icon: "psychology" },
          { label: "Outreach Drafter", sub: "Draft email", icon: "edit_note" },
        ].map((step, i) => (
          <div key={step.label} className="flex items-center gap-2">
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-surface-container/50 border border-border-subtle">
              <span className="material-symbols-outlined text-base text-primary">{step.icon}</span>
              <div>
                <p className="text-xs font-semibold">{step.label}</p>
                <p className="text-[10px] text-text-secondary">{step.sub}</p>
              </div>
            </div>
            {i < 2 && <span className="material-symbols-outlined text-text-secondary text-sm">arrow_forward</span>}
          </div>
        ))}
      </div>

      <h2 className="text-lg font-semibold mt-8 mb-3">Web Scraper Agent</h2>
      <p className="text-sm text-text-secondary mb-2">Analyzes the lead&apos;s profile, company, and online presence to generate a context summary and buying signals. Uses AI-first enrichment (tries AI research before web crawling).</p>
      <p className="text-sm text-text-secondary"><strong>Processes:</strong> Leads that have AI processing turned on and haven&apos;t been researched yet.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Intent Scorer Agent</h2>
      <p className="text-sm text-text-secondary mb-2">Scores enriched leads from 0-100 based on their context summary, signals, and profile. Leads scoring 80+ are moved to <strong>High Intent</strong> stage.</p>
      <p className="text-sm text-text-secondary"><strong>Processes:</strong> Leads in the AI Qualifying stage that have been researched but not yet scored.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Outreach Drafter Agent</h2>
      <p className="text-sm text-text-secondary mb-2">Generates personalized outreach email subject and body for high-intent leads. Drafts are stored for human review before sending.</p>
      <p className="text-sm text-text-secondary"><strong>Processes:</strong> Leads in the High Intent stage that don&apos;t have an outreach draft yet.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Auto-Processing</h2>
      <p className="text-sm text-text-secondary mb-2">Enable <strong>Auto-Process</strong> in the AI Processing Queue (on the Agents page) to have leads processed automatically as they arrive. The queue also runs on its own every couple of minutes in the background.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Manual Processing</h2>
      <p className="text-sm text-text-secondary mb-2">Click <strong>Run Now</strong> on any agent to process up to 5 leads in a batch. Check the results panel below each agent card for per-lead outcomes.</p>

      <Callout type="info">
        <p className="font-semibold">Failed Leads</p>
        <p className="mt-1">If a lead fails processing, it&apos;s retried once. If it fails again, it&apos;s marked as failed. Use the <strong>Retry Failed</strong> button in the queue to reset and reprocess failed leads.</p>
      </Callout>
    </>
  );
}

function Pipeline() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-2">Pipeline & Leads</h1>
      <p className="text-text-secondary mb-6">Manage your leads through the sales pipeline.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Pipeline Stages</h2>
      <ParamTable params={[
        { name: "Inbound", type: "stage", desc: "New leads from webhooks, forms, or manual entry" },
        { name: "AI Qualifying", type: "stage", desc: "Being enriched and scored by AI" },
        { name: "High Intent", type: "stage", desc: "Scored 80+ — an outreach draft is being generated" },
        { name: "Ready for Human", type: "stage", desc: "A positive reply came in — ready for your personal follow-up" },
        { name: "Closed Won", type: "stage", desc: "Deal closed successfully" },
        { name: "Closed Lost", type: "stage", desc: "Deal lost or lead disqualified" },
      ]} />

      <h2 className="text-lg font-semibold mt-8 mb-3">Kanban Board</h2>
      <p className="text-sm text-text-secondary mb-2">The Pipeline page displays leads in a Kanban board. Click any lead card to open the detail view with full AI intelligence, events, and email sequences.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Lead Detail View</h2>
      <p className="text-sm text-text-secondary mb-2">Each lead page shows:</p>
      <ul className="text-sm text-text-secondary space-y-1 ml-4 list-disc">
        <li>AI context summary and buying signals</li>
        <li>Intent score and pipeline stage</li>
        <li>Outreach email draft (if generated)</li>
        <li>Email sequence status and replies</li>
        <li>Event timeline (all actions taken on the lead)</li>
        <li>Close as Won/Lost with revenue tracking</li>
      </ul>

      <h2 className="text-lg font-semibold mt-8 mb-3">Email Sequences</h2>
      <p className="text-sm text-text-secondary mb-2">For high-intent leads, create an email sequence from the lead detail page. Sequences can be AI-generated or manually written. Supports automated and manual send modes.</p>
    </>
  );
}

function ApiReference() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-2">API Reference</h1>
      <p className="text-text-secondary mb-6">Complete reference for all LeadFlowX API endpoints.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Authentication</h2>
      <p className="text-sm text-text-secondary mb-2">Most endpoints require session authentication (cookie-based). Webhook endpoints use token-based auth via the URL path.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Base URL</h2>
      <CodeBlock>https://leadflowx-neon.vercel.app/api</CodeBlock>

      <h2 className="text-lg font-semibold mt-8 mb-3">Endpoints by Category</h2>

      <h3 className="text-sm font-semibold mt-6 mb-2">Leads</h3>
      <Endpoint method="GET" path="/api/leads" auth="Session" desc="List leads with optional stage/search filters" />
      <Endpoint method="POST" path="/api/leads" auth="Session" desc="Create a new lead" />
      <Endpoint method="GET" path="/api/leads/[id]" auth="Session" desc="Get lead details with events and agent actions" />
      <Endpoint method="PUT" path="/api/leads/[id]" auth="Session" desc="Update lead fields" />
      <Endpoint method="DELETE" path="/api/leads/[id]" auth="Session" desc="Delete a lead" />
      <Endpoint method="POST" path="/api/leads/[id]/close" auth="Session" desc="Close lead as won or lost" />
      <Endpoint method="GET" path="/api/leads/[id]/replies" auth="Session" desc="Get email replies for a lead" />
      <Endpoint method="GET" path="/api/leads/[id]/sequence" auth="Session" desc="Get email sequence for a lead" />
      <Endpoint method="POST" path="/api/leads/[id]/sequence" auth="Session" desc="Create email sequence" />
      <Endpoint method="PUT" path="/api/leads/[id]/sequence" auth="Session" desc="Update/activate/send/cancel sequence" />

      <h3 className="text-sm font-semibold mt-6 mb-2">Webhooks</h3>
      <Endpoint method="POST" path="/api/webhook/[token]" auth="Token (URL)" desc="Ingest a lead via per-user webhook" />
      <Endpoint method="POST" path="/api/webhooks/lead" auth="None" desc="Ingest a lead (general webhook)" />

      <h3 className="text-sm font-semibold mt-6 mb-2">Email</h3>
      <Endpoint method="GET" path="/api/email-accounts" auth="Session" desc="List email accounts" />
      <Endpoint method="POST" path="/api/email-accounts" auth="Session" desc="Add email account" />
      <Endpoint method="PUT" path="/api/email-accounts" auth="Session" desc="Update email account" />
      <Endpoint method="DELETE" path="/api/email-accounts" auth="Session" desc="Delete email account" />
      <Endpoint method="POST" path="/api/email-accounts/test" auth="None" desc="Verify SMTP connection" />
      <Endpoint method="POST" path="/api/email-accounts/send-test" auth="None" desc="Send a test email" />
      <Endpoint method="POST" path="/api/email-accounts/imap-detect" auth="None" desc="Auto-detect IMAP settings" />

      <h3 className="text-sm font-semibold mt-6 mb-2">AI Agents</h3>
      <Endpoint method="GET" path="/api/agents/config" auth="Session" desc="List agent configurations" />
      <Endpoint method="PUT" path="/api/agents/config" auth="Session" desc="Update agent config (enable/disable)" />
      <Endpoint method="POST" path="/api/agents/run" auth="Session" desc="Run an agent (batch mode)" />
      <Endpoint method="POST" path="/api/agents/enrich" auth="Session" desc="Enrich a single lead" />
      <Endpoint method="POST" path="/api/agents/score" auth="Session" desc="Score a single lead" />
      <Endpoint method="POST" path="/api/agents/draft" auth="Session" desc="Draft outreach for a lead" />
      <Endpoint method="GET" path="/api/agents/pipeline" auth="Session" desc="List leads ready for processing" />
      <Endpoint method="POST" path="/api/agents/pipeline" auth="Session" desc="Run full pipeline for a lead" />

      <h3 className="text-sm font-semibold mt-6 mb-2">Queue & Settings</h3>
      <Endpoint method="GET" path="/api/queue" auth="Session" desc="Get queue status" />
      <Endpoint method="POST" path="/api/queue" auth="Session" desc="Queue actions (process, retry, toggle)" />
      <Endpoint method="GET" path="/api/settings" auth="Session" desc="Get all settings" />
      <Endpoint method="PUT" path="/api/settings" auth="Session" desc="Update settings" />
      <Endpoint method="GET" path="/api/sources" auth="Session" desc="List available lead sources" />
      <Endpoint method="GET" path="/api/duplicates" auth="Session" desc="List duplicate leads" />
      <Endpoint method="GET" path="/api/notifications" auth="Session" desc="List notifications" />

      <Callout type="info">
        <p>See the individual API pages for detailed request/response schemas for each endpoint.</p>
      </Callout>
    </>
  );
}

function ApiLeads() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-2">API: Leads</h1>
      <p className="text-text-secondary mb-6">Create, read, update, and delete leads.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">List Leads</h2>
      <Endpoint method="GET" path="/api/leads" auth="Session" desc="List leads for the authenticated organization" />
      <h3 className="text-sm font-semibold mt-4 mb-2">Query Parameters</h3>
      <ParamTable params={[
        { name: "stage", type: "string", desc: "Filter by pipeline stage (e.g., INBOUND, HIGH_INTENT)" },
        { name: "search", type: "string", desc: "Search across name, email, company" },
        { name: "limit", type: "number", desc: "Max results (default: 50)" },
      ]} />

      <h2 className="text-lg font-semibold mt-8 mb-3">Create Lead</h2>
      <Endpoint method="POST" path="/api/leads" auth="Session" desc="Create a new lead" />
      <h3 className="text-sm font-semibold mt-4 mb-2">Request Body</h3>
      <ParamTable params={[
        { name: "name", type: "string", required: true, desc: "Lead full name" },
        { name: "email", type: "string", required: true, desc: "Lead email (must be unique)" },
        { name: "phone", type: "string", desc: "Phone number" },
        { name: "title", type: "string", desc: "Job title" },
        { name: "company", type: "string", desc: "Company name" },
        { name: "location", type: "string", desc: "Location" },
        { name: "linkedin", type: "string", desc: "LinkedIn URL" },
        { name: "source", type: "string", desc: "Source label (default: WEB_FORM)" },
      ]} />
      <CodeBlock title="Response (201)">{`{ "id": "clx...", "name": "Jane Doe", "email": "jane@acme.com", "pipelineStage": "INBOUND", ... }`}</CodeBlock>

      <h2 className="text-lg font-semibold mt-8 mb-3">Update Lead</h2>
      <Endpoint method="PUT" path="/api/leads/[id]" auth="Session" desc="Update any lead fields" />
      <p className="text-sm text-text-secondary mt-2">Send any subset of lead fields. Empty strings are ignored; use <code className="bg-bg-deep px-1 rounded">null</code> to clear a field.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Close Lead</h2>
      <Endpoint method="POST" path="/api/leads/[id]/close" auth="Session" desc="Close as won or lost" />
      <CodeBlock title="Request">{`{ "outcome": "won", "earnings": 5000 }`}</CodeBlock>
      <CodeBlock title="Response">{`{ "status": "CLOSED_WON", "leadId": "clx...", "earnings": 5000 }`}</CodeBlock>

      <h2 className="text-lg font-semibold mt-8 mb-3">Email Sequences</h2>
      <Endpoint method="POST" path="/api/leads/[id]/sequence" auth="Session" desc="Create an email sequence" />
      <h3 className="text-sm font-semibold mt-4 mb-2">Request Body</h3>
      <ParamTable params={[
        { name: "templateStyle", type: "string", desc: "Style: professional, minimal, bold, elegant, friendly" },
        { name: "intervalValue", type: "number", desc: "Days between emails (default: 2)" },
        { name: "intervalUnit", type: "string", desc: "Unit: days, weeks, hours" },
        { name: "emailAccountId", type: "string", desc: "Email account to send from" },
        { name: "useAI", type: "boolean", desc: "Generate emails with AI (default: true)" },
        { name: "customEmails", type: "array", desc: "Manual emails: [{subject, body}]" },
      ]} />
      <p className="text-sm text-text-secondary mt-2">Use the <code className="bg-bg-deep px-1 rounded">action</code> field in PUT to: <code className="bg-bg-deep px-1 rounded">activate</code>, <code className="bg-bg-deep px-1 rounded">send</code>, <code className="bg-bg-deep px-1 rounded">cancel</code>, or <code className="bg-bg-deep px-1 rounded">regenerate</code> the sequence.</p>
    </>
  );
}

function ApiWebhooks() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-2">API: Webhooks</h1>
      <p className="text-text-secondary mb-6">Ingest leads from external sources.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Per-User Webhook</h2>
      <Endpoint method="POST" path="/api/webhook/[token]" auth="Token (in URL)" desc="Ingest a lead via your unique webhook URL" />
      <p className="text-sm text-text-secondary mt-2">Your token is found in Settings → Webhook URL. Invalid tokens return 404.</p>
      <p className="text-sm text-text-secondary mt-2">Request body and response format are identical to the general webhook endpoint. See the <Link href="/docs/webhooks" className="text-primary-light underline">Webhooks Guide</Link> for full details.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">General Webhook</h2>
      <Endpoint method="POST" path="/api/webhooks/lead" auth="None" desc="Ingest a lead (no auth required)" />
      <Callout type="warning">This endpoint has no authentication. Use the per-user webhook for production integrations.</Callout>

      <h2 className="text-lg font-semibold mt-8 mb-3">Email Reply Webhook</h2>
      <Endpoint method="POST" path="/api/email-webhook" auth="None (trackingId)" desc="Receive email replies from providers" />
      <ParamTable params={[
        { name: "trackingId", type: "string", required: true, desc: "Tracking ID from sent email" },
        { name: "from", type: "string", desc: "Sender email address" },
        { name: "subject", type: "string", desc: "Email subject" },
        { name: "body", type: "string", desc: "Email body (plain text or HTML)" },
        { name: "text", type: "string", desc: "Plain text body" },
        { name: "html", type: "string", desc: "HTML body" },
      ]} />
    </>
  );
}

function ApiEmail() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-2">API: Email</h1>
      <p className="text-text-secondary mb-6">Manage email accounts and verify connections.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">List Accounts</h2>
      <Endpoint method="GET" path="/api/email-accounts" auth="Session" desc="List all email accounts (passwords masked)" />

      <h2 className="text-lg font-semibold mt-8 mb-3">Add Account</h2>
      <Endpoint method="POST" path="/api/email-accounts" auth="Session" desc="Add a new email account" />
      <ParamTable params={[
        { name: "email", type: "string", required: true, desc: "Email address" },
        { name: "smtpPass", type: "string", required: true, desc: "SMTP password (encrypted at rest)" },
        { name: "provider", type: "string", desc: "gmail, outlook, yahoo, or smtp (default)" },
        { name: "smtpHost", type: "string", desc: "SMTP host (auto from provider)" },
        { name: "smtpPort", type: "number", desc: "SMTP port (auto from provider)" },
        { name: "smtpUser", type: "string", desc: "SMTP user (defaults to email)" },
        { name: "imapHost", type: "string", desc: "IMAP host" },
        { name: "imapPort", type: "number", desc: "IMAP port" },
        { name: "imapUser", type: "string", desc: "IMAP user" },
        { name: "imapPass", type: "string", desc: "IMAP password" },
      ]} />

      <h2 className="text-lg font-semibold mt-8 mb-3">Test Connection</h2>
      <Endpoint method="POST" path="/api/email-accounts/test" auth="None" desc="Verify SMTP connection (does not send email)" />
      <CodeBlock title="Request">{`{ "accountId": "clx..." }`}</CodeBlock>
      <CodeBlock title="Response">{`{ "success": true, "message": "SMTP connection verified successfully" }`}</CodeBlock>

      <h2 className="text-lg font-semibold mt-8 mb-3">Send Test Email</h2>
      <Endpoint method="POST" path="/api/email-accounts/send-test" auth="None" desc="Send a test email to verify full pipeline" />
      <CodeBlock title="Request">{`{ "accountId": "clx...", "toEmail": "you@example.com" }`}</CodeBlock>

      <h2 className="text-lg font-semibold mt-8 mb-3">IMAP Auto-Detect</h2>
      <Endpoint method="POST" path="/api/email-accounts/imap-detect" auth="None" desc="Detect IMAP host/port from email domain" />
      <CodeBlock title="Request">{`{ "email": "user@gmail.com" }`}</CodeBlock>
      <CodeBlock title="Response">{`{ "imapHost": "imap.gmail.com", "imapPort": 993, "reachable": true, "source": "known-provider" }`}</CodeBlock>
    </>
  );
}

function ApiAgents() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-2">API: AI Agents</h1>
      <p className="text-text-secondary mb-6">Configure and run AI agents for lead processing.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Agent Configuration</h2>
      <Endpoint method="GET" path="/api/agents/config" auth="Session" desc="List all agent configurations" />
      <Endpoint method="PUT" path="/api/agents/config" auth="Session" desc="Enable/disable an agent" />
      <ParamTable params={[
        { name: "agentType", type: "string", required: true, desc: "WEB_SCRAPER, INTENT_SCORER, or OUTREACH_DRAFTER" },
        { name: "enabled", type: "boolean", desc: "Enable or disable the agent" },
        { name: "autoRun", type: "boolean", desc: "Auto-run when new leads arrive" },
      ]} />

      <h2 className="text-lg font-semibold mt-8 mb-3">Run Agent (Batch)</h2>
      <Endpoint method="POST" path="/api/agents/run" auth="Session" desc="Run an agent on up to 5 leads" />
      <CodeBlock title="Request">{`{ "agentType": "WEB_SCRAPER" }`}</CodeBlock>
      <CodeBlock title="Response">{`{ "agent": "WEB_SCRAPER", "processed": 3, "results": [{ "leadId": "clx...", "name": "Jane", "status": "enriched" }] }`}</CodeBlock>

      <h2 className="text-lg font-semibold mt-8 mb-3">Single Lead Operations</h2>
      <Endpoint method="POST" path="/api/agents/enrich" auth="Session" desc="Enrich a single lead" />
      <Endpoint method="POST" path="/api/agents/score" auth="Session" desc="Score a single lead" />
      <Endpoint method="POST" path="/api/agents/draft" auth="Session" desc="Draft outreach for a single lead" />
      <p className="text-sm text-text-secondary mt-2">All three accept either <code className="bg-bg-deep px-1 rounded">leadId</code> or individual fields (<code className="bg-bg-deep px-1 rounded">name</code>, <code className="bg-bg-deep px-1 rounded">company</code>, etc.).</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Full Pipeline</h2>
      <Endpoint method="POST" path="/api/agents/pipeline" auth="Session" desc="Run enrich → score → draft for a lead" />
      <CodeBlock title="Request">{`{ "leadId": "clx...", "step": "enrich" }`}</CodeBlock>
      <p className="text-sm text-text-secondary mt-2">Omit <code className="bg-bg-deep px-1 rounded">step</code> to run all three steps. Valid steps: <code className="bg-bg-deep px-1 rounded">enrich</code>, <code className="bg-bg-deep px-1 rounded">score</code>, <code className="bg-bg-deep px-1 rounded">draft</code>.</p>
    </>
  );
}

function ApiQueue() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-2">API: Queue</h1>
      <p className="text-text-secondary mb-6">Manage the AI processing queue.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Queue Status</h2>
      <Endpoint method="GET" path="/api/queue" auth="Session" desc="Get queue stats and recent items" />
      <CodeBlock title="Response">{`{ "pending": 3, "processing": 1, "done": 42, "failed": 2, "autoProcess": true, "recent": [...] }`}</CodeBlock>

      <h2 className="text-lg font-semibold mt-8 mb-3">Queue Actions</h2>
      <Endpoint method="POST" path="/api/queue" auth="Session" desc="Trigger queue actions" />
      <ParamTable params={[
        { name: "action", type: "string", desc: "toggle, setAutoProcess, enqueue, retry, process" },
        { name: "enabled", type: "boolean", desc: "For setAutoProcess: true/false" },
        { name: "leadId", type: "string", desc: "For enqueue: the lead to enqueue" },
        { name: "priority", type: "number", desc: "For enqueue: priority (higher = first)" },
      ]} />
      <CodeBlock title="Retry failed leads">{`{ "action": "retry" }`}</CodeBlock>
      <CodeBlock title="Toggle auto-process">{`{ "action": "toggle" }`}</CodeBlock>
    </>
  );
}

function ApiSettings() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-2">API: Settings & Auth</h1>
      <p className="text-text-secondary mb-6">Manage app settings and authentication.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Settings</h2>
      <Endpoint method="GET" path="/api/settings" auth="Session" desc="Get all settings + user profile" />
      <Endpoint method="PUT" path="/api/settings" auth="Session" desc="Upsert settings (key-value pairs)" />
      <CodeBlock title="Update settings">{`{ "senderName": "John", "senderCompany": "Acme", "emailTemplateStyle": "bold" }`}</CodeBlock>

      <h2 className="text-lg font-semibold mt-8 mb-3">Authentication</h2>
      <Endpoint method="POST" path="/api/auth/onboard" auth="Sign-in token" desc="Create org + user on first login" />
      <Endpoint method="POST" path="/api/auth/set-session" auth="None" desc="Set session cookie after auth" />

      <h2 className="text-lg font-semibold mt-8 mb-3">Notifications</h2>
      <Endpoint method="GET" path="/api/notifications" auth="Session" desc="List notifications" />
      <Endpoint method="POST" path="/api/notifications" auth="Session" desc="Create a notification" />
      <Endpoint method="PUT" path="/api/notifications" auth="Session" desc="Mark as read" />
      <Endpoint method="DELETE" path="/api/notifications" auth="Session" desc="Delete notification" />

      <h2 className="text-lg font-semibold mt-8 mb-3">Other Endpoints</h2>
      <Endpoint method="GET" path="/api/sources" auth="Session" desc="List available lead sources with field mappings" />
      <Endpoint method="GET" path="/api/duplicates" auth="Session" desc="List duplicate leads" />
      <Endpoint method="DELETE" path="/api/duplicates" auth="Session" desc="Delete duplicates (?id=x or ?all=true)" />
      <Endpoint method="POST" path="/api/sentiment" auth="None" desc="Analyze email reply sentiment" />
      <Endpoint method="POST" path="/api/email-replies" auth="Session" desc="Process email reply with sentiment" />
      <Endpoint method="POST" path="/api/sequences/process" auth="None" desc="Process pending email sequences" />
      <Endpoint method="GET" path="/api/unsubscribe" auth="None" desc="Process unsubscribe link" />
      <Endpoint method="POST" path="/api/unsubscribe" auth="None" desc="Unsubscribe an email" />
    </>
  );
}

function FAQ() {
  const faqs = [
    {
      q: "What AI provider does LeadFlowX use?",
      a: "LeadFlowX uses a managed AI backend that handles enrichment, intent scoring, and outreach drafting. The platform takes care of all AI configuration — you just focus on your leads.",
    },
      {
        q: "How does deduplication work?",
        a: "Leads are deduplicated by email. If a duplicate arrives and the existing lead is in an early stage (Inbound, AI Qualifying), the data is merged. If the existing lead is in High Intent or Ready for Human, the duplicate is rejected and shown in the Pipeline page's Duplicates modal.",
      },
    {
      q: "Why did my agent run fail?",
      a: "That could be due to various reasons, such as API connectivity issues. You can also retry failed leads using the 'Retry Failed' button in the queue.",
    },
    {
      q: "How do I retry failed leads?",
      a: "Go to the AI Agents page. In the AI Processing Queue section, click the red 'Retry N Failed' button. This resets failed items and immediately triggers reprocessing.",
    },
    {
      q: "Can I use a custom email provider?",
      a: "Yes. Select 'SMTP' as the provider and enter your SMTP host, port, username, and password manually. The IMAP auto-detect will try to find your IMAP settings automatically.",
    },
    {
      q: "How often does the queue process?",
      a: "The queue runs on its own every couple of minutes. If Auto-Process is enabled, leads are processed immediately when they arrive. Otherwise, click 'Process Now' in the queue.",
    },
    {
      q: "What happens when a lead replies?",
      a: "LeadFlowX checks your connected inbox for new replies every few minutes. Each reply is matched to the right lead, analyzed for sentiment by AI, and triggers automatic actions: positive replies move the lead to 'Ready for Human', while negative replies pause the sequence.",
    },
    {
      q: "How are passwords stored?",
      a: "SMTP and IMAP passwords are encrypted before storage. They are never shown in plain text — the UI only displays masked values.",
    },
    {
      q: "Can I brand my outreach emails with my own logo and colors?",
      a: "Yes. Upload your company logo under Settings → Branding (PNG, JPG, SVG, or WebP up to 512KB) and it appears in your email headers and across your capture, QR, booking, and form pages. Under Settings → Templates you can create a Custom style with your own header, accent, background, text, and button colors. Paid plans send unlimited branded, custom-styled emails; free accounts get 5 custom-styled sends to preview the full experience.",
    },
    {
      q: "How does the free custom-style allowance work?",
      a: "Free workspaces can create custom styles and send up to 5 custom-styled emails total, so you can see branded outreach in action before subscribing. It's a lifetime allowance per workspace — deleting and recreating templates does not reset it. After 5 sends, emails use the standard platform style until you upgrade to Monthly or Yearly for unlimited branded sending.",
    },
    {
      q: "Can I set a default email template?",
      a: "Yes. Mark any template as the default from the Email tab in Settings, and it's applied automatically — including its custom colors — when you compose outreach on a lead. You can still pick a different template per email, and change the default at any time.",
    },
    {
      q: "Does LeadFlowX show advertisements?",
      a: "Yes, we display advertisements through Google AdSense to support the free tier and ongoing development. Ads are shown only in the dedicated ads page and is styled to display appropiately. You can opt out of personalized ads through Google's Ad Settings at google.com/settings/ads.",
    },
    {
      q: "How can I opt out of personalized ads?",
      a: "You can opt out of personalized advertising by visiting Google Ads Settings (google.com/settings/ads) or www.aboutads.info/choices. This won't stop ads from appearing, but they will be less relevant to you.",
    },
  ];

  return (
    <>
      <h1 className="text-2xl font-bold mb-2">FAQ & Troubleshooting</h1>
      <p className="text-text-secondary mb-6">Common questions and solutions.</p>

      <div className="space-y-4 mt-8">
        {faqs.map((faq, i) => (
          <details key={i} className="group rounded-lg border border-border-subtle overflow-hidden">
            <summary className="flex items-center justify-between p-4 cursor-pointer bg-surface-container/30 hover:bg-surface-container/50 transition-colors text-sm font-semibold">
              {faq.q}
              <span className="material-symbols-outlined text-text-secondary text-base group-open:rotate-180 transition-transform">expand_more</span>
            </summary>
            <div className="p-4 pt-0 text-sm text-text-secondary">
              {faq.a}
            </div>
          </details>
        ))}
      </div>

      <Callout type="info">
        <p className="font-semibold">Need more help?</p>
        <p className="mt-1">Check the <Link href="/docs/api-reference" className="text-primary-light underline">API Reference</Link> for endpoint details, or the <Link href="/docs/webhooks" className="text-primary-light underline">Webhooks Guide</Link> for integration help.</p>
      </Callout>
    </>
  );
}

// ─── New Documentation Pages ───────────────────────────────────────────────────────────────

function Workflows() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-2">Workflows & Automation</h1>
      <p className="text-text-secondary mb-6">Put your lead follow-up on autopilot. A workflow watches for something to happen, then runs a series of steps for you — no code required.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">How Workflows Work</h2>
      <p className="text-sm text-text-secondary mb-2">Every workflow has two parts: a <strong>trigger</strong> that starts it, and one or more <strong>actions</strong> that run in order. For example: <em>when a new lead arrives → wait one day → send a follow-up email</em>.</p>
      <p className="text-sm text-text-secondary mb-2">Open <strong>Workflows</strong> in the sidebar. Click <strong>New Workflow</strong> to start from a ready-made template, or <strong>Builder</strong> to create one from scratch.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Triggers</h2>
      <p className="text-sm text-text-secondary mb-2">Choose what starts the workflow:</p>
      <ParamTable params={[
        { name: "New Lead", type: "trigger", desc: "A new lead is added from any source" },
        { name: "Status Change", type: "trigger", desc: "A lead moves to a different pipeline stage" },
        { name: "Tag Added", type: "trigger", desc: "A specific tag is applied to a lead" },
        { name: "Time Based", type: "trigger", desc: "Runs on a schedule" },
        { name: "Manual", type: "trigger", desc: "You start it yourself on a lead" },
      ]} />

      <h2 className="text-lg font-semibold mt-8 mb-3">Actions</h2>
      <p className="text-sm text-text-secondary mb-2">Add as many steps as you need. Available actions include:</p>
      <ParamTable params={[
        { name: "Send Email", type: "action", desc: "Send an email to the lead" },
        { name: "Update Status", type: "action", desc: "Move the lead to another pipeline stage" },
        { name: "Add Tag", type: "action", desc: "Tag the lead for grouping or to trigger other workflows" },
        { name: "Wait", type: "action", desc: "Pause for a set time before the next step" },
        { name: "Condition", type: "action", desc: "Branch the workflow based on the lead's details" },
        { name: "Notify", type: "action", desc: "Send yourself or your team a notification" },
        { name: "Web Request", type: "action", desc: "Send lead data to another tool" },
      ]} />
      <p className="text-sm text-text-secondary mt-2">Once you&apos;ve connected X (Twitter), you can also add social steps — post a tweet, send a direct message, follow, or like a post. See <Link href="/docs/twitter" className="text-primary-light underline">X / Twitter Automation</Link>.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Building a Workflow</h2>
      <ol className="text-sm text-text-secondary space-y-2 ml-4 list-decimal">
        <li>Go to <strong>Workflows</strong> in the sidebar.</li>
        <li>Click <strong>New Workflow</strong> and pick a template, or click <strong>Builder</strong> to start from a blank canvas.</li>
        <li>Choose a trigger, then add your action steps in the order they should run.</li>
        <li>Save and enable the workflow — it runs automatically from then on.</li>
      </ol>

      <Callout type="tip">
        <p className="font-semibold">Pro Tip</p>
        <p className="mt-1">Combine workflows with AI Agents for hands-off lead handling: leads are enriched and scored automatically, then your workflow follows up at the right moment.</p>
      </Callout>

      <Callout type="info">
        <p className="font-semibold">Bringing leads in from other apps?</p>
        <p className="mt-1">To capture leads from outside tools, use your webhook URL with <Link href="/docs/make-com" className="text-primary-light underline">Make.com</Link>, <Link href="/docs/zapier" className="text-primary-light underline">Zapier</Link>, or any service that can send a request. See the <Link href="/docs/webhooks" className="text-primary-light underline">Webhooks Guide</Link>.</p>
      </Callout>
    </>
  );
}

function MakeCom() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-2">Make.com Integration</h1>
      <p className="text-text-secondary mb-6">Connect Make.com (formerly Integromat) to automate lead capture from any source.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Why Make.com?</h2>
      <p className="text-sm text-text-secondary mb-2">Make.com is a powerful automation platform that connects 1000+ apps. Use it to:</p>
      <ul className="text-sm text-text-secondary space-y-1 ml-4 list-disc">
        <li>Capture leads from Typeform, Google Forms, or custom forms</li>
        <li>Sync leads from your CRM or database</li>
        <li>Process leads from email campaigns or landing pages</li>
        <li>Trigger workflows based on schedules or events</li>
      </ul>

      <h2 className="text-lg font-semibold mt-8 mb-3">Setup Guide</h2>
      <ol className="text-sm text-text-secondary space-y-3 ml-4 list-decimal">
        <li>
          <strong>Get your Webhook URL</strong>
          <p className="mt-1">Go to <strong>Settings → Webhook URL</strong> in LeadFlowX and copy your unique URL.</p>
        </li>
        <li>
          <strong>Create a Make.com Scenario</strong>
          <p className="mt-1">Log in to Make.com, create a new scenario, and add an HTTP module as the action.</p>
        </li>
        <li>
          <strong>Configure the HTTP Request</strong>
          <CodeBlock title="Make.com HTTP Module">{`Method: POST
URL: https://leadflowx-neon.vercel.app/api/webhook/YOUR_TOKEN
Headers: Content-Type: application/json
Body: Map your data to LeadFlowX fields`}</CodeBlock>
        </li>
        <li>
          <strong>Map Your Fields</strong>
          <p className="mt-1">Map your source data to LeadFlowX fields. Only <code className="bg-bg-deep px-1 rounded">email</code> is required.</p>
        </li>
        <li>
          <strong>Test and Activate</strong>
          <p className="mt-1">Run a test, verify the lead appears in LeadFlowX, then activate your scenario.</p>
        </li>
      </ol>

      <h2 className="text-lg font-semibold mt-8 mb-3">Example Scenario</h2>
      <p className="text-sm text-text-secondary mb-2">A typical Make.com scenario for lead capture:</p>
      <div className="flex flex-wrap items-center gap-2 my-4">
        {[
          { label: "Trigger", sub: "Form/CRM", icon: "input" },
          { label: "Filter", sub: "Validate", icon: "filter_alt" },
          { label: "HTTP", sub: "Send to LFX", icon: "api" },
        ].map((step, i) => (
          <div key={step.label} className="flex items-center gap-2">
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-surface-container/50 border border-border-subtle">
              <span className="material-symbols-outlined text-base text-primary">{step.icon}</span>
              <div>
                <p className="text-xs font-semibold">{step.label}</p>
                <p className="text-[10px] text-text-secondary">{step.sub}</p>
              </div>
            </div>
            {i < 2 && <span className="material-symbols-outlined text-text-secondary text-sm">arrow_forward</span>}
          </div>
        ))}
      </div>

      <Callout type="info">
        <p className="font-semibold">Need Help?</p>
        <p className="mt-1">See the <Link href="/docs/webhooks" className="text-primary-light underline">Webhooks Guide</Link> for all accepted fields and response formats.</p>
      </Callout>
    </>
  );
}

function Zapier() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-2">Zapier Integration</h1>
      <p className="text-text-secondary mb-6">Connect Zapier to send leads from thousands of apps to LeadFlowX.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Why Zapier?</h2>
      <p className="text-sm text-text-secondary mb-2">Zapier connects 5000+ apps with no code required. Popular use cases:</p>
      <ul className="text-sm text-text-secondary space-y-1 ml-4 list-disc">
        <li>Capture leads from Facebook Lead Ads</li>
        <li>Sync contacts from Google Sheets or Airtable</li>
        <li>Import signups from your website or landing page</li>
        <li>Connect CRMs like HubSpot, Salesforce, or Pipedrive</li>
      </ul>

      <h2 className="text-lg font-semibold mt-8 mb-3">Setup Guide</h2>
      <ol className="text-sm text-text-secondary space-y-3 ml-4 list-decimal">
        <li>
          <strong>Get your Webhook URL</strong>
          <p className="mt-1">Go to <strong>Settings → Webhook URL</strong> in LeadFlowX and copy your unique URL.</p>
        </li>
        <li>
          <strong>Create a Zap</strong>
          <p className="mt-1">Log in to Zapier and create a new Zap. Choose your trigger app (e.g., Facebook Lead Ads, Google Forms).</p>
        </li>
        <li>
          <strong>Add Webhooks by Zapier</strong>
          <p className="mt-1">Add <strong>Webhooks by Zapier</strong> as the action. Choose <strong>POST</strong> as the event type.</p>
        </li>
        <li>
          <strong>Configure the Webhook</strong>
          <CodeBlock title="Zapier Webhook Settings">{`URL: https://leadflowx-neon.vercel.app/api/webhook/YOUR_TOKEN
Payload Type: JSON
Data: Map your fields to LeadFlowX format`}</CodeBlock>
        </li>
        <li>
          <strong>Map Your Fields</strong>
          <p className="mt-1">Map trigger data to LeadFlowX fields. Required: <code className="bg-bg-deep px-1 rounded">email</code>.</p>
        </li>
        <li>
          <strong>Test and Publish</strong>
          <p className="mt-1">Test the Zap, verify the lead appears in LeadFlowX, then turn it on.</p>
        </li>
      </ol>

      <h2 className="text-lg font-semibold mt-8 mb-3">Field Mapping</h2>
      <ParamTable params={[
        { name: "email", type: "string", required: true, desc: "Lead email address" },
        { name: "name", type: "string", desc: "Full name (map from first + last if needed)" },
        { name: "company", type: "string", desc: "Company name" },
        { name: "phone", type: "string", desc: "Phone number" },
        { name: "source", type: "string", desc: "Set to FACEBOOK_ADS, WEB_FORM, etc." },
      ]} />

      <Callout type="tip">
        <p className="font-semibold">Pro Tip</p>
        <p className="mt-1">Use Zapier built-in formatters to clean data before sending. For example, capitalize names, validate emails, or format phone numbers.</p>
      </Callout>
    </>
  );
}

function Twitter() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-2">X / Twitter Automation</h1>
      <p className="text-text-secondary mb-6">Turn X (formerly Twitter) into a lead source: import followers, capture people talking about your keywords, send direct messages, and monitor for new prospects automatically.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Connect Your Account</h2>
      <p className="text-sm text-text-secondary mb-2">Go to <strong>Connected Accounts</strong> and connect your X (Twitter) account. Once it&apos;s connected, open <strong>Workflows → Twitter Automation</strong> to use the tools below.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Import Followers</h2>
      <p className="text-sm text-text-secondary mb-2">Pull your most recent followers straight into your pipeline as new leads with one click. Anyone you already have is skipped, so you won&apos;t get duplicates.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Capture from Search</h2>
      <p className="text-sm text-text-secondary mb-2">Enter a search — a hashtag, a phrase, or a combination — and LeadFlowX turns the people posting about it into leads. Use specific terms for higher-quality prospects.</p>
      <CodeBlock title="Example searches">{`#SaaS OR "looking for a CRM"
"recommend a" (CRM OR "sales tool")
#startup hiring`}</CodeBlock>

      <h2 className="text-lg font-semibold mt-8 mb-3">Send a Direct Message</h2>
      <p className="text-sm text-text-secondary mb-2">Reach out to a prospect one-to-one: enter their handle and your message, and send it without leaving LeadFlowX. To send DMs automatically as part of a sequence, add a <strong>Send Twitter DM</strong> step in a <Link href="/docs/workflows" className="text-primary-light underline">workflow</Link>.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Automated Monitoring</h2>
      <p className="text-sm text-text-secondary mb-2">Let LeadFlowX watch X for you. Add the search terms you care about and, if you like, track @-mentions of your account. Every 15 minutes it scans for matches and adds new people as leads.</p>
      <ul className="text-sm text-text-secondary space-y-1.5 ml-4 list-disc">
        <li>Track up to 20 search terms</li>
        <li>Optionally include @-mentions of your account</li>
        <li>Set how many results to pull per term (10–100)</li>
        <li>Turn monitoring on or off any time, or click <strong>Run now</strong> to check immediately</li>
      </ul>

      <h2 className="text-lg font-semibold mt-8 mb-3">Best Practices</h2>
      <ul className="text-sm text-text-secondary space-y-2 ml-4 list-disc">
        <li><strong>Be specific</strong> — &quot;looking for CRM software&quot; finds better leads than just &quot;CRM&quot;.</li>
        <li><strong>Watch competitors</strong> — track mentions of competing products to find people ready to switch.</li>
        <li><strong>Follow industry terms</strong> — monitor the hashtags your customers already use.</li>
      </ul>

      <Callout type="info">
        <p className="font-semibold">What happens to captured leads</p>
        <p className="mt-1">Leads from X land in your pipeline like any other lead and are automatically queued for AI enrichment and intent scoring.</p>
      </Callout>
    </>
  );
}

function LeadCapture() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-2">Lead Capture</h1>
      <p className="text-text-secondary mb-6">Share a link, print a QR code, or embed a form on your site. Every submission becomes a lead in your pipeline and is automatically queued for AI enrichment.</p>

      <p className="text-sm text-text-secondary mb-2">Open <strong>Lead Capture</strong> in the sidebar. You&apos;ll find a few ways to collect leads. Three of them — a link, a QR code, and an embedded form — all point to your organization&apos;s public capture page.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Shareable link</h2>
      <p className="text-sm text-text-secondary mb-2">Your capture page has a public URL that looks like:</p>
      <CodeBlock>https://leadflowx-neon.vercel.app/c/your-org-id</CodeBlock>
      <p className="text-sm text-text-secondary mb-2">Click <strong>Copy link</strong> and drop it wherever your audience already is — a link-in-bio profile, an email signature, or a direct message. Anyone who opens it sees a simple form; a submission creates a lead instantly.</p>
      <Callout type="tip">The link is safe to share publicly. It only accepts new lead submissions — it never exposes your existing leads or account data.</Callout>

      <h2 className="text-lg font-semibold mt-8 mb-3">QR code</h2>
      <p className="text-sm text-text-secondary mb-2">The same page is available as a QR code, ready for print. Use <strong>Download PNG</strong> for slides and flyers, or <strong>Download SVG</strong> for large-format print that needs to stay sharp at any size.</p>
      <ul className="text-sm text-text-secondary space-y-1.5 ml-4 list-disc">
        <li>Add it to event booths, business cards, or packaging</li>
        <li>Scanning it opens your capture page on the visitor&apos;s phone</li>
      </ul>

      <h2 className="text-lg font-semibold mt-8 mb-3">Embed on your website</h2>
      <p className="text-sm text-text-secondary mb-2">To add a capture form directly to your own site, copy the embed snippet and paste it just before the closing <code className="bg-bg-deep px-1 rounded">&lt;/body&gt;</code> tag:</p>
      <CodeBlock title="HTML">{`<script src="https://leadflowx-neon.vercel.app/embed.js" data-org="your-org-id" async></script>`}</CodeBlock>
      <p className="text-sm text-text-secondary mb-2">This adds a floating capture button to your pages. Visitors submit without leaving your site, and their details flow straight into your pipeline.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Import from a spreadsheet</h2>
      <p className="text-sm text-text-secondary mb-2">Already have a list of leads? Bring them in from a CSV or Excel file. Click <strong>New Lead</strong> in the top bar, choose <strong>Import from CSV or Excel</strong>, and pick your file (up to 10 MB).</p>
      <ul className="text-sm text-text-secondary space-y-1.5 ml-4 list-disc">
        <li>LeadFlowX reads your column headers and matches them to lead fields for you. You can adjust any match by hand, or skip columns you don&apos;t need.</li>
        <li><strong>Email</strong> and <strong>Full Name</strong> are required; everything else — phone, company, job title, location, website, and more — is optional.</li>
        <li>Review the preview of the first few rows, then start the import.</li>
      </ul>
      <p className="text-sm text-text-secondary mt-2 mb-2">When it finishes, you&apos;ll see a summary of what happened to each row:</p>
      <ul className="text-sm text-text-secondary space-y-1.5 ml-4 list-disc">
        <li><strong>Imported</strong> — brand-new leads added to your pipeline.</li>
        <li><strong>Enriched</strong> — leads that already existed (matched by email) and gained new details from your file.</li>
        <li><strong>Skipped</strong> — rows that matched an existing lead but added nothing new.</li>
        <li><strong>Failed</strong> or <strong>Invalid</strong> — rows that couldn&apos;t be read or were missing a required field.</li>
      </ul>
      <Callout type="info">Imports count toward your monthly lead limit. If a large file would take you over your plan&apos;s limit, the extra rows aren&apos;t added — watch your notifications for a heads-up when that happens.</Callout>

      <h2 className="text-lg font-semibold mt-8 mb-3">What happens to a captured lead</h2>
      <p className="text-sm text-text-secondary mb-2">Every capture — link, QR, or embed — follows the same path:</p>
      <ol className="text-sm text-text-secondary space-y-1.5 ml-4 list-decimal">
        <li>The lead is created in your pipeline at the <code className="bg-bg-deep px-1.5 py-0.5 rounded text-xs">Inbound</code> stage.</li>
        <li>It&apos;s queued for AI enrichment and intent scoring automatically.</li>
        <li>Duplicate submissions from the same email are merged, so you won&apos;t get repeat leads.</li>
      </ol>
      <Callout type="info">
        <p>Want to connect other sources too? See the <Link href="/docs/webhooks" className="text-primary-light underline">Webhooks Guide</Link> for sending leads from Make.com, Zapier, or custom forms.</p>
      </Callout>
    </>
  );
}

function Booking() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-2">Scheduling &amp; Booking</h1>
      <p className="text-text-secondary mb-6">Give prospects a booking page where they pick a time that works for both of you. Every booking becomes a lead in your pipeline, and meetings can sync straight to your calendar.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Set up your booking page</h2>
      <p className="text-sm text-text-secondary mb-2">Open <strong>Scheduling</strong> in the sidebar and click <strong>Booking page settings</strong>. From there you can set:</p>
      <ul className="text-sm text-text-secondary space-y-1.5 ml-4 list-disc">
        <li><strong>Title, link, and description</strong> — what visitors see at the top of your page</li>
        <li><strong>Meeting length</strong> — anywhere from 5 minutes to 8 hours</li>
        <li><strong>Buffer between meetings</strong> — automatic breathing room so bookings never sit back-to-back</li>
        <li><strong>Meeting type</strong> — a video call, in person (add an address), or phone (add a number)</li>
        <li><strong>Weekly availability</strong> — add one or more time ranges to each day; days with no range show as unavailable</li>
        <li><strong>Accept new bookings</strong> — turn your page on or off any time</li>
      </ul>
      <p className="text-sm text-text-secondary mt-2 mb-2">Click <strong>Save booking settings</strong> when you&apos;re done. Your availability is interpreted in your account&apos;s timezone, shown above the schedule.</p>
      <Callout type="tip">Connect Google Calendar in <strong>Connected Accounts</strong> to automatically add a Google Meet link to video meetings and to block times when you&apos;re already busy.</Callout>

      <h2 className="text-lg font-semibold mt-8 mb-3">Share your link</h2>
      <p className="text-sm text-text-secondary mb-2">Your booking page has its own public web address:</p>
      <CodeBlock>https://leadflowx-neon.vercel.app/book/your-name</CodeBlock>
      <p className="text-sm text-text-secondary mb-2">Use <strong>Copy link</strong> to grab it, or <strong>Preview</strong> to see exactly what visitors see. Drop the link in your email signature, your social bio, or a message to a prospect.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">What a visitor does</h2>
      <ol className="text-sm text-text-secondary space-y-1.5 ml-4 list-decimal">
        <li>Picks an available date on the calendar.</li>
        <li>Chooses an open time — shown in their own timezone, so there&apos;s no math to do.</li>
        <li>Enters their email (name and a short note are optional) and confirms.</li>
      </ol>
      <p className="text-sm text-text-secondary mt-2 mb-2">They get a confirmation email right away, along with an <strong>Add to calendar</strong> option.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">What happens after a booking</h2>
      <ul className="text-sm text-text-secondary space-y-1.5 ml-4 list-disc">
        <li>A lead is created in your pipeline (or matched to an existing one by email) and queued for AI enrichment.</li>
        <li>The visitor gets a confirmation email, sent through your <Link href="/docs/email-setup" className="text-primary-light underline">connected email account</Link>.</li>
        <li>You get an in-app notification about the new booking.</li>
        <li>If your Google Calendar is connected, the meeting is added to it — with a Google Meet link for video calls.</li>
        <li>A <code className="bg-bg-deep px-1 rounded">meeting.booked</code> event is sent to any <Link href="/docs/webhooks" className="text-primary-light underline">webhooks or integrations</Link> you have set up.</li>
      </ul>

      <h2 className="text-lg font-semibold mt-8 mb-3">Manage your meetings</h2>
      <p className="text-sm text-text-secondary mb-2">The <strong>Scheduling</strong> page lists every meeting. Filter by <strong>Upcoming</strong>, <strong>Past</strong>, or <strong>Cancelled</strong>, filter by source, and search by name or email. On any meeting you can email the guest, add it to your calendar, <strong>reschedule</strong>, or <strong>cancel</strong> — the guest is notified automatically either way.</p>
      <p className="text-sm text-text-secondary mb-2">To book someone yourself, click <strong>New meeting</strong> and choose an existing lead or add a new person, then set the time, length, and type.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Let guests manage their own booking</h2>
      <p className="text-sm text-text-secondary mb-2">Every confirmation email includes a link where the guest can reschedule or cancel on their own. They can also look up a booking any time using the booking code and email from that message.</p>

      <Callout type="info">
        <p className="font-semibold">Good to know</p>
        <ul className="mt-1 space-y-1 list-disc ml-4">
          <li>Each guest can hold one upcoming booking at a time — they cancel it before booking another.</li>
          <li>Bookings on your public page are always free. Meetings you create yourself with <strong>New meeting</strong> use <Link href="/docs/credits" className="text-primary-light underline">credits</Link> only after your trial or subscription has ended.</li>
        </ul>
      </Callout>
    </>
  );
}

function AiProviders() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-2">Bring Your Own AI</h1>
      <p className="text-text-secondary mb-6">LeadFlowX can run on the built-in AI or on your own AI account. Connect a provider and API key when you want full control over which model powers your enrichment, scoring, and outreach.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Where to find it</h2>
      <p className="text-sm text-text-secondary mb-2">Open <strong>AI Agents</strong> in the sidebar. In the top-right corner you&apos;ll see a small chip that shows your current AI setup:</p>
      <ul className="text-sm text-text-secondary space-y-1.5 ml-4 list-disc">
        <li><strong>Set up AI</strong> — nothing is connected yet</li>
        <li><strong>Powered by [provider]</strong> — your own provider is active</li>
        <li><strong>AI: Platform</strong> — you&apos;re using the built-in AI</li>
      </ul>
      <p className="text-sm text-text-secondary mt-2 mb-2">Click the chip to open the <strong>AI Engine</strong> page, where everything below lives.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Choose how your AI runs</h2>
      <p className="text-sm text-text-secondary mb-2">On the AI Engine page you pick one of four modes:</p>
      <ul className="text-sm text-text-secondary space-y-1.5 ml-4 list-disc">
        <li><strong>Built-in AI</strong> — let the platform handle everything, no setup needed</li>
        <li><strong>Your AI only</strong> — use just your connected provider</li>
        <li><strong>Your AI, with built-in backup</strong> — your provider first, the built-in AI if it&apos;s ever unavailable</li>
        <li><strong>Built-in AI, with your backup</strong> — the built-in AI first, your provider as the fallback</li>
      </ul>
      <Callout type="info">The built-in AI is available if it has been enabled for your workspace. If it isn&apos;t, connect your own provider below to turn on AI features.</Callout>

      <h2 className="text-lg font-semibold mt-8 mb-3">Connect your own provider</h2>
      <p className="text-sm text-text-secondary mb-2">Pick your provider — LeadFlowX supports:</p>
      <ul className="text-sm text-text-secondary space-y-1.5 ml-4 list-disc">
        <li>OpenAI</li>
        <li>Anthropic</li>
        <li>Google Gemini</li>
        <li>Cohere</li>
        <li>Mistral</li>
        <li>Azure OpenAI</li>
        <li>Custom — any OpenAI-compatible endpoint</li>
      </ul>
      <p className="text-sm text-text-secondary mt-4 mb-2">Then fill in the details:</p>
      <ParamTable params={[
        { name: "Nickname", type: "optional", desc: "A label so you can recognize this provider later." },
        { name: "Model", type: "text", required: true, desc: "The model name from your provider — for example gpt-4o-mini, claude-sonnet-4-5, or gemini-2.0-flash." },
        { name: "API key", type: "secret", required: true, desc: "Your provider's key. It's stored encrypted and never shown again — you'll only see the last few characters, with a Replace option to swap it later." },
        { name: "Endpoint URL", type: "Custom & Azure only", desc: "The web address of your endpoint. Azure also asks for a Deployment name and, optionally, an API version." },
      ]} />
      <p className="text-sm text-text-secondary mt-2 mb-2">You can optionally fine-tune the <strong>temperature</strong>, <strong>max tokens</strong>, and <strong>reasoning level</strong> to match how you want the AI to respond.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Test and activate</h2>
      <p className="text-sm text-text-secondary mb-2">Click <strong>Test my AI</strong> to send a quick live request — you&apos;ll see whether it worked, how fast it responded, and a sample reply. Saving a provider switches it on automatically. You can store several providers and switch the active one with <strong>Use</strong>; only one is active at a time, and you can edit or delete any of them.</p>

      <Callout type="info">
        <ul className="space-y-1.5 ml-4 list-disc">
          <li>Only an <strong>Owner</strong> or <strong>Admin</strong> can add, edit, or switch AI providers. Everyone else sees the setup as read-only.</li>
          <li>Your choice applies to the whole workspace — <Link href="/docs/ai-agents" className="text-primary-light underline">enrichment, intent scoring, and outreach drafting</Link> all use the active provider.</li>
        </ul>
      </Callout>
    </>
  );
}

function Credits() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-2">Credits &amp; Usage</h1>
      <p className="text-text-secondary mb-6">Credits cover your AI-powered and outreach actions once your plan or free trial has ended. While your plan or trial is still active, you can keep working without spending any.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">When credits are used</h2>
      <p className="text-sm text-text-secondary mb-2">Credits are only charged after your access lapses:</p>
      <ul className="text-sm text-text-secondary space-y-1.5 ml-4 list-disc">
        <li>On a <strong>paid plan</strong>, your actions are covered until your billing period ends.</li>
        <li>On the <strong>free plan</strong>, your actions are covered during your 7-day trial. After it ends, further actions draw from your credit balance.</li>
      </ul>
      <Callout type="tip">The simplest way to keep working without touching credits is to keep an active plan or trial — it covers the actions below automatically.</Callout>

      <h2 className="text-lg font-semibold mt-8 mb-3">What uses credits</h2>
      <p className="text-sm text-text-secondary mb-2">Credits apply to the actions that do real work on your leads, including:</p>
      <ul className="text-sm text-text-secondary space-y-1.5 ml-4 list-disc">
        <li>Adding a lead, or importing leads in bulk</li>
        <li>Sending an outreach email</li>
        <li>AI enrichment, intent scoring, and email drafting</li>
        <li>Booking a meeting</li>
      </ul>
      <p className="text-sm text-text-secondary mt-2 mb-2">You&apos;ll find the current cost of each action, along with your live balance, on the <Link href="/subscription" className="text-primary-light underline">Subscription &amp; Billing</Link> page.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Topping up</h2>
      <p className="text-sm text-text-secondary mb-2">On the free plan you can add credits by watching a short ad from the Subscription page — each one tops up your balance, up to a daily limit. Credits can&apos;t be bought directly; upgrading your plan raises your limits and keeps your actions covered instead.</p>

      <Callout type="info">
        <p>Credits belong to your whole organization, not to individual members — everyone on the team draws from the same shared balance. New organizations start with an empty balance, so keeping an active plan or trial is the easiest way to stay productive.</p>
      </Callout>
    </>
  );
}

function Team() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-2">Team &amp; Sub-Accounts</h1>
      <p className="text-text-secondary mb-6">Invite people into your workspace, give each of them a role, and manage who can do what. Team features are part of Organization accounts.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Invite someone</h2>
      <p className="text-sm text-text-secondary mb-2">Open <strong>Team &amp; Sub-Accounts</strong> in the sidebar. If you&apos;re an Owner or Admin, click <strong>Invite</strong>, then:</p>
      <ol className="text-sm text-text-secondary space-y-1.5 ml-4 list-decimal">
        <li>Enter the person&apos;s email address.</li>
        <li>Choose a role for them.</li>
        <li>Click <strong>Send Invite</strong>.</li>
      </ol>
      <p className="text-sm text-text-secondary mt-2 mb-2">They&apos;ll get an email invitation that stays valid for 7 days. Until they accept, the invite shows as pending and you can <strong>Revoke</strong> it any time. When they accept, they join your workspace automatically.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Roles</h2>
      <p className="text-sm text-text-secondary mb-2">Every member has one of four roles, listed here from the most access to the least:</p>
      <ul className="text-sm text-text-secondary space-y-1.5 ml-4 list-disc">
        <li><strong>Owner</strong> — full control, including billing, the team, and transferring ownership.</li>
        <li><strong>Admin</strong> — manage the team, invites, and workspace settings.</li>
        <li><strong>Member</strong> — work day to day with leads and outreach.</li>
        <li><strong>Viewer</strong> — best for people who mainly need to follow progress.</li>
      </ul>
      <p className="text-sm text-text-secondary mt-2 mb-2">You can only assign or change roles <em>below</em> your own, and no one can change the Owner&apos;s role. To hand the workspace to someone else, an Owner uses <strong>Transfer ownership</strong> — you step down to Admin and they become the new Owner.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Seats and sub-accounts</h2>
      <p className="text-sm text-text-secondary mb-2">Each team member takes one seat — what the page name calls a sub-account. Your plan sets how many you get: the monthly Organization plan includes 3 and the yearly plan includes 10. When you reach the limit, upgrade your plan or remove a member to free up a seat.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Leaving a workspace</h2>
      <p className="text-sm text-text-secondary mb-2">If you joined someone else&apos;s workspace, you can leave it from this page at any time. An Owner can&apos;t leave their own workspace — transfer ownership first if you need to step away.</p>

      <Callout type="info">
        <p>Team, chat, and sub-accounts are Organization features. On an Individual account, the owner can switch to an Organization from this page to unlock them. Upgrading to an Organization is a one-way change.</p>
      </Callout>
    </>
  );
}

function TeamChat() {
  return (
    <>
      <h1 className="text-2xl font-bold mb-2">Team Chat</h1>
      <p className="text-text-secondary mb-6">A private space for your organization to talk in real time, right inside LeadFlowX. Everyone in your workspace shares one team room.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Open the chat</h2>
      <p className="text-sm text-text-secondary mb-2">Click <strong>Chat</strong> under Outreach in the sidebar. Anything you send is visible to everyone in your organization — and only to your organization.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Sending messages</h2>
      <ul className="text-sm text-text-secondary space-y-1.5 ml-4 list-disc">
        <li>Type a message and press <strong>Enter</strong> to send; use <strong>Shift + Enter</strong> for a new line.</li>
        <li>Add an emoji from the picker, or react to any message with a quick 👍, ❤️, or 🎉.</li>
        <li><strong>Reply</strong> to a message to quote it, <strong>copy</strong> its text, or <strong>delete</strong> your own messages. Owners and Admins can delete anyone&apos;s message, and a deleted message is replaced by a small placeholder.</li>
      </ul>

      <h2 className="text-lg font-semibold mt-8 mb-3">Knowing who has seen what</h2>
      <p className="text-sm text-text-secondary mb-2">A message you send shows a check mark, and a second check once teammates have seen it, along with a <strong>Seen by</strong> count. New messages you haven&apos;t read yet show as a badge on the Chat link, so you always know when something is waiting.</p>

      <h2 className="text-lg font-semibold mt-8 mb-3">Sharing files</h2>
      <p className="text-sm text-text-secondary mb-2">Alongside text you can share images, videos, voice notes, and documents in chat. File sharing depends on file storage being enabled for your workspace; if it isn&apos;t available, you&apos;ll still have full text chat.</p>

      <Callout type="info">Team Chat is an Organization feature — Individual accounts don&apos;t see it. To turn it on, an owner can switch to an Organization from the <Link href="/docs/team" className="text-primary-light underline">Team &amp; Sub-Accounts</Link> page.</Callout>
    </>
  );
}

// ─── Page Router ───────────────────────────────────────────────────────────────

const pages: Record<string, () => React.JSX.Element> = {
  "getting-started": GettingStarted,
  "lead-capture": LeadCapture,
  "webhooks": Webhooks,
  "workflows": Workflows,
  "make-com": MakeCom,
  "zapier": Zapier,
  "twitter": Twitter,
  "email-setup": EmailSetup,
  "ai-agents": AIAgents,
  "ai-providers": AiProviders,
  "pipeline": Pipeline,
  "booking": Booking,
  "team": Team,
  "team-chat": TeamChat,
  "credits": Credits,
  "api-reference": ApiReference,
  "api-leads": ApiLeads,
  "api-webhooks": ApiWebhooks,
  "api-email": ApiEmail,
  "api-agents": ApiAgents,
  "api-queue": ApiQueue,
  "api-settings": ApiSettings,
  "faq": FAQ,
};

export default function DocsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const Component = pages[slug];

  if (!Component) {
    notFound();
  }

  const navItem = getNavForSlug(slug);

  return (
    <article>
      <Component />

      {/* Prev / Next navigation */}
      <PageNav currentSlug={slug} />
    </article>
  );
}

function PageNav({ currentSlug }: { currentSlug: string }) {
  const allItems = docsNav.flatMap((g) => g.items);
  const idx = allItems.findIndex((i) => i.slug === currentSlug);
  const prev = idx > 0 ? allItems[idx - 1] : null;
  const next = idx < allItems.length - 1 ? allItems[idx + 1] : null;

  return (
    <div className="flex items-center justify-between mt-12 pt-6 border-t border-border-subtle">
      {prev ? (
        <Link href={`/docs/${prev.slug}`} className="flex items-center gap-2 text-sm text-text-secondary hover:text-primary transition-colors">
          <span className="material-symbols-outlined text-base">arrow_back</span>
          {prev.title}
        </Link>
      ) : <div />}
      {next ? (
        <Link href={`/docs/${next.slug}`} className="flex items-center gap-2 text-sm text-text-secondary hover:text-primary transition-colors">
          {next.title}
          <span className="material-symbols-outlined text-base">arrow_forward</span>
        </Link>
      ) : <div />}
    </div>
  );
}
