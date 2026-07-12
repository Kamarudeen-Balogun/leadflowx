/**
 * Script to register the Telegram webhook with Telegram's API
 * Run with: node scripts/setup-telegram-webhook.mjs
 */

import 'dotenv/config';

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
// Use command line argument or environment variable or default to production URL
const APP_URL = process.argv[2] || process.env.NEXT_PUBLIC_APP_URL || 'https://leadflowx-neon.vercel.app';

async function setupTelegramWebhook() {
  if (!BOT_TOKEN) {
    console.error('❌ TELEGRAM_BOT_TOKEN not found in environment variables');
    process.exit(1);
  }

  const webhookUrl = `${APP_URL}/api/telegram/webhook`;
  
  console.log('🤖 Setting up Telegram webhook...');
  console.log(`   Webhook URL: ${webhookUrl}`);

  try {
    // Get bot info first
    const botInfoRes = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getMe`);
    const botInfo = await botInfoRes.json();
    
    if (!botInfo.ok) {
      console.error('❌ Failed to get bot info:', botInfo.description);
      process.exit(1);
    }
    
    console.log(`✅ Bot found: @${botInfo.result.username} (${botInfo.result.first_name})`);

    // Set the webhook
    const setWebhookRes = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/setWebhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: webhookUrl,
        allowed_updates: ['message'],
        drop_pending_updates: true,
      }),
    });

    const setWebhookResult = await setWebhookRes.json();

    if (!setWebhookResult.ok) {
      console.error('❌ Failed to set webhook:', setWebhookResult.description);
      process.exit(1);
    }

    console.log('✅ Webhook registered successfully!');
    console.log(`   Users can now start the bot at: https://t.me/${botInfo.result.username}`);

    // Verify webhook info
    const webhookInfoRes = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getWebhookInfo`);
    const webhookInfo = await webhookInfoRes.json();
    
    if (webhookInfo.ok) {
      console.log('\n📋 Webhook Info:');
      console.log(`   URL: ${webhookInfo.result.url}`);
      console.log(`   Pending updates: ${webhookInfo.result.pending_update_count || 0}`);
      if (webhookInfo.result.last_error_message) {
        console.log(`   ⚠️ Last error: ${webhookInfo.result.last_error_message}`);
      }
    }

  } catch (error) {
    console.error('❌ Error setting up webhook:', error);
    process.exit(1);
  }
}

setupTelegramWebhook();