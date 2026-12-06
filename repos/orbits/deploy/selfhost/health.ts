// Container readiness: SELECT 1 only, then the existing read-only HTTP probe.
import { selfhostPool } from "../../shared/runtime-target/database";
async function main() {
  const pool = selfhostPool();
  try {
    await pool.query("SELECT 1");
    const response = await fetch("http://127.0.0.1:3000/api/health", { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error("HTTP health unavailable");
  } finally { await pool.end(); }
}
main().catch(() => { console.error("Selfhost readiness failed"); process.exitCode = 1; });
