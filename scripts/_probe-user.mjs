import { PrismaClient } from '@prisma/client';
const p = new PrismaClient();
const u = await p.user.findUnique({ where: { email: 'villa30kay@gmail.com' }, include: { organization: true } });
if (!u) { console.log('USER NOT FOUND'); }
else {
  console.log(JSON.stringify({
    userId: u.id, role: u.role, email: u.email,
    orgId: u.organizationId, plan: u.organization?.plan,
    trialEndsAt: u.organization?.trialEndsAt, subEndsAt: u.organization?.subscriptionEndsAt,
  }, null, 2));
  const credit = await p.credit.findFirst({ where: { organizationId: u.organizationId } });
  console.log('credits:', credit?.credits ?? 'none');
}
await p.$disconnect();
