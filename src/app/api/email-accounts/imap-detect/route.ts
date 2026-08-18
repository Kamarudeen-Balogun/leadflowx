export const runtime = 'nodejs';

import { NextRequest, NextResponse } from "next/server";
import * as net from "net";
import * as tls from "tls";
import { getAuthContext } from "@/lib/auth";

const KNOWN_IMAP: Record<string, { host: string; port: number }> = {
  "gmail.com": { host: "imap.gmail.com", port: 993 },
  "googlemail.com": { host: "imap.gmail.com", port: 993 },
  "outlook.com": { host: "outlook.office365.com", port: 993 },
  "hotmail.com": { host: "outlook.office365.com", port: 993 },
  "live.com": { host: "outlook.office365.com", port: 993 },
  "yahoo.com": { host: "imap.mail.yahoo.com", port: 993 },
  "ymail.com": { host: "imap.mail.yahoo.com", port: 993 },
  "icloud.com": { host: "imap.mail.me.com", port: 993 },
  "me.com": { host: "imap.mail.me.com", port: 993 },
  "mac.com": { host: "imap.mail.me.com", port: 993 },
  "aol.com": { host: "imap.aol.com", port: 993 },
  "zoho.com": { host: "imap.zoho.com", port: 993 },
  "protonmail.com": { host: "127.0.0.1", port: 1143 },
  "pm.me": { host: "127.0.0.1", port: 1143 },
  "fastmail.com": { host: "imap.fastmail.com", port: 993 },
  "gmx.com": { host: "imap.gmx.com", port: 993 },
  "gmx.net": { host: "imap.gmx.net", port: 993 },
  "mail.com": { host: "imap.mail.com", port: 993 },
};

function tryConnect(host: string, port: number, timeoutMs = 5000): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = tls.connect({ host, port, rejectUnauthorized: false, timeout: timeoutMs });
    let settled = false;
    socket.on("secureConnect", () => {
      settled = true;
      socket.destroy();
      resolve(true);
    });
    socket.on("error", () => {
      if (!settled) { settled = true; socket.destroy(); resolve(false); }
    });
    socket.on("timeout", () => {
      if (!settled) { settled = true; socket.destroy(); resolve(false); }
    });
  });
}

export async function POST(request: NextRequest) {
  // Require auth: this opens outbound TLS sockets to hosts derived from the
  // supplied email domain, so leaving it anonymous is a port-scan / SSRF probe
  // primitive. Gating it to logged-in users removes the anonymous vector.
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { email } = body;

  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "Valid email required" }, { status: 400 });
  }

  const domain = email.split("@")[1].toLowerCase();

  // 1. Check known providers
  const known = KNOWN_IMAP[domain];
  if (known) {
    const reachable = await tryConnect(known.host, known.port);
    return NextResponse.json({
      imapHost: known.host,
      imapPort: known.port,
      reachable,
      source: "known-provider",
    });
  }

  // 2. Try common IMAP host patterns
  const candidates = [
    { host: `imap.${domain}`, port: 993 },
    { host: `imap.${domain}`, port: 143 },
    { host: `mail.${domain}`, port: 993 },
    { host: `mail.${domain}`, port: 143 },
    { host: domain, port: 993 },
    { host: domain, port: 143 },
  ];

  for (const candidate of candidates) {
    const reachable = await tryConnect(candidate.host, candidate.port);
    if (reachable) {
      return NextResponse.json({
        imapHost: candidate.host,
        imapPort: candidate.port,
        reachable: true,
        source: "auto-detect",
      });
    }
  }

  return NextResponse.json({
    imapHost: `imap.${domain}`,
    imapPort: 993,
    reachable: false,
    source: "guess",
  });
}
