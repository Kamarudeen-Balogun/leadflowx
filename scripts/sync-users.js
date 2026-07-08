// Sync users from Supabase auth to Prisma database
// Run this script to restore user data after the 004_clear_data.sql migration

const { createClient } = require('@supabase/supabase-js');
const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');
require('dotenv').config();

const prisma = new PrismaClient();

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// Generate a unique webhook secret
function generateWebhookSecret() {
  return crypto.randomBytes(32).toString('hex');
}

async function syncUsers() {
  console.log('Fetching users from Supabase auth...');
  
  const { data: { users }, error: fetchError } = await supabase.auth.admin.listUsers();
  
  if (fetchError) {
    console.error('Error fetching users:', fetchError);
    return;
  }
  
  console.log(`Found ${users.length} users in Supabase auth`);
  
  for (const user of users) {
    console.log(`Processing user: ${user.email} (${user.id})`);
    
    // Check if user already exists in Prisma
    const existingUser = await prisma.user.findUnique({
      where: { id: user.id }
    });
    
    if (existingUser) {
      console.log(`  User already exists in Prisma, skipping`);
      continue;
    }
    
    // Create organization for user if it doesn't exist
    // Use a unique name based on user email to avoid conflicts
    const userDomain = user.user_metadata?.email?.split('@')[1] || 'default.com';
    const organizationName = `${userDomain} Organization`;
    
    // Check if organization exists by name
    let organization = await prisma.organization.findFirst({
      where: { name: organizationName }
    });
    
    if (!organization) {
      organization = await prisma.organization.create({
        data: {
          name: organizationName,
          domain: userDomain,
          plan: 'free',
          maxLeads: 50,
          maxEmailAccounts: 1,
          maxSubAccounts: 0
        }
      });
      console.log(`  Created organization: ${organizationName}`);
    } else {
      console.log(`  Found existing organization: ${organizationName}`);
    }
    
    // Create user in Prisma
    await prisma.user.create({
      data: {
        id: user.id,
        email: user.email,
        name: user.user_metadata?.name || null,
        role: 'owner',
        emailVerified: user.email_confirmed_at !== null,
        avatarUrl: user.user_metadata?.avatar_url || null,
        lastLoginAt: user.last_sign_in_at ? new Date(user.last_sign_in_at) : null,
        organizationId: organization.id,
        createdAt: user.created_at ? new Date(user.created_at) : new Date(),
        updatedAt: new Date()
      }
    });
    
    // Create webhook secret for the user
    const webhookSecret = generateWebhookSecret();
    await prisma.appSettings.upsert({
      where: { key_organizationId: { key: 'webhookSecret', organizationId: organization.id } },
      create: { key: 'webhookSecret', value: webhookSecret, organizationId: organization.id },
      update: { value: webhookSecret }
    });
    
    console.log(`  Created user in Prisma with organization: ${organization.name}`);
    console.log(`  Created webhook secret: ${webhookSecret}`);
  }
  
  console.log('Sync complete!');
}

syncUsers().catch(console.error);
