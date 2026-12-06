import { createConfiguredTransactionalPostgresRuntime } from "../../shared/storage/transactional-postgres";

type RumRecord = Record<string, string | number>;
type Executor = { query(text: string, values?: readonly unknown[]): Promise<unknown> };
export async function writeRumBatch(client: Executor, records: readonly RumRecord[]) {
  await client.query(`INSERT INTO web_vitals (metric,value,cls_value,rating,route,nav_type,device,effective_type,build,ts)
    SELECT r.metric, CASE WHEN r.metric <> 'CLS' THEN r.value END,
      CASE WHEN r.metric = 'CLS' THEN r.value END, r.rating,r.route,r."navType",r.device,r."effectiveType",r.build,r.ts
    FROM jsonb_to_recordset($1::jsonb) AS r(metric text,value numeric,rating text,route text,"navType" text,device text,"effectiveType" text,build text,ts bigint)`, [JSON.stringify(records)]);
}
// One bounded queue and one writer per process; failed batches are dropped and
// the next attempt waits a minute. Telemetry never queues retries per request.
export function createRumStore(getClient: () => Executor | null, now = Date.now) {
  let pending: RumRecord[] = [];
  let active: Promise<void> | undefined;
  let retryAfter = 0;
  return {
    write(records: readonly RumRecord[]): Promise<void> {
      if (now() < retryAfter) return Promise.resolve();
      pending.push(...records.slice(0, Math.max(0, 200 - pending.length)));
      if (!active) active = (async () => {
        try {
          const client = getClient();
          if (!client) { pending = []; retryAfter = now() + 60000; return; }
          while (pending.length) await writeRumBatch(client, pending.splice(0, 100));
        } catch {
          pending = []; retryAfter = now() + 60000;
          console.error("[rum-storage] batch dropped");
        }
      })().finally(() => { active = undefined; });
      return active;
    },
  };
}
export const rumStore = createRumStore(() => createConfiguredTransactionalPostgresRuntime()?.client ?? null);
