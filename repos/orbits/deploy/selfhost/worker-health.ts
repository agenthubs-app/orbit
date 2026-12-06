import { readFile } from "node:fs/promises";
import { selfhostPool } from "../../shared/runtime-target/database";
async function main() {
  const pool = selfhostPool();
  try {
    const pid = Number(await readFile("/tmp/orbit-selfhost-worker.pid", "utf8"));
    if (!Number.isSafeInteger(pid) || pid < 1) throw new Error("Worker not ready");
    process.kill(pid, 0);
    await pool.query("SELECT 1");
  } finally { await pool.end(); }
}
main().catch(() => { console.error("Selfhost worker readiness failed"); process.exitCode = 1; });
