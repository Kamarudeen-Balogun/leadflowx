// SMTP Email Test Script
// Run: npx tsx test-smtp.ts
//
// Tests your SMTP configuration by sending a test email.
// Make sure you have configured an email account in Settings → Email Setup first.

import { prisma } from './src/lib/prisma';
import { sendEmail } from './src/lib/email-sender';

async function testSmtp() {
  console.log('\n📧 LeadFlowX SMTP Test\n');

  // Check for configured email accounts
  const accounts = await prisma.emailAccount.findMany({
    where: { isActive: true },
  });

  if (accounts.length === 0) {
    console.error('❌ No active email accounts found.');
    console.error('   Go to Settings → Email Setup and add an SMTP account first.');
    process.exit(1);
  }

  console.log(`✓ Found ${accounts.length} active email account(s):\n`);
  for (const acct of accounts) {
    console.log(`  • ${acct.email} (${acct.provider})`);
    console.log(`    Host: ${acct.smtpHost}:${acct.smtpPort}`);
    console.log(`    Daily limit: ${acct.emailsSentToday}/${acct.dailyLimit}`);
    console.log(`    Default: ${acct.isDefault ? 'Yes' : 'No'}\n`);
  }

  // Get recipient email
  const recipient = process.argv[2];
  if (!recipient || !recipient.includes('@')) {
    console.error('❌ Please provide a recipient email address:');
    console.error('   npx tsx test-smtp.ts your-email@example.com');
    process.exit(1);
  }

  console.log(`📤 Sending test email to: ${recipient}\n`);

  const defaultAccount = accounts.find(a => a.isDefault) || accounts[0];

  try {
    const result = await sendEmail({
      to: recipient,
      subject: 'LeadFlowX SMTP Test ✓',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #3B82F6;">LeadFlowX SMTP Test</h2>
          <p>This is a test email from your LeadFlowX instance.</p>
          <p>If you received this, your SMTP configuration is working correctly!</p>
          <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">
          <p style="font-size: 12px; color: #9ca3af;">
            Sent via: ${defaultAccount.email}<br>
            SMTP Host: ${defaultAccount.smtpHost}:${defaultAccount.smtpPort}<br>
            Time: ${new Date().toISOString()}
          </p>
        </div>
      `,
      accountId: defaultAccount.id,
    });

    if (result.success) {
      console.log('✅ Email sent successfully!');
      console.log(`   Message ID: ${result.messageId}`);
      console.log('\n Your SMTP configuration is working. You can now use email sequences.');
    } else {
      console.error('❌ Email send failed:');
      console.error(`   ${result.error}`);
      console.error('\n🔧 Troubleshooting:');
      console.error('   1. Check your SMTP credentials in Settings → Email Setup');
      console.error('   2. Verify your SMTP host and port are correct');
      console.error('   3. Check if your email provider requires app-specific passwords');
      console.error('   4. Review server logs for detailed error messages');
      process.exit(1);
    }
  } catch (error: any) {
    console.error('❌ Unexpected error:');
    console.error(`   ${error.message}`);
    console.error(error.stack);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

testSmtp().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
