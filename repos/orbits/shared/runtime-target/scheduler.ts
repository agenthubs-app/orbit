import type { Pool } from "pg";

/** Session lock covers the entire pass; the durable hour marker prevents a
 * second worker from repeating a completed slot. Failures leave it retryable. */
export async function runHourlyMaintenance(pool: Pick<Pool, "connect">, run: () => Promise<void>): Promise<boolean> {
  const client = await pool.connect();
  let locked = false;
  try {
    locked = (await client.query("SELECT pg_try_advisory_lock(734912,1) AS locked")).rows[0]?.locked === true;
    if (!locked) return false;
    const slot = await client.query(`SELECT date_trunc('hour',now()) AS hour,
      NOT EXISTS(SELECT 1 FROM orbit_selfhost_schedule WHERE name='maintenance' AND last_hour>=date_trunc('hour',now())) AS due`);
    if (!slot.rows[0].due) return false;
    await run();
    await client.query(`INSERT INTO orbit_selfhost_schedule(name,last_hour) VALUES('maintenance',$1)
      ON CONFLICT(name) DO UPDATE SET last_hour=EXCLUDED.last_hour`, [slot.rows[0].hour]);
    return true;
  } finally {
    try { if (locked) await client.query("SELECT pg_advisory_unlock(734912,1)"); }
    finally { client.release(); }
  }
}
