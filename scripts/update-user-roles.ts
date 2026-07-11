import { PrismaClient } from '@prisma/client';
import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

async function main() {
  // Update codeflowx1@gmail.com to admin
  const admin = await prisma.user.update({
    where: { email: 'codeflowx1@gmail.com' },
    data: { role: 'admin' }
  });
  console.log(`Updated ${admin.email} to role: ${admin.role}`);

  // Update other users to owner (regular customers)
  const customers = ['balogunkamarudeen.a@gmail.com', 'villa30kay@gmail.com'];
  
  for (const email of customers) {
    const user = await prisma.user.update({
      where: { email },
      data: { role: 'owner' }
    });
    console.log(`Updated ${user.email} to role: ${user.role}`);
  }

  // Show all users
  console.log('\n=== All Users ===');
  const allUsers = await prisma.user.findMany({
    select: { email: true, role: true, organizationId: true }
  });
  allUsers.forEach(u => {
    console.log(`- ${u.email} (role: ${u.role})`);
  });
}

main()
  .catch((e) => console.error(e))
  .finally(() => prisma.$disconnect());