import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: resolve(__dirname, '../.env') });

async function checkPermissions() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SERVICE_ROLE_KEY;

  console.log('Supabase URL:', supabaseUrl);
  console.log('Service Role Key (first 20 chars):', serviceRoleKey?.substring(0, 20) + '...');
  console.log('');

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Missing Supabase credentials');
    return;
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  console.log('Testing service role permissions...\n');

  // Test 1: Try to insert into organizations with all required fields
  const testOrgId = 'test-' + Date.now();
  const now = new Date().toISOString();
  console.log('1. Testing INSERT into organizations...');
  const { data: orgData, error: orgError } = await adminClient
    .from('organizations')
    .insert({
      id: testOrgId,
      name: 'Test Org',
      plan: 'free',
      maxLeads: 50,
      maxEmailAccounts: 1,
      maxSubAccounts: 0,
      createdAt: now,
      updatedAt: now,
    })
    .select();

  if (orgError) {
    console.error('   FAILED:', orgError.message);
    console.error('   Full error:', JSON.stringify(orgError, null, 2));
  } else {
    console.log('   SUCCESS: Organization created');
    console.log('   Data:', orgData);
    
    // Clean up
    await adminClient.from('organizations').delete().eq('id', testOrgId);
    console.log('   Cleaned up test organization');
  }

  // Test 2: Check if we can query existing tables
  console.log('\n2. Testing SELECT from organizations...');
  const { data: selectData, error: selectError } = await adminClient
    .from('organizations')
    .select('id, name')
    .limit(1);

  if (selectError) {
    console.error('   FAILED:', selectError.message);
  } else {
    console.log('   SUCCESS: Can select from organizations');
    console.log('   Data:', selectData);
  }

  // Test 3: Check auth admin capabilities
  console.log('\n3. Testing auth.admin.listUsers...');
  const { data: usersData, error: usersError } = await adminClient.auth.admin.listUsers({ perPage: 1 });
  
  if (usersError) {
    console.error('   FAILED:', usersError.message);
  } else {
    console.log('   SUCCESS: Can list users');
    console.log('   Users count:', usersData?.users?.length || 0);
  }

  console.log('\n--- Permission check complete ---');
}

checkPermissions().catch(console.error);