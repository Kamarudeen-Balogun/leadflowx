// Check Supabase users
const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

async function checkSupabaseUsers() {
  console.log('Checking Supabase users...');
  
  const { data: { users }, error } = await supabase.auth.admin.listUsers();
  
  if (error) {
    console.error('Error fetching users:', error);
    return;
  }
  
  console.log(`Found ${users.length} users in Supabase auth`);
  
  for (const user of users) {
    console.log(`\nUser: ${user.email} (${user.id})`);
    console.log(`  user_metadata:`, user.user_metadata);
    console.log(`  email_confirmed_at:`, user.email_confirmed_at);
  }
}

checkSupabaseUsers().catch(console.error);