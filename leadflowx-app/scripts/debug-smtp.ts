import { prisma } from '../src/lib/prisma';
import { decrypt } from '../src/lib/encryption';

async function debugSmtp() {
  const account = await prisma.emailAccount.findFirst({
    where: { isActive: true },
  });

  if (!account) {
    console.log('No active email account found');
    return;
  }

  console.log('\n=== Email Account Debug ===\n');
  console.log(`ID: ${account.id}`);
  console.log(`Email: ${account.email}`);
  console.log(`Provider: ${account.provider}`);
  console.log(`SMTP Host: ${account.smtpHost}`);
  console.log(`SMTP Port: ${account.smtpPort}`);
  console.log(`SMTP User: ${account.smtpUser || '(not set, will use email)'}`);
  console.log(`Active: ${account.isActive}`);
  console.log(`Default: ${account.isDefault}`);

  // Show password info (not the actual password)
  const decryptedPass = account.smtpPass ? decrypt(account.smtpPass) : "(not set)";
  console.log(`\nPassword length: ${decryptedPass.length}`);
  console.log(`Password has spaces: ${decryptedPass.includes(' ')}`);
  console.log(`Password preview: ${decryptedPass.slice(0, 4)}...${decryptedPass.slice(-4)}`);

  console.log('\n=== Expected Gmail Settings ===\n');
  console.log('Host: smtp.gmail.com');
  console.log('Port: 587');
  console.log('User: Should be full email (affiliatetoolspro@gmail.com)');
  console.log('Pass: 16-char app password (no spaces)');

  await prisma.$disconnect();
}

debugSmtp().catch(console.error);
