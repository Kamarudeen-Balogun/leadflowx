export async function register() {
  // Background scheduling runs via Supabase pg_cron -> /api/cron/* routes (see
  // supabase/migrations/058 & 059). On Vercel serverless there is no persistent
  // process to host setInterval loops: every warm lambda would start its own,
  // and each tick competes for the single pooled DB connection
  // (connection_limit=1), producing "connection pool timeout" errors.
  //
  // So the in-process scheduler is opt-in and only for a long-lived local/VM
  // process (e.g. `node server.js`). Set RUN_IN_PROCESS_JOBS=true there. It is
  // never set on Vercel.
  if (process.env.NEXT_RUNTIME === 'nodejs' && process.env.RUN_IN_PROCESS_JOBS === 'true') {
    const { startBackgroundTasks } = await import('@/lib/background-tasks');
    startBackgroundTasks();
  }
}
