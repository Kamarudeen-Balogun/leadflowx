// Reschedule the high-frequency cron jobs to cut Vercel Fluid CPU. Uses
// cron.alter_job(job_id, schedule := ...) which changes ONLY the schedule — the
// stored command body (which embeds the Bearer token) is left untouched and is
// never read or printed here. Idempotent: re-running just re-applies the targets.
import { Pool } from 'pg';
import { readFileSync } from 'node:fs';
function fromEnvFile(key){ if(process.env[key])return process.env[key]; try{const l=readFileSync('.env','utf8').split(/\r?\n/).find(x=>x.startsWith(key+'='));if(!l)return;let v=l.slice(key.length+1).trim();if((v.startsWith('"')&&v.endsWith('"'))||(v.startsWith("'")&&v.endsWith("'")))v=v.slice(1,-1);return v;}catch{return;} }
const pool = new Pool({ connectionString: fromEnvFile('DATABASE_DIRECT_URL')||fromEnvFile('DATABASE_URL'), ssl:{rejectUnauthorized:false} });

// jobname -> desired schedule
const TARGETS = {
  'process-queue':          '*/5 * * * *',
  'check-email-replies':    '*/15 * * * *',
  'process-workflows':      '*/10 * * * *',
  'send-meeting-reminders': '*/10 * * * *',
};

async function main(){
  for (const [name, schedule] of Object.entries(TARGETS)){
    const { rows } = await pool.query(`select jobid, schedule from cron.job where jobname = $1`, [name]);
    if (!rows.length){ console.log(`  SKIP  ${name} — not found in cron.job`); continue; }
    const { jobid, schedule: old } = rows[0];
    if (old === schedule){ console.log(`  OK    ${name} already ${schedule}`); continue; }
    await pool.query(`select cron.alter_job(job_id := $1, schedule := $2)`, [jobid, schedule]);
    console.log(`  SET   ${name}: ${old}  ->  ${schedule}`);
  }
  console.log('\n=== cron schedules now (metadata only) ===');
  const { rows } = await pool.query(`select jobname, schedule, active from cron.job order by jobname`);
  for (const r of rows) console.log(`  [${r.active?'ON ':'OFF'}] ${r.jobname.padEnd(28)} ${r.schedule}`);
}
main().catch(e=>{console.log('FATAL:',e.message);process.exitCode=1;}).finally(()=>pool.end());
