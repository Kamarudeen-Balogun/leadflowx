import { prisma } from '../src/lib/prisma';

async function checkDb() {
  console.log('\n=== Database Status ===\n');

  const emailAccounts = await prisma.emailAccount.findMany();
  console.log(`Email Accounts: ${emailAccounts.length}`);
  for (const acct of emailAccounts) {
    console.log(`  - ${acct.email} (${acct.provider}) active: ${acct.isActive}`);
  }

  const leads = await prisma.lead.count();
  console.log(`\nLeads: ${leads}`);

  const settings = await prisma.appSettings.findMany();
  console.log(`\nApp Settings: ${settings.length}`);
  for (const s of settings) {
    console.log(`  - ${s.key}: ${s.value.slice(0, 50)}...`);
  }

  const agentConfigs = await prisma.agentConfig.findMany();
  console.log(`\nAgent Configs: ${agentConfigs.length}`);
  for (const cfg of agentConfigs) {
    console.log(`  - ${cfg.agentType}: enabled=${cfg.enabled}, autoRun=${cfg.autoRun}`);
  }

  await prisma.$disconnect();
}

checkDb().catch(console.error);
