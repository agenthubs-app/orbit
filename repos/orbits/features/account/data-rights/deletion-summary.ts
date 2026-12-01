import type { AccountDeletionSummaryContract } from "../../../shared/contract/account-deletion-summary";
import type { TransactionalSqlExecutor } from "../../../shared/storage/transactional-postgres";
import { rowToRecord, type PostgresLiveRecordRow } from "../../../shared/storage/postgres-live-record-store";
import { createConfiguredOrbitIntegrationService } from "../../integrations/service-factory";
import { readAccountHostBlockers } from "./host-blockers";

/** Six bounded read statements at most (excluding the shared authentication boundary).
 * Counts stay in PostgreSQL. Only three blockers and six OAuth/health records leave it. */
export async function readAccountDeletionSummary(input: {
  db: TransactionalSqlExecutor; workspaceId: string; actorId: string; integrationUserId: string;
}): Promise<AccountDeletionSummaryContract> {
  const { db, workspaceId, actorId } = input;
  if (!workspaceId || !actorId || !input.integrationUserId) throw new Error("ACCOUNT_SUMMARY_SCOPE_REQUIRED");
  const sources = (await db.query<{ events: string | null; memberships: string | null; cards: string | null }>(`
    select to_regclass('event_ops_events')::text as events,to_regclass('event_ops_membership_heads')::text as memberships,
      to_regclass('bc_ingest_items')::text as cards`)).rows[0];
  if (Boolean(sources?.events) !== Boolean(sources?.memberships)) throw new Error("EVENT_HISTORY_SOURCE_UNAVAILABLE");
  const scope = [workspaceId, actorId];
  const cardV2 = sources?.cards ? `or exists (select 1 from bc_ingest_items i join bc_ingest_batches b
    on b.workspace_id=i.workspace_id and b.id=i.batch_id where i.workspace_id=c.workspace_id and b.actor_id=$2
    and i.confirmed_contact_id=c.record_id and nullif(i.derivative_object_key,'') is not null)` : "";
  const [records, plans, events, hostBlockers, connections] = await Promise.all([
    db.query<{ contacts: string; images: string; memos: string; voice: string }>(`
      select (select count(*) from orbit_records c where c.workspace_id=$1 and c.user_id=$2
        and c.collection_name='contacts' and c.lifecycle_state<>'deleted')::text as contacts,
      (select count(*) from orbit_records c where c.workspace_id=$1 and c.user_id=$2
        and c.collection_name='contacts' and c.lifecycle_state<>'deleted' and (
          exists (select 1 from orbit_records b where b.workspace_id=c.workspace_id and b.user_id=$2
            and b.collection_name='businessCardBatchItems' and b.lifecycle_state<>'deleted'
            and b.payload->'item'->>'actorId'=$2 and b.payload->'item'->>'confirmedContactId'=c.record_id
            and nullif(b.payload->'item'->>'imagePath','') is not null) ${cardV2}))::text as images,
      count(*)::text as memos,count(*) filter (where payload->'note'->>'noteKind'='voice')::text as voice
      from orbit_records where workspace_id=$1 and user_id=$2 and collection_name='notes' and lifecycle_state<>'deleted'
        and payload->'note'->>'ownerUserId'=$2 and payload->'note'->>'accountId'=$2`, scope),
    db.query<{ goals: string; logs: string; tasks: string }>(`select
      (select count(*) from plans where workspace_id=$1 and actor_id=$2)::text as goals,
      (select count(*) from plan_log where workspace_id=$1 and actor_id=$2)::text as logs,
      (select count(*) from plan_items where workspace_id=$1 and actor_id=$2 and kind='action')::text as tasks`, scope),
    sources?.events ? db.query<{ attended: string; hosted: string }>(`select
      (select count(*) from event_ops_membership_heads h join event_ops_events e
        on e.workspace_id=h.workspace_id and e.event_id=h.event_id where h.workspace_id=$1 and h.actor_id=$2
        and h.status in ('attended','rsvped') and e.lifecycle_state_v2 in ('published','cancelled')
        and coalesce(e.ends_at,e.starts_at+interval '3 hours')<=now())::text as attended,
      (select count(*) from event_ops_events where workspace_id=$1 and organizer_actor_id=$2)::text as hosted`, scope)
      : db.query<{ attended: string; hosted: string }>(`select '0' as attended,count(*)::text as hosted from orbit_records
        where workspace_id=$1 and collection_name='events' and (user_id=$2 or payload->>'accountId'=$2)`, scope),
    readAccountHostBlockers(db, workspaceId, actorId, Boolean(sources?.events)),
    readConnections(db, workspaceId, input.integrationUserId),
  ]);
  const r = records.rows[0], p = plans.rows[0], e = events.rows[0];
  return { contacts: { count: Number(r?.contacts ?? 0), withCardImages: Number(r?.images ?? 0) },
    memos: { count: Number(r?.memos ?? 0), voice: Number(r?.voice ?? 0) },
    plans: { goals: Number(p?.goals ?? 0), progressLogs: Number(p?.logs ?? 0), tasks: Number(p?.tasks ?? 0) },
    connections, events: { attended: Number(e?.attended ?? 0), hosted: Number(e?.hosted ?? 0) }, hostBlockers };
}

async function readConnections(db: TransactionalSqlExecutor, workspaceId: string, userId: string): Promise<AccountDeletionSummaryContract["connections"]> {
  // listAuthorizations reads token + health per provider. Serve those exact reads from one bounded snapshot;
  // do not infer connected status from token presence or decrypt/project OAuth records in this feature.
  let snapshot: Promise<readonly PostgresLiveRecordRow[]> | undefined;
  const service = createConfiguredOrbitIntegrationService({ actorId: userId, readStore: {
    async getRecord(query) {
      snapshot ??= db.query<PostgresLiveRecordRow>(`select * from orbit_records where workspace_id=$1 and user_id=$2
        and collection_name in ('integrationTokens','integrationHealth') and lifecycle_state<>'deleted'
        order by collection_name,record_id limit 6`, [workspaceId, userId]).then(result => result.rows);
      const row = (await snapshot).find(item => item.workspace_id === query.workspaceId && item.collection_name === query.collectionName && item.record_id === query.recordId);
      return row ? rowToRecord(row) : null;
    },
  } });
  if (!service) return [];
  return (await service.listAuthorizations()).flatMap(item => item.status === "active" &&
    (item.healthStatus === "healthy" || item.healthStatus === "not_checked")
    ? [item.provider === "microsoft_graph" ? "microsoft" as const : item.provider] : []);
}
