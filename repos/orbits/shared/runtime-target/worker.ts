import { runDailyRumCleanup } from "../../app/rum/rum-retention";
import { writeFile, unlink } from "node:fs/promises";
import { isSelfhost } from "./index";
import { selfhostPool } from "./database";
import { createPostgresQueue, type QueueHandler } from "./postgres-queue";
import { runHourlyMaintenance } from "./scheduler";
import { runConfiguredMaintenancePass } from "../../features/operations/maintenance/configured";
import { handler as businessCard } from "./handlers/business-card";
import { handler as passwordReset } from "./handlers/password-reset";
import { handler as agentAction } from "./handlers/agent-action";
import { handler as maintenance } from "./handlers/maintenance";
import { handler as eventOperations } from "./handlers/event-operations";

const handlers: Record<string, QueueHandler> = {
  "business-card-processing": businessCard, "password-reset-delivery": passwordReset,
  "agent-action-execution": agentAction, "maintenance-heartbeat": maintenance, "event-operations": eventOperations,
};

export async function runSelfhostWorker() {
  if (!isSelfhost()) throw new Error("Worker requires ORBIT_RUNTIME_TARGET=selfhost");
  const pool = selfhostPool();
  const queue = createPostgresQueue(pool);
  await pool.query("SELECT 1 FROM orbit_selfhost_jobs LIMIT 0");
  await writeFile("/tmp/orbit-selfhost-worker.pid", String(process.pid), { mode: 0o600 });
  let stopping = false;
  const stop = () => { stopping = true; };
  process.once("SIGTERM", stop); process.once("SIGINT", stop);
  // One bounded tick per topic at a time; separate topics cannot starve one another.
  async function consume(topic: string, handler: QueueHandler) {
    while (!stopping) {
      try {
        const job = await queue.claim(topic, handler.visibilityTimeoutSeconds);
        if (!job) { await new Promise(resolve => setTimeout(resolve, 1000)); continue; }
        const heartbeat = setInterval(() => {
          void queue.extend(job, handler.visibilityTimeoutSeconds).catch(() => console.error("Queue lease renewal failed"));
        }, 30_000);
        try {
          await handler.handle(job.payload, job);
          await queue.acknowledge(job);
        } catch (error) {
          await queue.retry(job, handler.retry(error, job).afterSeconds);
          console.error(JSON.stringify({ event: "selfhost_queue_retry", topic, messageId: job.messageId, deliveryCount: job.deliveryCount }));
        } finally { clearInterval(heartbeat); }
      } catch { console.error(JSON.stringify({ event: "selfhost_queue_unavailable", topic })); await new Promise(resolve => setTimeout(resolve, 5000)); }
    }
  }
  async function schedule() {
    while (!stopping) {
      try {
        await runHourlyMaintenance(pool, async () => {
          await runDailyRumCleanup(pool).catch(() => console.error("RUM daily cleanup failed"));
          const pass = await runConfiguredMaintenancePass("selfhost-hourly");
          if (pass.failed > 0) throw new Error("Maintenance pass incomplete");
        });
        await queue.cleanup();
      } catch { console.error(JSON.stringify({ event: "selfhost_maintenance_failed" })); }
      await new Promise(resolve => setTimeout(resolve, 10_000));
    }
  }
  try { await Promise.all([...Object.entries(handlers).map(([topic, handler]) => consume(topic, handler)), schedule()]); }
  finally { process.removeListener("SIGTERM", stop); process.removeListener("SIGINT", stop); await unlink("/tmp/orbit-selfhost-worker.pid").catch(() => {}); await pool.end(); }
}
