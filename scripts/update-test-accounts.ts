import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';

const connectionString = process.env.DATABASE_URL!;
const pool = new Pool({ connectionString });
const adapter = new PrismaPg(pool);

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter,
    log: [{ level: 'error', emit: 'event' }],
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

async function updateTestAccounts() {
  try {
    // Get all users and their organizations
    const users = await prisma.user.findMany({
      include: {
        organization: true,
      },
    });

    console.log('Found users:', users.length);

    for (const user of users) {
      console.log(`\nUser: ${user.email}`);
      console.log(`  Organization: ${user.organization?.name || 'N/A'}`);
      console.log(`  Plan: ${user.organization?.plan || 'N/A'}`);
      console.log(`  Trial Ends At: ${user.organization?.trialEndsAt || 'N/A'}`);
      console.log(`  Subscription Ends At: ${user.organization?.subscriptionEndsAt || 'N/A'}`);

      // Update trial end date to 5 days from now for testing
      if (user.organization) {
        const trialEndsAt = new Date();
        trialEndsAt.setDate(trialEndsAt.getDate() + 5); // 5 days from now

        await prisma.organization.update({
          where: { id: user.organization.id },
          data: {
            trialEndsAt,
          },
        });

        console.log(`  Updated: Trial ends in 5 days (${trialEndsAt.toISOString()})`);
      }
    }

    console.log('\n✅ Test accounts updated successfully!');
  } catch (error) {
    console.error('Error updating test accounts:', error);
  } finally {
    await prisma.$disconnect();
  }
}

updateTestAccounts();