import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: resolve(__dirname, '../.env') });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SERVICE_ROLE_KEY!
);

async function main() {
  // Get all users from Supabase Auth
  const { data: { users }, error } = await supabase.auth.admin.listUsers();
  
  if (error) {
    console.error('Error:', error.message);
    return;
  }
  
  console.log('Total auth users:', users?.length || 0);
  console.log('\nAuth Users:');
  
  users?.forEach((user) => {
    console.log(`- ${user.email} (id: ${user.id}, created: ${user.created_at})`);
  });
  
  // Also check the public.users table
  const { data: publicUsers, error: publicError } = await supabase
    .from('users')
    .select('*');
  
  if (publicError) {
    console.log('\nPublic users table error:', publicError.message);
  } else {
    console.log('\nPublic users table:', publicUsers?.length || 0, 'users');
    publicUsers?.forEach((user: any) => {
      console.log(`- ${user.email} (role: ${user.role || 'user'}, id: ${user.id})`);
    });
  }
}

main();