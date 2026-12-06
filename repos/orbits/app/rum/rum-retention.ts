import type { Pool } from "pg";
export const RUM_RETENTION_SQL = "DELETE FROM web_vitals WHERE created_at < now() - interval '90 days'";
// Shares the worker's scheduler ledger and pool. A durable day marker and
// session lock make restarts/multiple workers safe without a second timer.
export async function runDailyRumCleanup(pool: Pick<Pool, "connect">): Promise<boolean> {
  const client = await pool.connect();
  let locked = false;
  try {
    locked = (await client.query("SELECT pg_try_advisory_lock(734912,2) AS locked")).rows[0]?.locked === true;
    if (!locked) return false;
    const slot = await client.query(`SELECT date_trunc('day',now()) AS day,
      NOT EXISTS(SELECT 1 FROM orbit_selfhost_schedule WHERE name='rum-cleanup' AND last_hour>=date_trunc('day',now())) AS due`);
    if (!slot.rows[0].due) return false;
    await client.query(RUM_RETENTION_SQL);
    await client.query(`INSERT INTO orbit_selfhost_schedule(name,last_hour) VALUES('rum-cleanup',$1)
      ON CONFLICT(name) DO UPDATE SET last_hour=EXCLUDED.last_hour`, [slot.rows[0].day]);
    return true;
  } finally {
    try { if (locked) await client.query("SELECT pg_advisory_unlock(734912,2)"); }
    finally { client.release(); }
  }
}
