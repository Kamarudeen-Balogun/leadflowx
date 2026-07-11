import { createClient } from '@supabase/supabase-js';
import { PrismaClient } from '@prisma/client';
import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: resolve(__dirname, '../.env') });

const prisma = new PrismaClient();

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SERVICE_ROLE_KEY!
);

async function main() {
  // Get all users from Supabase Auth
  const { data: { users }, error } = await supabase.auth.admin.listUsers();
  
  if (error) {
    console.error('Error fetching users:', error.message);
    return;
  }
  
  console.log(`Found ${users.length} users in Supabase Auth`);
  
  for (const user of users) {
    console.log(`\nProcessing: ${user.email}`);
    
    // Check if user already exists in public.users
    const existingUser = await prisma.user.findUnique({
      where: { id: user.id }
    });
    
    if (existingUser) {
      console.log(`  - Already exists with role: ${existingUser.role}`);
      continue;
    }
    
    // Create organization for the user
    const org = await prisma.organization.create({
      data: {
        name: user.user_metadata?.company_name || user.email?.split('@')[0] || 'My Company',
        plan: 'free',
      }
    });
    console.log(`  - Created organization: ${org.name}`);
    
    // Create user with owner role
    const newUser = await prisma.user.create({
      data: {
        id: user.id,
        email: user.email!,
        name: user.user_metadata?.name || user.email?.split('@')[0],
        role: 'owner',
        organizationId: org.id,
        emailVerified: user.email_confirmed_at ? true : false,
      }
    });
    console.log(`  - Created user with role: ${newUser.role}`);
  }
  
  // Show all users after sync
  console.log('\n=== All Users in public.users ===');
  const allUsers = await prisma.user.findMany();
  allUsers.forEach(u => {
    console.log(`- ${u.email} (role: ${u.role})`);
  });
}

main()
  .catch((e) => console.error(e))
  .finally(() => prisma.$disconnect());