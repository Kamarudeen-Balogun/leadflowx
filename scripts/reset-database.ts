// Database Reset Script
// Run: npx tsx scripts/reset-database.ts
//
// WARNING: This will delete ALL leads, events, agent actions, and queue items.
// Use this to start fresh for testing.

import { prisma } from '../src/lib/prisma';

async function resetDatabase() {
  console.log('\n⚠️  LeadFlowX Database Reset\n');
  console.log('This will delete:');
  console.log('  • All leads');
  console.log('  • All events');
  console.log('  • All agent actions');
  console.log('  • All queue items');
  console.log('  • All notifications');
  console.log('  • All duplicate leads');
  console.log('  • All email sequences');
  console.log('\nResetting:');
  console.log('  • Agent run counts (set to 0)');
  console.log('  • Agent last run times (cleared)');
  console.log('\nKeeping:');
  console.log('  • Organizations');
  console.log('  • Email accounts');
  console.log('  • App settings');
  console.log('  • Agent configs (enabled/auto-run settings)');

  const confirm = process.argv[2];
  if (confirm !== '--yes') {
    console.log('\n❌ Aborted. Run with --yes to confirm:');
    console.log('   npx tsx scripts/reset-database.ts --yes\n');
    process.exit(1);
  }

  console.log('\n🗑️  Deleting data...\n');

  const [leads, events, actions, queue, notifications, duplicates, sequences] = await Promise.all([
    prisma.lead.deleteMany(),
    prisma.event.deleteMany(),
    prisma.agentAction.deleteMany(),
    prisma.processQueue.deleteMany(),
    prisma.notification.deleteMany(),
    prisma.duplicateLead.deleteMany(),
    prisma.emailSequence.deleteMany(),
  ]);

  console.log(`  ✓ Deleted ${leads.count} leads`);
  console.log(`  ✓ Deleted ${events.count} events`);
  console.log(`  ✓ Deleted ${actions.count} agent actions`);
  console.log(`  ✓ Deleted ${queue.count} queue items`);
  console.log(`  ✓ Deleted ${notifications.count} notifications`);
  console.log(`  ✓ Deleted ${duplicates.count} duplicate leads`);
  console.log(`  ✓ Deleted ${sequences.count} email sequences`);

  // Reset agent run counts
  const agents = await prisma.agentConfig.findMany();
  for (const agent of agents) {
    await prisma.agentConfig.update({
      where: { id: agent.id },
      data: { runCount: 0, lastRunAt: null },
    });
  }
  console.log(`  ✓ Reset ${agents.length} agent run counts to 0`);

  console.log('\n✅ Database reset complete. Ready for fresh testing.\n');

  await prisma.$disconnect();
}

resetDatabase().catch((err) => {
  console.error('❌ Reset failed:', err);
  process.exit(1);
});
