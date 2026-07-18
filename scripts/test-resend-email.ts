/**
 * Test script to verify Resend email sending is working
 * Run with: npx tsx scripts/test-resend-email.ts
 */

import { config } from 'dotenv';
config({ path: '.env' });

import { Resend } from 'resend';

const TEST_EMAIL = 'balogunkamarudeen.a@gmail.com';

async function testResendEmail() {
  console.log('🔍 Testing Resend email configuration...\n');

  // Check environment variables
  const apiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const emailAssetsUrl = process.env.EMAIL_ASSETS_URL || 'https://leadflowx-neon.vercel.app';

  console.log('📋 Configuration:');
  console.log(`   RESEND_API_KEY: ${apiKey ? '✅ Set (' + apiKey.substring(0, 10) + '...)' : '❌ Not set'}`);
  console.log(`   RESEND_FROM_EMAIL: ${fromEmail || '❌ Not set (will use default)'}`);
  console.log(`   APP_URL: ${appUrl}`);
  console.log('');

  if (!apiKey) {
    console.error('❌ RESEND_API_KEY is not set. Cannot send test email.');
    process.exit(1);
  }

  // Initialize Resend
  const resend = new Resend(apiKey);
  const senderEmail = fromEmail || process.env.RESEND_FROM_EMAIL || 'noreply@codeflowx.dev';
  const senderName = 'Kamaruden, CEO @LeadFlowX';

  // Generate a test verification code
  const testCode = String(100000 + Math.floor(Math.random() * 900000));

  console.log(`📧 Sending test email to: ${TEST_EMAIL}`);
  console.log(`   From: ${senderName} <${senderEmail}>`);
  console.log(`   Test code: ${testCode}`);
  console.log('');

  try {
    const { data, error } = await resend.emails.send({
      from: `${senderName} <${senderEmail}>`,
      to: [TEST_EMAIL],
      subject: '🧪 LeadFlowX Email Test - Verification Code',
      html: `
        <!DOCTYPE html>
        <html lang="en">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>Email Test</title>
          <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
        </head>
        <body style="font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #0F172A; color: #F8FAFC; margin: 0; padding: 0;">
          <table width="100%" cellpadding="0" cellspacing="0" style="max-width: 520px; margin: 0 auto; padding: 24px;">
            <!-- Header -->
            <tr>
              <td style="text-align: center; padding-bottom: 32px;">
                <table cellpadding="0" cellspacing="0" style="display: inline-block;">
                  <tr>
                    <td style="padding-right: 12px;">
                      <img src="${emailAssetsUrl}/logo.svg" alt="LeadFlowX" style="width: 40px; height: 40px; display: inline-block; vertical-align: middle;" />
                    </td>
                    <td style="vertical-align: middle;">
                      <span style="font-size: 20px; font-weight: 700; color: #F8FAFC; letter-spacing: -0.5px;">LeadFlowX</span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            
            <!-- Content -->
            <tr>
              <td>
                <h1 style="font-size: 24px; font-weight: 700; margin: 0 0 8px; text-align: center;">
                  🧪 Email Test Successful!
                </h1>
                <p style="font-size: 14px; color: #94A3B8; text-align: center; margin: 0 0 24px;">
                  Your Resend integration is working correctly.
                </p>
                
                <table width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="background: linear-gradient(135deg, #1E293B, #334155); border: 1px solid rgba(59, 130, 246, 0.3); border-radius: 12px; padding: 24px; text-align: center; margin: 24px 0;">
                      <p style="font-size: 12px; color: #94A3B8; margin: 0 0 8px; text-transform: uppercase; letter-spacing: 1px;">
                        Your test verification code
                      </p>
                      <p style="font-size: 36px; font-weight: 700; letter-spacing: 8px; margin: 0; color: #3B82F6;">
                        ${testCode}
                      </p>
                    </td>
                  </tr>
                </table>
                
                <p style="font-size: 13px; color: #64748B; text-align: center; margin: 24px 0 0;">
                  This is a test email sent from the LeadFlowX email test script.
                  <br />If you received this, your Resend integration is working! 🎉
                </p>
              </td>
            </tr>
            
            <!-- Footer -->
            <tr>
              <td style="padding-top: 32px; border-top: 1px solid rgba(255,255,255,0.1); margin-top: 32px;">
                <p style="font-size: 12px; color: #64748B; text-align: center; margin: 0;">
                  © 2026 LeadFlowX. AI-Powered B2B CRM.
                </p>
                <p style="font-size: 11px; color: #475569; text-align: center; margin: 8px 0 0;">
                  Sent by Kamaruden from LeadFlowX
                </p>
              </td>
            </tr>
          </table>
        </body>
        </html>
      `,
      text: `🧪 Email Test Successful!\n\nYour Resend integration is working correctly.\n\nYour test verification code is: ${testCode}\n\nThis is a test email sent from the LeadFlowX email test script.`,
    });

    if (error) {
      console.error('❌ Error sending email:', error);
      process.exit(1);
    }

    console.log('✅ Email sent successfully!');
    console.log(`   Email ID: ${data?.id}`);
    console.log('');
    console.log('📬 Check your inbox (and spam folder) for the test email.');
    console.log('   The email should have a dark theme with the LeadFlowX logo.');
    console.log('');
    console.log('✨ Resend integration is working correctly!');
    
  } catch (err: any) {
    console.error('❌ Failed to send email:', err.message);
    process.exit(1);
  }
}

testResendEmail();