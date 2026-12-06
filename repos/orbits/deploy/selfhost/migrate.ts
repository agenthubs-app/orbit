import { selfhostPool } from "../../shared/runtime-target/database";
import { QUEUE_SCHEMA } from "../../shared/runtime-target/postgres-queue";
async function main() {
  const pool = selfhostPool();
  try { await pool.query(QUEUE_SCHEMA); }
  finally { await pool.end(); }
}
main().catch(() => { console.error("Selfhost queue migration failed"); process.exitCode = 1; });
