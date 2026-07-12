/**
 * Test script to send a notification to a specific user
 * Usage: npx tsx scripts/test-notification.ts <email>
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const email = process.argv[2] || 'villa30kay@gmail.com';
  
  console.log(`\n🔍 Finding user with email: ${email}\n`);
  
  // Find user and their organization
  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      organization: true,
    }
  });
  
  if (!user) {
    console.log('❌ User not found');
    return;
  }
  
  console.log('✅ User found:');
  console.log(`   ID: ${user.id}`);
  console.log(`   Name: ${user.name || 'N/A'}`);
  console.log(`   Email: ${user.email}`);
  console.log(`   Organization ID: ${user.organizationId}`);
  console.log(`   Organization Name: ${user.organization?.name || 'N/A'}`);
  
  // Check existing notifications
  const existingNotifications = await prisma.notification.count({
    where: { organizationId: user.organizationId! }
  });
  console.log(`\n📊 Existing notifications: ${existingNotifications}`);
  
  // Create a test notification
  console.log('\n📨 Creating test notification...');
  
  const notification = await prisma.notification.create({
    data: {
      type: 'system',
      title: '🧪 Test Notification',
      message: `This is a test notification sent at ${new Date().toLocaleString()}. If you see this, the notification system is working!`,
      organizationId: user.organizationId!,
    }
  });
  
  console.log('✅ Notification created successfully!');
  console.log(`   ID: ${notification.id}`);
  console.log(`   Type: ${notification.type}`);
  console.log(`   Title: ${notification.title}`);
  console.log(`   Created: ${notification.createdAt}`);
  
  // Verify it was created
  const count = await prisma.notification.count({
    where: { organizationId: user.organizationId! }
  });
  console.log(`\n📊 Total notifications now: ${count}`);
  
  console.log('\n✨ Done! Check the notification panel in the app to see the notification.\n');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());