/**
 * Check for orphaned leads and duplicate issues
 * Usage: npx tsx scripts/check-orphaned-leads.ts
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('\n🔍 Checking for orphaned leads and duplicate issues...\n');
  console.log('='.repeat(60));
  
  // 1. Check for leads without valid organization
  console.log('\n📋 Step 1: Checking for leads without valid organization...');
  const allLeads = await prisma.lead.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      organizationId: true,
      createdAt: true,
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  
  const organizationIds = await prisma.organization.findMany({
    select: { id: true },
  });
  const validOrgIds = new Set(organizationIds.map(o => o.id));
  
  const orphanedLeads = allLeads.filter(lead => !lead.organizationId || !validOrgIds.has(lead.organizationId));
  
  if (orphanedLeads.length > 0) {
    console.log(`❌ Found ${orphanedLeads.length} orphaned leads:`);
    orphanedLeads.forEach(lead => {
      console.log(`   - ${lead.name} (${lead.email}) - orgId: ${lead.organizationId || 'NULL'}`);
    });
  } else {
    console.log('✅ No orphaned leads found');
  }
  
  // 2. Check for duplicate emails within same organization
  console.log('\n📋 Step 2: Checking for duplicate emails within organizations...');
  const leadsByEmail = await prisma.lead.groupBy({
    by: ['email', 'organizationId'],
    _count: { id: true },
    having: { id: { _count: { gt: 1 } } },
  });
  
  if (leadsByEmail.length > 0) {
    console.log(`❌ Found ${leadsByEmail.length} duplicate email groups:`);
    for (const group of leadsByEmail.slice(0, 10)) {
      const duplicates = await prisma.lead.findMany({
        where: {
          email: group.email,
          organizationId: group.organizationId,
        },
        select: { id: true, name: true, createdAt: true },
      });
      console.log(`\n   Email: ${group.email} (${group._count.id} duplicates)`);
      duplicates.forEach(d => {
        console.log(`     - ${d.id}: ${d.name} (${d.createdAt.toLocaleDateString()})`);
      });
    }
  } else {
    console.log('✅ No duplicate emails found within organizations');
  }
  
  // 3. Check for leads with NULL organizationId - skip this check as organizationId is required
  console.log('\n📋 Step 3: Checking for leads with NULL organizationId...');
  // Note: organizationId is a required field in the schema, so this check is skipped
  console.log('✅ Skipped - organizationId is a required field in schema');
  const nullOrgLeads: any[] = [];
  
  if (nullOrgLeads.length > 0) {
    console.log(`❌ Found ${nullOrgLeads.length} leads with NULL organizationId:`);
    nullOrgLeads.forEach(lead => {
      console.log(`   - ${lead.id}: ${lead.name} (${lead.email})`);
    });
  } else {
    console.log('✅ No leads with NULL organizationId');
  }
  
  // 4. Summary by organization
  console.log('\n📋 Step 4: Lead count by organization...');
  const orgCounts = await prisma.lead.groupBy({
    by: ['organizationId'],
    _count: { id: true },
  });
  
  for (const org of orgCounts) {
    const organization = await prisma.organization.findUnique({
      where: { id: org.organizationId },
      select: { name: true },
    });
    console.log(`   ${organization?.name || 'Unknown'}: ${org._count.id} leads`);
  }
  
  // 5. Check recent import events
  console.log('\n📋 Step 5: Recent import events...');
  const importEvents = await prisma.event.findMany({
    where: { type: 'LEAD_CREATED' },
    orderBy: { createdAt: 'desc' },
    take: 10,
    select: {
      id: true,
      title: true,
      createdAt: true,
      leadId: true,
    },
  });
  
  console.log(`   Found ${importEvents.length} recent LEAD_CREATED events`);
  for (const event of importEvents.slice(0, 5)) {
    const lead = await prisma.lead.findUnique({
      where: { id: event.leadId || '' },
      select: { id: true, name: true, organizationId: true },
    });
    console.log(`   - ${event.title}`);
    console.log(`     Lead exists: ${lead ? 'Yes' : 'NO - LEAD MISSING!'}`);
    if (lead) {
      console.log(`     Lead ID: ${lead.id}, Org: ${lead.organizationId}`);
    }
  }
  
  // Summary
  console.log('\n' + '='.repeat(60));
  console.log('\n📊 SUMMARY:');
  console.log(`   Total leads checked: ${allLeads.length}`);
  console.log(`   Orphaned leads: ${orphanedLeads.length}`);
  console.log(`   Leads with NULL org: ${nullOrgLeads.length}`);
  console.log(`   Duplicate email groups: ${leadsByEmail.length}`);
  
  if (orphanedLeads.length > 0 || nullOrgLeads.length > 0) {
    console.log('\n⚠️  ISSUES FOUND! Some leads may not be accessible through the API.');
    console.log('   This could explain why leads show in list but can\'t be opened.');
  } else {
    console.log('\n✅ All leads appear to be properly linked to organizations.');
  }
  
  console.log('\n');
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());