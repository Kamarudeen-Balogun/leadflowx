import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function main() {
  // Check users table structure
  const { data: columns, error } = await supabase.rpc('get_table_columns', { table_name: 'users' });
  
  if (error) {
    console.error('Error:', error.message);
    // Try alternative approach
    const { data, error: queryError } = await supabase.from('users').select('*').limit(1);
    if (queryError) {
      console.error('Query error:', queryError.message);
    } else {
      console.log('Users table columns:', Object.keys(data[0] || {}));
    }
  } else {
    console.log('Users table columns:', columns);
  }
}

main();
