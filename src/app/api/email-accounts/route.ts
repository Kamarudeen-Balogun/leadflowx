export const runtime = 'nodejs';

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth";
import { encrypt, decrypt } from "@/lib/encryption";

export async function GET() {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const accounts = await prisma.emailAccount.findMany({
    where: { organizationId: auth.organizationId },
    orderBy: { createdAt: "desc" },
  });
  return NextResponse.json(accounts.map((a: any) => ({
    ...a,
    smtpPass: a.smtpPass ? "••••••" : null,
    imapPass: a.imapPass ? "••••••" : null,
    smtpUser: a.smtpUser || a.email,
    imapUser: a.imapUser || a.email,
  })));
}

export async function POST(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { email, provider, smtpHost, smtpPort, smtpUser, smtpPass, imapHost, imapPort, imapUser, imapPass, isDefault } = body;

  if (!email) return NextResponse.json({ error: "email is required" }, { status: 400 });
  if (!smtpPass) return NextResponse.json({ error: "password is required" }, { status: 400 });

  const existing = await prisma.emailAccount.findFirst({ where: { email, organizationId: auth.organizationId } });
  if (existing) return NextResponse.json({ error: "Email account already exists" }, { status: 409 });

  // Enforce plan email account limit
  const org = await prisma.organization.findUnique({
    where: { id: auth.organizationId },
    select: { maxEmailAccounts: true },
  });
  if (org) {
    const accountCount = await prisma.emailAccount.count({
      where: { organizationId: auth.organizationId },
    });
    if (accountCount >= org.maxEmailAccounts) {
      return NextResponse.json(
        { error: `Email account limit reached (${org.maxEmailAccounts}). Upgrade your plan for more.` },
        { status: 403 },
      );
    }
  }

  // Encrypt password before storing (strip spaces from app passwords)
  const encryptedPass = encrypt(smtpPass.replace(/\s+/g, ''));

  const account = await prisma.emailAccount.create({
    data: {
      email,
      provider: provider || "smtp",
      smtpHost: smtpHost || getDefaultHost(provider),
      smtpPort: smtpPort || getDefaultPort(provider),
      smtpUser: smtpUser || email,
      smtpPass: encryptedPass,
      imapHost: imapHost || getDefaultImapHost(provider),
      imapPort: imapPort || getDefaultImapPort(provider),
      imapUser: imapUser || email,
      imapPass: imapPass ? encrypt(imapPass.replace(/\s+/g, '')) : encryptedPass,
      isDefault: isDefault || false,
      organizationId: auth.organizationId,
    },
  });

  return NextResponse.json({ ...account, smtpPass: "••••••", imapPass: "••••••" }, { status: 201 });
}

export async function PUT(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json();
  const { id, email, provider, smtpHost, smtpPort, smtpUser, smtpPass, imapHost, imapPort, imapUser, imapPass, isActive, isDefault, dailyLimit } = body;

  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

  // Verify the account belongs to this org
  const existing = await prisma.emailAccount.findFirst({ where: { id, organizationId: auth.organizationId } });
  if (!existing) return NextResponse.json({ error: "Email account not found" }, { status: 404 });

  if (email) {
    const duplicate = await prisma.emailAccount.findFirst({ where: { email, organizationId: auth.organizationId } });
    if (duplicate && duplicate.id !== id) {
      return NextResponse.json({ error: "Email account already exists" }, { status: 409 });
    }
  }

  const encryptedPass = smtpPass ? encrypt(smtpPass.replace(/\s+/g, '')) : undefined;
  const encryptedImapPass = imapPass ? encrypt(imapPass.replace(/\s+/g, '')) : undefined;

  const account = await prisma.emailAccount.update({
    where: { id },
    data: {
      ...(email && { email }),
      ...(provider && { provider }),
      ...(smtpHost && { smtpHost }),
      ...(smtpPort && { smtpPort }),
      ...(smtpUser !== undefined && { smtpUser }),
      ...(encryptedPass && { smtpPass: encryptedPass }),
      ...(imapHost && { imapHost }),
      ...(imapPort && { imapPort }),
      ...(imapUser !== undefined && { imapUser }),
      ...(encryptedImapPass && { imapPass: encryptedImapPass }),
      ...(isActive !== undefined && { isActive }),
      ...(isDefault !== undefined && { isDefault }),
      ...(dailyLimit !== undefined && { dailyLimit }),
    },
  });

  return NextResponse.json({ ...account, smtpPass: "••••••", imapPass: "••••••" });
}

export async function DELETE(request: NextRequest) {
  const auth = await getAuthContext();
  if (!auth) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id is required" }, { status: 400 });

  await prisma.emailAccount.deleteMany({ where: { id, organizationId: auth.organizationId } });
  return NextResponse.json({ deleted: true });
}

// Helper to get decrypted password for sending emails
export async function getEmailCredentials(accountId: string) {
  const account = await prisma.emailAccount.findUnique({ where: { id: accountId } });
  if (!account || !account.smtpPass) return null;

  return {
    email: account.email,
    host: account.smtpHost!,
    port: account.smtpPort!,
    user: account.smtpUser || account.email,
    pass: decrypt(account.smtpPass),
  };
}

function getDefaultHost(provider: string): string {
  const hosts: Record<string, string> = {
    gmail: "smtp.gmail.com",
    outlook: "smtp-mail.outlook.com",
    yahoo: "smtp.mail.yahoo.com",
  };
  return hosts[provider?.toLowerCase()] || "smtp.gmail.com";
}

function getDefaultPort(provider: string): number {
  const ports: Record<string, number> = {
    gmail: 587,
    outlook: 587,
    yahoo: 587,
  };
  return ports[provider?.toLowerCase()] || 587;
}

function getDefaultImapHost(provider: string): string {
  const hosts: Record<string, string> = {
    gmail: "imap.gmail.com",
    outlook: "outlook.office365.com",
    yahoo: "imap.mail.yahoo.com",
  };
  return hosts[provider?.toLowerCase()] || "imap.gmail.com";
}

function getDefaultImapPort(provider: string): number {
  return 993;
}
