import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import * as path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function main() {
  // Try inserting a test user to see the error
  const { data, error } = await supabase
    .from('users')
    .insert({
      id: 'test-user-id-123',
      email: 'test@example.com',
      name: 'Test User',
      role: 'owner',
      organizationId: 'test-org-id',
      emailVerified: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    })
    .select();

  if (error) {
    console.error('Insert error:', error);
  } else {
    console.log('Success:', data);
    // Clean up
    await supabase.from('users').delete().eq('id', 'test-user-id-123');
  }
}

main();
