/** A label needs a traceable commitment, not a relationship stage, next action or channel. */
import type { LiveRecordSqlClient } from "../../shared/storage/postgres-live-record-store";
import { taskRecordsValidityCte } from "../tasks/task-page";

/** SQL-only proof: the task references an owned real encounter and names one of its recorded commitments. */
export function taskPromiseSql(task: string, contactId: string): string {
  return `exists (select 1 from orbit_records promise_encounter
    where promise_encounter.workspace_id=$1 and promise_encounter.user_id=$2
      and promise_encounter.collection_name='human_encounters'
      and promise_encounter.lifecycle_state<>'deleted' and promise_encounter.deleted_at is null
      and promise_encounter.payload->>'actorId'=$2
      and promise_encounter.payload->>'contactId'=${contactId}
      and (${task}->'source'->>'id'=promise_encounter.record_id
        or ${task}->>'sourceNoteId' in (promise_encounter.record_id,'note:'||promise_encounter.record_id)
        or coalesce(${task}->'evidenceIds','[]'::jsonb) @> jsonb_build_array(promise_encounter.record_id))
      and exists (select 1 from jsonb_array_elements_text(case when jsonb_typeof(promise_encounter.payload->'commitments')='array'
        then promise_encounter.payload->'commitments' else '[]'::jsonb end) promise_text
        where promise_text=${task}->>'title' and btrim(promise_text)<>''))`;
}

/** One page of owned contact ids; this does not download tasks, notes or encounter text. */
export async function readOpenPromiseContactIds(client: LiveRecordSqlClient, input: {workspaceId: string; actorId: string; contactIds: readonly string[]}): Promise<string[]> {
  if (!input.contactIds.length) return [];
  const result = await client.query<{id: string}>(`with ${taskRecordsValidityCte()}
    select distinct t->>'relatedContactId' as id from valid
    where t->>'status'='open' and deleted_at is null
      and not coalesce(t->'deleted'='true'::jsonb,false) and nullif(t->>'deletedAt','') is null and t->>'relatedContactId'=any($3::text[])
      and ${taskPromiseSql("t", "t->>'relatedContactId'")}
    union
    select distinct t.payload->>'contactId' as id from orbit_records t
    where t.workspace_id=$1 and t.user_id=$2 and t.collection_name='tasks'
      and t.lifecycle_state<>'deleted' and t.deleted_at is null and t.payload->>'status' in ('open','scheduled')
      and (t.payload->'accountId' is null or t.payload->'accountId'='null'::jsonb or t.payload->>'accountId'=$2)
      and not coalesce(t.payload->'deleted'='true'::jsonb,false) and nullif(t.payload->>'deletedAt','') is null
      and t.payload->>'contactId'=any($3::text[]) and ${taskPromiseSql("t.payload", "t.payload->>'contactId'")}`,
    [input.workspaceId, input.actorId, input.contactIds]);
  return result.rows.map(row => row.id);
}
