/**
 * Batch 2 backfill: create one OrgMembership per existing user from their
 * current `organizationId` + `role`, and seed `activeOrganizationId` to that
 * same org. Idempotent — safe to re-run (upsert on the unique [userId, orgId]).
 *
 * Run once after `prisma db push` adds OrgMembership + User.activeOrganizationId:
 *   npx tsx scripts/backfill-memberships.ts
 */
import { prisma } from "../src/lib/prisma";

async function main() {
  const users = await prisma.user.findMany({
    select: { id: true, organizationId: true, role: true, activeOrganizationId: true },
  });

  console.log(`[backfill] ${users.length} users to process`);

  let created = 0;
  let activeSet = 0;

  for (const user of users) {
    // One membership mirroring the user's current home org + role.
    await prisma.orgMembership.upsert({
      where: { userId_organizationId: { userId: user.id, organizationId: user.organizationId } },
      create: { userId: user.id, organizationId: user.organizationId, role: user.role },
      update: { role: user.role },
    });
    created++;

    // Seed the active workspace to the home org if not already set.
    if (!user.activeOrganizationId) {
      await prisma.user.update({
        where: { id: user.id },
        data: { activeOrganizationId: user.organizationId },
      });
      activeSet++;
    }
  }

  console.log(`[backfill] memberships upserted: ${created}, activeOrganizationId seeded: ${activeSet}`);
}

main()
  .then(async () => {
    await prisma.$disconnect();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error("[backfill] failed:", err);
    await prisma.$disconnect();
    process.exit(1);
  });
