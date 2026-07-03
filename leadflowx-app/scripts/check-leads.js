// Check leads in database
const { PrismaClient } = require('@prisma/client');
require('dotenv').config();

const prisma = new PrismaClient();

async function checkLeads() {
  console.log('Checking leads in database...');
  
  const leads = await prisma.lead.findMany({
    take: 5,
    select: { id: true, email: true, name: true, pipelineStage: true, createdAt: true }
  });
  
  console.log(`Found ${leads.length} leads`);
  leads.forEach(lead => console.log(`  - ${lead.email} (${lead.name}) - ${lead.pipelineStage} - ${lead.createdAt}`));
  
  const total = await prisma.lead.count();
  console.log(`Total leads: ${total}`);
}

checkLeads().catch(console.error);