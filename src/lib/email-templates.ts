interface EmailContext {
  leadName: string;
  companyName: string;
  senderName: string;
  senderTitle: string;
  aiContext?: string;
}

export function generateSequenceEmails(ctx: EmailContext) {
  return [
    {
      step: 1,
      subject: `Quick idea for ${ctx.companyName}`,
      body: buildEmail1(ctx),
      delayDays: 0,
    },
    {
      step: 2,
      subject: `Re: Quick idea for ${ctx.companyName}`,
      body: buildEmail2(ctx),
      delayDays: 2,
    },
    {
      step: 3,
      subject: `Last note from me`,
      body: buildEmail3(ctx),
      delayDays: 4,
    },
  ];
}

function wrapHTML(content: string, unsubscribeUrl?: string): string {
  const unsubscribeLink = unsubscribeUrl
    ? `<p style="margin:0;font-size:12px;color:#9ca3af;text-align:center;">
        Sent via LeadFlowX Autonomous CRM &middot;
        <a href="${unsubscribeUrl}" style="color:#9ca3af;text-decoration:underline;">Unsubscribe</a>
       </p>`
    : `<p style="margin:0;font-size:12px;color:#9ca3af;text-align:center;">Sent via LeadFlowX Autonomous CRM</p>`;

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>LeadFlowX</title>
</head>
<body style="margin:0;padding:0;background:#f4f4f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f7;padding:40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.06);">
          <tr>
            <td style="background:linear-gradient(135deg,#3B82F6,#8B5CF6);padding:24px 32px;">
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <span style="color:#ffffff;font-size:20px;font-weight:700;letter-spacing:-0.02em;">LeadFlowX</span>
                  </td>
                  <td align="right">
                    <span style="color:rgba(255,255,255,0.7);font-size:12px;">Autonomous CRM</span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              ${content}
            </td>
          </tr>
          <tr>
            <td style="padding:20px 32px;background:#f8f9fb;border-top:1px solid #e5e7eb;">
              ${unsubscribeLink}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildEmail1(ctx: EmailContext): string {
  return wrapHTML(`
    <p style="margin:0 0 16px;font-size:16px;color:#1f2937;">Hi ${ctx.leadName},</p>
    <p style="margin:0 0 16px;font-size:15px;color:#374151;line-height:1.6;">
      I came across ${ctx.companyName} and was impressed by what your team is building. I work with B2B companies
      to streamline their lead management and sales processes, and I think there might be a fit here.
    </p>
    <p style="margin:0 0 24px;font-size:15px;color:#374151;line-height:1.6;">
      We've helped similar companies reduce manual CRM work by up to 80% using AI-driven lead enrichment
      and automated qualification. Would you be open to a brief 15-minute call this week to explore if
      this could help ${ctx.companyName}?
    </p>
    <table cellpadding="0" cellspacing="0">
      <tr>
        <td style="background:linear-gradient(135deg,#3B82F6,#8B5CF6);border-radius:8px;">
          <a href="#" style="display:inline-block;padding:12px 24px;color:#ffffff;font-size:14px;font-weight:600;text-decoration:none;">
            Book a 15-min Call
          </a>
        </td>
      </tr>
    </table>
    <p style="margin:24px 0 0;font-size:14px;color:#6b7280;">
      Best regards,<br>
      <strong style="color:#1f2937;">${ctx.senderName}</strong><br>
      ${ctx.senderTitle}
    </p>
  `);
}

function buildEmail2(ctx: EmailContext): string {
  return wrapHTML(`
    <p style="margin:0 0 16px;font-size:16px;color:#1f2937;">Hi ${ctx.leadName},</p>
    <p style="margin:0 0 16px;font-size:15px;color:#374151;line-height:1.6;">
      I wanted to follow up on my earlier note. I know things get busy, so I'll keep this brief.
    </p>
    <p style="margin:0 0 16px;font-size:15px;color:#374151;line-height:1.6;">
      Since I reached out, we've been working with companies like yours to automate the most time-consuming
      parts of their sales pipeline. One recent client saw a 3x increase in qualified meetings within
      the first month.
    </p>
    <p style="margin:0 0 24px;font-size:15px;color:#374151;line-height:1.6;">
      I put together a short overview of how this could work for ${ctx.companyName} specifically.
      Happy to share it if you're interested.
    </p>
    <table cellpadding="0" cellspacing="0">
      <tr>
        <td style="background:#ffffff;border:2px solid #3B82F6;border-radius:8px;">
          <a href="#" style="display:inline-block;padding:10px 24px;color:#3B82F6;font-size:14px;font-weight:600;text-decoration:none;">
            See How It Works
          </a>
        </td>
      </tr>
    </table>
    <p style="margin:24px 0 0;font-size:14px;color:#6b7280;">
      Best,<br>
      <strong style="color:#1f2937;">${ctx.senderName}</strong><br>
      ${ctx.senderTitle}
    </p>
  `);
}

function buildEmail3(ctx: EmailContext): string {
  return wrapHTML(`
    <p style="margin:0 0 16px;font-size:16px;color:#1f2937;">Hi ${ctx.leadName},</p>
    <p style="margin:0 0 16px;font-size:15px;color:#374151;line-height:1.6;">
      I don't want to fill your inbox, so this will be my last note for now.
    </p>
    <p style="margin:0 0 16px;font-size:15px;color:#374151;line-height:1.6;">
      I completely understand if the timing isn't right. If things change down the road, I'd welcome
      the chance to reconnect. In the meantime, feel free to reach out anytime at this email.
    </p>
    <p style="margin:0 0 24px;font-size:15px;color:#374151;line-height:1.6;">
      I wish you and the team at ${ctx.companyName} all the best.
    </p>
    <p style="margin:0 0 0;font-size:14px;color:#6b7280;">
      Warm regards,<br>
      <strong style="color:#1f2937;">${ctx.senderName}</strong><br>
      ${ctx.senderTitle}
    </p>
    <p style="margin:16px 0 0;font-size:13px;color:#9ca3af;font-style:italic;">
      P.S. If there's a better time or someone else on your team I should speak with, just let me know.
    </p>
  `);
}
