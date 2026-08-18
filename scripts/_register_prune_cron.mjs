// Registers the prune-email-bodies pg_cron job — the programmatic equivalent of
// running supabase/migrations/065 in the SQL editor. Secrets are read from env at
// runtime and NEVER printed. The job body is not echoed back (it embeds the Bearer
// token). Idempotent: unschedules first if present.
//
// Job: weekly storage GC that strips heavy email body text past the 180-day
// retention window (never deletes rows). GET route → net.http_get, Bearer
// CRON_SECRET (see src/lib/cron-auth.ts). Schedule matches migration 065.
import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'node:fs';

// Prisma auto-loads .env for DATABASE_URL, but not into our process.env for the
// other keys — parse them from .env ourselves if not already set. Values stay local.
function fromEnvFile(key) {
  if (process.env[key]) return process.env[key];
  try {
    const line = readFileSync('.env', 'utf8').split(/\r?\n/).find((l) => l.startsWith(key + '='));
    if (!line) return undefined;
    let v = line.slice(key.length + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    return v;
  } catch { return undefined; }
}

const APP_URL = (fromEnvFile('NEXT_PUBLIC_APP_URL') || '').replace(/\/+$/, '');
const CRON_SECRET = fromEnvFile('CRON_SECRET');

if (!APP_URL || !CRON_SECRET) {
  console.log('ABORT: missing NEXT_PUBLIC_APP_URL or CRON_SECRET in env/.env (no values shown).');
  process.exit(1);
}

// SQL-literal escape for values embedded INSIDE the stored job body (Postgres will
// re-parse the body when the job fires, so single quotes must be doubled).
const sq = (s) => s.replace(/'/g, "''");
const jobName = 'prune-email-bodies';
const schedule = '23 4 * * 0'; // weekly, Sunday 04:23 UTC (matches migration 065)
const command =
  `SELECT net.http_get(` +
  `url := '${sq(APP_URL)}/api/cron/prune-email-bodies', ` +
  `headers := jsonb_build_object('Authorization', 'Bearer ${sq(CRON_SECRET)}')` +
  `);`;

const J = (v) => JSON.stringify(v, (_k, val) => (typeof val === 'bigint' ? Number(val) : val));
const prisma = new PrismaClient();
async function main() {
  const existing = await prisma.$queryRawUnsafe(
    `select 1 as x from cron.job where jobname = $1`, jobName
  );
  if (Array.isArray(existing) && existing.length) {
    await prisma.$executeRawUnsafe(`select cron.unschedule($1)`, jobName);
    console.log('unscheduled prior job');
  }
  // Outer call is parameterized (Prisma escapes), so the secret-bearing command
  // is passed safely as a bind param, not string-concatenated into the outer SQL.
  await prisma.$executeRawUnsafe(
    `select cron.schedule($1, $2, $3)`, jobName, schedule, command
  );
  // Verify WITHOUT printing the command body (it contains the token).
  const row = await prisma.$queryRawUnsafe(
    `select jobid, jobname, schedule, active from cron.job where jobname = $1`, jobName
  );
  console.log('registered:', J(row));
  const total = await prisma.$queryRawUnsafe(`select count(*)::int as n from cron.job`);
  console.log('total cron jobs now:', J(total));
}
main().catch((e) => { console.log('FATAL:', e.message); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
