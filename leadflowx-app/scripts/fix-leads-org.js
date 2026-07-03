// Fix leads organizationId to match users
const { PrismaClient } = require('@prisma/client');
require('dotenv').config();

const prisma = new PrismaClient();

async function fixLeadsOrg() {
  console.log('Fixing leads organizationId...');
  
  // Get all users
  const users = await prisma.user.findMany({
    select: { id: true, email: true, organizationId: true }
  });
  
  console.log(`Found ${users.length} users`);
  
  // Get the organization ID from the first user
  const userOrgId = users[0].organizationId;
  console.log(`User organization ID: ${userOrgId}`);
  
  // Update all leads to use the user's organization
  const result = await prisma.lead.updateMany({
    where: {},
    data: { organizationId: userOrgId }
  });
  
  console.log(`Updated ${result.count} leads to use organization: ${userOrgId}`);
  
  // Verify
  const leads = await prisma.lead.findMany({
    select: { id: true, email: true, organizationId: true }
  });
  
  console.log(`\nLeads after update:`);
  leads.forEach(lead => console.log(`  - ${lead.email} - orgId: ${lead.organizationId}`));
}

fixLeadsOrg().catch(console.error);