/**
 * Diagnostic script to check notification system
 * Usage: npx tsx scripts/diagnose-notifications.ts <email>
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const email = process.argv[2] || 'villa30kay@gmail.com';
  
  console.log(`\n🔍 Diagnosing notification system for: ${email}\n`);
  console.log('=' .repeat(60));
  
  // 1. Check if user exists
  console.log('\n📋 Step 1: Checking user...');
  const user = await prisma.user.findUnique({
    where: { email },
    include: { organization: true }
  });
  
  if (!user) {
    console.log('❌ User not found!');
    return;
  }
  
  console.log('✅ User found:');
  console.log(`   ID: ${user.id}`);
  console.log(`   Name: ${user.name}`);
  console.log(`   Organization ID: ${user.organizationId}`);
  console.log(`   Organization Name: ${user.organization?.name}`);
  
  // 2. Check if notifications table exists by counting
  console.log('\n📋 Step 2: Checking notifications table...');
  try {
    const totalCount = await prisma.notification.count();
    console.log(`✅ Notifications table exists`);
    console.log(`   Total notifications in DB: ${totalCount}`);
  } catch (error) {
    console.log('❌ Error accessing notifications table:', error);
    return;
  }
  
  // 3. Check notifications for this organization
  console.log('\n📋 Step 3: Checking notifications for organization...');
  const orgNotifications = await prisma.notification.findMany({
    where: { organizationId: user.organizationId! },
    orderBy: { createdAt: 'desc' },
    take: 10,
  });
  
  console.log(`✅ Found ${orgNotifications.length} notifications for this organization`);
  
  if (orgNotifications.length > 0) {
    console.log('\n   Recent notifications:');
    orgNotifications.forEach((n, i) => {
      console.log(`   ${i + 1}. [${n.type}] ${n.title}`);
      console.log(`      Message: ${n.message.substring(0, 50)}...`);
      console.log(`      Read: ${n.read ? 'Yes' : 'No'}`);
      console.log(`      Created: ${n.createdAt.toLocaleString()}`);
    });
  }
  
  // 4. Check unread count
  const unreadCount = await prisma.notification.count({
    where: { 
      organizationId: user.organizationId!,
      read: false 
    }
  });
  console.log(`\n📊 Unread notifications: ${unreadCount}`);
  
  // 5. Test creating a notification directly
  console.log('\n📋 Step 4: Testing notification creation...');
  try {
    const testNotif = await prisma.notification.create({
      data: {
        type: 'diagnostic_test',
        title: '🔧 Diagnostic Test',
        message: `Test notification created at ${new Date().toLocaleString()}`,
        organizationId: user.organizationId!,
        read: false,
      }
    });
    console.log('✅ Test notification created successfully!');
    console.log(`   ID: ${testNotif.id}`);
    
    // Verify it was created
    const verify = await prisma.notification.findUnique({
      where: { id: testNotif.id }
    });
    console.log(`   Verification: ${verify ? 'SUCCESS' : 'FAILED'}`);
    
    // Clean up test notification
    await prisma.notification.delete({ where: { id: testNotif.id } });
    console.log('   Test notification cleaned up');
  } catch (error) {
    console.log('❌ Error creating test notification:', error);
  }
  
  // 6. Check recent leads for this org
  console.log('\n📋 Step 5: Checking recent leads...');
  const recentLeads = await prisma.lead.findMany({
    where: { organizationId: user.organizationId! },
    orderBy: { createdAt: 'desc' },
    take: 5,
    select: { id: true, name: true, email: true, pipelineStage: true, createdAt: true }
  });
  
  console.log(`✅ Found ${recentLeads.length} recent leads`);
  recentLeads.forEach((lead, i) => {
    console.log(`   ${i + 1}. ${lead.name} (${lead.email}) - ${lead.pipelineStage}`);
  });
  
  // 7. Check recent events
  console.log('\n📋 Step 6: Checking recent events...');
  const recentEvents = await prisma.event.findMany({
    where: { 
      lead: { organizationId: user.organizationId! }
    },
    orderBy: { createdAt: 'desc' },
    take: 10,
    select: { 
      id: true, 
      type: true, 
      title: true, 
      createdAt: true,
      leadId: true
    }
  });
  
  console.log(`✅ Found ${recentEvents.length} recent events`);
  recentEvents.forEach((event, i) => {
    console.log(`   ${i + 1}. [${event.type}] ${event.title}`);
  });
  
  // 8. Summary
  console.log('\n' + '=' .repeat(60));
  console.log('\n📊 SUMMARY:');
  console.log(`   User: ${user.name} (${user.email})`);
  console.log(`   Organization: ${user.organization?.name}`);
  console.log(`   Total notifications: ${orgNotifications.length}`);
  console.log(`   Unread notifications: ${unreadCount}`);
  console.log(`   Recent leads: ${recentLeads.length}`);
  console.log(`   Recent events: ${recentEvents.length}`);
  
  if (unreadCount === 0 && orgNotifications.length === 0) {
    console.log('\n⚠️  No notifications found! This could mean:');
    console.log('   1. Notifications are not being created when actions happen');
    console.log('   2. The notification creation code is not being triggered');
    console.log('   3. There\'s an error in the notification creation process');
  } else {
    console.log('\n✅ Notification system appears to be working!');
  }
  
  console.log('\n');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());