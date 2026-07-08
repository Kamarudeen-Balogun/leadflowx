// Fix organization assignment for users
// The users were assigned to new organizations, but leads belong to old organizations
const { PrismaClient } = require('@prisma/client');
require('dotenv').config();

const prisma = new PrismaClient();

async function fixOrgAssignment() {
  console.log('Fixing organization assignment...');
  
  // Get all users
  const users = await prisma.user.findMany({
    select: { id: true, email: true, organizationId: true }
  });
  
  console.log(`Found ${users.length} users`);
  
  for (const user of users) {
    console.log(`\nProcessing user: ${user.email} (current org: ${user.organizationId})`);
    
    // Find the organization that has leads
    const orgWithLeads = await prisma.organization.findFirst({
      where: {
        leads: {
          some: {
            email: { contains: user.email.split('@')[1] } // Try to find org with similar domain
          }
        }
      },
      include: { leads: true }
    });
    
    if (orgWithLeads) {
      console.log(`  Found org with leads: ${orgWithLeads.name} (${orgWithLeads.id})`);
      console.log(`  Leads in this org: ${orgWithLeads.leads.length}`);
      
      // Update user to use this organization
      await prisma.user.update({
        where: { id: user.id },
        data: { organizationId: orgWithLeads.id }
      });
      
      console.log(`  Updated user to use org: ${orgWithLeads.name}`);
    } else {
      console.log(`  No org with leads found for this user`);
    }
  }
  
  console.log('\nDone!');
}

fixOrgAssignment().catch(console.error);