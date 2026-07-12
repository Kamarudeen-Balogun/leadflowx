import { Pool } from 'pg';
import * as dotenv from 'dotenv';
import { resolve } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

dotenv.config({ path: resolve(__dirname, '../.env') });

async function testDirectSQL() {
  const databaseUrl = process.env.DATABASE_DIRECT_URL || process.env.DATABASE_URL;
  
  console.log('Testing direct SQL connection...');
  console.log('Database URL:', databaseUrl?.replace(/:[^:@]+@/, ':****@'));
  
  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: { rejectUnauthorized: false },
  });

  try {
    // Test 1: Check current user
    const userResult = await pool.query('SELECT current_user, session_user');
    console.log('\n1. Current user:', userResult.rows[0]);

    // Test 2: Check schema permissions
    const schemaResult = await pool.query(`
      SELECT nspname, has_schema_privilege(current_user, nspname, 'USAGE') as usage,
             has_schema_privilege(current_user, nspname, 'CREATE') as create
      FROM pg_namespace WHERE nspname = 'public'
    `);
    console.log('\n2. Schema permissions:', schemaResult.rows[0]);

    // Test 3: Try direct insert with all required fields
    const testId = 'test-' + Date.now();
    const now = new Date().toISOString();
    try {
      await pool.query(`
        INSERT INTO organizations (id, name, plan, "maxLeads", "maxEmailAccounts", "maxSubAccounts", "createdAt", "updatedAt")
        VALUES ($1, 'Test Org', 'free', 50, 1, 0, $2, $2)
      `, [testId, now]);
      console.log('\n3. Direct INSERT: SUCCESS');
      await pool.query('DELETE FROM organizations WHERE id = $1', [testId]);
      console.log('   Cleaned up test org');
    } catch (err: unknown) {
      console.log('\n3. Direct INSERT: FAILED');
      console.log('   Error:', err instanceof Error ? err.message : String(err));
    }

    // Test 4: Grant permissions to service_role
    console.log('\n4. Granting permissions to service_role...');
    try {
      await pool.query('GRANT ALL ON SCHEMA public TO service_role');
      console.log('   Granted ALL on schema public to service_role');
    } catch (err: unknown) {
      console.log('   Grant schema to service_role failed:', err instanceof Error ? err.message : String(err));
    }

    try {
      await pool.query('GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role');
      console.log('   Granted ALL on all tables to service_role');
    } catch (err: unknown) {
      console.log('   Grant tables to service_role failed:', err instanceof Error ? err.message : String(err));
    }

    try {
      await pool.query('GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role');
      console.log('   Granted ALL on all sequences to service_role');
    } catch (err: unknown) {
      console.log('   Grant sequences to service_role failed:', err instanceof Error ? err.message : String(err));
    }

    // Test 5: Set default privileges for service_role
    console.log('\n5. Setting default privileges for service_role...');
    try {
      await pool.query('ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role');
      console.log('   Set default privileges on tables for service_role');
    } catch (err: unknown) {
      console.log('   Default privileges failed:', err instanceof Error ? err.message : String(err));
    }

    // Test 6: Check available roles
    const rolesResult = await pool.query(`
      SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated', 'authenticator', 'postgres', 'service_role')
    `);
    console.log('\n6. Available roles:', rolesResult.rows.map(r => r.rolname));

  } catch (error: unknown) {
    console.error('Error:', error instanceof Error ? error.message : String(error));
  } finally {
    await pool.end();
  }
}

testDirectSQL().catch(console.error);