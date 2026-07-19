import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// ── App-User Marketing Unsubscribe ──────────────────────────────────────────────
// Distinct from /api/unsubscribe (which opts out lead *recipients* of outreach).
// This opts an app USER out of lifecycle/segment/digest email via the opaque
// token embedded in their List-Unsubscribe header and email footer.
//
//   GET  ?token=...  → link click in an email client → HTML confirmation page
//   POST ?token=...  → RFC 8058 one-click unsubscribe (no interaction)

async function optOut(token: string): Promise<boolean> {
  const user = await prisma.user.findUnique({
    where: { unsubscribeToken: token },
    select: { id: true, marketingOptOut: true },
  });
  if (!user) return false;

  if (!user.marketingOptOut) {
    await prisma.user.update({
      where: { id: user.id },
      data: { marketingOptOut: true },
    });
  }
  return true;
}

function page(title: string, message: string, status: number): NextResponse {
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${title}</title></head><body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#0F172A;color:#F8FAFC;margin:0;padding:0;"><div style="max-width:480px;margin:80px auto;padding:32px;text-align:center;"><h1 style="font-size:22px;font-weight:700;margin:0 0 12px;">${title}</h1><p style="font-size:14px;color:#94A3B8;line-height:1.6;margin:0;">${message}</p></div></body></html>`;
  return new NextResponse(html, {
    status,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token');
  if (!token) {
    return page('Invalid link', 'This unsubscribe link is missing its token.', 400);
  }

  const ok = await optOut(token);
  if (!ok) {
    return page('Link not recognized', 'This unsubscribe link is invalid or has expired.', 404);
  }

  return page(
    'You have been unsubscribed',
    "You'll no longer receive product tips and lifecycle emails from LeadFlowX. Account and security emails will still be sent. You can re-enable marketing email anytime in your settings.",
    200,
  );
}

export async function POST(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token');
  if (!token) {
    return NextResponse.json({ success: false, error: 'Missing token' }, { status: 400 });
  }

  const ok = await optOut(token);
  if (!ok) {
    return NextResponse.json({ success: false, error: 'Invalid token' }, { status: 404 });
  }

  return NextResponse.json({ success: true });
}
