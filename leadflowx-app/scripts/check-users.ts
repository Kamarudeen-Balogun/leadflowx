import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function main() {
  const { data, error } = await supabase.auth.admin.listUsers();
  if (error) {
    console.error('Error:', error.message);
    return;
  }
  console.log(`Found ${data.users.length} users:`);
  data.users.forEach(u => {
    console.log(`  ${u.email} | ${u.id} | created: ${u.created_at} | confirmed: ${u.email_confirmed_at || 'no'}`);
  });
}

main();
