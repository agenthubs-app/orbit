import { randomUUID } from "node:crypto";
import type { Pool } from "pg";

export interface QueueSendOptions { retentionSeconds?: number; delaySeconds?: number; idempotencyKey?: string }
export interface QueueMetadata { messageId: string; deliveryCount: number }
export interface QueueJob extends QueueMetadata { topic: string; payload: unknown; leaseToken: string }
export interface QueueHandler {
  handle(message: unknown, metadata: QueueMetadata): Promise<void>;
  retry(error: unknown, metadata: QueueMetadata): { afterSeconds: number };
  visibilityTimeoutSeconds: number;
}

// Retry count is intentionally unbounded, as in @vercel/queue 0.5.1: expiry is
// the bound (default 24h; password reset 35m; other explicit sends 7d).
export const QUEUE_SCHEMA = `
CREATE TABLE IF NOT EXISTS orbit_selfhost_jobs (
 id uuid PRIMARY KEY, topic text NOT NULL, payload jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), expires_at timestamptz NOT NULL,
 available_at timestamptz NOT NULL, lease_token uuid, lease_until timestamptz,
 attempts integer NOT NULL DEFAULT 0, completed boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS orbit_selfhost_jobs_ready ON orbit_selfhost_jobs(topic, available_at) WHERE NOT completed;
CREATE TABLE IF NOT EXISTS orbit_selfhost_queue_dedupe (
 topic text NOT NULL, key text NOT NULL, message_id uuid NOT NULL, expires_at timestamptz NOT NULL,
 PRIMARY KEY(topic, key)
);
CREATE TABLE IF NOT EXISTS orbit_selfhost_schedule (
 name text PRIMARY KEY, last_hour timestamptz NOT NULL
);`;

export function createPostgresQueue(pool: Pick<Pool, "query" | "connect">) {
  return {
    async enqueue(topic: string, payload: unknown, options: QueueSendOptions = {}) {
      const retention = options.retentionSeconds ?? 86400;
      const delay = options.delaySeconds ?? 0;
      if (!topic || !Number.isInteger(retention) || retention < 60 || retention > 604800 ||
          !Number.isInteger(delay) || delay < 0 || delay > retention ||
          (options.idempotencyKey !== undefined && (!options.idempotencyKey || options.idempotencyKey.length > 256))) {
        throw new Error("Invalid queue options");
      }
      const id = randomUUID();
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        if (options.idempotencyKey) {
          // An atomic conflict update serializes concurrent duplicate sends,
          // including after completion; window = min(retention, 24 hours).
          const claim = await client.query(`INSERT INTO orbit_selfhost_queue_dedupe(topic,key,message_id,expires_at)
            VALUES($1,$2,$3,now()+$4*interval '1 second')
            ON CONFLICT(topic,key) DO UPDATE SET message_id=EXCLUDED.message_id, expires_at=EXCLUDED.expires_at
            WHERE orbit_selfhost_queue_dedupe.expires_at<=now() RETURNING message_id`,
          [topic, options.idempotencyKey, id, Math.min(retention, 86400)]);
          if (!claim.rowCount) {
            const old = await client.query("SELECT message_id FROM orbit_selfhost_queue_dedupe WHERE topic=$1 AND key=$2", [topic, options.idempotencyKey]);
            await client.query("COMMIT");
            return { messageId: String(old.rows[0].message_id) };
          }
        }
        await client.query(`INSERT INTO orbit_selfhost_jobs(id,topic,payload,expires_at,available_at)
          VALUES($1,$2,$3::jsonb,now()+$4*interval '1 second',now()+$5*interval '1 second')`,
        [id, topic, JSON.stringify(payload), retention, delay]);
        await client.query("COMMIT");
        return { messageId: id };
      } catch (error) {
        await client.query("ROLLBACK"); throw error;
      } finally { client.release(); }
    },
    async claim(topic: string, visibilitySeconds: number): Promise<QueueJob | null> {
      const token = randomUUID();
      const result = await pool.query(`WITH candidate AS (
        SELECT id FROM orbit_selfhost_jobs WHERE topic=$1 AND NOT completed
          AND available_at<=now() AND expires_at>now() AND (lease_until IS NULL OR lease_until<=now())
        ORDER BY available_at,id FOR UPDATE SKIP LOCKED LIMIT 1
      ) UPDATE orbit_selfhost_jobs j SET lease_token=$2, lease_until=now()+$3*interval '1 second', attempts=attempts+1
        FROM candidate c WHERE j.id=c.id RETURNING j.id,j.topic,j.payload,j.attempts`, [topic, token, visibilitySeconds]);
      const row = result.rows[0];
      return row ? { messageId: row.id, topic: row.topic, payload: row.payload, deliveryCount: row.attempts, leaseToken: token } : null;
    },
    async extend(job: QueueJob, visibilitySeconds: number) {
      const result = await pool.query(`UPDATE orbit_selfhost_jobs SET lease_until=now()+$3*interval '1 second'
        WHERE id=$1 AND lease_token=$2 AND NOT completed AND lease_until>now()`, [job.messageId, job.leaseToken, visibilitySeconds]);
      return result.rowCount === 1;
    },
    async acknowledge(job: QueueJob) {
      const result = await pool.query(`UPDATE orbit_selfhost_jobs SET completed=true,lease_until=NULL,lease_token=NULL
        WHERE id=$1 AND lease_token=$2 AND lease_until>now() AND NOT completed`, [job.messageId, job.leaseToken]);
      return result.rowCount === 1;
    },
    async retry(job: QueueJob, afterSeconds: number) {
      if (!Number.isFinite(afterSeconds) || afterSeconds < 0) throw new Error("Invalid retry delay");
      const result = await pool.query(`UPDATE orbit_selfhost_jobs SET available_at=now()+$3*interval '1 second',lease_token=NULL,lease_until=NULL
        WHERE id=$1 AND lease_token=$2 AND lease_until>now() AND NOT completed`, [job.messageId, job.leaseToken, afterSeconds]);
      return result.rowCount === 1;
    },
    async cleanup() {
      await pool.query("DELETE FROM orbit_selfhost_jobs WHERE expires_at<=now() AND (lease_until IS NULL OR lease_until<=now())");
      await pool.query("DELETE FROM orbit_selfhost_queue_dedupe WHERE expires_at<=now()");
    },
  };
}
