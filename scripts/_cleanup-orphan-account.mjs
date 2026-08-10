// Clean, complete removal of an ORPHANED account (public.users present, auth.users
// absent). Safety: ABORTS if an auth.users row exists for the email — this tool
// only ever removes a dead orphan, never a live login. Runs in one transaction;
// rolls back on any error. Deletion is provably unblocked: diagnostics showed the
// only RESTRICT edge into org-scoped tables is leads->organizations, so we delete
// leads first (cascades all lead children), then every org-scoped table, then org.
import { Pool } from 'pg';
import { readFileSync } from 'node:fs';
function fromEnvFile(key){ if(process.env[key])return process.env[key]; try{const l=readFileSync('.env','utf8').split(/\r?\n/).find(x=>x.startsWith(key+'='));if(!l)return;let v=l.slice(key.length+1).trim();if((v.startsWith('"')&&v.endsWith('"'))||(v.startsWith("'")&&v.endsWith("'")))v=v.slice(1,-1);return v;}catch{return;} }
const pool = new Pool({ connectionString: fromEnvFile('DATABASE_DIRECT_URL')||fromEnvFile('DATABASE_URL'), ssl:{rejectUnauthorized:false} });

const EMAIL = (process.argv[2]||'').toLowerCase().trim();
if (!EMAIL){ console.log('Usage: node scripts/_cleanup-orphan-account.mjs <email>'); process.exit(1); }

async function main(){
  const client = await pool.connect();
  try {
    // Resolve the orphan + guard against nuking a live account.
    const auth = await client.query(`select id from auth.users where lower(email)=$1`, [EMAIL]);
    if (auth.rows.length){ console.log(`ABORT: auth.users row EXISTS for ${EMAIL} — not an orphan. Nothing deleted.`); return; }
    const pub = await client.query(`select id, "organizationId" from public.users where lower(email)=$1`, [EMAIL]);
    if (!pub.rows.length){ console.log(`Nothing to do: no public.users row for ${EMAIL}. Signup is already clear.`); return; }
    if (pub.rows.length > 1){ console.log(`ABORT: ${pub.rows.length} public.users rows for ${EMAIL} — inspect manually.`); return; }
    const orgId = pub.rows[0].organizationId;
    console.log(`Orphan: user=${pub.rows[0].id} org=${orgId} (auth.users absent) — proceeding.\n`);

    // Confirm the org is this user's alone (personal workspace).
    const others = await client.query(`select count(*)::int n from public.users where "organizationId"=$1 and id<>$2`, [orgId, pub.rows[0].id]);
    if (others.rows[0].n > 0){ console.log(`ABORT: org ${orgId} has ${others.rows[0].n} other users — not a personal org. Nothing deleted.`); return; }

    const orgTables = (await client.query(
      `select table_name from information_schema.columns where table_schema='public' and column_name='organizationId' order by table_name`
    )).rows.map(r=>r.table_name);

    await client.query('BEGIN');
    let grand = 0;
    const del = async (sql, args, label) => { const r = await client.query(sql, args); if (r.rowCount) { console.log(`  -${String(r.rowCount).padStart(4)}  ${label}`); grand += r.rowCount; } };

    // 1. Leads first (clears the only RESTRICT edge; cascades lead children).
    await del(`delete from public.leads where "organizationId"=$1`, [orgId], 'leads (+cascade: activities, tags, replies, events, queue, actions, executions)');
    // 2. Verification codes are keyed by email, not org.
    await del(`delete from public.verification_codes where lower(email)=$1`, [EMAIL], 'verification_codes').catch(()=>{});
    // 3. Every remaining org-scoped table (covers cascade AND no-FK straggler tables).
    for (const t of orgTables){
      if (t === 'leads' || t === 'organizations') continue;
      await del(`delete from public."${t}" where "organizationId"=$1`, [orgId], t);
    }
    // 4. Finally the org row itself.
    await del(`delete from public.organizations where id=$1`, [orgId], 'organizations');
    await client.query('COMMIT');
    console.log(`\nCOMMIT — ${grand} rows removed.`);

    // Verify.
    const chkUser = await client.query(`select count(*)::int n from public.users where lower(email)=$1`, [EMAIL]);
    const chkOrg  = await client.query(`select count(*)::int n from public.organizations where id=$1`, [orgId]);
    console.log(`\nVerify: public.users for ${EMAIL} = ${chkUser.rows[0].n}; organizations row = ${chkOrg.rows[0].n}.`);
    console.log(chkUser.rows[0].n===0 && chkOrg.rows[0].n===0 ? '✅ Clean — the email can now sign up fresh.' : '⚠️ Residual rows remain — inspect.');
  } catch(e){
    await client.query('ROLLBACK').catch(()=>{});
    console.log('ROLLBACK —', e.message);
    process.exitCode = 1;
  } finally { client.release(); }
}
main().catch(e=>{console.log('FATAL:',e.message);process.exitCode=1;}).finally(()=>pool.end());
