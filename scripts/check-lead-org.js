// Check leads organizationId
const { PrismaClient } = require('@prisma/client');
require('dotenv').config();

const prisma = new PrismaClient();

async function checkLeadOrg() {
  console.log('Checking leads organizationId...');
  
  const leads = await prisma.lead.findMany({
    take: 10,
    select: { id: true, email: true, organizationId: true }
  });
  
  console.log(`Found ${leads.length} leads`);
  leads.forEach(lead => console.log(`  - ${lead.email} - orgId: ${lead.organizationId}`));
  
  const orgs = await prisma.organization.findMany({
    select: { id: true, name: true }
  });
  
  console.log(`\nOrganizations:`);
  orgs.forEach(org => console.log(`  - ${org.name} (id: ${org.id})`));
}

checkLeadOrg().catch(console.error);