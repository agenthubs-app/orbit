/** No-plan matching reads only owned contact ids and structured offers, never bios or generated relationship text. */
import { createConfiguredPostgresLiveRecordStore } from "../../../shared/storage/configured-live-record-store";
import { GOAL_RELATED_READ_IDS_LIMIT } from "./contact-list-postgres-reader";
import type { GoalFallbackCandidate } from "../goal-related";

export async function readGoalFallbackCandidates(actorId: string, runtime = createConfiguredPostgresLiveRecordStore()): Promise<GoalFallbackCandidate[]> {
  if (!runtime) throw new Error("CONTACT_GOAL_STORAGE_UNAVAILABLE");
  return runtime.customRead({collectionName: "contacts", key: `goal-fallback:${actorId}`, read: async () => {
    const reply = await runtime.client.query<{id: string; offering: unknown}>(`
      select c.record_id as id, c.payload->'publicProfile'->'offering' as offering
      from orbit_records c where c.workspace_id=$1 and c.user_id=$2
        and c.collection_name='contacts' and c.lifecycle_state<>'deleted' and c.deleted_at is null
        and (c.payload->'accountId' is null or c.payload->'accountId'='null'::jsonb or c.payload->>'accountId'=$2)
        and jsonb_typeof(c.payload->'publicProfile'->'offering')='array'
      order by c.record_id collate "C" limit $3`, [runtime.workspaceId, actorId, GOAL_RELATED_READ_IDS_LIMIT]);
    return reply.rows.map(row => ({id: row.id, offering: (row.offering as unknown[]).filter((value): value is string => typeof value === "string")}));
  }});
}
