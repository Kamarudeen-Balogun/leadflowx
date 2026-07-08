// Add webhook secrets to existing users
const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');
require('dotenv').config();

const prisma = new PrismaClient();

function generateWebhookSecret() {
  return crypto.randomBytes(32).toString('hex');
}

async function addWebhookSecrets() {
  console.log('Adding webhook secrets to existing users...');
  
  const users = await prisma.user.findMany({
    select: { id: true, email: true, organizationId: true }
  });
  
  console.log(`Found ${users.length} users`);
  
  for (const user of users) {
    console.log(`Processing user: ${user.email} (${user.id})`);
    
    // Check if webhook secret already exists
    const existingSecret = await prisma.appSettings.findFirst({
      where: { 
        key: 'webhookSecret',
        organizationId: user.organizationId
      }
    });
    
    if (existingSecret) {
      console.log(`  Webhook secret already exists: ${existingSecret.value}`);
      continue;
    }
    
    // Create webhook secret
    const webhookSecret = generateWebhookSecret();
    await prisma.appSettings.upsert({
      where: { key_organizationId: { key: 'webhookSecret', organizationId: user.organizationId } },
      create: { key: 'webhookSecret', value: webhookSecret, organizationId: user.organizationId },
      update: { value: webhookSecret }
    });
    
    console.log(`  Created webhook secret: ${webhookSecret}`);
  }
  
  console.log('Done!');
}

addWebhookSecrets().catch(console.error);