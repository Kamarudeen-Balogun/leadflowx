// Check email accounts in database
const { PrismaClient } = require('@prisma/client');
require('dotenv').config();

const prisma = new PrismaClient();

async function checkEmailAccounts() {
  console.log('Checking email accounts in database...');
  
  const accounts = await prisma.emailAccount.findMany({
    select: { id: true, email: true, provider: true, organizationId: true }
  });
  
  console.log(`Found ${accounts.length} email accounts`);
  accounts.forEach(acc => console.log(`  - ${acc.email} (${acc.provider}) - orgId: ${acc.organizationId}`));
  
  const orgs = await prisma.organization.findMany({
    select: { id: true, name: true }
  });
  
  console.log(`\nOrganizations:`);
  orgs.forEach(org => console.log(`  - ${org.name} (id: ${org.id})`));
}

checkEmailAccounts().catch(console.error);